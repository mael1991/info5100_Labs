package com.campus.database.dao;

import com.campus.database.DatabaseManager;
import com.campus.model.Role;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/**
 * DAO for Role entity
 * Implements CRUD operations for Role table
 */
public class RoleDAO implements GenericDAO<Role> {
    private final DatabaseManager dbManager;

    public RoleDAO() {
        this.dbManager = DatabaseManager.getInstance();
    }

    @Override
    public int create(Role role) throws SQLException {
        String sql = "INSERT INTO role (role_name, role_type, description) VALUES (?, ?, ?)";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            
            stmt.setString(1, role.getRoleName());
            stmt.setString(2, role.getRoleType().name());
            stmt.setString(3, role.getDescription());
            
            int affectedRows = stmt.executeUpdate();
            
            if (affectedRows == 0) {
                throw new SQLException("Creating role failed, no rows affected.");
            }
            
            try (ResultSet generatedKeys = stmt.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    role.setId(generatedKeys.getInt(1));
                    return role.getId();
                } else {
                    throw new SQLException("Creating role failed, no ID obtained.");
                }
            }
        }
    }

    @Override
    public Role read(int id) throws SQLException {
        String sql = "SELECT * FROM role WHERE role_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractRoleFromResultSet(rs);
                }
            }
        }
        return null;
    }

    @Override
    public boolean update(Role role) throws SQLException {
        String sql = "UPDATE role SET role_name = ?, role_type = ?, description = ? WHERE role_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, role.getRoleName());
            stmt.setString(2, role.getRoleType().name());
            stmt.setString(3, role.getDescription());
            stmt.setInt(4, role.getId());
            
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public boolean delete(int id) throws SQLException {
        String sql = "DELETE FROM role WHERE role_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public List<Role> getAll() throws SQLException {
        String sql = "SELECT * FROM role ORDER BY role_name";
        List<Role> roles = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                roles.add(extractRoleFromResultSet(rs));
            }
        }
        return roles;
    }

    /**
     * Find role by name
     */
    public Role findByName(String roleName) throws SQLException {
        String sql = "SELECT * FROM role WHERE role_name = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, roleName);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractRoleFromResultSet(rs);
                }
            }
        }
        return null;
    }

    /**
     * Extract Role object from ResultSet
     */
    private Role extractRoleFromResultSet(ResultSet rs) throws SQLException {
        Role role = new Role();
        role.setId(rs.getInt("role_id"));
        role.setRoleName(rs.getString("role_name"));
        role.setRoleType(Role.RoleType.valueOf(rs.getString("role_type")));
        role.setDescription(rs.getString("description"));
        role.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        return role;
    }
}
