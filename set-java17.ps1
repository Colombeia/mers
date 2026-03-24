# Script para configurar Java 17 y Android para React Native
# Ejecuta este script antes de compilar: .\set-java17.ps1

$javaHome = "C:\Program Files\Eclipse Adoptium\jdk-17.0.18.8-hotspot"
$androidHome = "C:\Users\daxul\AppData\Local\Android\Sdk"

if (Test-Path $javaHome) {
    $env:JAVA_HOME = $javaHome
    $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
    Write-Host "✅ Java 17 configurado correctamente" -ForegroundColor Green
    Write-Host "JAVA_HOME: $env:JAVA_HOME" -ForegroundColor Cyan
    java --version
} else {
    Write-Host "❌ Error: Java 17 no encontrado en $javaHome" -ForegroundColor Red
    Write-Host "Instala Java 17 con: winget install EclipseAdoptium.Temurin.17.JDK" -ForegroundColor Yellow
}

if (Test-Path $androidHome) {
    $env:ANDROID_HOME = $androidHome
    $env:PATH = "$env:ANDROID_HOME\platform-tools;$env:PATH"
    Write-Host "✅ Android SDK configurado correctamente" -ForegroundColor Green
    Write-Host "ANDROID_HOME: $env:ANDROID_HOME" -ForegroundColor Cyan
} else {
    Write-Host "❌ Error: Android SDK no encontrado en $androidHome" -ForegroundColor Red
}
