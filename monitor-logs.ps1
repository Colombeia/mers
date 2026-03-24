# Script para monitorear logs de la app Android
# Script para monitorear logs
$adbPath = "C:\Users\daxul\AppData\Local\Android\Sdk\platform-tools\adb.exe"

Write-Host "Monitoreando logs de Xerkka Mobile..." -ForegroundColor Cyan
Write-Host "Presiona Ctrl+C para detener" -ForegroundColor Yellow
Write-Host ""

& $adbPath logcat -v time -s ReactNativeJS:V
