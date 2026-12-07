---
title: "Compare Two CSV Files in PowerShell by ID"
date: 2026-12-23
categories:
  - PowerShell
tags:
  - powershell
  - csv
  - automation
description: "Match CSV rows by a unique ID and see which records were added, removed or changed with a standalone PowerShell script."
---

When I was working on HR-to-Active Directory automation, I had to work out what had changed between exports. Say someone moved to Engineering. I wanted to see their old department and their new one, even if their row had moved halfway down the file. Sure, I could scan the logs (I've written separately about [logging with New-LogEntry]({% post_url 2026-10-24-PowerShell-New-LogEntry-Revised %})), but that meant going through thousands of lines to find the information. And I had to provide *evidence*, so I couldn't simply bring up a log line :)

That's why I wrote `Compare-CsvByKey.ps1`. Give it two CSVs and the column that identifies each record, and it shows you what changed.

## Compare the exports

I've put two small test files next to the script in the [Compare-CsvByKey folder on GitHub](https://github.com/SingularVector/PowerShell-Functions/tree/master/utilities/Compare-CsvByKey). In the sample, one employee changes department, one disappears from the export, and one appears for the first time. You can try it in PowerShell 7 from that folder:

```powershell
./Compare-CsvByKey.ps1 -BeforePath ./before.csv -AfterPath ./after.csv -Key EmployeeID
```

| Status | Key | Column | Before | After |
| --- | --- | --- | --- | --- |
| Changed | 1005 | Department | Operations | Engineering |
| Removed | 1009 | | | |
| Added | 1012 | | | |

Here, **Removed** means the ID is absent from the second file. The export alone tells us nothing about what happened to that employee.

## Why the ID matters

The key answers a simple question: which row in the second file represents the same record? Here it's `EmployeeID`, so shuffling the rows has no effect. Once two rows are matched, we can compare the department, title and other fields one by one.

Comparing only the ID would miss the department change. Comparing complete rows would show that one old row and one new row differ. Matching the ID first lets us report the change as one line with the old and new values side by side.

Use a column that is unique in each file. If an ID is blank or appears twice, the script stops before reporting any changes. It needs a clear match before it can say what changed.

## Save the results

The script returns PowerShell objects. When you need to pass the report to someone else, pipe the same command to `Export-Csv`:

```powershell
./Compare-CsvByKey.ps1 -BeforePath ./before.csv -AfterPath ./after.csv -Key EmployeeID |
    Export-Csv ./changes.csv -NoTypeInformation
```

Both input files stay as they were. The new report contains only the differences.
