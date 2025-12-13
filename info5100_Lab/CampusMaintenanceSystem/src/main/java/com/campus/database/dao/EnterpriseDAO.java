package com.campus.database.dao;

import com.campus.database.DatabaseManager;
import com.campus.model.Enterprise;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/**
 * DAO for Enterprise entity
 * Implements CRUD operations for Enterprise table
 */
public class EnterpriseDAO implements GenericDAO<Enterprise> {
    private final DatabaseManager dbManager;

    public EnterpriseDAO() {
        this.dbManager = DatabaseManager.getInstance();
    }

    @Override
    public int create(Enterprise enterprise) throws SQLException {
        String sql = "INSERT INTO enterprise (name, type, address, phone, email) VALUES (?, ?, ?, ?, ?)";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            
            stmt.setString(1, enterprise.getName());
            stmt.setString(2, enterprise.getType());
            stmt.setString(3, enterprise.getAddress());
            stmt.setString(4, enterprise.getPhone());
            stmt.setString(5, enterprise.getEmail());
            
            int affectedRows = stmt.executeUpdate();
            
            if (affectedRows == 0) {
                throw new SQLException("Creating enterprise failed, no rows affected.");
            }
            
            try (ResultSet generatedKeys = stmt.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    enterprise.setId(generatedKeys.getInt(1));
                    return enterprise.getId();
                } else {
                    throw new SQLException("Creating enterprise failed, no ID obtained.");
                }
            }
        }
    }

    @Override
    public Enterprise read(int id) throws SQLException {
        String sql = "SELECT * FROM enterprise WHERE enterprise_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractEnterpriseFromResultSet(rs);
                }
            }
        }
        return null;
    }

    @Override
    public boolean update(Enterprise enterprise) throws SQLException {
        String sql = "UPDATE enterprise SET name = ?, type = ?, address = ?, phone = ?, email = ? " +
                     "WHERE enterprise_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, enterprise.getName());
            stmt.setString(2, enterprise.getType());
            stmt.setString(3, enterprise.getAddress());
            stmt.setString(4, enterprise.getPhone());
            stmt.setString(5, enterprise.getEmail());
            stmt.setInt(6, enterprise.getId());
            
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public boolean delete(int id) throws SQLException {
        String sql = "DELETE FROM enterprise WHERE enterprise_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public List<Enterprise> getAll() throws SQLException {
        String sql = "SELECT * FROM enterprise ORDER BY name";
        List<Enterprise> enterprises = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                enterprises.add(extractEnterpriseFromResultSet(rs));
            }
        }
        return enterprises;
    }

    /**
     * Find enterprise by name
     */
    public Enterprise findByName(String name) throws SQLException {
        String sql = "SELECT * FROM enterprise WHERE name = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, name);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractEnterpriseFromResultSet(rs);
                }
            }
        }
        return null;
    }

    /**
     * Extract Enterprise object from ResultSet
     */
    private Enterprise extractEnterpriseFromResultSet(ResultSet rs) throws SQLException {
        Enterprise enterprise = new Enterprise();
        enterprise.setId(rs.getInt("enterprise_id"));
        enterprise.setName(rs.getString("name"));
        enterprise.setType(rs.getString("type"));
        enterprise.setAddress(rs.getString("address"));
        enterprise.setPhone(rs.getString("phone"));
        enterprise.setEmail(rs.getString("email"));
        enterprise.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        enterprise.setUpdatedAt(rs.getTimestamp("updated_at").toLocalDateTime());
        return enterprise;
    }
}
