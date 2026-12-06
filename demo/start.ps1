[CmdletBinding()]
param(
    [ValidatePattern('^qaryati-coursework(?:-[a-z0-9]+)*$')]
    [string]$Project = 'qaryati-coursework',
    [ValidateRange(1024, 65535)]
    [int]$Port = 3000,
    [switch]$EnableNominatim
)

$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$stateDir = Join-Path $env:LOCALAPPDATA "Qaryati/$Project"
$credentialsFile = Join-Path $stateDir 'compose.env'
$sessionFile = Join-Path $stateDir 'sessions.json'

$apiPorts = @(docker ps --filter "label=com.docker.compose.project=$Project" --filter 'label=com.docker.compose.service=api' --format '{{.Ports}}')
if ($LASTEXITCODE -ne 0) { throw 'Docker Engine must be running.' }
if (-not ($apiPorts -match "127\.0\.0\.1:$($Port)->3000/tcp")) {
    $ports = docker ps --format '{{.Ports}}'
    if ($LASTEXITCODE -ne 0) { throw 'Could not check published Docker ports.' }
    if (@($ports) -match ":$($Port)->") {
        throw "Loopback port $Port is in use. Check its owner before restarting this profile."
    }
    $listener = [System.Net.Sockets.TcpListener]::new([ipaddress]::Loopback, $Port)
    $listener.ExclusiveAddressUse = $true
    try { $listener.Start() }
    catch { throw "Loopback port $Port is in use. Check its owner before restarting this profile." }
    finally { $listener.Stop() }
}

[void][IO.Directory]::CreateDirectory($stateDir)
# LocalAppData is per-user, but local policies can grant extra inherited access.
$stateAcl = [Security.AccessControl.DirectorySecurity]::new()
$stateAcl.SetAccessRuleProtection($true, $false)
$stateAcl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    [Security.Principal.WindowsIdentity]::GetCurrent().User,
    'FullControl', 'ContainerInherit, ObjectInherit', 'None', 'Allow'
))
Set-Acl -LiteralPath $stateDir -AclObject $stateAcl
if (-not (Test-Path -LiteralPath $credentialsFile)) {
    $appPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $adminPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
    $file = [IO.File]::Open($credentialsFile, 'CreateNew', 'Write', 'None')
    try {
        $bytes = [Text.Encoding]::ASCII.GetBytes(
            "DB_PASSWORD=$appPassword" + [Environment]::NewLine +
            "DEMO_DB_ADMIN_PASSWORD=$adminPassword" + [Environment]::NewLine
        )
        $file.Write($bytes, 0, $bytes.Length)
    } finally { $file.Dispose() }
}
$credentials = Get-Content -LiteralPath $credentialsFile -Raw | ConvertFrom-StringData
if (-not ($credentials.DB_PASSWORD -and $credentials.DEMO_DB_ADMIN_PASSWORD)) {
    throw 'The saved coursework database configuration is incomplete.'
}

$settings = @{
    DB_NAME = 'qaryati_final01_demo'
    DB_USER = 'qaryati_final01_demo'
    DB_PASSWORD = $credentials.DB_PASSWORD
    DEMO_DB_ADMIN_PASSWORD = $credentials.DEMO_DB_ADMIN_PASSWORD
    PORT = [string]$Port
    QARYATI_COURSEWORK_NOMINATIM_ENABLED = ([bool]$EnableNominatim).ToString().ToLowerInvariant()
}
$previous = @{}
foreach ($key in $settings.Keys) {
    $previous[$key] = [Environment]::GetEnvironmentVariable($key, 'Process')
    [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
}

$composeArgs = @(
    '--project-name', $Project, '--project-directory', $repo,
    '--env-file', $credentialsFile,
    '-f', (Join-Path $repo 'docker-compose.yml'),
    '-f', (Join-Path $repo 'docker-compose.demo.yml')
)
function Invoke-CourseworkCompose {
    docker compose @composeArgs @args
    if ($LASTEXITCODE -ne 0) { throw 'The coursework Docker Compose command failed.' }
}

try {
    Invoke-CourseworkCompose build api db
    Invoke-CourseworkCompose up -d --wait --wait-timeout 120 db
    Invoke-CourseworkCompose run --rm -T --no-deps api node -r ts-node/register demo/main.ts migrate
    $seed = Invoke-CourseworkCompose run --rm -T --no-deps api node -r ts-node/register demo/main.ts seed
    $seedJson = $seed -join [Environment]::NewLine
    if (($seedJson | ConvertFrom-Json).contributor -notmatch '^qar_[A-Za-z0-9_-]{43}$') {
        throw 'Coursework seed did not supply a contributor session.'
    }
    Invoke-CourseworkCompose up -d --wait --wait-timeout 120 api
    [IO.File]::WriteAllText($sessionFile, $seedJson)
    Write-Output "Coursework API: http://127.0.0.1:$Port/api/v1"
    Write-Output "Private session file: $sessionFile"
} finally {
    foreach ($key in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process')
    }
}
