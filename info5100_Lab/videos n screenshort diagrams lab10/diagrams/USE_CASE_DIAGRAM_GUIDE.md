# Use Case Diagram - Campus Maintenance Request System

## Create this diagram using draw.io or Lucidchart

```plantuml
@startuml

left to right direction
skinparam packageStyle rectangle

actor Student as S
actor "University Admin" as A
actor "Maintenance Technician" as T

rectangle "Campus Maintenance System" {
  
  package "University Enterprise" {
    usecase UC1 as "Submit Maintenance Request
    --
    (Work Request #1)"
    usecase UC2 as "View Request Status"
    usecase UC3 as "View Request History"
    
    usecase UC4 as "Review Submitted Requests
    --
    (Work Request #2)"
    usecase UC5 as "Approve Request"
    usecase UC6 as "Reject Request"
    usecase UC7 as "Assign to Technician
    --
    (Work Request #2)"
    usecase UC8 as "View All Requests"
    usecase UC9 as "Send Resolution Notice
    --
    (Work Request #4)"
    usecase UC10 as "Manage Users"
  }
  
  package "Maintenance Company Enterprise" {
    usecase UC11 as "View Assigned Work"
    usecase UC12 as "Start Work"
    usecase UC13 as "Update Work Status
    --
    (Work Request #3)"
    usecase UC14 as "Complete Job
    --
    (Work Request #3)"
    usecase UC15 as "Add Work Notes"
  }
  
  package "System" {
    usecase UC16 as "Login"
    usecase UC17 as "Logout"
    usecase UC18 as "Authenticate User"
  }
}

' Student use cases
S --> UC1
S --> UC2
S --> UC3
S --> UC16
S --> UC17

' Admin use cases
A --> UC4
A --> UC5
A --> UC6
A --> UC7
A --> UC8
A --> UC9
A --> UC10
A --> UC16
A --> UC17

' Technician use cases
T --> UC11
T --> UC12
T --> UC13
T --> UC14
T --> UC15
T --> UC16
T --> UC17

' Include relationships
UC1 ..> UC18 : <<include>>
UC16 ..> UC18 : <<include>>

' Extend relationships
UC5 ..> UC7 : <<extend>>
UC14 ..> UC13 : <<extend>>

' Dependencies
UC7 ..> UC5 : <<depends>>
UC9 ..> UC14 : <<depends>>

note right of UC1
  Student submits a maintenance
  issue (e.g., broken light)
  to University Admin
end note

note right of UC7
  Admin assigns approved
  request to technician from
  Maintenance Company
end note

note right of UC14
  Technician completes job and
  notifies Admin with work notes
  and actual cost
end note

note right of UC9
  Admin verifies completion and
  sends final resolution to Student
end note

@enduml
```

## Main Use Cases by Actor:

### Student (Normal User - University Enterprise)
1. **Submit Maintenance Request** (WR #1)
   - Precondition: User is logged in as Student
   - Flow: Enter title, location, category, priority, description
   - Postcondition: Request created with SUBMITTED status
   
2. **View Request Status**
   - See all submitted requests
   - View current status
   - See assigned technician (if assigned)
   
3. **View Request History**
   - See timeline of status changes
   - View resolution notes
   - Check completion status

### University Admin (Admin User - University Enterprise)
4. **Review Submitted Requests** (WR #2)
   - View all pending requests
   - Filter by priority/category
   - Mark as UNDER_REVIEW
   
5. **Approve Request**
   - Change status to APPROVED
   - Add review notes
   - Set estimated cost
   
6. **Reject Request**
   - Change status to REJECTED
   - Provide rejection reason
   
7. **Assign to Technician** (WR #2)
   - Select available technician
   - Set estimated cost
   - Add assignment notes
   - Cross-enterprise communication
   
8. **View All Requests**
   - Dashboard with statistics
   - Filter by status/date/priority
   - Generate reports
   
9. **Send Resolution Notice** (WR #4)
   - Verify technician completion
   - Confirm final cost
   - Notify student of resolution
   
10. **Manage Users**
    - CRUD operations on users
    - Assign roles
    - Manage enterprises

### Maintenance Technician (Normal User - Maintenance Company Enterprise)
11. **View Assigned Work**
    - See all assigned requests
    - Filter by priority
    - View work queue
    
12. **Start Work**
    - Change status to IN_PROGRESS
    - Begin job tracking
    
13. **Update Work Status** (WR #3)
    - Add progress notes
    - Update estimated completion
    
14. **Complete Job** (WR #3)
    - Change status to COMPLETED
    - Enter actual cost
    - Add detailed work notes
    - Notify Admin
    
15. **Add Work Notes**
    - Document work performed
    - List parts replaced
    - Note any issues

## System Use Cases (All Users)
16. **Login**
    - Enter username/password
    - Authenticate against database
    
17. **Logout**
    - End session
    - Return to login screen
    
18. **Authenticate User**
    - Verify credentials with BCrypt
    - Load user role and enterprise
    - Open appropriate dashboard

## 4 Work Request Flow:

```
┌─────────────────────────────────────────────────────────────┐
│                    WORK REQUEST FLOW                        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  WR #1: Student ──────────────────────> University Admin   │
│         "Maintenance Request"           (SUBMITTED)         │
│                                                             │
│  WR #2: University Admin ─────────────> Technician         │
│         "Approval Request"              (ASSIGNED)          │
│         (Cross-Enterprise)                                  │
│                                                             │
│  WR #3: Technician ───────────────────> University Admin   │
│         "Job Completion Update"         (COMPLETED)         │
│                                                             │
│  WR #4: University Admin ─────────────> Student            │
│         "Final Resolution Notice"       (COMPLETED)         │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

## To Create the Actual Diagram:

1. Go to https://www.draw.io/
2. Select "UML" → "Use Case Diagram"
3. Add 3 actors (stick figures): Student, Admin, Technician
4. Add use cases (ovals) as listed above
5. Draw arrows from actors to use cases
6. Add system boundary box
7. Label cross-enterprise communications
8. Export as PNG
9. Save to `/diagrams/use-case-diagram.png`

## Alternative: Use PlantUML

1. Go to https://www.plantuml.com/plantuml/
2. Copy the PlantUML code above
3. Generate diagram
4. Download PNG
5. Save to `/diagrams/use-case-diagram.png`
