---
title: "My Scheduled PowerShell Script Cannot Access the Network Share"
date: 2027-01-21
description: "Troubleshoot missing mapped drives and access denied errors by checking the Windows scheduled task's identity, logon type and permissions."
categories:
  - PowerShell
tags:
  - PowerShell
  - automation
  - Task Scheduler
  - Windows
  - troubleshooting
---

Suppose we have a PowerShell script that generates a report and saves it to a network share. We can run it from our desktop without any problems, but as soon as we schedule it the script can no longer access the destination.

Before changing the script, I would check two things: whether the path is available to the scheduled process and whether that process can authenticate to the file server.

## Where did my drive go?

Let's say I have mapped the share `\\FS01\Reports` to drive `R:`. From my interactive PowerShell session, I can happily write a report to `R:\DailyReport.csv`.

The drive letter, however, belongs to a Windows logon session. A scheduled process running in a different session may not have that mapping, even if it runs under my username.

Instead, I would use the UNC path directly:

```powershell
$reportPath = '\\FS01\Reports\DailyReport.csv'
```

A UNC (Universal Naming Convention) path identifies the server and share without relying on a mapped drive. It does not give our script permission to access them. If the task still fails with the UNC path, we need to look at the account and how Windows logs it on.

## Who is actually running the script?

On Windows, open Windows PowerShell and look at the task's principal (the security identity Windows uses to run it):

```powershell
$task = Get-ScheduledTask -TaskName 'DailyReport' -TaskPath '\'

$task.Principal | Select-Object UserId, LogonType, RunLevel
```

Replace the task name and folder with the ones from your own scheduler. You may need administrative rights to inspect somebody else's task.

There are three common choices worth distinguishing:

| Task logon type | What it means for our script |
| --- | --- |
| `Interactive` | Runs using an existing interactive logon. The user must be signed in. |
| `Password` | Windows can log the account on to run the task without an interactive session. Network access still depends on the account and permissions. |
| `S4U` | Runs without storing the user's password, but does not provide the network access this example requires. |

In Task Scheduler, the option *Do not store password* for a user running whether logged on or not is particularly easy to overlook. The resulting S4U logon is restricted to local resources.

Changing the task to *Run with highest privileges* is not a solution to a missing drive mapping, an unsuitable logon type or missing permissions on a remote server.

## Check the connection from the task itself

Use a disposable share and a small, existing text file that the scheduled account is supposed to be able to read. On the machine running the task, prepare a local directory such as `C:\TaskLab` that the account can write to.

Save this as `C:\TaskLab\Test-Share.ps1`, replacing the server and share with your lab values:

```powershell
$logPath = 'C:\TaskLab\share-probe.log'
$probePath = '\\FS01\AutomationLab\probe.txt'

# Record the actual Windows identity, not the interactive user's identity.
[System.Security.Principal.WindowsIdentity]::GetCurrent().Name |
    Set-Content -LiteralPath $logPath -ErrorAction Stop

# Try to read the file without changing anything on the server.
try
{
    $null = Get-Content -LiteralPath $probePath -TotalCount 1 -ErrorAction Stop

    Add-Content -LiteralPath $logPath -Value 'Read succeeded.' -ErrorAction Stop
}
catch
{
    Add-Content -LiteralPath $logPath -Value $_.Exception.Message -ErrorAction Stop

    exit 1
}
```

Create a separate, on-demand diagnostic task using the same account, logon type and PowerShell executable as the job you are investigating. Use `-File C:\TaskLab\Test-Share.ps1` as its script argument. There is no need to run the actual report job just to see if the share is accessible.

The local log tells us which identity ran the script and whether it could read the file. A successful read does not prove that the account can also create or change reports; check those permissions separately using disposable data.

## Give the job the access it actually needs

For an SMB share, check both share and filesystem permissions for the identity accessing the remote server. In a domain environment, I would prefer a dedicated automation identity, or a supported managed service account, over making my personal administrator account responsible for a daily job.

If an application requires a separate credential, that is a different problem. See [Storing credentials in a PowerShell script]({% post_url 2019-02-26-Store-Credentials-in-PowerShell-Script %}) for the considerations around that.

The idea is to make the task independent of my desktop session. If my signing out, changing my password or removing a mapped drive stops an unrelated automation, I would probably want to revisit how that job was designed :)

### References

- [Microsoft documentation on Windows logon sessions and mapped drives](https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/mapped-drives-not-available-from-elevated-command)
- [Task Scheduler logon types](https://learn.microsoft.com/en-us/windows/win32/api/taskschd/ne-taskschd-task_logon_type)
