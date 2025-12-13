# UML Class Diagram - Campus Maintenance Request System

## Create this diagram using draw.io, Lucidchart, or PlantUML

```plantuml
@startuml

' Base Entity (Abstract Class)
abstract class BaseEntity {
    # id: int
    # createdAt: LocalDateTime
    # updatedAt: LocalDateTime
    + getId(): int
    + setId(int): void
    + {abstract} toString(): String
    + {abstract} equals(Object): boolean
    + {abstract} hashCode(): int
}

' Enterprise Class
class Enterprise {
    - name: String
    - type: String
    - address: String
    - phone: String
    - email: String
    + Enterprise()
    + Enterprise(id, name, ...)
    + getName(): String
    + setName(String): void
    + getType(): String
    + toString(): String
}

' Role Class
class Role {
    - roleName: String
    - roleType: RoleType
    - description: String
    + Role()
    + getRoleName(): String
    + isAdmin(): boolean
    + toString(): String
}

' Role Type Enum
enum RoleType {
    ADMIN
    NORMAL
}

' User Class
class User {
    - username: String
    - password: String
    - fullName: String
    - email: String
    - phone: String
    - role: Role
    - enterprise: Enterprise
    - isActive: boolean
    + User()
    + authenticate(): boolean
    + isAdmin(): boolean
    + toString(): String
}

' Maintenance Request Class
class MaintenanceRequest {
    - title: String
    - description: String
    - location: String
    - priority: Priority
    - status: Status
    - category: String
    - requester: User
    - assignedTo: User
    - reviewedBy: User
    - sourceEnterprise: Enterprise
    - targetEnterprise: Enterprise
    - estimatedCost: BigDecimal
    - actualCost: BigDecimal
    + canBeApproved(): boolean
    + canBeAssigned(): boolean
    + canBeCompleted(): boolean
    + toString(): String
}

' Enums
enum Priority {
    LOW
    MEDIUM
    HIGH
    URGENT
}

enum Status {
    SUBMITTED
    UNDER_REVIEW
    APPROVED
    ASSIGNED
    IN_PROGRESS
    COMPLETED
    REJECTED
}

' Request History
class RequestHistory {
    - requestId: int
    - changedBy: User
    - oldStatus: String
    - newStatus: String
    - comment: String
    - changeDate: LocalDateTime
}

' Generic DAO Interface
interface GenericDAO<T> {
    + create(T): int
    + read(int): T
    + update(T): boolean
    + delete(int): boolean
    + getAll(): List<T>
}

' DAO Implementations
class EnterpriseDAO {
    - dbManager: DatabaseManager
    + findByName(String): Enterprise
}

class RoleDAO {
    - dbManager: DatabaseManager
    + findByName(String): Role
}

class UserDAO {
    - dbManager: DatabaseManager
    + authenticate(String, String): User
    + findByUsername(String): User
    + getUsersByRole(String): List<User>
}

class MaintenanceRequestDAO {
    - dbManager: DatabaseManager
    + getRequestsByRequester(int): List<MaintenanceRequest>
    + getRequestsByAssignee(int): List<MaintenanceRequest>
    + getPendingRequests(): List<MaintenanceRequest>
}

' Database Manager
class DatabaseManager <<Singleton>> {
    - {static} instance: DatabaseManager
    - dataSource: HikariDataSource
    - DatabaseManager()
    + {static} getInstance(): DatabaseManager
    + getConnection(): Connection
    + testConnection(): boolean
}

' UI Classes
class LoginFrame {
    - usernameField: JTextField
    - passwordField: JPasswordField
    - userDAO: UserDAO
    + performLogin(): void
    + openDashboard(User): void
}

class StudentDashboard {
    - currentUser: User
    - requestDAO: MaintenanceRequestDAO
    - requestTable: JTable
    + createNewRequest(): void
    + loadRequests(): void
    + viewRequestDetails(): void
}

class AdminDashboard {
    - currentUser: User
    - requestDAO: MaintenanceRequestDAO
    - userDAO: UserDAO
    + reviewRequest(): void
    + approveAndAssign(): void
    + rejectRequest(): void
}

class TechnicianDashboard {
    - currentUser: User
    - requestDAO: MaintenanceRequestDAO
    + startWork(): void
    + completeJob(): void
    + viewRequestDetails(): void
}

' Relationships - Inheritance
BaseEntity <|-- Enterprise
BaseEntity <|-- Role
BaseEntity <|-- User
BaseEntity <|-- MaintenanceRequest
BaseEntity <|-- RequestHistory

' Relationships - Composition
User *-- Role : has
User *-- Enterprise : belongs to
MaintenanceRequest *-- User : requester
MaintenanceRequest *-- User : assignedTo
MaintenanceRequest *-- User : reviewedBy
MaintenanceRequest *-- Enterprise : source
MaintenanceRequest *-- Enterprise : target
MaintenanceRequest *-- Priority
MaintenanceRequest *-- Status
Role *-- RoleType

' Relationships - Interface Implementation
GenericDAO <|.. EnterpriseDAO
GenericDAO <|.. RoleDAO
GenericDAO <|.. UserDAO
GenericDAO <|.. MaintenanceRequestDAO

' Relationships - Dependencies
EnterpriseDAO ..> DatabaseManager : uses
RoleDAO ..> DatabaseManager : uses
UserDAO ..> DatabaseManager : uses
MaintenanceRequestDAO ..> DatabaseManager : uses

LoginFrame ..> UserDAO : uses
StudentDashboard ..> MaintenanceRequestDAO : uses
AdminDashboard ..> MaintenanceRequestDAO : uses
AdminDashboard ..> UserDAO : uses
TechnicianDashboard ..> MaintenanceRequestDAO : uses

@enduml
```

## Key OOP Concepts Demonstrated:

### 1. Inheritance
- `BaseEntity` is an abstract parent class
- `Enterprise`, `Role`, `User`, `MaintenanceRequest`, `RequestHistory` all extend `BaseEntity`
- Common properties (id, timestamps) inherited from parent

### 2. Encapsulation
- All fields are private
- Public getters/setters control access
- Business logic methods encapsulated in classes

### 3. Abstraction
- `BaseEntity` has abstract methods (toString, equals, hashCode)
- `GenericDAO<T>` interface defines CRUD contract
- Hides implementation details

### 4. Polymorphism
- `GenericDAO<T>` implemented by multiple DAO classes
- Each DAO provides its own implementation
- Same interface, different behaviors

### 5. Composition
- User "has-a" Role
- User "belongs-to" Enterprise
- MaintenanceRequest "has-a" requester, assignedTo, reviewedBy (all Users)

### 6. Interface
- `GenericDAO<T>` defines standard CRUD operations
- All DAOs implement this interface

### 7. Singleton Pattern
- `DatabaseManager` uses Singleton pattern
- Only one instance manages all database connections

## To Create the Actual Diagram:

1. Go to https://www.draw.io/ or https://www.plantuml.com/
2. Copy the PlantUML code above
3. Generate the diagram
4. Export as PNG
5. Save to `/diagrams/class-diagram.png`
