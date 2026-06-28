#!/usr/bin/env pwsh
# Blocks destructive git and shell commands unless the user has explicitly approved.
# Reads the proposed command from stdin (JSON tool-use payload).

param()

$input_json = $input | Out-String
$payload = $input_json | ConvertFrom-Json -ErrorAction SilentlyContinue

if (-not $payload) { exit 0 }

$command = $payload.tool_input.command

$blocked = @(
    'git commit',
    'git push',
    'git reset --hard',
    'git checkout --',
    'git clean -f',
    'git branch -D',
    'rm -rf',
    'Remove-Item -Recurse -Force'
)

foreach ($pattern in $blocked) {
    if ($command -match [regex]::Escape($pattern)) {
        Write-Output "BLOCKED: '$pattern' requires explicit user confirmation before running."
        exit 1
    }
}

exit 0
