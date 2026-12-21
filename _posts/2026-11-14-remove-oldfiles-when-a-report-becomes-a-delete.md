---
title: "Rebuilding Remove-OldFiles: SQL Server Rules and Run History"
date: 2026-11-14
last_modified_at: 2026-12-21
categories:
  - PowerShell
  - DevOps
tags:
  - automation
  - retention
  - PowerShell
  - SQL Server
  - Remove-OldFiles
description: "Manage PowerShell file retention rules in SQL Server, review cleanup before deletion, and keep a history of scheduled runs."
---

My original database idea was fairly modest: put the cleanup rules in a table instead of a CSV.

At the company where I used this solution, I already had a SQL Server database for automations that needed persistent storage. Keeping retention rules there felt like a natural next step. Somewhere along the rebuild, though, that simple idea started collecting machine registration, workers and coordination. Rather more than I wanted my log cleanup script to become :)

The [reporting and execution work]({% post_url 2026-11-10-rebuilding-remove-oldfiles-start-with-the-rules %}) was worth keeping. The extra application could stay on the drawing board.

## Give the Task a Job Name

A Windows scheduled task passes a name, such as `AppLogs`, to the module. SQL Server holds the rules for that job, and the module processes the enabled ones sequentially.

Several rules can belong to the same job, each with its own path, file extension and retention period. Scheduling and avoiding overlapping executions remain the engineer's responsibility.

![A Windows scheduled task runs named cleanup rules from SQL Server. Real executions record separate job and rule history.]({{ '/assets/images/retention-rebuild/rebuild-stages.svg' | relative_url }})

## Keep the Rules, Keep the History

Initially I kept the last execution date, machine and exception flag in the rules table. That worked until I wanted to investigate an earlier failure after another run had succeeded.

The current design separates configuration from execution:

| Table | Purpose |
| --- | --- |
| `CleanupRules` | Path, file type, retention period and enabled flag |
| `CleanupJobRuns` | One record per real job attempt |
| `CleanupRuleRuns` | The result of each attempted rule, with counts and error details |

A later successful execution no longer overwrites the previous failure. We can still get the latest result of each configured rule through the view `dbo.vw_CleanupRulesLastRun`. Preview runs do not create history.

## Configure a Cleanup Job

These examples describe the rebuilt module, now prepared for version 2.0.0. See the [project repository](https://github.com/SingularVector/Remove-Old-Files) for the current version. It requires Windows x64 and SQL Server. PowerShell 7.4 is the module's minimum version, but use 7.6 LTS for new installations, as [7.4 and 7.5 are out of support](https://learn.microsoft.com/en-us/lifecycle/products/powershell). Install the [SQL schema](https://github.com/SingularVector/Remove-Old-Files/blob/29762114b648585b9e368a7cc8c2a1d66c7f0096/database/sqlserver/001_cleanup_schema.sql) in a disposable automation database first.

Create the disposable test folder and add some old log files. From the repository root:

```powershell
Import-Module ./src/RetentionEngine/RetentionEngine.psd1 -Force

$connection =
@{
    ServerInstance = 'SQL01'
    Database       = 'AutomationLab'
}

$rule =
@{
    JobName           = 'AppLogs'
    CleanupPath       = 'C:\RetentionLab\Logs'
    FileExtension     = 'log'
    RetentionDays     = 30
    IncludeSubfolders = $true
}

# Create a rule for a disposable test folder.
$created = New-RetentionPolicy @connection @rule

Get-RetentionJob @connection
Get-RetentionPolicy @connection -JobName 'AppLogs'
```

This creates a rule for logs last written more than 30 days ago, including subfolders. It does not start a cleanup. Add `-WhatIf` to preview rule creation without writing to SQL.

Integrated authentication is the default. The SQL driver ships with the module, so there is no need to install another PowerShell module on the scheduled host.

What if we no longer need that rule, or only want to pause it?

```powershell
Disable-RetentionPolicy @connection -RuleId $created.RuleId
Enable-RetentionPolicy @connection -RuleId $created.RuleId

Remove-RetentionPolicy @connection -RuleId $created.RuleId -WhatIf
```

Stop the relevant scheduled job and wait for any running instance before changing its rules. Removing a rule from SQL does not remove any files or its execution history. Without `-WhatIf`, removal asks for confirmation by default.

## Preview, Then Execute

```powershell
# Read the enabled rules and report eligible files.
$plan = Invoke-RetentionCleanup @connection -JobName 'AppLogs'

# Preview the deletion operations.
Invoke-RetentionCleanup @connection -JobName 'AppLogs' -Execute -WhatIf

# When satisfied, run the cleanup against the disposable test folder.
Invoke-RetentionCleanup @connection -JobName 'AppLogs' -Execute -Confirm
```

For unattended execution, the repository provides `Invoke-RetentionJob.ps1` for Windows Task Scheduler. A real execution records its history in SQL, but deleting files and recording the results are separate operations. If a history write fails, the engine stops before processing another rule; files already removed cannot be recovered by rolling back SQL. Keep the structured execution result and investigate any interrupted runs.

The [first article]({% post_url 2026-11-10-rebuilding-remove-oldfiles-start-with-the-rules %}) covers file selection and HTML reporting. Here the point is that I can change the rules without editing or redistributing the cleanup code, and look back at the results when something goes wrong.

The live SQL acceptance and on-demand Windows Task Scheduler tests passed in the December lab. Test the actual account, permissions and schedule before deploying.

{% assign retention_release = site.posts | where_exp: "post", "post.published != false" | where_exp: "post", "post.hidden != true" | where_exp: "post", "post.date <= site.time" | where: "slug", "remove-old-files-2-0" | first %}
{% if retention_release %}
[Read the 2.0 release article]({{ retention_release.url | relative_url }}) for the complete solution, its intended use and the lab results.
{% endif %}

[Remove-Old-Files on GitHub](https://github.com/SingularVector/Remove-Old-Files)
