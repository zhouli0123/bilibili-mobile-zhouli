# 姓名：周丽 | 学号：24001010532
# 时间：2026-12-11 | 大模型：GLM-5.3-Flash
# zl_start_backend.ps1 - 通过 Windows 计划任务独立启动后端（关终端后 node 仍在跑）
$ErrorActionPreference = 'SilentlyContinue'

$backendDir = Join-Path $PSScriptRoot 'bilibili-llm\backend'
$taskName = 'zhouliBilibiliBackend'

# 若已在跑则跳过
$conn = Get-NetTCPConnection -LocalPort 8532 -State Listen
if ($conn) {
    Write-Host "[INFO] Port 8532 already in use (PID $($conn[0].OwningProcess))."
    exit 0
}

# 清理旧任务
Unregister-ScheduledTask -TaskName $taskName -Confirm:$false

# 注册并立即启动
$action  = New-ScheduledTaskAction -Execute 'node.exe' -Argument 'server.js' -WorkingDirectory $backendDir
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddSeconds(2)
Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -RunLevel Highest -Force | Out-Null
Start-ScheduledTask -TaskName $taskName

# 等待端口就绪（最多 20 秒，给 MySQL 初始化留时间）
for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Seconds 1
    $conn = Get-NetTCPConnection -LocalPort 8532 -State Listen
    if ($conn) {
        Write-Host "[OK] Backend started on port 8532, PID $($conn[0].OwningProcess). Waited $($i+1)s."
        exit 0
    }
}
# 检查是否有 node 进程在跑但端口没起来
$node = Get-Process -Name node -ErrorAction SilentlyContinue
if ($node) {
    Write-Host "[WARN] node process exists (PID $($node[0].Id)) but port 8532 not listening. Check .env config."
} else {
    Write-Host "[FAIL] Port 8532 not listening after 20s, and no node process running."
}
exit 1
