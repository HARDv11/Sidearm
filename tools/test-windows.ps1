param([string[]]$Tests = @("TranslateUrlTest","LangTest","ShellTest","MigrateTest","UpdaterTest","RavenTest","DrawTest","MessagesTest","ProvingGroundTest","Next098Test"))
# A Windows stand-in for tests/run.sh: compiles Sidearm.exe with the .NET SDK's Roslyn compiler against .NET Framework 4.x
# (no Mono needed) and runs the shell tests, then the Node tests. Not a release build: no icon, version info or PE stamp.
#   powershell -ExecutionPolicy Bypass -File tools\test-windows.ps1
# Needs: a .NET SDK (any version with Roslyn\bincore\csc.dll) and Node.js. Output goes to build\wintest\.
$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8 # Ukrainian in the test output
$src = Split-Path $PSScriptRoot -Parent
$fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"
$csc = Get-ChildItem "$env:ProgramFiles\dotnet\sdk\*\Roslyn\bincore\csc.dll" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1
if (-not $csc) { "No .NET SDK found (install one from dot.net)"; exit 1 }
$W = Join-Path $src "build\wintest"
if (Test-Path $W) { Remove-Item -Recurse -Force $W }
New-Item -ItemType Directory $W | Out-Null
$refs = "mscorlib.dll","System.dll","System.Core.dll","System.Windows.Forms.dll","System.Drawing.dll","System.Web.Extensions.dll","System.IO.Compression.dll","System.IO.Compression.FileSystem.dll" | ForEach-Object { "-r:$fw\$_" }
# langversion 7.3: Mono's mcs (the release build) doesn't take newer C# than that
$out = & dotnet $csc.FullName -nologo -nostdlib -noconfig -langversion:7.3 -platform:x64 -target:winexe -warn:4 "-out:$W\Sidearm.exe" @refs "-r:$src\lib\Microsoft.Web.WebView2.Core.dll" "-r:$src\lib\Microsoft.Web.WebView2.WinForms.dll" (Get-ChildItem "$src\src\*.cs").FullName
$out | Where-Object { $_ -match "error" }
if ($LASTEXITCODE -ne 0) { "== build FAILED"; exit 1 }
"== build ok"
Copy-Item "$src\lib\*.dll" $W
$failed = 0
Push-Location $W
$env:SIDEARM_UI = "$src\ui"
foreach ($t in $Tests) {
  $o = & dotnet $csc.FullName -nologo -nostdlib -noconfig -langversion:7.3 -platform:x64 "-out:$W\$t.exe" @refs "-r:$W\Sidearm.exe" "$src\tests\shell\$t.cs"
  if ($LASTEXITCODE -ne 0) { $o | Where-Object { $_ -match "error" }; "== $t did not compile"; $failed++; continue }
  if ($t -eq "MigrateTest") {
    $O = "mig\Downloads\Sidearm-0.6.1-share-uk\Sidearm\data"
    New-Item -ItemType Directory -Force "$O\webview\EBWebView\Default\Cache","$O\webview\EBWebView\Default\Network","mig\Downloads\Sidearm-0.7.0-share-uk\Sidearm\data" | Out-Null
    "{}" | Set-Content "$O\settings.json"; "c" | Set-Content "$O\webview\EBWebView\Default\Network\Cookies"; "j" | Set-Content "$O\webview\EBWebView\Default\Cache\x"; "l" | Set-Content "$O\sidearm.log"
  }
  $r = $null
  $r = & ".\$t.exe" 2>&1; $code = $LASTEXITCODE
  if ($code -ne 0) { $failed++ }
  "== $t (exit $code): " + ($r | Select-Object -Last 1)
  $r | Where-Object { $_ -match "^FAIL" } | Select-Object -First 20
}
Pop-Location
# a terminal opened before Node was installed doesn't have it on PATH yet: read PATH fresh
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { "== Node.js not found: install it from nodejs.org"; $failed++ }
else {
  foreach ($f in "query.test.js","money-timer.test.js","pagekey.test.js","shapes.test.js") {
    $r = $null; $code = 1
    $r = node "$src\tests\$f" | Select-Object -Last 1; $code = $LASTEXITCODE
    if ($code -ne 0) { $failed++ }
    "== $f (exit $code): $r"
  }
}
if ($failed) { "== $failed FAILED"; exit 1 } else { "== all done" }
