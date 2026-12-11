# 姓名：周丽 | 学号：24001010532
# 时间：2026-12-11 | 大模型：GLM-5.3-Flash
# zl_stop_backend.ps1 - 停止后端 + 删除计划任务
$ErrorActionPreference = 'SilentlyContinue'

$conn = Get-NetTCPConnection -LocalPort 8532 -State Listen
if ($conn) {
    Write-Host "Killing node PID $($conn[0].OwningProcess)..."
    Stop-Process -Id $conn[0].OwningProcess -Force
}
Unregister-ScheduledTask -TaskName 'zhouliBilibiliBackend' -Confirm:$false
Write-Host "[DONE] Backend stopped, port 8532 released."
