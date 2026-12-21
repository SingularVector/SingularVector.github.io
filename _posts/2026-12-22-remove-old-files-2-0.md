---
title: "Remove-Old-Files 2.0: Automated File Retention with PowerShell and SQL Server"
slug: remove-old-files-2-0
date: 2026-12-22
featured: true
feature_title: "File retention, not just file deletion"
feature_description: "Manage cleanup policies centrally, preview candidates and keep the history of failed and successful scheduled runs."
categories:
  - PowerShell
  - DevOps
tags:
  - automation
  - file retention
  - SQL Server
  - PowerShell
  - Windows Task Scheduler
  - Remove-OldFiles
description: "Automate Windows file retention with SQL Server rules, PowerShell cleanup previews, HTML reports, Windows Task Scheduler and a persistent execution history."
toc: true
---

Deleting files older than 30 days with PowerShell is relatively easy. In fact, [I wrote a short script to do exactly that]({% post_url 2018-12-27-PowerShell-Delete-Files-Older-Than-Days %}) quite a few years ago.

The reason it became a much bigger project was that I needed to manage logs from different automations, each with its own retention period. Other teams had similar requirements. I didn't want to write and maintain a new script every time someone came to me with a folder to clean up.

The original Remove-OldFiles solved that problem with a CSV configuration and a few conventions. With **Remove-Old-Files 2.0**, I have rebuilt the solution around a PowerShell module, SQL Server and Windows Task Scheduler. I wanted something I could deploy on a file server, configure centrally and leave running without having to be there to explain the results every morning.

Also, this time I want to know what happened last night, even if today's cleanup ran successfully :)

[**Get Remove-Old-Files 2.0 on GitHub**](https://github.com/SingularVector/Remove-Old-Files/releases/tag/v2.0.0) · [View the sample HTML report]({{ '/assets/reports/retention-rebuild/sample-retention-report.html' | relative_url }})

## One Solution, Different Retention Policies

Imagine a Windows server with these cleanup requirements:

| Directory | File type | Retention |
| --- | --- | ---: |
| D:\Apps\Logs | .log | 30 days |
| D:\Apps\Archive | .zip | 90 days |
| D:\Automation\Logs | .log | 60 days |

Instead of scheduling three scripts with different hard-coded paths and retention periods, create three rules in SQL Server under the same job name, for example `AppLogs`. Each rule has its own directory, file extension, age, recursion setting and enabled flag.

A Windows scheduled task supplies the job name. The module reads its enabled rules and processes them one at a time. Another server can use the same code with a different job name.

The next time an application team asks for a different retention period, it is a configuration change. It doesn't require distributing another version of the script.

![Windows Task Scheduler runs named SQL Server cleanup rules. The engine records job and rule history and generates optional reports.]({{ '/assets/images/retention-rebuild/rebuild-stages.svg' | relative_url }})

You need an existing SQL Server database and a Windows x64 machine with PowerShell 7.4 or later (use a supported release for new installations). The SQL client is bundled with the module, and Windows integrated authentication is the default. There is no additional cleanup service or scheduler to maintain.

## Before Deleting Anything

Consider a colleague asking you how much data a particular cleanup policy would remove. Running the job shouldn't be your answer.

Remove-Old-Files plans by default. The report shows the candidate files, their observed sizes, protected locations and any errors found during scanning. It can also be exported to a standalone HTML file for review without requiring access to the SQL database or a separate reporting application.

The [sample report]({{ '/assets/reports/retention-rebuild/sample-retention-report.html' | relative_url }}) uses synthetic development data, including an intentionally incomplete scan. Notice that it shows the error rather than presenting the estimated candidate size as a promise.

If a folder contains a regular file named `ignore`, that entire subtree is protected. The module also skips links and refuses to delete candidates from an incomplete scan. I explained those choices in [the first part of the rebuild]({% post_url 2026-11-10-rebuilding-remove-oldfiles-start-with-the-rules %}).

Once the database and the `AppLogsLab` job have been configured against disposable test data, usage from the repository root is straightforward:

```powershell
Import-Module ./src/RetentionEngine/RetentionEngine.psd1 -Force

$connection =
@{
    ServerInstance = 'SQL01'
    Database       = 'AutomationLab'
}

$plan = Invoke-RetentionCleanup @connection -JobName 'AppLogsLab'
$plan | Select-Object Status, PlannedCount, ErrorCount
```

For a deletion preview, use:

```powershell
Invoke-RetentionCleanup @connection -JobName 'AppLogsLab' -Execute -WhatIf
```

Neither preview deletes files or records execution history. To delete, explicitly use `-Execute`, with confirmation for an interactive trial. Review the plan first and remember that candidates are evaluated again during execution; deletion isn't reversible.

The [implementation guide](https://github.com/SingularVector/Remove-Old-Files/blob/v2.0.0/docs/implementation-guide.md) walks through schema installation, creating rules, generating test files, HTML export and scheduled-task configuration. You don't need to prepare old logs manually to try the solution.

## What Happened Last Night?

A successful run today should not prevent me from investigating a failed run yesterday.

The first database design stored the last result directly in the configuration table. I eventually split the two responsibilities: SQL Server keeps the current rules separately from the history of actual job and rule attempts.

Take the following query, for example:

```sql
SELECT RuleId, EndedAtUtc, Status, ErrorMessage
FROM dbo.CleanupRuleRuns
WHERE HadExceptions = 1
ORDER BY EndedAtUtc DESC;
```

I can see previous rule failures even after a successful retry, or after the configured rule has been removed. There is also a view for checking the latest result of each current rule without having to write a history query.

The [second article of the rebuild]({% post_url 2026-11-14-remove-oldfiles-when-a-report-becomes-a-delete %}) explains the schema and the PowerShell commands used to create, disable, enable and remove rules. The important distinction is that configuration tells us what should happen, while run history helps explain what actually did.

SQL history doesn't replace a good application log, though. I've used different versions of [`New-LogEntry`]({% post_url 2026-10-24-PowerShell-New-LogEntry-Revised %}) extensively in enterprise environments over the years, across many of my PowerShell automations. It's one of the functions I brought together in [IT-ToolBox]({{ '/code-and-tools/' | relative_url }}).

If you're already using it, you can use the same function in your scheduled-task wrapper to record job and rule identifiers, execution status and errors alongside your other automation logs. Keep those log files outside the cleanup scope. IT-ToolBox is not a dependency of Remove-Old-Files; it simply complements the SQL history.

## Testing the Account, Not Just the Code

A cleanup script working from my administrator session is one thing. Running it unattended under a different account is another.

Before preparing this release, I installed the SQL schema in my Windows file-server lab and exercised the complete cleanup workflow. The repository includes an acceptance script that generates its own disposable test data and runs these checks.

| Live SQL acceptance | Observed result |
| --- | --- |
| ReportOnly and WhatIf across two rules | 8 candidates; no files removed or history written |
| First execution | 8 eligible files deleted |
| Introduce an old read-only file | Partial job; failed rule recorded |
| Remove the read-only attribute and retry | Successful run; earlier failure retained in SQL |

Three real job attempts produced six rule records, as expected. The results were also inspected in SQL, not simply inferred from what the command printed.

The final step was to test the solution through Windows Task Scheduler, rather than from an interactive PowerShell session.

The scheduled job successfully removed four eligible files while leaving seven untouched. I then introduced a read-only file to simulate a cleanup failure. The task returned exit code `1` and preserved the file. After removing the read-only attribute, the next execution completed successfully with exit code `0`.

These tests confirmed that the solution behaves as expected when executed through Windows Task Scheduler, including when something goes wrong.

It is not a certification of every possible Windows environment: these were on-demand runs on a local lab server, not tests of every service identity, remote share, recurring trigger or SQL authentication mode. I recommend repeating them under your intended task identity. The [verification notes](https://github.com/SingularVector/Remove-Old-Files/blob/v2.0.0/docs/verification.md) distinguish the interactive SQL evidence from the scheduler evidence.

## When I Would Use It

For a one-off cleanup in a single directory, I would still use the short PowerShell example from my original article. Setting up SQL Server rules just for that would not make much sense.

If, on the other hand, you are responsible for recurring cleanup jobs, different applications have different retention requirements, and you need to explain what was removed or why a scheduled job failed, this is the solution I would use.

The complete project is MIT-licensed. The source, SQL installer, example data generator, acceptance tests and deployment documentation are available in the repository. Start with a disposable lab, review the HTML report and then decide whether to enable deletion.

[**Download Remove-Old-Files 2.0.0**](https://github.com/SingularVector/Remove-Old-Files/releases/tag/v2.0.0) · [Implementation and operations guide](https://github.com/SingularVector/Remove-Old-Files/blob/v2.0.0/docs/implementation-guide.md)

If you give Remove-Old-Files a try, let me know how it goes. Suggestions are always welcome!

Need help with your own automation? Feel free to [get in touch]({{ '/about/' | relative_url }}).
