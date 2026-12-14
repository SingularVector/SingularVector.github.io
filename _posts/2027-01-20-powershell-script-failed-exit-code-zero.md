---
title: "Your PowerShell Script Failed. Why Is the Exit Code Still Zero?"
date: 2027-01-20
categories:
  - PowerShell
tags:
  - powershell
  - automation
  - error-handling
  - exit-codes
description: "See why a PowerShell script can report an error and still exit with code zero, and how to communicate a failed job to its scheduler."
---

Suppose an overnight report has failed. The log contains an error, the report is missing, and yet the scheduler says the job ran successfully.

Both can be true. An error reported by a PowerShell command and the exit code returned by the PowerShell process are two different things.

## An error and an exit code of zero

Let's reproduce this without a scheduled task or a server. In a new practice directory, save these two lines as `report.ps1`:

```powershell
Write-Error 'Could not generate the report.'
Write-Host 'Job finished.'
```

From a PowerShell 7 terminal with `pwsh` on the PATH, run the script in a **separate PowerShell process**:

```powershell
pwsh -NoProfile -File ./report.ps1
$LASTEXITCODE
```

The first command launches PowerShell, runs the script and waits for the process to end. `$LASTEXITCODE` contains the exit code returned by that process. Check it immediately after the invocation.

In a clean PowerShell 7 session, the result is an error message, the text `Job finished.` and an exit code of **0**. The scheduler would have been quite happy with our report :)

`Write-Error` produces a non-terminating error by default. Execution continues, so the script finishes normally even though the operation it was supposed to perform failed.

## What if the error stops the script?

Change the first line of `report.ps1` to:

```powershell
Write-Error 'Could not generate the report.' -ErrorAction Stop
```

Run the same two commands again. The final message is no longer printed, and the process returns **1**.

The `-ErrorAction Stop` argument makes the error terminating. If it escapes the script when launched using `pwsh -File`, PowerShell reports an unsuccessful process exit. Setting `$ErrorActionPreference = 'Stop'` in the script would also make this particular error terminating.

For more on when to use either approach, see [PowerShell Exception Handling]({% post_url 2019-01-03-PowerShell-Error-Handling %}).

## Catching the error is not the same as returning failure

Now let's add a handler. Replace the contents of `report.ps1` with:

```powershell
try
{
    Write-Error 'Could not generate the report.' -ErrorAction Stop
}
catch
{
    Write-Warning $_.Exception.Message
}

Write-Host 'Job finished.'
```

Run the script again using `pwsh -NoProfile -File ./report.ps1` and check `$LASTEXITCODE`. We are back to **0**.

We caught the error, displayed a warning and allowed the script to finish normally. That can be exactly what we want for a recoverable error, but the failure to generate our report is not one of those.

Add `exit 1` inside the `catch` block, immediately after `Write-Warning`. Running the same experiment now returns **1**. The last message is no longer reached.

This is where I prefer to make the decision: a function that cannot do its job should throw or return a result that describes the problem. The script responsible for the entire scheduled job can then decide whether that problem makes the job unsuccessful.

There is no need for a function imported into somebody else's PowerShell session to start exiting processes on their behalf.

## What about external commands?

There is another boundary worth checking if your automation calls an executable. Save this as `report.ps1` in the same practice directory:

```powershell
# Use a child process to simulate a tool returning a nonzero status.
pwsh -NoProfile -Command 'exit 7'
Write-Host "Child process returned $LASTEXITCODE"
```

Run it with `pwsh -NoProfile -File ./report.ps1` as before. With the default native-command error settings, the child returns **7**, but our report script's process returns **0**. The inner exit code has not automatically been returned to the scheduler.

If this tool's contract says every nonzero value represents failure, we can make the outer script propagate it:

```powershell
pwsh -NoProfile -Command 'exit 7'
$exitCode = $LASTEXITCODE

if ($exitCode -ne 0)
{
    exit $exitCode
}
```

The outer process now returns **7**. Real tools may define some nonzero codes as successful outcomes with differences, so always check the tool's documented exit codes. Recent PowerShell versions can also integrate native exit codes with their error preferences; the examples above use `-NoProfile` and the default setting.

## What did the scheduler actually receive?

Here are the results observed with PowerShell 7.7.0 on macOS using `pwsh -NoProfile -File`:

| Script behaviour | Process exit code |
| --- | ---: |
| Non-terminating error, then normal completion | 0 |
| Unhandled terminating error | 1 |
| Terminating error caught, then normal completion | 0 |
| Handler explicitly exits with 1 | 1 |
| External command exits with 7, script completes normally | 0 |
| Script explicitly propagates the external code | 7 |

The invocation method matters. For example, `pwsh -Command` uses different rules for deriving the process exit status from the last command; these experiments use `-File` throughout for the outer script.

Logs are there to tell us what happened. An exit code is there to let the program that launched the script know whether its job succeeded. I would not want that program to have to search a log file to work out whether the task needs attention.

When testing an unattended job, check the expected output as well as its exit code, and deliberately test a failure. A zero is useful only if the script actually uses it to mean success.

### References

- [PowerShell executable command line and exit codes](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_pwsh)
- [PowerShell automatic variables, including LASTEXITCODE](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_automatic_variables)
