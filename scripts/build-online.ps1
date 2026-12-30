# Package an offline, self-contained Windows x64 setup. Nothing is published.
param([switch]$Offline)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$work = Join-Path $root '.portable'
$id = [guid]::NewGuid().ToString('N').Substring(0,10)
$stage = Join-Path $work $id
$app = Join-Path $stage 'app'
$runtime = Join-Path $app '.runtime'
$online = Join-Path $app 'online'
$scratch = Join-Path $work ($id + '.zip')
$output = Join-Path $root 'Study-Together-Online-Setup.zip'
Push-Location -LiteralPath $root
try {
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $flags = @('--package')
    if ($Offline) { $flags += '--offline' }
    & $node scripts/setup-windows.mjs @flags
    if ($LASTEXITCODE -ne 0) { throw 'The Windows runtime could not be verified.' }
    & npm.cmd run build:online
    if ($LASTEXITCODE -ne 0) { throw 'Could not build the online app.' }

    New-Item -ItemType Directory -Path $runtime,$online | Out-Null
    & (Join-Path $PSScriptRoot 'add-guide.ps1') -Stage $stage -Edition 'online'
    Copy-Item -LiteralPath 'Set up our link.cmd' -Destination $stage
    Copy-Item -LiteralPath $node,'.runtime\node-license.txt' -Destination $runtime
    Copy-Item -LiteralPath 'dist-online','library.js','engine.js','delivery.js','together.js','harvest.js','learning.js' -Destination $app -Recurse
    $files = @('package.json','package-lock.json','worker.js','wrangler.jsonc','setup.mjs','setup.html','setup.js','setup.css','setup-cover.jpg')
    foreach ($name in $files) {
        Copy-Item -LiteralPath (Join-Path (Join-Path $root 'online') $name) -Destination $online
    }
    # Clean install from the lock, so no developer state or login data enters the ZIP.
    Push-Location -LiteralPath $online
    try {
        $argsList = @('ci','--include=dev','--ignore-scripts','--no-audit','--no-fund')
        if ($Offline) { $argsList += '--offline' }
        & npm.cmd @argsList
        if ($LASTEXITCODE -ne 0) { throw 'Could not install the pinned publishing helper.' }
    } finally { Pop-Location }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory($stage,$scratch)
    $zip = [System.IO.Compression.ZipFile]::OpenRead($scratch)
    try {
        $entries = $zip.Entries.FullName -replace '\\','/'
        foreach ($required in @('Set up our link.cmd','app/.runtime/node.exe','app/.runtime/node-license.txt',
            'app/dist-online/index.html','app/engine.js','app/library.js','app/online/node_modules/wrangler/bin/wrangler.js',
            'Start here.html','docs/guide.jpg','docs/auc.jpg','docs/setup.jpg','docs/auc-together.jpg')) {
            if ($entries -notcontains $required) { throw "Missing file: $required" }
        }
        foreach ($name in $files) {
            if ($entries -notcontains ('app/online/' + $name)) { throw "Missing setup file: $name" }
        }
        if ($entries -match '(^|/)(\.data|\.env[^/]*|\.dev\.vars[^/]*|\.wrangler|room-setup\.json[^/]*|[^/]*\.sqlite[^/]*|[^/]*\.mp4)(/|$)') {
            throw 'Unexpected files detected. The ZIP will not replace the previous one.'
        }
    } finally { $zip.Dispose() }
    # This command can only compile a local dry run. It runs after packaging
    # so even files produced by the dry run are excluded.
    Push-Location -LiteralPath $app
    try {
        & '.\.runtime\node.exe' 'online/setup.mjs' '--check'
        if ($LASTEXITCODE -ne 0) { throw 'The portable dry run failed.' }
    } finally { Pop-Location }
    Move-Item -LiteralPath $scratch -Destination $output -Force
    Write-Output "Ready: $output"
} finally {
    Pop-Location
    if ((Test-Path -LiteralPath $stage) -and (Resolve-Path -LiteralPath $stage).Path -eq (Join-Path $root ".portable\$id")) {
        Remove-Item -LiteralPath $stage -Recurse -Force
    }
    if (Test-Path -LiteralPath $scratch) { Remove-Item -LiteralPath $scratch }
}
