# How to Generate UML Diagrams

I've created PlantUML files for both required diagrams:
- `ClassDiagram.puml` - Shows the class structure with inheritance, composition, and interfaces
- `UseCaseDiagram.puml` - Shows the 4 work request workflows and all actors

## Option 1: Online Generator (Easiest - Recommended)

1. Go to http://www.plantuml.com/plantuml/uml/
2. Open `ClassDiagram.puml` in Notepad
3. Copy all the text
4. Paste it into the PlantUML web editor
5. Click "Submit" or it will auto-generate
6. Right-click the diagram and save as PNG
7. Repeat for `UseCaseDiagram.puml`

## Option 2: VS Code Extension

1. Install "PlantUML" extension in VS Code
2. Open `ClassDiagram.puml`
3. Press `Alt+D` to preview
4. Right-click and export as PNG
5. Repeat for `UseCaseDiagram.puml`

## Option 3: Command Line (If you have Java)

```powershell
# Download PlantUML jar
Invoke-WebRequest -Uri "https://github.com/plantuml/plantuml/releases/download/v1.2023.13/plantuml-1.2023.13.jar" -OutFile "plantuml.jar"

# Generate Class Diagram
java -jar plantuml.jar ClassDiagram.puml

# Generate Use Case Diagram
java -jar plantuml.jar UseCaseDiagram.puml
```

## What's Included

### Class Diagram Shows:
- **Inheritance**: BaseEntity as abstract parent class
- **Composition**: User has-a Role, has-a Enterprise
- **Interfaces**: GenericDAO interface with implementations
- **Polymorphism**: DAO classes implementing common interface
- **Design Patterns**: Singleton (DatabaseManager)
- All model classes, DAO classes, and UI classes

### Use Case Diagram Shows:
- **4 Work Requests** clearly marked:
  - WR#1: Student creates request
  - WR#2: Admin reviews and assigns
  - WR#3: Technician completes work
  - WR#4: Admin views completed work
- All 3 actors (Student, Admin, Technician)
- Include/Extend relationships
- Database interactions

## For Your Presentation

1. Generate both diagrams as PNG images
2. Save them in the `/screenshots` folder
3. Include them in your PowerPoint/PDF presentation
4. Explain the OOP concepts visible in the Class Diagram
5. Walk through the workflow shown in the Use Case Diagram

The diagrams are complete and ready to generate! 🎉
