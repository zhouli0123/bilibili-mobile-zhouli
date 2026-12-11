# 姓名：周丽 | 学号：24001010532
# 时间：2026-12-11 | 大模型：GLM-5.3-Flash
# zl_start_backend.ps1 - 通过 WMI 启动 node，完全脱离父进程
# 优点：不需要管理员权限、不需要计划任务、关终端后 node 继续跑
$ErrorActionPreference = 'SilentlyContinue'

$backendDir = Join-Path $PSScriptRoot 'bilibili-llm\backend'

# 若已在跑则跳过
$conn = Get-NetTCPConnection -LocalPort 8532 -State Listen
if ($conn) {
    Write-Host "[INFO] Port 8532 already in use (PID $($conn[0].OwningProcess))."
    exit 0
}

# 用 WMI Win32_Process.Create 启动 node，完全脱离当前 PowerShell
$result = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{
    CommandLine = 'node.exe server.js'
    CurrentDirectory = $backendDir
}

if ($result.ReturnValue -ne 0) {
    Write-Host "[FAIL] WMI Create failed, ReturnCode=$($result.ReturnValue)"
    exit 1
}
Write-Host "WMI started node, PID=$($result.ProcessId)"

# 等待端口就绪（最多 15 秒）
for ($i = 0; $i -lt 15; $i++) {
    Start-Sleep -Seconds 1
    $conn = Get-NetTCPConnection -LocalPort 8532 -State Listen
    if ($conn) {
        Write-Host "[OK] Backend on port 8532, PID $($conn[0].OwningProcess). Waited $($i+1)s."
        exit 0
    }
}
Write-Host "[FAIL] Port 8532 not listening after 15s."
exit 1
