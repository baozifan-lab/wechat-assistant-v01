param([Parameter(Mandatory)] [string]$Python)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$runtime = Join-Path $root '.runtime'
$nodeName = 'node-v24.22.1-win-x64'
$nodeDir = Join-Path $runtime $nodeName
$node = Join-Path $nodeDir 'node.exe'
$npm = Join-Path $nodeDir 'npm.cmd'
$openclaw = Join-Path $runtime 'openclaw'
$cli = Join-Path $openclaw 'node_modules\openclaw\openclaw.mjs'
$appDeps = Join-Path $runtime 'app-deps'
$primaryProfile = Join-Path $env:USERPROFILE '.openclaw-zhishi-pilot'

& $Python -c "import sys; raise SystemExit(sys.version_info < (3, 11))"
if ($LASTEXITCODE -ne 0) { throw 'Zhishi requires Python 3.11 or newer.' }
[void][System.IO.Directory]::CreateDirectory($runtime)

if (-not (Test-Path -LiteralPath $node -PathType Leaf) -or -not (Test-Path -LiteralPath $npm -PathType Leaf)) {
    $archive = Join-Path $runtime "$nodeName.zip"
    if (-not (Test-Path -LiteralPath $archive -PathType Leaf)) {
        Invoke-WebRequest -UseBasicParsing -Uri "https://nodejs.org/dist/v24.22.1/$nodeName.zip" -OutFile "$archive.download"
        Move-Item -LiteralPath "$archive.download" -Destination $archive
    }
    $expected = 'D2046D28C2C3DCD211AC5145C0BF30E2047EF9DFB306693C8C6E2ECCD8B95FA5'
    if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne $expected) {
        throw "Node archive failed SHA-256 verification. Replace the archive at $archive and retry."
    }
    Expand-Archive -LiteralPath $archive -DestinationPath $runtime -Force
}

$previousPath = $env:PATH
$previousState = $env:OPENCLAW_STATE_DIR
$previousConfig = $env:OPENCLAW_CONFIG_PATH
try {
    $env:PATH = "$nodeDir;$previousPath"
    if (-not (Test-Path -LiteralPath $cli -PathType Leaf)) {
        [void][System.IO.Directory]::CreateDirectory($openclaw)
        & $npm install --prefix $openclaw --save-exact --no-audit --no-fund 'openclaw@2026.10.9'
        if ($LASTEXITCODE -ne 0 -or -not (Test-Path -LiteralPath $cli -PathType Leaf)) {
            throw 'OpenClaw installation failed. Check the npm output above and retry.'
        }
    }

    if (-not (Test-Path -LiteralPath (Join-Path $appDeps 'openpyxl\__init__.py') -PathType Leaf) -or
        -not (Test-Path -LiteralPath (Join-Path $appDeps 'et_xmlfile\__init__.py') -PathType Leaf)) {
        & $Python -m pip install --disable-pip-version-check --target $appDeps 'openpyxl==3.1.5' 'et-xmlfile==2.0.0'
        if ($LASTEXITCODE -ne 0) { throw 'Python dependency installation failed. Check the pip output above and retry.' }
    }

    $pluginProjects = Join-Path $primaryProfile 'npm\projects'
    $pluginManifest = 'node_modules\@tencent-weixin\openclaw-weixin\package.json'
    $plugin = Get-ChildItem -LiteralPath $pluginProjects -Directory -ErrorAction SilentlyContinue | Where-Object {
        Test-Path -LiteralPath (Join-Path $_.FullName $pluginManifest) -PathType Leaf
    } | Select-Object -First 1
    if (-not $plugin) {
        [void][System.IO.Directory]::CreateDirectory($primaryProfile)
        $env:OPENCLAW_STATE_DIR = $primaryProfile
        $env:OPENCLAW_CONFIG_PATH = Join-Path $primaryProfile 'openclaw.json'
        & $node $cli plugins install '@tencent-weixin/openclaw-weixin@2.4.10'
        if ($LASTEXITCODE -ne 0) { throw 'WeChat plugin installation failed. Check the OpenClaw output above and retry.' }
    }
} finally {
    $env:PATH = $previousPath
    $env:OPENCLAW_STATE_DIR = $previousState
    $env:OPENCLAW_CONFIG_PATH = $previousConfig
}
