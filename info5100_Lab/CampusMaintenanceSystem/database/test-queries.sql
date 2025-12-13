-- Test Queries for CRUD Demonstration in MySQL Workbench

USE campus_maintenance_db;

-- ========================================
-- READ OPERATIONS
-- ========================================

-- View all enterprises
SELECT * FROM enterprise;

-- View all roles
SELECT * FROM role;

-- View all users with their roles and enterprises
SELECT 
    u.user_id,
    u.username,
    u.full_name,
    r.role_name,
    r.role_type,
    e.name AS enterprise_name
FROM user u
JOIN role r ON u.role_id = r.role_id
JOIN enterprise e ON u.enterprise_id = e.enterprise_id;

-- View all maintenance requests with details
SELECT 
    mr.request_id,
    mr.title,
    mr.status,
    mr.priority,
    mr.category,
    mr.location,
    requester.full_name AS requester_name,
    assigned.full_name AS assigned_to_name,
    source_ent.name AS source_enterprise,
    target_ent.name AS target_enterprise,
    mr.submission_date
FROM maintenance_request mr
JOIN user requester ON mr.requester_id = requester.user_id
LEFT JOIN user assigned ON mr.assigned_to = assigned.user_id
JOIN enterprise source_ent ON mr.source_enterprise_id = source_ent.enterprise_id
LEFT JOIN enterprise target_ent ON mr.target_enterprise_id = target_ent.enterprise_id
ORDER BY mr.submission_date DESC;

-- View requests by status
SELECT request_id, title, status, priority, submission_date
FROM maintenance_request
WHERE status = 'SUBMITTED'
ORDER BY priority DESC, submission_date ASC;

-- View active requests (not completed or rejected)
SELECT * FROM active_requests;

-- ========================================
-- CREATE OPERATIONS
-- ========================================

-- Insert a new maintenance request
INSERT INTO maintenance_request 
    (title, description, location, priority, status, category, requester_id, source_enterprise_id, target_enterprise_id)
VALUES 
    ('Air Conditioning Not Working', 
     'The AC unit in Room 305 is not producing cold air', 
     'West Village H, Room 305', 
     'HIGH', 
     'SUBMITTED', 
     'HVAC', 
     1, 
     1, 
     2);

-- Verify the insertion
SELECT * FROM maintenance_request WHERE request_id = LAST_INSERT_ID();

-- ========================================
-- UPDATE OPERATIONS
-- ========================================

-- Update request status from SUBMITTED to UNDER_REVIEW
UPDATE maintenance_request
SET status = 'UNDER_REVIEW',
    reviewed_by = 2,
    review_date = NOW()
WHERE request_id = 1;

-- Update request status to APPROVED and assign to technician
UPDATE maintenance_request
SET status = 'ASSIGNED',
    assigned_to = 3,
    assignment_date = NOW()
WHERE request_id = 1;

-- Update request status to IN_PROGRESS
UPDATE maintenance_request
SET status = 'IN_PROGRESS'
WHERE request_id = 1;

-- Update request to COMPLETED with actual cost
UPDATE maintenance_request
SET status = 'COMPLETED',
    completion_date = NOW(),
    actual_cost = 150.00,
    notes = 'Replaced ceiling light fixture and tested. Working properly.'
WHERE request_id = 1;

-- Update user information
UPDATE user
SET phone = '617-555-9999',
    email = 'john.smith.updated@northeastern.edu'
WHERE user_id = 1;

-- ========================================
-- DELETE OPERATIONS
-- ========================================

-- Delete a specific maintenance request (be careful!)
-- First, check what you're deleting
SELECT * FROM maintenance_request WHERE request_id = 5;

-- Then delete it
DELETE FROM maintenance_request WHERE request_id = 5;

-- Verify deletion
SELECT * FROM maintenance_request WHERE request_id = 5;

-- ========================================
-- ADVANCED QUERIES FOR REPORTING
-- ========================================

-- Count requests by status
SELECT 
    status, 
    COUNT(*) AS count,
    ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM maintenance_request), 2) AS percentage
FROM maintenance_request
GROUP BY status
ORDER BY count DESC;

-- Count requests by priority
SELECT 
    priority, 
    COUNT(*) AS count
FROM maintenance_request
GROUP BY priority
ORDER BY FIELD(priority, 'URGENT', 'HIGH', 'MEDIUM', 'LOW');

-- Average time to completion (in hours)
SELECT 
    AVG(TIMESTAMPDIFF(HOUR, submission_date, completion_date)) AS avg_hours_to_complete
FROM maintenance_request
WHERE status = 'COMPLETED' AND completion_date IS NOT NULL;

-- Requests by category
SELECT 
    category,
    COUNT(*) AS total_requests,
    SUM(CASE WHEN status = 'COMPLETED' THEN 1 ELSE 0 END) AS completed,
    SUM(CASE WHEN status IN ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ASSIGNED', 'IN_PROGRESS') THEN 1 ELSE 0 END) AS pending
FROM maintenance_request
GROUP BY category
ORDER BY total_requests DESC;

-- User workload (for admins and technicians)
SELECT 
    u.full_name,
    r.role_name,
    COUNT(DISTINCT CASE WHEN mr.reviewed_by = u.user_id THEN mr.request_id END) AS reviewed_count,
    COUNT(DISTINCT CASE WHEN mr.assigned_to = u.user_id THEN mr.request_id END) AS assigned_count
FROM user u
JOIN role r ON u.role_id = r.role_id
LEFT JOIN maintenance_request mr ON u.user_id = mr.reviewed_by OR u.user_id = mr.assigned_to
WHERE r.role_name IN ('University Admin', 'Maintenance Technician')
GROUP BY u.user_id, u.full_name, r.role_name;

-- Cross-enterprise work requests
SELECT 
    source.name AS from_enterprise,
    target.name AS to_enterprise,
    COUNT(*) AS request_count
FROM maintenance_request mr
JOIN enterprise source ON mr.source_enterprise_id = source.enterprise_id
LEFT JOIN enterprise target ON mr.target_enterprise_id = target.enterprise_id
GROUP BY source.enterprise_id, target.enterprise_id
ORDER BY request_count DESC;

-- ========================================
-- TRANSACTION EXAMPLE (Safe Multi-Step Operation)
-- ========================================

START TRANSACTION;

-- Create a new request
INSERT INTO maintenance_request 
    (title, description, location, priority, status, category, requester_id, source_enterprise_id, target_enterprise_id)
VALUES 
    ('Test Transaction Request', 
     'Testing transaction rollback', 
     'Test Location', 
     'MEDIUM', 
     'SUBMITTED', 
     'Other', 
     1, 
     1, 
     2);

SET @new_request_id = LAST_INSERT_ID();

-- Add history entry
INSERT INTO request_history (request_id, changed_by, old_status, new_status, comment)
VALUES (@new_request_id, 1, NULL, 'SUBMITTED', 'Initial submission');

-- Verify the changes
SELECT * FROM maintenance_request WHERE request_id = @new_request_id;
SELECT * FROM request_history WHERE request_id = @new_request_id;

-- Rollback if testing (or COMMIT if you want to keep)
ROLLBACK;
-- COMMIT;

-- ========================================
-- CLEANUP (Use with caution)
-- ========================================

-- Remove all test requests (IDs > 4 are test data)
-- DELETE FROM maintenance_request WHERE request_id > 4;

-- Reset auto-increment if needed
-- ALTER TABLE maintenance_request AUTO_INCREMENT = 5;
