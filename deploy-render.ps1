# Creates the Render web service using the values in server/.env and your MongoDB Atlas address.
# Run it yourself: the secrets go from your computer straight to Atlas and Render.
param(
    [string]$Name = "discord-manager",
    [string]$Region = "singapore",
    [string]$Repo = "https://github.com/Bhavya-Dhanwani/discord-manager"
)
$ErrorActionPreference = "Stop"

$render = "$env:USERPROFILE\.local\render-cli-2.39.0\bin\render.exe"
if (-not (Test-Path $render)) { $render = (Get-Command render -ErrorAction Stop).Source }

$values = @{}
foreach ($line in Get-Content "$PSScriptRoot\server\.env") {
    if ($line -match '^\s*([A-Z_]+)\s*=(.*)$') { $values[$Matches[1]] = $Matches[2].Trim() }
}
foreach ($key in "ACCESS_TOKEN_SECRET", "REFRESH_TOKEN_SECRET", "ENCRYPTION_KEY") {
    if (-not $values[$key]) { throw "server\.env has no $key." }
}

$secure = Read-Host "Paste your MongoDB Atlas address (nothing is shown)" -AsSecureString
$uri = (New-Object System.Net.NetworkCredential("", $secure)).Password.Trim()
if ($uri -notmatch '^mongodb(\+srv)?://') { throw "That is not a MongoDB address." }
# the data lives in a database called discord-manager
if ($uri -match '^(mongodb(\+srv)?://[^/?]+)/?(\?.*)?$') { $uri = "$($Matches[1])/discord-manager$($Matches[3])" }

if ((Read-Host "Copy the data on this computer to Atlas first? (y/n)") -eq "y") {
    $docker = "D:\work\launch\docker\target\release\docker.exe"
    & $docker exec discord-manager-mongo mongodump --db discord-manager --gzip --archive=/tmp/dm.gz
    if ($LASTEXITCODE) { throw "Could not read the local database." }
    # records already in Atlas are kept, never overwritten
    & $docker exec discord-manager-mongo mongorestore --uri $uri --gzip --archive=/tmp/dm.gz
    if ($LASTEXITCODE) { throw "Could not copy to Atlas. Check the address, password and Network Access list." }
    & $docker exec discord-manager-mongo rm /tmp/dm.gz
}

$options = @(
    "services", "create", "--name", $Name, "--type", "web_service", "--runtime", "docker",
    "--repo", $Repo, "--branch", "main", "--plan", "free", "--region", $Region, "--health-check-path", "/"
)
$settings = [ordered]@{
    NODE_ENV             = "production"
    NODE_OPTIONS         = "--max-old-space-size=320"
    TRUST_PROXY          = "1"
    MONGO_URI            = $uri
    ACCESS_TOKEN_SECRET  = $values["ACCESS_TOKEN_SECRET"]
    REFRESH_TOKEN_SECRET = $values["REFRESH_TOKEN_SECRET"]
    ENCRYPTION_KEY       = $values["ENCRYPTION_KEY"]
    OWNER_EMAILS         = $values["OWNER_EMAILS"]
}
foreach ($key in $settings.Keys) {
    if ($settings[$key]) { $options += @("--env-var", "$key=$($settings[$key])") }
}

# the reply repeats the settings, so only the service's name and address are shown
$reply = & $render @options --confirm -o json
if ($LASTEXITCODE) { throw "Render did not create the service. Read the message above." }
$made = $reply | Out-String | ConvertFrom-Json
if ($made.service) { $made = $made.service }
"Created $($made.name) ($($made.id))"
"Address: $($made.serviceDetails.url)"
