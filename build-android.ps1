# Script para compilar la app Android con Java 17
# Uso: .\build-android.ps1

Write-Host "🔧 Configurando Java 17..." -ForegroundColor Cyan
& "$PSScriptRoot\set-java17.ps1"

Write-Host "`n🏗️  Compilando app Android..." -ForegroundColor Cyan
npx expo run:android
