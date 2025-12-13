# Campus Maintenance Request System - Setup Guide

## Quick Start (5 Minutes)

### Step 1: Start MySQL Database
```powershell
# Navigate to project directory
cd C:\CampusMaintenanceSystem

# Start Docker container
docker-compose up -d

# Verify it's running
docker ps
```

### Step 2: Build the Project
```powershell
mvn clean package
```

### Step 3: Run the Application
```powershell
java -jar target/maintenance-system-1.0-SNAPSHOT.jar
```

### Step 4: Login
Use these credentials:
- **Student**: `student1` / `password123`
- **Admin**: `admin1` / `password123`
- **Technician**: `tech1` / `password123`

## Complete 4 Work Request Workflow Demo

### Workflow Overview
```
Student → Submit Request → Admin → Approve & Assign → Technician → Complete → Admin → Notify Student
   (WR1)                      (WR2)                         (WR3)                      (WR4)
```

### Step-by-Step Demo

#### Work Request #1: Student Submits Maintenance Request

1. Login as **student1**
2. Click "Create New Maintenance Request"
3. Fill in:
   - Title: "Broken Ceiling Light"
   - Location: "Curry Student Center, Room 301"
   - Category: "Electrical"
   - Priority: "High"
   - Description: "The ceiling light is flickering and needs replacement"
4. Click "Submit Request"
5. Screenshot: `student-submit-request.png`
6. Logout

#### Work Request #2: Admin Reviews and Assigns

1. Login as **admin1**
2. See the pending request in dashboard
3. Click on the request and "Review Request" (status → UNDER_REVIEW)
4. Click "Approve & Assign to Technician"
5. Select technician: tech1
6. Enter estimated cost: 150.00
7. Add notes: "Priority electrical repair needed"
8. Click "Approve & Assign"
9. Screenshot: `admin-approve-assign.png`
10. Logout

#### Work Request #3: Technician Completes Job

1. Login as **tech1**
2. See assigned work in "My Assigned Work" tab
3. Select the request and click "Start Work" (status → IN_PROGRESS)
4. Screenshot: `tech-start-work.png`
5. Click "Complete Job"
6. Enter actual cost: 145.00
7. Add work notes: "Replaced ceiling light fixture. Tested and working properly."
8. Click "Complete Job"
9. Screenshot: `tech-complete-job.png`
10. Logout

#### Work Request #4: Admin Confirms & Student Sees Resolution

1. Login as **admin1**
2. Go to "All Requests" tab
3. See the completed request
4. Screenshot: `admin-view-completed.png`
5. Logout

6. Login as **student1**
7. View your request - see it's COMPLETED
8. Click "View Details" to see resolution
9. Screenshot: `student-view-resolution.png`

## MySQL Workbench CRUD Demonstration

### Connect to Database
1. Open MySQL Workbench
2. Create new connection:
   - Hostname: `localhost`
   - Port: `3306`
   - Username: `campususer`
   - Password: `campuspass123`
3. Connect and select `campus_maintenance_db`

### Screenshot Checklist

Take screenshots for each operation:

#### CREATE Operation
```sql
INSERT INTO maintenance_request 
(title, description, location, priority, status, category, requester_id, source_enterprise_id, target_enterprise_id)
VALUES 
('Test Request', 'Testing CRUD', 'Test Location', 'MEDIUM', 'SUBMITTED', 'Other', 1, 1, 2);

SELECT * FROM maintenance_request WHERE title = 'Test Request';
```
Screenshot: `db-create.png`

#### READ Operation
```sql
-- Read all requests
SELECT * FROM maintenance_request;

-- Read with joins
SELECT 
    mr.request_id,
    mr.title,
    mr.status,
    u.full_name AS requester,
    e.name AS enterprise
FROM maintenance_request mr
JOIN user u ON mr.requester_id = u.user_id
JOIN enterprise e ON mr.source_enterprise_id = e.enterprise_id;
```
Screenshot: `db-read.png`

#### UPDATE Operation
```sql
-- Update status
UPDATE maintenance_request
SET status = 'COMPLETED',
    completion_date = NOW(),
    actual_cost = 100.00
WHERE request_id = 1;

-- Verify update
SELECT * FROM maintenance_request WHERE request_id = 1;
```
Screenshot: `db-update.png`

#### DELETE Operation
```sql
-- Before delete
SELECT * FROM maintenance_request WHERE request_id = 10;

-- Delete
DELETE FROM maintenance_request WHERE request_id = 10;

-- After delete (should show 0 rows)
SELECT * FROM maintenance_request WHERE request_id = 10;
```
Screenshot: `db-delete.png`

## GitHub Commit Strategy

Make multiple meaningful commits:

```powershell
# Initial setup
git init
git add .gitignore README.md
git commit -m "chore: initialize project with gitignore and README"

# Database setup
git add docker-compose.yml database/
git commit -m "feat: add MySQL Docker setup with database schema"

# Model layer
git add src/main/java/com/campus/model/
git commit -m "feat: implement model classes with OOP principles (inheritance, encapsulation, composition)"

# Database layer
git add src/main/java/com/campus/database/
git commit -m "feat: add JDBC connectivity with HikariCP connection pooling"

# DAO layer
git add src/main/java/com/campus/database/dao/
git commit -m "feat: implement DAO pattern with CRUD operations for all entities"

# UI - Login
git add src/main/java/com/campus/ui/LoginFrame.java
git commit -m "feat: create login screen with authentication"

# UI - Student
git add src/main/java/com/campus/ui/StudentDashboard.java
git commit -m "feat: implement student dashboard with maintenance request submission (Work Request #1)"

# UI - Admin
git add src/main/java/com/campus/ui/AdminDashboard.java
git commit -m "feat: implement admin dashboard with request review and assignment (Work Request #2 & #4)"

# UI - Technician
git add src/main/java/com/campus/ui/TechnicianDashboard.java
git commit -m "feat: implement technician dashboard with job completion (Work Request #3)"

# Main app
git add src/main/java/com/campus/MainApplication.java
git commit -m "feat: create main application entry point"

# Maven
git add pom.xml
git commit -m "build: configure Maven with dependencies (MySQL, HikariCP, BCrypt)"

# Documentation
git add README.md SETUP.md
git commit -m "docs: add comprehensive documentation and setup guide"

# Screenshots
git add screenshots/
git commit -m "docs: add application screenshots and database CRUD demonstrations"

# Test queries
git add database/test-queries.sql
git commit -m "feat: add SQL test queries for CRUD demonstrations"

# Final commit
git commit -m "chore: final polish and bug fixes"
```

## Troubleshooting

### Database Connection Error
```powershell
# Stop and restart Docker
docker-compose down
docker-compose up -d

# Wait 30 seconds for MySQL to initialize
Start-Sleep -Seconds 30

# Check logs
docker-compose logs mysql
```

### Port 3306 Already in Use
```powershell
# Find process using port 3306
netstat -ano | findstr :3306

# Kill the process (replace <PID> with actual process ID)
taskkill /PID <PID> /F

# Or change port in docker-compose.yml and DatabaseManager.java
```

### Maven Build Fails
```powershell
# Clean Maven cache
mvn clean

# Update dependencies
mvn install -U

# Skip tests if needed
mvn clean package -DskipTests
```

### Application Won't Start
1. Verify Java version: `java -version` (must be 11+)
2. Check Docker: `docker ps`
3. Test database: Run test-queries.sql in MySQL Workbench
4. Check logs in console output

## Project Structure Reminder

```
CampusMaintenanceSystem/
├── src/main/java/com/campus/
│   ├── MainApplication.java              # Entry point
│   ├── model/                            # Domain models (OOP)
│   ├── database/                         # DB connection
│   │   └── dao/                          # CRUD operations
│   └── ui/                               # Swing UI
│       ├── LoginFrame.java              # Authentication
│       ├── StudentDashboard.java        # WR #1
│       ├── AdminDashboard.java          # WR #2 & #4
│       └── TechnicianDashboard.java     # WR #3
├── database/
│   ├── init.sql                         # Database schema
│   └── test-queries.sql                 # CRUD tests
├── screenshots/                          # UI screenshots
├── diagrams/                            # UML diagrams
├── docker-compose.yml                    # Docker setup
├── pom.xml                              # Maven config
└── README.md                            # Documentation
```

## Recording Your Demo

### Zoom/Teams Recording Setup
1. Start recording
2. Show your face in corner (optional)
3. Share screen
4. Follow demo script above
5. Stop recording
6. Upload to cloud (OneDrive/Google Drive)
7. Get shareable link
8. Add link to README.md

### Demo Script (10-15 minutes)

**Introduction (1 min)**
- "Hi, I'm [Your Name]"
- "This is the Campus Maintenance Request System"
- "It connects students, administrators, and technicians"

**Design Overview (2 min)**
- Show class diagram
- Explain use cases
- Quick database schema walkthrough

**Live Demo (10 min)**
- Execute complete 4 work request workflow
- Switch between all 3 users
- Show CRUD in MySQL Workbench
- Highlight OOP concepts in code

**Conclusion (1 min)**
- Recap: 2 enterprises, 3 users, 4 work requests
- Technologies: Java Swing, MySQL, Docker
- All requirements met

## Final Checklist

Before submission:

- [ ] Docker container runs successfully
- [ ] Application starts without errors
- [ ] All 3 users can login
- [ ] Complete 4 work request workflow works
- [ ] CRUD operations demonstrated in MySQL Workbench
- [ ] 8+ meaningful Git commits
- [ ] All screenshots in `/screenshots` folder
- [ ] UML diagrams in `/diagrams` folder
- [ ] README.md has demo video link
- [ ] Code is properly commented
- [ ] No compilation errors
- [ ] No runtime errors

Good luck with your presentation! 🎓
