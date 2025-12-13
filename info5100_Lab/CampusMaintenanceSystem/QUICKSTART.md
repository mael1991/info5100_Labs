# 🎯 Quick Start Guide - Campus Maintenance Request System

## ⚡ Get Running in 5 Minutes

### Prerequisites Check
```powershell
# Check Java (need 11+)
java -version

# Check Maven
mvn -version

# Check Docker
docker --version
```

### 1️⃣ Start Database (1 minute)
```powershell
cd C:\CampusMaintenanceSystem
docker-compose up -d
```

Wait 30 seconds for MySQL to initialize.

### 2️⃣ Build Project (2 minutes)
```powershell
mvn clean package
```

### 3️⃣ Run Application (30 seconds)
```powershell
java -jar target/maintenance-system-1.0-SNAPSHOT.jar
```

### 4️⃣ Login & Test (1 minute)
**Username**: `student1`  
**Password**: `password123`

## 🎬 The 4 Work Request Flow

### Complete Workflow Demo (5 minutes)

#### WR #1: Student → Admin (Maintenance Request)
1. Login as **student1** / password123
2. Click "Create New Maintenance Request"
3. Enter:
   - Title: "Broken Ceiling Light"
   - Location: "Curry Student Center, Room 301"
   - Category: "Electrical"
   - Priority: "High"
   - Description: "Light is flickering"
4. Click "Submit Request"
5. **Logout**

#### WR #2: Admin → Technician (Approval & Assignment)
1. Login as **admin1** / password123
2. See pending request in dashboard
3. Click "Approve & Assign to Technician"
4. Select: tech1
5. Estimated Cost: 150.00
6. Click "Approve & Assign"
7. **Logout**

#### WR #3: Technician → Admin (Job Completion)
1. Login as **tech1** / password123
2. See assigned work
3. Click "Start Work"
4. Click "Complete Job"
5. Actual Cost: 145.00
6. Notes: "Replaced light fixture. Working properly."
7. Click "Complete Job"
8. **Logout**

#### WR #4: Admin → Student (Final Resolution)
1. Login as **student1** / password123
2. View your requests
3. See status: "Completed"
4. Click "View Details" to see resolution

## 🗄️ MySQL Workbench - CRUD Demo

### Connect
- Host: `localhost:3306`
- User: `campususer`
- Pass: `campuspass123`
- DB: `campus_maintenance_db`

### Quick CRUD Test
```sql
-- CREATE
INSERT INTO maintenance_request 
(title, description, location, priority, status, category, requester_id, source_enterprise_id, target_enterprise_id)
VALUES ('Test', 'Test CRUD', 'Test Location', 'MEDIUM', 'SUBMITTED', 'Other', 1, 1, 2);

-- READ
SELECT * FROM maintenance_request;

-- UPDATE
UPDATE maintenance_request SET status = 'COMPLETED' WHERE request_id = 1;

-- DELETE
DELETE FROM maintenance_request WHERE request_id = 5;
```

## 📸 Screenshot Checklist

Take these screenshots:

### Application UI (8 screenshots)
- [ ] `login.png` - Login screen
- [ ] `student-dashboard.png` - Student view
- [ ] `student-create-request.png` - Create form
- [ ] `admin-dashboard.png` - Admin view
- [ ] `admin-assign.png` - Assignment dialog
- [ ] `tech-dashboard.png` - Technician view
- [ ] `tech-complete.png` - Completion dialog
- [ ] `student-completed.png` - Final resolution

### Database CRUD (4 screenshots)
- [ ] `db-create.png` - INSERT operation
- [ ] `db-read.png` - SELECT operation
- [ ] `db-update.png` - UPDATE operation
- [ ] `db-delete.png` - DELETE operation

## 📐 Create Diagrams

### Class Diagram
1. Go to https://www.plantuml.com/
2. Use code from `/diagrams/CLASS_DIAGRAM_GUIDE.md`
3. Download PNG
4. Save as `/diagrams/class-diagram.png`

### Use Case Diagram
1. Go to https://www.draw.io/
2. Follow guide in `/diagrams/USE_CASE_DIAGRAM_GUIDE.md`
3. Export PNG
4. Save as `/diagrams/use-case-diagram.png`

## 🎥 Record Your Demo

### Setup
1. Open Zoom or Microsoft Teams
2. Start recording
3. Share your screen

### Script (12 minutes total)

**Intro (1 min)**
- "Hi, I'm [Name]"
- "This is the Campus Maintenance Request System"
- "It connects 2 enterprises with 4 work requests"

**Design (2 min)**
- Show class diagram
- Explain use cases
- Quick database schema overview

**Live Demo (8 min)**
- Execute complete 4 work request workflow
- Show all 3 user dashboards
- Demonstrate CRUD in MySQL Workbench

**Conclusion (1 min)**
- Recap key features
- Mention technologies used
- Thank you

### Upload
1. Save recording
2. Upload to OneDrive/Google Drive
3. Get shareable link
4. Add link to README.md

## 🔄 Git Commit Strategy

```powershell
git init
git add .gitignore README.md
git commit -m "chore: initialize project"

git add docker-compose.yml database/
git commit -m "feat: add MySQL Docker setup with schema"

git add src/main/java/com/campus/model/
git commit -m "feat: implement model classes with OOP"

git add src/main/java/com/campus/database/
git commit -m "feat: add database connectivity with HikariCP"

git add src/main/java/com/campus/database/dao/
git commit -m "feat: implement DAO layer with CRUD"

git add src/main/java/com/campus/ui/LoginFrame.java
git commit -m "feat: create login screen"

git add src/main/java/com/campus/ui/StudentDashboard.java
git commit -m "feat: implement student dashboard (WR #1)"

git add src/main/java/com/campus/ui/AdminDashboard.java
git commit -m "feat: implement admin dashboard (WR #2 & #4)"

git add src/main/java/com/campus/ui/TechnicianDashboard.java
git commit -m "feat: implement technician dashboard (WR #3)"

git add pom.xml src/main/java/com/campus/MainApplication.java
git commit -m "feat: add main application and Maven config"

git add screenshots/ diagrams/
git commit -m "docs: add screenshots and diagrams"

git add README.md SETUP.md SUBMISSION_CHECKLIST.md
git commit -m "docs: add comprehensive documentation"
```

## 🐛 Common Issues & Fixes

### Database Won't Start
```powershell
docker-compose down
docker-compose up -d
Start-Sleep -Seconds 30
```

### Port 3306 In Use
```powershell
# Find and kill process
netstat -ano | findstr :3306
taskkill /PID <PID> /F
```

### Maven Build Fails
```powershell
mvn clean
mvn install -U
```

### Can't Connect to DB
Check `DatabaseManager.java` has correct credentials:
- URL: `jdbc:mysql://localhost:3306/campus_maintenance_db`
- User: `campususer`
- Pass: `campuspass123`

## ✅ Final Checklist Before Submission

- [ ] All 8 Git commits done
- [ ] All 12 screenshots taken
- [ ] 2 diagrams created
- [ ] Demo video recorded & uploaded
- [ ] Video link in README.md
- [ ] Application runs without errors
- [ ] Complete 4 work request flow works
- [ ] CRUD operations demonstrated
- [ ] GitHub repository pushed
- [ ] Repository link ready for Canvas

## 📦 What You're Submitting

1. **GitHub Repository Link** containing:
   - Complete source code
   - Docker configuration
   - Database scripts
   - Screenshots folder
   - Diagrams folder
   - Documentation files

2. **Demo Video Link** (in README):
   - 5 min presentation
   - 10-15 min live demo
   - Showing all features

3. **Visible in Repository**:
   - Multiple commits (8+)
   - All screenshots
   - CRUD evidence
   - UML diagrams

## 🎓 Project Stats

- **Language**: Java 11
- **Framework**: Swing
- **Database**: MySQL 8.0
- **Build Tool**: Maven
- **Container**: Docker
- **Lines of Code**: ~3000+
- **Classes**: 20+
- **Interfaces**: 1
- **Enums**: 3
- **Enterprises**: 2
- **Users**: 3
- **Work Requests**: 4

## 🏆 You're Ready!

If you can complete the 4 work request flow without errors, you're ready to submit!

**Questions?** Review:
- `README.md` - Full documentation
- `SETUP.md` - Detailed setup guide
- `SUBMISSION_CHECKLIST.md` - Complete checklist

---

**Good luck!** 🚀
