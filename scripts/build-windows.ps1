# Run npm run build first. -Offline uses cached releases and npm packages only.
# -Preview writes the zip under .portable without replacing an existing release.
param([switch]$Offline, [switch]$Preview)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$work = Join-Path $root '.portable'
$id = [guid]::NewGuid().ToString('N').Substring(0, 10)
$stage = Join-Path $work $id
$app = Join-Path $stage 'app'
$runtime = Join-Path $app '.runtime'
$scratch = Join-Path $work ($id + '.zip')
$output = Join-Path $root 'Study-Together-Windows.zip'
if ($Preview) { $output = Join-Path $work 'Study-Together-Windows.zip' }

Push-Location -LiteralPath $root
try {
    if (-not (Test-Path -LiteralPath 'dist\index.html' -PathType Leaf)) {
        throw 'Build the web app with npm run build first.'
    }
    $node = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    $setup = @('--package')
    if ($Offline) { $setup += '--offline' }
    & $node scripts/setup-windows.mjs @setup
    if ($LASTEXITCODE -ne 0) { throw 'The Windows runtime could not be verified.' }

    New-Item -ItemType Directory -Path $runtime | Out-Null
    & (Join-Path $PSScriptRoot 'add-guide.ps1') -Stage $stage -Edition 'local'
    Copy-Item -LiteralPath 'Start Study Together.cmd','Open AUC Library.cmd' -Destination $stage
    Copy-Item -LiteralPath 'launcher.mjs','server.mjs','distance.mjs','tunnel.mjs','library.js','engine.js','delivery.js','together.js','harvest.js','learning.js','package-lock.json' -Destination $app
    Copy-Item -LiteralPath 'dist' -Destination $app -Recurse
    Copy-Item -LiteralPath $node,'.runtime\cloudflared.exe','.runtime\cloudflared-license.txt','.runtime\node-license.txt' -Destination $runtime

    # Browser dependencies are already bundled in dist. Install just the server
    # dependency from the project's lockfile, never copy the checkout's node_modules.
    $manifest = Get-Content -LiteralPath 'package.json' -Raw | ConvertFrom-Json
    @{
        name = $manifest.name
        version = $manifest.version
        private = $true
        type = 'module'
        dependencies = @{ 'socket.io' = $manifest.dependencies.'socket.io' }
    } | ConvertTo-Json | Set-Content -LiteralPath (Join-Path $app 'package.json') -Encoding Ascii
    Push-Location -LiteralPath $app
    try {
        $install = @('ci','--omit=dev','--ignore-scripts','--no-audit','--no-fund')
        if ($Offline) { $install += '--offline' }
        & npm.cmd @install
        if ($LASTEXITCODE -ne 0) { throw 'Could not install the server packages.' }
        Remove-Item -LiteralPath 'package-lock.json'
        & '.\.runtime\node.exe' --disable-warning=ExperimentalWarning --input-type=module -e "import './launcher.mjs'"
        if ($LASTEXITCODE -ne 0) { throw 'The portable app could not load.' }
    } finally { Pop-Location }

    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory($stage, $scratch)
    $zip = [System.IO.Compression.ZipFile]::OpenRead($scratch)
    try {
        $files = $zip.Entries.FullName -replace '\\','/'
        foreach ($required in @('Start Study Together.cmd','Open AUC Library.cmd','app/.runtime/node.exe','app/.runtime/cloudflared.exe',
            'app/.runtime/node-license.txt','app/.runtime/cloudflared-license.txt','app/dist/index.html',
            'app/node_modules/socket.io/package.json','app/launcher.mjs','app/server.mjs','app/distance.mjs','app/tunnel.mjs',
            'app/engine.js','app/library.js','Start here.html','docs/guide.jpg','docs/auc.jpg','docs/setup.jpg','docs/auc-together.jpg')) {
            if ($files -notcontains $required) { throw "Missing file: $required" }
        }
        if ($files -match '(^|/)(\.data|\.env[^/]*|[^/]*\.sqlite[^/]*)(/|$)' -or
            $files -notmatch '^(Start Study Together\.cmd$|Open AUC Library\.cmd$|Start here\.html$|docs/[a-z-]+\.(jpg|png)$|app/)') {
            throw 'Unexpected or private files detected. The release was not published.'
        }
    } finally { $zip.Dispose() }
    Move-Item -LiteralPath $scratch -Destination $output -Force
    Write-Output "Ready: $output"
} finally {
    Pop-Location
    # Only the unique directory created by this run may be removed.
    if ((Test-Path -LiteralPath $stage) -and (Resolve-Path -LiteralPath $stage).Path -eq (Join-Path $root ".portable\$id")) {
        Remove-Item -LiteralPath $stage -Recurse -Force
    }
    if (Test-Path -LiteralPath $scratch) { Remove-Item -LiteralPath $scratch }
}
