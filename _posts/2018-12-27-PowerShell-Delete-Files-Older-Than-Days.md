---
title: "How to Delete Files Older Than 30 Days with PowerShell"
excerpt: "Preview and delete files older than 30 days with a short PowerShell script. Choose the folder, file pattern and retention period."
categories:
  - PowerShell
  - HowTo
  - Scripts
tags:
  - PowerShell
  - PowerShell Basics
  - HowTo
  - Delete Files
  - PowerShell Core
last_modified_at: 2026-12-01
---

Replace `C:\TestCleanup` with your folder and run this in PowerShell. It previews which `.log` files were last modified more than 30 days ago and would be deleted.

[Download the PowerShell script]({{ '/assets/code/powershell/Remove-OldFiles.ps1' | relative_url }})

```powershell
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
```

## From preview to deletion

- **Which files?** Change `$pattern` to match the files you want. The script checks the last modification time in UTC and keeps files exactly at the cutoff. It selects files only.
- **Which folders?** The scan starts with the top folder only. Add `Recurse = $true` to `$scan` to include subfolders. Hidden files are skipped by default.
- **Ready to delete?** Review the paths printed by `-WhatIf`, then set `$preview = $false` and run the script again. It scans again and deletes the files that match at that point. If removal fails partway through, deletions already made still stand.

If you need to clean up multiple folders with different retention periods, the [Remove-Old-Files project](https://github.com/SingularVector/Remove-Old-Files) builds on this idea. It adds [HTML reports and protected folders]({% post_url 2026-11-10-rebuilding-remove-oldfiles-start-with-the-rules %}) and [central SQL Server rules and execution history]({% post_url 2026-11-14-remove-oldfiles-when-a-report-becomes-a-delete %}). The short script above remains useful for a one-off cleanup.

{% assign retention_release = site.posts | where_exp: "post", "post.published != false" | where_exp: "post", "post.hidden != true" | where_exp: "post", "post.date <= site.time" | where: "slug", "remove-old-files-2-0" | first %}
{% if retention_release %}
[See Remove-Old-Files 2.0 in practice]({{ retention_release.url | relative_url }}) if you need to manage recurring cleanup jobs rather than run a one-off script.
{% endif %}
