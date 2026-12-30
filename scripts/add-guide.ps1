# Include the relevant quick start and only its local images.
param(
    [Parameter(Mandatory)][string]$Stage,
    [Parameter(Mandatory)][ValidateSet('local','online')][string]$Edition
)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$docs = Join-Path $Stage 'docs'
New-Item -ItemType Directory -Path $docs | Out-Null
foreach ($image in @('auc-together.jpg','auc.jpg','setup.jpg','guide.jpg','carry.png','learning.png')) {
    Copy-Item -LiteralPath (Join-Path $root ('docs\' + $image)) -Destination $docs
}
$html = Get-Content -LiteralPath (Join-Path $root 'Start here.html') -Encoding UTF8 -Raw
$html = $html.Replace('data-edition="both"', ('data-edition="' + $Edition + '"'))
[System.IO.File]::WriteAllText((Join-Path $Stage 'Start here.html'), $html, [System.Text.Encoding]::UTF8)
