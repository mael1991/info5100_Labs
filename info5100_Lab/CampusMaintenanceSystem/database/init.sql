-- Campus Maintenance Request System Database Schema
-- Date: December 9, 2025

DROP DATABASE IF EXISTS campus_maintenance_db;
CREATE DATABASE campus_maintenance_db;
USE campus_maintenance_db;

-- Enterprise Table (2 enterprises: University, Maintenance Company)
CREATE TABLE enterprise (
    enterprise_id INT PRIMARY KEY AUTO_INCREMENT,
    name VARCHAR(100) NOT NULL UNIQUE,
    type VARCHAR(50) NOT NULL,
    address VARCHAR(255),
    phone VARCHAR(20),
    email VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Role Table (Admin and Normal User roles)
CREATE TABLE role (
    role_id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(50) NOT NULL UNIQUE,
    role_type ENUM('ADMIN', 'NORMAL') NOT NULL,
    description VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- User Table (3 users: Student, University Admin, Maintenance Technician)
CREATE TABLE user (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(50) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    phone VARCHAR(20),
    role_id INT NOT NULL,
    enterprise_id INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (role_id) REFERENCES role(role_id) ON DELETE RESTRICT,
    FOREIGN KEY (enterprise_id) REFERENCES enterprise(enterprise_id) ON DELETE RESTRICT
);

-- Maintenance Request Table (Work Requests)
CREATE TABLE maintenance_request (
    request_id INT PRIMARY KEY AUTO_INCREMENT,
    title VARCHAR(150) NOT NULL,
    description TEXT NOT NULL,
    location VARCHAR(255) NOT NULL,
    priority ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') DEFAULT 'MEDIUM',
    status ENUM('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'REJECTED') DEFAULT 'SUBMITTED',
    category VARCHAR(50) NOT NULL,
    requester_id INT NOT NULL,
    assigned_to INT,
    reviewed_by INT,
    source_enterprise_id INT NOT NULL,
    target_enterprise_id INT,
    estimated_cost DECIMAL(10, 2),
    actual_cost DECIMAL(10, 2),
    submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    review_date TIMESTAMP NULL,
    assignment_date TIMESTAMP NULL,
    completion_date TIMESTAMP NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (requester_id) REFERENCES user(user_id) ON DELETE RESTRICT,
    FOREIGN KEY (assigned_to) REFERENCES user(user_id) ON DELETE SET NULL,
    FOREIGN KEY (reviewed_by) REFERENCES user(user_id) ON DELETE SET NULL,
    FOREIGN KEY (source_enterprise_id) REFERENCES enterprise(enterprise_id) ON DELETE RESTRICT,
    FOREIGN KEY (target_enterprise_id) REFERENCES enterprise(enterprise_id) ON DELETE SET NULL
);

-- Request History Table (Track all status changes)
CREATE TABLE request_history (
    history_id INT PRIMARY KEY AUTO_INCREMENT,
    request_id INT NOT NULL,
    changed_by INT NOT NULL,
    old_status VARCHAR(50),
    new_status VARCHAR(50) NOT NULL,
    comment TEXT,
    change_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (request_id) REFERENCES maintenance_request(request_id) ON DELETE CASCADE,
    FOREIGN KEY (changed_by) REFERENCES user(user_id) ON DELETE RESTRICT
);

-- Insert Enterprises
INSERT INTO enterprise (name, type, address, phone, email) VALUES
('Northeastern University', 'Educational Institution', '360 Huntington Ave, Boston, MA 02115', '617-373-2000', 'info@northeastern.edu'),
('QuickFix Maintenance Company', 'Service Provider', '100 Service St, Boston, MA 02116', '617-555-0100', 'contact@quickfix.com');

-- Insert Roles
INSERT INTO role (role_name, role_type, description) VALUES
('Student', 'NORMAL', 'University student who can submit maintenance requests'),
('University Admin', 'ADMIN', 'Administrator who reviews and manages maintenance requests'),
('Maintenance Technician', 'NORMAL', 'Technician who performs maintenance work');

-- Insert Users (Password: 'password123' hashed with BCrypt)
-- BCrypt hash for 'password123': $2a$10$N9qo8uLOickgx2ZMRZoMy.bIZxiRrQAuXz5vdnZKz0WjQxEeFz.E6
INSERT INTO user (username, password, full_name, email, phone, role_id, enterprise_id) VALUES
('student1', '$2a$10$N9qo8uLOickgx2ZMRZoMy.bIZxiRrQAuXz5vdnZKz0WjQxEeFz.E6', 'John Smith', 'john.smith@northeastern.edu', '617-555-0001', 1, 1),
('admin1', '$2a$10$N9qo8uLOickgx2ZMRZoMy.bIZxiRrQAuXz5vdnZKz0WjQxEeFz.E6', 'Sarah Johnson', 'sarah.johnson@northeastern.edu', '617-555-0002', 2, 1),
('tech1', '$2a$10$N9qo8uLOickgx2ZMRZoMy.bIZxiRrQAuXz5vdnZKz0WjQxEeFz.E6', 'Mike Williams', 'mike.williams@quickfix.com', '617-555-0003', 3, 2);

-- Insert Sample Maintenance Requests (demonstrating workflow)
INSERT INTO maintenance_request (title, description, location, priority, status, category, requester_id, source_enterprise_id, target_enterprise_id) VALUES
('Broken Ceiling Light', 'The ceiling light in Room 301 is flickering and needs replacement', 'Curry Student Center, Room 301', 'HIGH', 'SUBMITTED', 'Electrical', 1, 1, 2),
('Leaking Faucet', 'Bathroom faucet constantly dripping water, causing water waste', 'International Village, Bathroom 4B', 'MEDIUM', 'SUBMITTED', 'Plumbing', 1, 1, 2),
('Broken Door Lock', 'Door lock mechanism not working properly, security concern', 'Snell Library, Main Entrance', 'URGENT', 'UNDER_REVIEW', 'Security', 1, 1, 2),
('HVAC Not Working', 'Air conditioning unit not cooling, room temperature too high', 'West Village H, Room 205', 'HIGH', 'APPROVED', 'HVAC', 1, 1, 2);

-- Create indexes for better performance
CREATE INDEX idx_user_username ON user(username);
CREATE INDEX idx_user_enterprise ON user(enterprise_id);
CREATE INDEX idx_request_status ON maintenance_request(status);
CREATE INDEX idx_request_requester ON maintenance_request(requester_id);
CREATE INDEX idx_request_assigned ON maintenance_request(assigned_to);
CREATE INDEX idx_request_dates ON maintenance_request(submission_date, completion_date);

-- Create views for reporting
CREATE VIEW active_requests AS
SELECT 
    mr.request_id,
    mr.title,
    mr.description,
    mr.location,
    mr.priority,
    mr.status,
    mr.category,
    u1.full_name AS requester_name,
    u2.full_name AS assigned_to_name,
    e1.name AS source_enterprise,
    e2.name AS target_enterprise,
    mr.submission_date,
    mr.completion_date
FROM maintenance_request mr
JOIN user u1 ON mr.requester_id = u1.user_id
LEFT JOIN user u2 ON mr.assigned_to = u2.user_id
JOIN enterprise e1 ON mr.source_enterprise_id = e1.enterprise_id
LEFT JOIN enterprise e2 ON mr.target_enterprise_id = e2.enterprise_id
WHERE mr.status NOT IN ('COMPLETED', 'REJECTED');

-- Grant privileges
GRANT ALL PRIVILEGES ON campus_maintenance_db.* TO 'campususer'@'%';
FLUSH PRIVILEGES;
