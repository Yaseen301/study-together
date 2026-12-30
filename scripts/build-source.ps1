# Make a source-only ZIP from the public parts of this checkout.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$work = Join-Path $root '.portable'
if (-not (Test-Path -LiteralPath $work)) { New-Item -ItemType Directory -Path $work | Out-Null }
$archive = Join-Path $work ('source-' + [guid]::NewGuid().ToString('N') + '.zip')
$target = Join-Path $root 'Study-Together.zip'
$files = @(
  '.gitignore','.gitattributes','README.md','SERVER.md','Start here.html','docs/HOSTING.md','docs/LEARNING.md','docs/VOICE.md','docs/GARDEN.md','docs/carry.png','docs/learning.png',
  'docs/planner.png','docs/kiss.png',
  'Start Study Together.cmd','Set up our link.cmd','Open AUC Library.cmd',
  'package.json','package-lock.json','index.html','vite.config.js','library.js','engine.js','delivery.js','together.js','harvest.js','learning.js',
  'distance.mjs','tunnel.mjs','launcher.mjs','server.mjs',
  'public/study.ico','public/paw.svg','public/THIRD-PARTY-NOTICES.txt',
  'online/worker.js','online/wrangler.jsonc','online/package.json','online/package-lock.json',
  'online/setup.mjs','online/setup.html','online/setup.css','online/setup.js','online/setup-cover.jpg'
)
foreach ($folder in @('src','src/library','tests','online/tests','scripts')) {
  foreach ($file in (Get-ChildItem -LiteralPath (Join-Path $root $folder) -File)) {
    if ($file.Name -match '^[a-zA-Z0-9.-]+\.(js|mjs|css|ps1)$' -and -not $file.Name.StartsWith('.')) {
      $files += "$folder/$($file.Name)"
    }
  }
}
foreach ($shot in @('auc','auc-together','auc-phone','spot-phone','setup','gallery','guide','terrace','rare-books',
    'cafe','classroom','garden','invite','plaza','room','street','studying','wardrobe')) {
  $files += "docs/$shot.jpg"
}
$zip = [System.IO.Compression.ZipFile]::Open($archive,'Create')
try {
  foreach ($name in $files) {
    $source = (Resolve-Path -LiteralPath (Join-Path $root $name)).Path
    if (-not $source.StartsWith($root + '\') -or $name -match '(^|/)(\.env|\.data|\.wrangler|room-setup\.json|node_modules)|\.sqlite|\.mp4|\.url$') {
      throw "Unwanted path $name"
    }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$source,$name,'Optimal') | Out-Null
  }
} finally { $zip.Dispose() }
$check = [System.IO.Compression.ZipFile]::OpenRead($archive)
try {
  foreach ($name in $files) {
    if (-not $check.GetEntry($name)) { throw "Missing source file $name" }
  }
  if ($check.Entries.Count -ne $files.Count) { throw 'Unexpected archive contents.' }
} finally { $check.Dispose() }
Move-Item -LiteralPath $archive -Destination $target -Force
Write-Output "Ready: $target ($($files.Count) files)"
