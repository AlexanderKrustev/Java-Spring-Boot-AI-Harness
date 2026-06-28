#!/usr/bin/env pwsh
# Injects product context at the start of every Claude Code session.

$contextFile = Join-Path $PSScriptRoot "context/product-context.md"

if (Test-Path $contextFile) {
    $content = Get-Content $contextFile -Raw
    Write-Output $content
}
