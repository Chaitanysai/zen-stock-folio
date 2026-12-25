param($Copy,$Name,$Probe)
$dir=$PSScriptRoot
$env:ZF_PHASE9_TEMP=[IO.Path]::GetTempPath()
$env:ZF_OUT=Join-Path $dir $Name
$env:AUDIT_DIR=$dir
$env:ZF_THEME='light'
Set-Location -LiteralPath $Copy
$loader=([uri](Join-Path $dir "$Probe.mjs")).AbsoluteUri
'seed','phase9','stop' | node --import $loader local/services.mjs *> "$dir/$Name.log"
$code=$LASTEXITCODE
if($code -ne 0 -or !(Select-String -Path "$dir/$Name.log" -Pattern '^phase9 0$') -or !(Select-String -Path "$dir/$Name.log" -Pattern '^seed 0$')){throw "Failed $Name with node exit $code"}
