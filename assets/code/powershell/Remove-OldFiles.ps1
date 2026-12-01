<#
.NOTES
===========================================================================
Created on:     2026-12-01
Last Modified:  2026-12-01
Created by:     Daniele Catanesi
Filename:       Remove-OldFiles.ps1
===========================================================================

.SYNOPSIS
    Preview and remove files last modified more than 30 days ago.

.DESCRIPTION
    Set the folder, file pattern, and retention period below.
    Review the preview before setting $preview to $false and running again.

.LINK
    https://singularvector.github.io/
#>

$folder = 'C:\TestCleanup'
$pattern = '*.log'
$retentionDays = 30
$preview = $true

if ($retentionDays -le 0)
{
  throw 'Retention must be a positive number of days.'
}

# Finish the scan before starting any deletion.
$cutoff = [DateTime]::UtcNow.AddDays(-$retentionDays)

$scan = @{
  LiteralPath = $folder
  Filter      = $pattern
  File        = $true
  ErrorAction = 'Stop'
}
$oldFiles = Get-ChildItem @scan |
  Where-Object { $_.LastWriteTimeUtc -lt $cutoff }

foreach ($file in $oldFiles)
{
  $removal = @{
    LiteralPath = $file.FullName
    WhatIf      = $preview
    ErrorAction = 'Stop'
  }
  Remove-Item @removal
}
