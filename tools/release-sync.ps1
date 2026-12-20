# release-sync.ps1 - weboldal changelog + build + commit + deploy egy kiadas utan
#
# Hasznalat:
#   powershell -File tools\release-sync.ps1 -Product sfx-builder -Version 1.0.8.44
#   ... -NoDeploy   (build + commit + push, de Pages deploy nelkul)
#   ... -DryRun     (csak changelog + build, semmi iras)
#
# A data/changelog.json a ket build-history.tsv-bol generalodik; a site/
# generalt (gitignore-olt), ezert csak a data/changelog.json kerul commitba.
# ASCII only (PS 5.1).

param(
  [Parameter(Mandatory = $true)][string]$Product,
  [Parameter(Mandatory = $true)][string]$Version,
  [switch]$NoDeploy,
  [switch]$DryRun
)

$ErrorActionPreference = 'Stop'
$Site = Split-Path -Parent $PSScriptRoot

function RunNode([string[]]$NodeArgs) {
  & node @NodeArgs
  if ($LASTEXITCODE -ne 0) { throw "node $($NodeArgs -join ' ') hiba ($LASTEXITCODE)" }
}

Push-Location $Site
try {
  if (-not $DryRun) {
    RunNode @('tools/mark-released.js', $Product, $Version)
  }
  Write-Host '   release artifact adat...' -ForegroundColor DarkGray
  RunNode @('tools/record-release.js', $Product, $Version)
  Write-Host '   changelog generalas...' -ForegroundColor DarkGray
  RunNode @('tools/changelog.js')
  Write-Host '   site build EN...' -ForegroundColor DarkGray
  RunNode @('tools/build.js')
  Write-Host '   site build HU...' -ForegroundColor DarkGray
  RunNode @('tools/build.js', '--hu')

  $dirty = (& git status --porcelain -- data/changelog.json data/released-builds.json data/release-artifacts.json 2>&1 | Out-String).Trim()
  if ($dirty -eq '') {
    Write-Host '   nincs valtozas a data/changelog.json-ben' -ForegroundColor DarkGray
  } elseif ($DryRun) {
    Write-Host '   [dry-run] data/changelog.json valtozott, commit/deploy kihagyva' -ForegroundColor Yellow
  } else {
    & git add -- data/changelog.json data/released-builds.json data/release-artifacts.json
    if ($LASTEXITCODE -ne 0) { throw "git add hiba ($LASTEXITCODE)" }
    & git commit -m "changelog: $Product $Version" | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "git commit hiba ($LASTEXITCODE)" }
    & git push origin master | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "git push hiba ($LASTEXITCODE)" }
  }

  if ($NoDeploy) {
    Write-Host '   [kihagyva: -NoDeploy]' -ForegroundColor DarkGray
  } elseif (-not $DryRun) {
    Write-Host '   Pages deploy...' -ForegroundColor DarkGray
    & npx.cmd wrangler@4 pages deploy site --project-name=cpcutils-site --branch=main | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "pages deploy hiba ($LASTEXITCODE)" }
    try {
      & node tools/indexnow.js https://cpcutils.com/changelog https://cpcutils.com/hu/changelog | Out-Host
    } catch {
      Write-Host "   IndexNow figyelmeztetes: $($_.Exception.Message)" -ForegroundColor Yellow
    }
    Write-Host '   letoltes ellenorzes (verify-downloads)...' -ForegroundColor DarkGray
    RunNode @('tools/verify-downloads.js')
  }
  Write-Host '   weboldal changelog szinkron kesz.' -ForegroundColor Green
} finally {
  Pop-Location
}
