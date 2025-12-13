# Campus Maintenance Request System - Presentation

## Slide 1: Title Slide
**Title:** Campus Maintenance Request System  
**Subtitle:** Streamlining Campus Facility Management  
**Team/Author:** [Your Name/Team Name]  
**Date:** December 2025

---

## Slide 2: Agenda
- Problem Statement
- System Overview
- Technology Stack
- System Architecture
- User Roles & Workflows
- Key Features
- Database Design
- Live Demo
- Future Enhancements
- Q&A

---

## Slide 3: Problem Statement
**The Challenge:**
- Campus facilities require timely maintenance to ensure student safety and comfort
- Communication gap between students reporting issues and maintenance teams
- Manual tracking of maintenance requests is inefficient
- Lack of accountability and transparency in work completion

**The Solution:**
A centralized system that connects students, administrators, and technicians through a structured workflow

---

## Slide 4: System Overview
**Purpose:**  
Streamline maintenance request management by connecting students, university administrators, and maintenance technicians

**Key Benefits:**
- ✓ Centralized request tracking
- ✓ Clear workflow from submission to completion
- ✓ Real-time status updates
- ✓ Cost tracking and estimation
- ✓ Complete audit trail

---

## Slide 5: Technology Stack
**Frontend:**
- Java Swing (Desktop GUI)
- Custom UI components with modern design

**Backend:**
- Java 11
- MySQL 8.0 Database
- HikariCP Connection Pool

**Security:**
- BCrypt password hashing

**Deployment:**
- Docker for database containerization
- Maven for build management

---

## Slide 6: System Architecture - Two Enterprises
**Enterprise Model:**

1. **Northeastern University** (Educational Institution)
   - Students submit maintenance requests
   - Administrators review and manage requests

2. **QuickFix Maintenance Company** (Service Provider)
   - Technicians receive and complete work orders
   - Cross-enterprise collaboration

**Benefit:** Real-world simulation of inter-organizational workflows

---

## Slide 7: User Roles & Access Control
| Role | Enterprise | Key Responsibilities |
|------|-----------|---------------------|
| **Student** | University | Submit and track maintenance requests |
| **University Admin** | University | Review, approve, and assign requests |
| **Maintenance Technician** | Maintenance Company | Complete assigned work orders |

**Security:** Role-based access control ensures users only see relevant data

---

## Slide 8: The 4-Step Work Request Workflow
**WR #1: Student → Admin**
- Student submits maintenance request
- Status: SUBMITTED

**WR #2: Admin → Technician**
- Admin reviews and assigns to technician
- Status: ASSIGNED

**WR #3: Technician → Admin**
- Technician completes work
- Status: COMPLETED

**WR #4: Admin → Student**
- Student receives completion notification
- Full transparency achieved

---

## Slide 9: Key Features - Student Dashboard
**Capabilities:**
- Create new maintenance requests
- View all submitted requests
- Track request status in real-time
- View completion details and costs

**Request Details Include:**
- Title and description
- Location and category
- Priority level (Low/Medium/High/Critical)
- Status tracking
- Resolution notes

---

## Slide 10: Key Features - Admin Dashboard
**Capabilities:**
- View all pending requests
- Review and approve requests
- Assign work to technicians
- Set estimated costs
- Track all requests across the system

**Statistics Dashboard:**
- Pending requests count
- Approved requests count
- Completed requests count

---

## Slide 11: Key Features - Technician Dashboard
**Capabilities:**
- View assigned work orders
- Start work on requests
- Complete jobs with actual costs
- Add work notes and details
- View completed work history

**Tabs:**
- My Assigned Work
- Completed Work

---

## Slide 12: Database Design
**Core Tables:**
- **user** - User accounts with role-based access
- **role** - System roles (Student, Admin, Technician)
- **enterprise** - University and Maintenance Company
- **maintenance_request** - Work requests with full lifecycle
- **request_history** - Audit trail of all changes

**Key Relationships:**
- Users belong to Enterprises
- Users have Roles
- Requests link Requester, Reviewer, and Assignee
- Complete referential integrity

---

## Slide 13: Security Features
**Password Security:**
- BCrypt hashing (industry standard)
- Salt generation for each password
- Protection against rainbow table attacks

**Database Security:**
- Prepared statements (SQL injection prevention)
- Connection pooling for resource management
- Parameterized queries throughout

**Access Control:**
- Role-based permissions
- Users only access their enterprise data
- Session management

---

## Slide 14: Data Flow Example
**Example: Broken Ceiling Light**

1. **Student (John Doe)** submits:
   - "Broken Ceiling Light in Room 301"
   - Priority: HIGH
   - Category: Electrical

2. **Admin** reviews and assigns:
   - Assigned to: Mike Williams (Technician)
   - Estimated Cost: $150.00

3. **Technician** completes:
   - Actual Cost: $145.00
   - Notes: "Replaced light fixture. Tested and working"

4. **Student** sees completion notification

---

## Slide 15: Database CRUD Operations
**Demonstrated via MySQL Workbench:**

**CREATE:** Add new maintenance requests  
**READ:** View all requests, users, roles  
**UPDATE:** Change request status, assign technicians  
**DELETE:** Remove obsolete requests  

**Advanced Queries:**
- Join operations across tables
- Filtering by status, priority, user
- Date range queries
- Cost calculations

---

## Slide 16: Live Demo - Student Workflow
**Steps:**
1. Login as student1
2. Create new maintenance request
3. Fill in details (title, location, priority, category)
4. Submit request
5. View submitted request in dashboard

**Result:** Request appears in admin's pending queue

---

## Slide 17: Live Demo - Admin Workflow
**Steps:**
1. Login as admin1
2. View pending requests
3. Review request details
4. Approve and assign to technician
5. Set estimated cost
6. Confirm assignment

**Result:** Request appears in technician's assigned work

---

## Slide 18: Live Demo - Technician Workflow
**Steps:**
1. Login as tech1
2. View assigned work
3. Start work on request
4. Complete job
5. Enter actual cost and work notes
6. Submit completion

**Result:** Request marked as completed, visible to student

---

## Slide 19: System Highlights
**Strengths:**
- ✓ Complete end-to-end workflow
- ✓ Multi-enterprise architecture
- ✓ Real-time status tracking
- ✓ Cost estimation and tracking
- ✓ Comprehensive audit trail
- ✓ Professional UI/UX design
- ✓ Secure authentication
- ✓ Docker containerization

---

## Slide 20: Technical Achievements
**Design Patterns:**
- DAO (Data Access Object) pattern
- Singleton pattern for database connection
- MVC-like architecture

**Best Practices:**
- Clean code organization
- Proper exception handling
- Connection pooling
- Resource management
- Parameterized queries

---

## Slide 21: Future Enhancements
**Potential Additions:**
1. Email/SMS notifications
2. Mobile application
3. File attachments (photos of issues)
4. Reporting and analytics dashboard
5. Calendar/scheduling integration
6. Technician location tracking
7. Rating system for completed work
8. Multi-language support
9. API for third-party integrations
10. Advanced search and filtering

---

## Slide 22: Lessons Learned
**Technical Skills:**
- Java Swing GUI development
- Database design and normalization
- SQL and JDBC programming
- Docker containerization
- Maven build management

**Soft Skills:**
- Project planning and execution
- Problem-solving
- Testing and debugging
- Documentation

---

## Slide 23: System Statistics
**Codebase:**
- 10+ Java classes
- 2000+ lines of code
- 5 database tables
- 3 user roles
- 4 work request states

**Features:**
- 3 complete dashboards
- Full CRUD operations
- 6 status transitions
- Complete workflow tracking

---

## Slide 24: Deployment & Setup
**Quick Start:**
1. Clone repository
2. Start MySQL with Docker: `docker-compose up -d`
3. Build project: `mvn clean package`
4. Run application: `java -jar target/maintenance-system-1.0-SNAPSHOT.jar`

**Configuration:**
- Database pre-populated with sample data
- 3 test users ready to use
- Complete documentation provided

---

## Slide 25: Q&A
**Questions?**

**Contact Information:**
[Your Email]
[GitHub Repository]

**Demo Credentials:**
- Student: student1 / password123
- Admin: admin1 / password123
- Technician: tech1 / password123

---

## Slide 26: Thank You
**Thank you for your attention!**

**Project Repository:** [GitHub Link]  
**Documentation:** README.md, QUICKSTART.md, SETUP.md  
**Live Demo Available**

---

# Presentation Notes & Tips

## Slide Timing (20-25 minutes total)
- Introduction: 2 minutes
- Problem & Solution: 3 minutes
- Architecture & Tech Stack: 3 minutes
- User Workflows: 4 minutes
- Live Demo: 8-10 minutes
- Future Work: 2 minutes
- Q&A: 5 minutes

## Demo Tips
1. **Before Presentation:**
   - Ensure Docker is running
   - Test all user logins
   - Have multiple browser windows ready
   - Prepare sample data

2. **During Demo:**
   - Walk through complete workflow
   - Show all three dashboards
   - Demonstrate MySQL Workbench
   - Show database queries

3. **Backup Plan:**
   - Have screenshots ready
   - Record demo video beforehand
   - Prepare static slides with screenshots

## Key Talking Points
- Emphasize the **4-work-request workflow**
- Highlight **enterprise architecture**
- Show **real-time updates**
- Demonstrate **security features**
- Explain **database design choices**

## Visual Suggestions
- Use screenshots from the actual application
- Include the UML diagrams from diagrams/ folder
- Add database schema diagram
- Show workflow diagram with arrows
- Use consistent color scheme matching the app
