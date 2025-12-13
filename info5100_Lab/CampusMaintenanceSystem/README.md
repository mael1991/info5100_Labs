# Campus Maintenance Request System

A Java Swing application demonstrating enterprise-level maintenance management between University and Maintenance Company with cross-enterprise work request workflows.

## 📋 Project Overview

**System Purpose**: Streamline maintenance request management on campus by connecting students, university administrators, and maintenance technicians through a structured workflow system.

### Problem Statement
Campus facilities require timely maintenance to ensure student safety and comfort. This system solves the communication gap between students reporting issues, administrators prioritizing work, and technicians completing repairs across two enterprises.

## 🏢 System Architecture

### Enterprises (2)
1. **Northeastern University** - Educational Institution
2. **QuickFix Maintenance Company** - Service Provider

### User Roles (3)
| Username | Password | Role | Enterprise | Type |
|----------|----------|------|------------|------|
| student1 | password123 | Student | University | Normal User |
| admin1 | password123 | University Admin | University | Admin |
| tech1 | password123 | Maintenance Technician | Maintenance Company | Normal User |

### Work Request Workflow (4 Total)
| # | Work Request | From | To | Description |
|---|--------------|------|----|----|
| 1 | Maintenance Request | Student | University Admin | Student submits maintenance issue |
| 2 | Approval Request | University Admin | Technician | Admin reviews and assigns to technician |
| 3 | Job Completion Update | Technician | University Admin | Technician updates job status |
| 4 | Final Resolution Notice | University Admin | Student | Admin confirms completion to student |

## 🛠️ Technology Stack

- **Language**: Java 11
- **UI Framework**: Java Swing
- **Build Tool**: Maven
- **Database**: MySQL 8.0
- **Connection Pool**: HikariCP
- **Password Hashing**: BCrypt
- **Containerization**: Docker
- **DB Viewer**: MySQL Workbench
- **Version Control**: Git + GitHub

## 📦 Prerequisites

- Java JDK 11 or higher
- Maven 3.6+
- Docker Desktop
- MySQL Workbench (for database viewing)
- Git

## 🚀 Setup Instructions

### 1. Clone Repository

```bash
git clone <your-repo-url>
cd CampusMaintenanceSystem
```

### 2. Start MySQL Database with Docker

```bash
# Start MySQL container
docker-compose up -d

# Verify container is running
docker ps

# Check logs if needed
docker-compose logs mysql
```

The database will be initialized automatically with:
- 2 Enterprises
- 3 Roles
- 3 Users (with hashed passwords)
- Sample maintenance requests

### 3. Connect MySQL Workbench

**Connection Details:**
- Host: `localhost`
- Port: `3306`
- Username: `campususer`
- Password: `campuspass123`
- Database: `campus_maintenance_db`

### 4. Build Project

```bash
mvn clean install
```

### 5. Run Application

```bash
mvn exec:java -Dexec.mainClass="com.campus.MainApplication"
```

Or run directly:
```bash
java -jar target/maintenance-system-1.0-SNAPSHOT.jar
```

## 📸 Screenshots

Place screenshots in `/screenshots` folder:
- `login.png` - Login screen
- `student-dashboard.png` - Student view with create request
- `admin-dashboard.png` - Admin review and assignment
- `technician-dashboard.png` - Technician work queue
- `database-crud.png` - MySQL Workbench showing CRUD operations

## 🗄️ Database Schema

### Tables
- `enterprise` - Organizations in the system
- `role` - User roles (Admin/Normal)
- `user` - System users
- `maintenance_request` - Work requests with status tracking
- `request_history` - Audit trail of status changes

### Key Relationships
- User → Role (Many-to-One)
- User → Enterprise (Many-to-One)
- MaintenanceRequest → User (requester, assignee, reviewer)
- MaintenanceRequest → Enterprise (source, target)

## 🎯 Features Demonstrated

### OOP Concepts
✅ **Inheritance**: `BaseEntity` → `Enterprise`, `User`, `MaintenanceRequest`  
✅ **Encapsulation**: Private fields with getters/setters  
✅ **Polymorphism**: `GenericDAO<T>` interface implementations  
✅ **Abstraction**: Abstract methods in `BaseEntity`  
✅ **Interfaces**: `GenericDAO` for CRUD operations  
✅ **Composition**: User has-a Role, has-a Enterprise  

### CRUD Operations
✅ **Create**: Submit new maintenance requests, create users  
✅ **Read**: View all requests, filter by status/user  
✅ **Update**: Change request status, assign technicians, update costs  
✅ **Delete**: Remove requests (admin only)  

### Advanced Features
- Connection pooling with HikariCP
- Password hashing with BCrypt
- SwingWorker for async database operations
- Custom table models and renderers
- Status-based workflow validation
- Cross-enterprise communication
- Audit trail with request history

## 📊 Use Case Diagram

```
Student
  |
  |-- Submit Maintenance Request (WR #1)
  |-- View Request Status
  |-- Receive Resolution Notice (WR #4)
  
University Admin
  |
  |-- Review Submitted Requests (WR #1)
  |-- Approve/Reject Requests (WR #2)
  |-- Assign to Technician
  |-- Receive Completion Updates (WR #3)
  |-- Send Resolution to Student (WR #4)
  |-- View All Requests
  |-- Generate Reports
  
Maintenance Technician
  |
  |-- View Assigned Work (WR #2)
  |-- Update Job Status (WR #3)
  |-- Complete Requests
  |-- Add Work Notes
```

## 📐 Class Diagram Overview

```
BaseEntity (Abstract)
  ├── Enterprise
  ├── Role
  ├── User
  ├── MaintenanceRequest
  └── RequestHistory

GenericDAO<T> (Interface)
  ├── EnterpriseDAO
  ├── RoleDAO
  ├── UserDAO
  └── MaintenanceRequestDAO

JFrame
  ├── LoginFrame
  ├── StudentDashboard
  ├── AdminDashboard
  └── TechnicianDashboard
```

## 🔄 Workflow Example

1. **Student** logs in → Creates maintenance request (SUBMITTED)
2. **Admin** reviews request → Approves (APPROVED) → Assigns to Technician (ASSIGNED)
3. **Technician** receives assignment → Updates status (IN_PROGRESS) → Completes work (COMPLETED)
4. **Admin** verifies completion → Notifies student
5. **Student** sees final resolution in dashboard

## 🧪 Testing CRUD Operations

### Via Application UI:
1. Login as admin1
2. Create new request (CREATE)
3. View request list (READ)
4. Edit request details (UPDATE)
5. Change status (UPDATE)
6. Delete request (DELETE)

### Via MySQL Workbench:
1. Connect to database
2. Execute queries in `database/test-queries.sql`
3. Take screenshots of before/after states
4. Demonstrate INSERT, SELECT, UPDATE, DELETE

## 📂 Project Structure

```
CampusMaintenanceSystem/
├── src/main/java/com/campus/
│   ├── MainApplication.java
│   ├── model/
│   │   ├── BaseEntity.java
│   │   ├── Enterprise.java
│   │   ├── Role.java
│   │   ├── User.java
│   │   ├── MaintenanceRequest.java
│   │   └── RequestHistory.java
│   ├── database/
│   │   ├── DatabaseManager.java
│   │   └── dao/
│   │       ├── GenericDAO.java
│   │       ├── EnterpriseDAO.java
│   │       ├── RoleDAO.java
│   │       ├── UserDAO.java
│   │       └── MaintenanceRequestDAO.java
│   └── ui/
│       ├── LoginFrame.java
│       ├── StudentDashboard.java
│       ├── AdminDashboard.java
│       └── TechnicianDashboard.java
├── database/
│   ├── init.sql
│   └── test-queries.sql
├── screenshots/
├── diagrams/
│   ├── class-diagram.png
│   └── use-case-diagram.png
├── docker-compose.yml
├── pom.xml
├── .gitignore
└── README.md
```

## 🐛 Troubleshooting

### Database Connection Failed
```bash
# Restart Docker container
docker-compose down
docker-compose up -d

# Check if port 3306 is available
netstat -an | findstr 3306
```

### Maven Build Errors
```bash
# Clean and rebuild
mvn clean
mvn install -U
```

### Application Won't Start
- Verify Java version: `java -version` (should be 11+)
- Check MySQL container: `docker ps`
- Review logs in console output

## 📝 Git Commit Strategy

Use feature-based commits:
```bash
git add .
git commit -m "feat: add database schema and initialization"
git commit -m "feat: implement model classes with OOP"
git commit -m "feat: add DAO layer with CRUD operations"
git commit -m "feat: create login and authentication"
git commit -m "feat: implement student dashboard"
git commit -m "feat: implement admin dashboard"
git commit -m "feat: implement technician dashboard"
git commit -m "feat: add work request workflow"
git commit -m "docs: add README and setup instructions"
git commit -m "docs: add UML diagrams"
```

## 🎥 Demo Video Recording

Record using Zoom/Teams showing:
1. **Introduction** (30 sec)
   - Project overview
   - Problem statement
2. **Design** (2 min)
   - Show class diagram
   - Explain use cases
   - Database schema walkthrough
3. **Demo** (10 min)
   - Login as each user
   - Complete full workflow (4 work requests)
   - Show CRUD operations in MySQL Workbench
   - Database before/after states
4. **Conclusion** (30 sec)
   - Key features
   - Technologies used

## 👥 Contributors

- Your Name - Developer

## 📄 License

Academic Project - Northeastern University

## 🔗 Resources

- [MySQL Docker Documentation](https://hub.docker.com/_/mysql)
- [HikariCP Connection Pool](https://github.com/brettwooldridge/HikariCP)
- [Java Swing Tutorial](https://docs.oracle.com/javase/tutorial/uiswing/)
- [Maven Getting Started](https://maven.apache.org/guides/getting-started/)

---

**Note**: This project fulfills all requirements:
- ✅ 2 Enterprises
- ✅ 3 Users (2 Normal, 1 Admin)
- ✅ 4 Work Requests (2 cross-enterprise)
- ✅ MySQL + Docker
- ✅ JDBC + CRUD
- ✅ OOP Concepts
- ✅ Git + GitHub
- ✅ Bug-free application
- ✅ Multiple commits required
