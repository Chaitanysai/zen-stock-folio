param([ValidateSet('light','dark','before','accents')]$Theme)
$d='docs/audits/phase10.5'
$env:ZF_PHASE9_TEMP=[System.IO.Path]::GetTempPath()
$env:ZF_THEME=if($Theme -eq 'before'){'light'}else{$Theme}
$env:ZF_OUT=if($Theme -eq 'before'){"$d/before"}else{"$d/final-$Theme"}
'seed','phase9','stop' | node --import ./$d/render.mjs local/services.mjs *> "$d/verification-$Theme.log"
$code=$LASTEXITCODE
if($code -ne 0 -or !(Select-String -Path "$d/verification-$Theme.log" -Pattern '^phase9 0$') -or !(Select-String -Path "$d/verification-$Theme.log" -Pattern '^seed 0$')){throw "Browser $Theme failed ($code)"}
