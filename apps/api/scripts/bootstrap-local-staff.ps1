$ErrorActionPreference = "Stop"

$apiUrl = "http://127.0.0.1:8787"
$apiDirectory = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$credentialsPath = Join-Path $apiDirectory ".local-credentials.txt"

if (Test-Path -LiteralPath $credentialsPath) {
  throw "Local credentials file already exists. Keep it safe and do not rerun this bootstrap."
}

try {
  Invoke-RestMethod -Uri "$apiUrl/api/health" -Method Get | Out-Null
} catch {
  throw "Local API is not running. Start it with 'npm run dev:api', then rerun this script."
}

Push-Location $apiDirectory
try {
  $queryOutput = (& npx wrangler d1 execute cryptera-db --local --command "SELECT (SELECT COUNT(*) FROM user) AS users, (SELECT COUNT(*) FROM staff_profiles) AS staff;" --json | Out-String)
  if ($LASTEXITCODE -ne 0) { throw "Could not inspect local D1. No accounts were created." }
  $counts = ($queryOutput | ConvertFrom-Json)[0].results[0]
  if ($counts.users -ne 0 -or $counts.staff -ne 0) {
    throw "Local D1 already has users or staff profiles. Bootstrap requires an empty auth database and will not change existing accounts."
  }

  function New-LocalPassword {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    return [Convert]::ToBase64String($bytes).TrimEnd("=").Replace("+", "-").Replace("/", "_")
  }

  function Quote-Sql($value) {
    return "'" + ([string]$value).Replace("'", "''") + "'"
  }

  $superuserPassword = New-LocalPassword
  $adminPassword = New-LocalPassword
  $superuserEmail = "superuser@cryptera.test"
  $adminEmail = "admin@cryptera.test"

  $superuserSignup = Invoke-RestMethod -Uri "$apiUrl/api/auth/sign-up/email" -Method Post `
    -ContentType "application/json" -Body (@{
      name = "Local Superuser"
      email = $superuserEmail
      password = $superuserPassword
    } | ConvertTo-Json)
  $superuserId = $superuserSignup.user.id
  if (-not $superuserId) { throw "Superuser signup response did not contain a user ID." }

  $adminSignup = Invoke-RestMethod -Uri "$apiUrl/api/auth/sign-up/email" -Method Post `
    -ContentType "application/json" -Body (@{
      name = "Local Admin"
      email = $adminEmail
      password = $adminPassword
    } | ConvertTo-Json)
  $adminId = $adminSignup.user.id
  if (-not $adminId) { throw "Admin signup response did not contain a user ID." }

  $now = [DateTimeOffset]::UtcNow.ToUnixTimeMilliseconds()
  $suProfileId = [guid]::NewGuid().ToString()
  $adminProfileId = [guid]::NewGuid().ToString()
  $sqlPath = Join-Path $env:TEMP "cryptera-local-staff-$([guid]::NewGuid().ToString()).sql"
  $sql = @"
UPDATE user SET role = 'SUPERUSER' WHERE id = $(Quote-Sql $superuserId);
INSERT INTO staff_profiles (id, user_id, role, display_name, active, created_by, created_at, updated_at)
VALUES ($(Quote-Sql $suProfileId), $(Quote-Sql $superuserId), 'SUPERUSER', 'Local Superuser', 1, $(Quote-Sql $superuserId), $now, $now);
UPDATE user SET role = 'ADMIN' WHERE id = $(Quote-Sql $adminId);
INSERT INTO staff_profiles (id, user_id, role, display_name, active, created_by, created_at, updated_at)
VALUES ($(Quote-Sql $adminProfileId), $(Quote-Sql $adminId), 'ADMIN', 'Local Admin', 1, $(Quote-Sql $superuserId), $now, $now);
"@
  try {
    Set-Content -LiteralPath $sqlPath -Value $sql -Encoding ascii
    & npx wrangler d1 execute cryptera-db --local --file $sqlPath --json | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "Could not create local staff profiles." }
  } finally {
    if (Test-Path -LiteralPath $sqlPath) { Remove-Item -LiteralPath $sqlPath }
  }

  $verifyOutput = (& npx wrangler d1 execute cryptera-db --local --command "SELECT (SELECT COUNT(*) FROM staff_profiles WHERE role='SUPERUSER' AND active=1) AS superusers, (SELECT COUNT(*) FROM staff_profiles WHERE role='ADMIN' AND active=1) AS admins;" --json | Out-String)
  if ($LASTEXITCODE -ne 0) { throw "Could not verify local staff profiles." }
  $verified = ($verifyOutput | ConvertFrom-Json)[0].results[0]
  if ($verified.superusers -ne 1 -or $verified.admins -ne 1) {
    throw "Expected exactly one active Superuser and one active Admin; inspect local D1 before retrying."
  }

  @(
    "LOCAL DEVELOPMENT ONLY - never use these credentials in staging or production."
    "Superuser email: $superuserEmail"
    "Superuser password: $superuserPassword"
    ""
    "Admin email: $adminEmail"
    "Admin password: $adminPassword"
  ) | Set-Content -LiteralPath $credentialsPath -Encoding ascii

  Write-Output "Created exactly one local Superuser and one local Admin."
  Write-Output "Credentials saved to apps\api\.local-credentials.txt (ignored by Git)."
  Write-Output "No events or packages were created."
} finally {
  Pop-Location
}
