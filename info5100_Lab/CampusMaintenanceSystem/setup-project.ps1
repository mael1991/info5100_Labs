# Create placeholder directories for screenshots and diagrams
New-Item -ItemType Directory -Force -Path "screenshots"
New-Item -ItemType Directory -Force -Path "diagrams"

Write-Host "✅ Project structure created successfully!" -ForegroundColor Green
Write-Host ""
Write-Host "📁 Directory structure:" -ForegroundColor Cyan
Write-Host "   - src/main/java/com/campus/ (source code)"
Write-Host "   - database/ (SQL scripts)"
Write-Host "   - screenshots/ (application screenshots)"
Write-Host "   - diagrams/ (UML diagrams)"
Write-Host ""
Write-Host "🚀 Next steps:" -ForegroundColor Yellow
Write-Host "   1. docker-compose up -d"
Write-Host "   2. mvn clean package"
Write-Host "   3. java -jar target/maintenance-system-1.0-SNAPSHOT.jar"
Write-Host ""
Write-Host "👤 Login credentials:" -ForegroundColor Magenta
Write-Host "   Student:     student1 / password123"
Write-Host "   Admin:       admin1 / password123"
Write-Host "   Technician:  tech1 / password123"
