package com.campus.database.dao;

import com.campus.database.DatabaseManager;
import com.campus.model.Enterprise;
import com.campus.model.Role;
import com.campus.model.User;
import org.mindrot.jbcrypt.BCrypt;

import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/**
 * DAO for User entity
 * Implements CRUD operations and authentication
 */
public class UserDAO implements GenericDAO<User> {
    private final DatabaseManager dbManager;
    private final RoleDAO roleDAO;
    private final EnterpriseDAO enterpriseDAO;

    public UserDAO() {
        this.dbManager = DatabaseManager.getInstance();
        this.roleDAO = new RoleDAO();
        this.enterpriseDAO = new EnterpriseDAO();
    }

    @Override
    public int create(User user) throws SQLException {
        String sql = "INSERT INTO user (username, password, full_name, email, phone, role_id, enterprise_id, is_active) " +
                     "VALUES (?, ?, ?, ?, ?, ?, ?, ?)";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            
            // Hash password before storing
            String hashedPassword = BCrypt.hashpw(user.getPassword(), BCrypt.gensalt());
            
            stmt.setString(1, user.getUsername());
            stmt.setString(2, hashedPassword);
            stmt.setString(3, user.getFullName());
            stmt.setString(4, user.getEmail());
            stmt.setString(5, user.getPhone());
            stmt.setInt(6, user.getRole().getId());
            stmt.setInt(7, user.getEnterprise().getId());
            stmt.setBoolean(8, user.isActive());
            
            int affectedRows = stmt.executeUpdate();
            
            if (affectedRows == 0) {
                throw new SQLException("Creating user failed, no rows affected.");
            }
            
            try (ResultSet generatedKeys = stmt.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    user.setId(generatedKeys.getInt(1));
                    return user.getId();
                } else {
                    throw new SQLException("Creating user failed, no ID obtained.");
                }
            }
        }
    }

    @Override
    public User read(int id) throws SQLException {
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "WHERE u.user_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractUserFromResultSet(rs);
                }
            }
        }
        return null;
    }

    @Override
    public boolean update(User user) throws SQLException {
        String sql = "UPDATE user SET username = ?, full_name = ?, email = ?, phone = ?, " +
                     "role_id = ?, enterprise_id = ?, is_active = ? WHERE user_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, user.getUsername());
            stmt.setString(2, user.getFullName());
            stmt.setString(3, user.getEmail());
            stmt.setString(4, user.getPhone());
            stmt.setInt(5, user.getRole().getId());
            stmt.setInt(6, user.getEnterprise().getId());
            stmt.setBoolean(7, user.isActive());
            stmt.setInt(8, user.getId());
            
            return stmt.executeUpdate() > 0;
        }
    }

    /**
     * Update user password
     */
    public boolean updatePassword(int userId, String newPassword) throws SQLException {
        String sql = "UPDATE user SET password = ? WHERE user_id = ?";
        String hashedPassword = BCrypt.hashpw(newPassword, BCrypt.gensalt());
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, hashedPassword);
            stmt.setInt(2, userId);
            
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public boolean delete(int id) throws SQLException {
        String sql = "DELETE FROM user WHERE user_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public List<User> getAll() throws SQLException {
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "ORDER BY u.full_name";
        List<User> users = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                users.add(extractUserFromResultSet(rs));
            }
        }
        return users;
    }

    /**
     * Authenticate user by username and password
     */
    public User authenticate(String username, String password) throws SQLException {
        System.out.println("Authenticating user: " + username);
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "WHERE u.username = ? AND u.is_active = TRUE";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, username);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    System.out.println("User found in database");
                    String storedHash = rs.getString("password");
                    System.out.println("Stored hash: " + storedHash);
                    System.out.println("Checking password...");
                    if (BCrypt.checkpw(password, storedHash)) {
                        System.out.println("Password matched!");
                        return extractUserFromResultSet(rs);
                    } else {
                        System.out.println("Password did not match");
                    }
                } else {
                    System.out.println("User not found in database");
                }
            }
        }
        return null;
    }

    /**
     * Find user by username
     */
    public User findByUsername(String username) throws SQLException {
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "WHERE u.username = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, username);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractUserFromResultSet(rs);
                }
            }
        }
        return null;
    }

    /**
     * Get users by enterprise
     */
    public List<User> getUsersByEnterprise(int enterpriseId) throws SQLException {
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "WHERE u.enterprise_id = ? " +
                     "ORDER BY u.full_name";
        List<User> users = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, enterpriseId);
            
            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    users.add(extractUserFromResultSet(rs));
                }
            }
        }
        return users;
    }

    /**
     * Get users by role name
     */
    public List<User> getUsersByRole(String roleName) throws SQLException {
        String sql = "SELECT u.*, r.role_name, r.role_type, r.description, " +
                     "e.name as enterprise_name, e.type as enterprise_type, e.address, e.phone as ent_phone, e.email as ent_email " +
                     "FROM user u " +
                     "JOIN role r ON u.role_id = r.role_id " +
                     "JOIN enterprise e ON u.enterprise_id = e.enterprise_id " +
                     "WHERE r.role_name = ? " +
                     "ORDER BY u.full_name";
        List<User> users = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, roleName);
            
            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    users.add(extractUserFromResultSet(rs));
                }
            }
        }
        return users;
    }

    /**
     * Extract User object from ResultSet
     */
    private User extractUserFromResultSet(ResultSet rs) throws SQLException {
        User user = new User();
        user.setId(rs.getInt("user_id"));
        user.setUsername(rs.getString("username"));
        user.setPassword(rs.getString("password"));
        user.setFullName(rs.getString("full_name"));
        user.setEmail(rs.getString("email"));
        user.setPhone(rs.getString("phone"));
        user.setActive(rs.getBoolean("is_active"));
        user.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        user.setUpdatedAt(rs.getTimestamp("updated_at").toLocalDateTime());
        
        // Create Role object
        Role role = new Role();
        role.setId(rs.getInt("role_id"));
        role.setRoleName(rs.getString("role_name"));
        role.setRoleType(Role.RoleType.valueOf(rs.getString("role_type")));
        role.setDescription(rs.getString("description"));
        user.setRole(role);
        
        // Create Enterprise object
        Enterprise enterprise = new Enterprise();
        enterprise.setId(rs.getInt("enterprise_id"));
        enterprise.setName(rs.getString("enterprise_name"));
        enterprise.setType(rs.getString("enterprise_type"));
        enterprise.setAddress(rs.getString("address"));
        enterprise.setPhone(rs.getString("ent_phone"));
        enterprise.setEmail(rs.getString("ent_email"));
        user.setEnterprise(enterprise);
        
        return user;
    }
}
