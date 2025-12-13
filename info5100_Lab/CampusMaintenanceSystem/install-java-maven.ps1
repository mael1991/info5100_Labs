# Installation script for Java and Maven
# Right-click PowerShell -> Run as Administrator, then run this script

Write-Host "Installing Java 11 and Maven..." -ForegroundColor Cyan

# Install Java 11 and Maven
choco install openjdk11 maven -y

Write-Host "`nRefreshing environment variables..." -ForegroundColor Cyan
$env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")

Write-Host "`nVerifying installations..." -ForegroundColor Cyan
Write-Host "Java version:" -ForegroundColor Yellow
java -version

Write-Host "`nMaven version:" -ForegroundColor Yellow
mvn -version

Write-Host "`nInstallation complete!" -ForegroundColor Green
Write-Host "You can now run: mvn clean package" -ForegroundColor Cyan
