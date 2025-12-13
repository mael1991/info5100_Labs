-- Campus Maintenance System - Database Screenshots Queries
-- Run these queries in MySQL Workbench and take screenshots

-- ============================================================================
-- SCREENSHOT 1: CRUD - CREATE (Show newly created maintenance request)
-- ============================================================================
-- This shows the most recent maintenance requests (including ones you created in the app)
SELECT 
    request_id AS 'Request ID',
    title AS 'Title',
    location AS 'Location',
    category AS 'Category',
    priority AS 'Priority',
    status AS 'Status',
    submission_date AS 'Submitted On'
FROM maintenance_request
ORDER BY request_id DESC
LIMIT 5;

-- ============================================================================
-- SCREENSHOT 2: CRUD - READ (Query maintenance requests with user details)
-- ============================================================================
-- This demonstrates reading data with JOIN operations
SELECT 
    r.request_id AS 'ID',
    r.title AS 'Title',
    u.full_name AS 'Requester',
    r.status AS 'Status',
    r.priority AS 'Priority',
    r.location AS 'Location',
    DATE_FORMAT(r.submission_date, '%Y-%m-%d %H:%i') AS 'Submitted'
FROM maintenance_request r
JOIN user u ON r.requester_id = u.user_id
ORDER BY r.request_id DESC;

-- ============================================================================
-- SCREENSHOT 3: CRUD - UPDATE (Show updated requests with assignments)
-- ============================================================================
-- This shows how requests are updated (status changes, assignments)
SELECT 
    r.request_id AS 'ID',
    r.title AS 'Title',
    r.status AS 'Status',
    requester.full_name AS 'Submitted By',
    assigned.full_name AS 'Assigned To',
    r.estimated_cost AS 'Est. Cost',
    r.actual_cost AS 'Actual Cost',
    DATE_FORMAT(r.completion_date, '%Y-%m-%d') AS 'Completed'
FROM maintenance_request r
JOIN user requester ON r.requester_id = requester.user_id
LEFT JOIN user assigned ON r.assigned_to_id = assigned.user_id
ORDER BY r.request_id;

-- ============================================================================
-- SCREENSHOT 4: System Overview - Users, Roles, and Enterprises
-- ============================================================================
-- This shows the multi-enterprise structure (2 enterprises, 3 users)
SELECT 
    u.user_id AS 'User ID',
    u.username AS 'Username',
    u.full_name AS 'Full Name',
    r.role_name AS 'Role',
    e.name AS 'Enterprise',
    u.email AS 'Email',
    CASE WHEN u.is_active = 1 THEN 'Yes' ELSE 'No' END AS 'Active'
FROM user u
JOIN role r ON u.role_id = r.role_id
JOIN enterprise e ON u.enterprise_id = e.enterprise_id
ORDER BY e.enterprise_id, r.role_id;

-- ============================================================================
-- BONUS SCREENSHOT: Complete Workflow View
-- ============================================================================
-- This shows the complete work request workflow with all actors
SELECT 
    r.request_id AS 'ID',
    r.title AS 'Issue',
    student.full_name AS 'Student (WR#1)',
    admin.full_name AS 'Admin (WR#2)',
    tech.full_name AS 'Technician (WR#3)',
    r.status AS 'Current Status',
    CONCAT('$', r.actual_cost) AS 'Final Cost'
FROM maintenance_request r
JOIN user student ON r.requester_id = student.user_id
LEFT JOIN user admin ON r.reviewed_by_id = admin.user_id
LEFT JOIN user tech ON r.assigned_to_id = tech.user_id
WHERE r.status IN ('APPROVED', 'IN_PROGRESS', 'COMPLETED')
ORDER BY r.request_id;

-- ============================================================================
-- ADDITIONAL QUERIES FOR VERIFICATION
-- ============================================================================

-- Show all enterprises
SELECT * FROM enterprise;

-- Show all roles
SELECT * FROM role;

-- Count requests by status
SELECT 
    status,
    COUNT(*) as count
FROM maintenance_request
GROUP BY status;

-- Show request history (if you want to demonstrate audit trail)
SELECT 
    rh.history_id,
    r.title AS request_title,
    rh.status_from AS 'From Status',
    rh.status_to AS 'To Status',
    u.full_name AS 'Changed By',
    DATE_FORMAT(rh.changed_at, '%Y-%m-%d %H:%i:%s') AS 'Changed At'
FROM request_history rh
JOIN maintenance_request r ON rh.request_id = r.request_id
JOIN user u ON rh.changed_by_id = u.user_id
ORDER BY rh.changed_at DESC;
