package com.campus.database.dao;

import com.campus.database.DatabaseManager;
import com.campus.model.*;

import java.math.BigDecimal;
import java.sql.*;
import java.util.ArrayList;
import java.util.List;

/**
 * DAO for MaintenanceRequest entity
 * Implements CRUD operations for work requests
 */
public class MaintenanceRequestDAO implements GenericDAO<MaintenanceRequest> {
    private final DatabaseManager dbManager;
    private final UserDAO userDAO;
    private final EnterpriseDAO enterpriseDAO;

    public MaintenanceRequestDAO() {
        this.dbManager = DatabaseManager.getInstance();
        this.userDAO = new UserDAO();
        this.enterpriseDAO = new EnterpriseDAO();
    }

    @Override
    public int create(MaintenanceRequest request) throws SQLException {
        String sql = "INSERT INTO maintenance_request (title, description, location, priority, status, category, " +
                     "requester_id, assigned_to, reviewed_by, source_enterprise_id, target_enterprise_id, " +
                     "estimated_cost, actual_cost, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)) {
            
            stmt.setString(1, request.getTitle());
            stmt.setString(2, request.getDescription());
            stmt.setString(3, request.getLocation());
            stmt.setString(4, request.getPriority().name());
            stmt.setString(5, request.getStatus().name());
            stmt.setString(6, request.getCategory());
            stmt.setInt(7, request.getRequester().getId());
            
            if (request.getAssignedTo() != null) {
                stmt.setInt(8, request.getAssignedTo().getId());
            } else {
                stmt.setNull(8, Types.INTEGER);
            }
            
            if (request.getReviewedBy() != null) {
                stmt.setInt(9, request.getReviewedBy().getId());
            } else {
                stmt.setNull(9, Types.INTEGER);
            }
            
            stmt.setInt(10, request.getSourceEnterprise().getId());
            
            if (request.getTargetEnterprise() != null) {
                stmt.setInt(11, request.getTargetEnterprise().getId());
            } else {
                stmt.setNull(11, Types.INTEGER);
            }
            
            if (request.getEstimatedCost() != null) {
                stmt.setBigDecimal(12, request.getEstimatedCost());
            } else {
                stmt.setNull(12, Types.DECIMAL);
            }
            
            if (request.getActualCost() != null) {
                stmt.setBigDecimal(13, request.getActualCost());
            } else {
                stmt.setNull(13, Types.DECIMAL);
            }
            
            stmt.setString(14, request.getNotes());
            
            int affectedRows = stmt.executeUpdate();
            
            if (affectedRows == 0) {
                throw new SQLException("Creating maintenance request failed, no rows affected.");
            }
            
            try (ResultSet generatedKeys = stmt.getGeneratedKeys()) {
                if (generatedKeys.next()) {
                    request.setId(generatedKeys.getInt(1));
                    return request.getId();
                } else {
                    throw new SQLException("Creating maintenance request failed, no ID obtained.");
                }
            }
        }
    }

    @Override
    public MaintenanceRequest read(int id) throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE request_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            
            try (ResultSet rs = stmt.executeQuery()) {
                if (rs.next()) {
                    return extractRequestFromResultSet(rs);
                }
            }
        }
        return null;
    }

    @Override
    public boolean update(MaintenanceRequest request) throws SQLException {
        String sql = "UPDATE maintenance_request SET title = ?, description = ?, location = ?, priority = ?, " +
                     "status = ?, category = ?, assigned_to = ?, reviewed_by = ?, target_enterprise_id = ?, " +
                     "estimated_cost = ?, actual_cost = ?, review_date = ?, assignment_date = ?, " +
                     "completion_date = ?, notes = ? WHERE request_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, request.getTitle());
            stmt.setString(2, request.getDescription());
            stmt.setString(3, request.getLocation());
            stmt.setString(4, request.getPriority().name());
            stmt.setString(5, request.getStatus().name());
            stmt.setString(6, request.getCategory());
            
            if (request.getAssignedTo() != null) {
                stmt.setInt(7, request.getAssignedTo().getId());
            } else {
                stmt.setNull(7, Types.INTEGER);
            }
            
            if (request.getReviewedBy() != null) {
                stmt.setInt(8, request.getReviewedBy().getId());
            } else {
                stmt.setNull(8, Types.INTEGER);
            }
            
            if (request.getTargetEnterprise() != null) {
                stmt.setInt(9, request.getTargetEnterprise().getId());
            } else {
                stmt.setNull(9, Types.INTEGER);
            }
            
            if (request.getEstimatedCost() != null) {
                stmt.setBigDecimal(10, request.getEstimatedCost());
            } else {
                stmt.setNull(10, Types.DECIMAL);
            }
            
            if (request.getActualCost() != null) {
                stmt.setBigDecimal(11, request.getActualCost());
            } else {
                stmt.setNull(11, Types.DECIMAL);
            }
            
            if (request.getReviewDate() != null) {
                stmt.setTimestamp(12, Timestamp.valueOf(request.getReviewDate()));
            } else {
                stmt.setNull(12, Types.TIMESTAMP);
            }
            
            if (request.getAssignmentDate() != null) {
                stmt.setTimestamp(13, Timestamp.valueOf(request.getAssignmentDate()));
            } else {
                stmt.setNull(13, Types.TIMESTAMP);
            }
            
            if (request.getCompletionDate() != null) {
                stmt.setTimestamp(14, Timestamp.valueOf(request.getCompletionDate()));
            } else {
                stmt.setNull(14, Types.TIMESTAMP);
            }
            
            stmt.setString(15, request.getNotes());
            stmt.setInt(16, request.getId());
            
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public boolean delete(int id) throws SQLException {
        String sql = "DELETE FROM maintenance_request WHERE request_id = ?";
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, id);
            return stmt.executeUpdate() > 0;
        }
    }

    @Override
    public List<MaintenanceRequest> getAll() throws SQLException {
        String sql = "SELECT * FROM maintenance_request ORDER BY submission_date DESC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                requests.add(extractRequestFromResultSet(rs));
            }
        }
        return requests;
    }

    /**
     * Get requests by requester (Student's requests)
     */
    public List<MaintenanceRequest> getRequestsByRequester(int userId) throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE requester_id = ? ORDER BY submission_date DESC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, userId);
            
            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    requests.add(extractRequestFromResultSet(rs));
                }
            }
        }
        return requests;
    }

    /**
     * Get requests assigned to a technician
     */
    public List<MaintenanceRequest> getRequestsByAssignee(int userId) throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE assigned_to = ? ORDER BY priority DESC, submission_date ASC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setInt(1, userId);
            
            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    requests.add(extractRequestFromResultSet(rs));
                }
            }
        }
        return requests;
    }

    /**
     * Get requests by status
     */
    public List<MaintenanceRequest> getRequestsByStatus(MaintenanceRequest.Status status) throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE status = ? ORDER BY priority DESC, submission_date ASC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql)) {
            
            stmt.setString(1, status.name());
            
            try (ResultSet rs = stmt.executeQuery()) {
                while (rs.next()) {
                    requests.add(extractRequestFromResultSet(rs));
                }
            }
        }
        return requests;
    }

    /**
     * Get pending requests for admin review
     */
    public List<MaintenanceRequest> getPendingRequests() throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE status IN ('SUBMITTED', 'UNDER_REVIEW') " +
                     "ORDER BY priority DESC, submission_date ASC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                requests.add(extractRequestFromResultSet(rs));
            }
        }
        return requests;
    }

    /**
     * Get approved/assigned requests ready for technician assignment
     */
    public List<MaintenanceRequest> getApprovedRequests() throws SQLException {
        String sql = "SELECT * FROM maintenance_request WHERE status IN ('APPROVED', 'ASSIGNED') " +
                     "ORDER BY priority DESC, submission_date ASC";
        List<MaintenanceRequest> requests = new ArrayList<>();
        
        try (Connection conn = dbManager.getConnection();
             PreparedStatement stmt = conn.prepareStatement(sql);
             ResultSet rs = stmt.executeQuery()) {
            
            while (rs.next()) {
                requests.add(extractRequestFromResultSet(rs));
            }
        }
        return requests;
    }

    /**
     * Extract MaintenanceRequest object from ResultSet
     */
    private MaintenanceRequest extractRequestFromResultSet(ResultSet rs) throws SQLException {
        MaintenanceRequest request = new MaintenanceRequest();
        request.setId(rs.getInt("request_id"));
        request.setTitle(rs.getString("title"));
        request.setDescription(rs.getString("description"));
        request.setLocation(rs.getString("location"));
        request.setPriority(MaintenanceRequest.Priority.valueOf(rs.getString("priority")));
        request.setStatus(MaintenanceRequest.Status.valueOf(rs.getString("status")));
        request.setCategory(rs.getString("category"));
        
        // Load requester
        request.setRequester(userDAO.read(rs.getInt("requester_id")));
        
        // Load assigned user if exists
        int assignedToId = rs.getInt("assigned_to");
        if (!rs.wasNull()) {
            request.setAssignedTo(userDAO.read(assignedToId));
        }
        
        // Load reviewer if exists
        int reviewedById = rs.getInt("reviewed_by");
        if (!rs.wasNull()) {
            request.setReviewedBy(userDAO.read(reviewedById));
        }
        
        // Load enterprises
        request.setSourceEnterprise(enterpriseDAO.read(rs.getInt("source_enterprise_id")));
        
        int targetEnterpriseId = rs.getInt("target_enterprise_id");
        if (!rs.wasNull()) {
            request.setTargetEnterprise(enterpriseDAO.read(targetEnterpriseId));
        }
        
        // Load costs
        BigDecimal estimatedCost = rs.getBigDecimal("estimated_cost");
        if (estimatedCost != null) {
            request.setEstimatedCost(estimatedCost);
        }
        
        BigDecimal actualCost = rs.getBigDecimal("actual_cost");
        if (actualCost != null) {
            request.setActualCost(actualCost);
        }
        
        // Load dates
        request.setSubmissionDate(rs.getTimestamp("submission_date").toLocalDateTime());
        
        Timestamp reviewDate = rs.getTimestamp("review_date");
        if (reviewDate != null) {
            request.setReviewDate(reviewDate.toLocalDateTime());
        }
        
        Timestamp assignmentDate = rs.getTimestamp("assignment_date");
        if (assignmentDate != null) {
            request.setAssignmentDate(assignmentDate.toLocalDateTime());
        }
        
        Timestamp completionDate = rs.getTimestamp("completion_date");
        if (completionDate != null) {
            request.setCompletionDate(completionDate.toLocalDateTime());
        }
        
        request.setNotes(rs.getString("notes"));
        request.setCreatedAt(rs.getTimestamp("created_at").toLocalDateTime());
        request.setUpdatedAt(rs.getTimestamp("updated_at").toLocalDateTime());
        
        return request;
    }
}
