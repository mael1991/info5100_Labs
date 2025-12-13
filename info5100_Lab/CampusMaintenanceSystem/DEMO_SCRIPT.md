# Campus Maintenance System - Demo Script (10-15 minutes)

## Pre-Demo Setup Checklist
- [ ] MySQL Docker container running
- [ ] Application launched and login screen visible
- [ ] MySQL Workbench connected to database (localhost:3307)
- [ ] Screen recording software ready
- [ ] Audio test completed

## Demo Flow

### Part 1: Introduction & Overview (1-2 minutes)

**Script:**
"Hello! Today I'm demonstrating the Campus Maintenance Request System, a Java Swing application that manages maintenance requests across two enterprises: Northeastern University and QuickFix Maintenance Company.

This system demonstrates:
- Object-Oriented Programming with inheritance and encapsulation
- Multi-enterprise architecture with role-based access control
- JDBC database connectivity with connection pooling
- Complete CRUD operations on maintenance requests
- Cross-enterprise workflow management"

**Show:**
- Login screen with colorful buttons
- Point out the three user roles: Student, Admin, Technician

---

### Part 2: Database Structure (2-3 minutes)

**Script:**
"Let me show you the database structure in MySQL Workbench."

**Actions:**
1. Switch to MySQL Workbench
2. Show database connection (localhost:3307, campus_maintenance_db)
3. Run queries to show data:

```sql
-- Show enterprises
SELECT * FROM enterprise;
-- Result: Northeastern University (ID=1), QuickFix Maintenance (ID=2)

-- Show roles
SELECT * FROM role;
-- Result: Student, Admin, Technician roles

-- Show users with their enterprises and roles
SELECT u.user_id, u.username, u.full_name, r.name as role, e.name as enterprise
FROM user u
JOIN role r ON u.role_id = r.role_id
JOIN enterprise e ON u.enterprise_id = e.enterprise_id;
-- Result: Ishmael Otchere (Student), Admin user, Technician user

-- Show maintenance requests
SELECT request_id, title, status, priority, created_by, assigned_to
FROM maintenance_request;
```

**Explain:**
- "We have 5 main tables: enterprise, role, user, maintenance_request, and request_history"
- "This demonstrates proper database normalization with foreign key relationships"
- "BCrypt password hashing for security"

---

### Part 3: Student Workflow - CREATE Operation (2-3 minutes)

**Script:**
"Let's start with the student user creating a maintenance request."

**Actions:**
1. Login as **student1** / **password123**
2. Show student dashboard:
   - Welcome message: "Welcome, Ishmael Otchere!"
   - Enterprise: Northeastern University
   - Table showing student's requests
3. Click **"✚ Create New Maintenance Request"** (Green button)
4. Fill out form:
   - Title: "Broken Air Conditioning in Classroom 301"
   - Location: "Snell Engineering Building, Room 301"
   - Category: "HVAC"
   - Priority: "High"
   - Description: "The air conditioning unit in Room 301 is not working. Temperature is uncomfortably warm and affecting student learning."
5. Click **Submit Request**
6. Show success message
7. Click **Refresh** to see new request in table
8. Click **View Details** to show request information

**Explain:**
"This demonstrates the CREATE operation. The student submits a request with status 'Pending' which will be reviewed by an admin."

**Database Verification:**
Switch to MySQL Workbench and run:
```sql
SELECT * FROM maintenance_request WHERE title LIKE '%Air Conditioning%';
-- Show the newly created record
```

---

### Part 4: Admin Workflow - READ & UPDATE Operations (3-4 minutes)

**Script:**
"Now let's see how an admin reviews and assigns requests."

**Actions:**
1. Logout from student account
2. Login as **admin1** / **password123**
3. Show admin dashboard with 3 tabs:
   - **Pending Requests** tab (showing our new request)
   - Statistics cards showing counts
4. Select the air conditioning request
5. Click **"Review Request"** (Blue button) to see details
6. Click **"✓ Approve & Assign"** (Green button)
7. In the assignment dialog:
   - Select Technician: "tech1 - John Tech"
   - Estimated Cost: 250.00
   - Click **Approve & Assign**
8. Show success message
9. Click **Refresh** - request moves to "In Progress"
10. Switch to **"All Requests"** tab
11. Show all maintenance requests in the system
12. Click **View Details** on various requests to show READ operation

**Explain:**
"This demonstrates UPDATE operation - changing request status from 'Pending' to 'In Progress' and assigning a technician."

**Database Verification:**
```sql
-- Show updated request
SELECT request_id, title, status, assigned_to, estimated_cost 
FROM maintenance_request 
WHERE title LIKE '%Air Conditioning%';

-- Show request history (audit trail)
SELECT * FROM request_history 
WHERE request_id = (SELECT request_id FROM maintenance_request WHERE title LIKE '%Air Conditioning%' LIMIT 1)
ORDER BY changed_at DESC;
```

---

### Part 5: Technician Workflow - UPDATE & COMPLETE (2-3 minutes)

**Script:**
"Now let's switch to the technician who will complete the work."

**Actions:**
1. Logout from admin account
2. Login as **tech1** / **password123**
3. Show technician dashboard:
   - Statistics cards showing assigned/completed counts
   - **Assigned Work** tab with our air conditioning request
4. Select the request
5. Click **"▶ Start Work"** (Blue button) - Status changes to "In Progress"
6. Click **"✓ Complete Job"** (Green button)
7. In the completion dialog:
   - Actual Cost: 275.50
   - Work Notes: "Replaced faulty compressor unit and recharged refrigerant. Tested system - now cooling properly. Recommend annual maintenance check."
   - Click **Complete Job**
8. Show success message
9. Click **Refresh**
10. Switch to **"Completed Work"** tab
11. Show the completed request with work notes
12. Click **View Details** to see full completion report

**Explain:**
"This demonstrates another UPDATE operation - changing status to 'Completed' and adding work completion details."

**Database Verification:**
```sql
-- Show completed request with all details
SELECT r.request_id, r.title, r.status, r.actual_cost, r.work_notes, r.completed_at
FROM maintenance_request r
WHERE r.title LIKE '%Air Conditioning%';
```

---

### Part 6: Admin Views Completed Work (1-2 minutes)

**Script:**
"Let's verify that the admin can see the completed work and technician's report."

**Actions:**
1. Logout from technician account
2. Login as **admin1** / **password123**
3. Navigate to **"Completed Work"** tab
4. Show the completed air conditioning request
5. Click **View Work Details**
6. Highlight the work report section:
   - Technician name
   - Actual cost vs estimated cost
   - Detailed work notes in highlighted green panel
7. Show how admin has full visibility of completed work

**Explain:**
"This demonstrates the cross-enterprise workflow - admin from university can see work completed by technician from maintenance company."

---

### Part 7: CRUD Demonstration Summary (1-2 minutes)

**Script:**
"Let me summarize the CRUD operations we demonstrated:"

**Show MySQL Workbench with queries:**

```sql
-- CREATE: Show we created new request
SELECT COUNT(*) as total_requests FROM maintenance_request;

-- READ: Show querying requests
SELECT r.title, r.status, u.full_name as created_by, r.created_at
FROM maintenance_request r
JOIN user u ON r.created_by = u.user_id
ORDER BY r.created_at DESC
LIMIT 5;

-- UPDATE: Show status changes through request history
SELECT rh.request_id, r.title, rh.old_status, rh.new_status, rh.changed_at
FROM request_history rh
JOIN maintenance_request r ON rh.request_id = r.request_id
ORDER BY rh.changed_at DESC
LIMIT 10;

-- DELETE: Show we can delete a request (optional - if time permits)
-- First, let's create a test request to delete
INSERT INTO maintenance_request (title, location, category, priority, description, status, created_by, enterprise_id)
VALUES ('Test Request for Deletion', 'Test Location', 'OTHER', 'Low', 'This is a test', 'Pending', 1, 1);

-- Verify it was created
SELECT * FROM maintenance_request WHERE title = 'Test Request for Deletion';

-- Now delete it
DELETE FROM maintenance_request WHERE title = 'Test Request for Deletion';

-- Verify deletion
SELECT * FROM maintenance_request WHERE title = 'Test Request for Deletion';
-- Returns 0 rows
```

**Explain each operation:**
- **CREATE:** Student created new maintenance request
- **READ:** All users can view requests based on their role
- **UPDATE:** Admin approved/assigned, technician completed
- **DELETE:** Demonstrated with test record (or explain capability)

---

### Part 8: Technical Highlights (1-2 minutes)

**Script:**
"Let me highlight the key technical features:"

**Show in the application:**
1. **OOP Concepts:**
   - Mention BaseEntity class with inheritance
   - Encapsulation with private fields and getters/setters
   - GenericDAO interface implementation

2. **Database Features:**
   - HikariCP connection pooling
   - Prepared statements preventing SQL injection
   - Transaction management
   - BCrypt password hashing

3. **UI Features:**
   - Colorful, accessible buttons with icons
   - Role-based dashboards
   - Real-time data refresh
   - Form validation

4. **Enterprise Architecture:**
   - Two separate enterprises working together
   - Cross-enterprise workflow
   - Role-based access control
   - Audit trail through request_history table

---

### Part 9: Conclusion (30 seconds)

**Script:**
"This Campus Maintenance Request System demonstrates:
- Complete CRUD operations on a relational database
- Multi-enterprise architecture with three user roles
- Proper OOP principles with inheritance and encapsulation
- Secure authentication with BCrypt
- Professional UI with Java Swing
- Real-world workflow automation

Thank you for watching!"

---

## Quick Reference - Login Credentials

| Username | Password | Role | Enterprise |
|----------|----------|------|------------|
| student1 | password123 | Student | Northeastern University |
| admin1 | password123 | Admin | Northeastern University |
| tech1 | password123 | Technician | QuickFix Maintenance |

## MySQL Workbench Connection

- **Host:** localhost
- **Port:** 3307
- **Database:** campus_maintenance_db
- **Username:** campususer
- **Password:** campuspass123

## Tips for Recording

1. **Before Starting:**
   - Close unnecessary applications
   - Full screen the application
   - Test audio levels
   - Have MySQL Workbench ready in another window

2. **During Recording:**
   - Speak clearly and at moderate pace
   - Pause briefly between sections
   - Point cursor at important elements
   - Read important text from screen

3. **Time Management:**
   - Intro: 1-2 min
   - Database: 2-3 min
   - Student demo: 2-3 min
   - Admin demo: 3-4 min
   - Technician demo: 2-3 min
   - Admin review: 1-2 min
   - CRUD summary: 1-2 min
   - Conclusion: 1 min
   - **Total: 13-20 min (aim for 12-15 min)**

4. **If Running Long:**
   - Skip some database queries
   - Reduce explanation time
   - Focus on one complete workflow
   - Skip DELETE demonstration

5. **If Running Short:**
   - Show more database queries
   - Demonstrate view details for multiple requests
   - Show all three tabs in admin dashboard
   - Explain more technical details
