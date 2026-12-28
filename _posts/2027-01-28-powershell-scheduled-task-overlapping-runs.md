---
title: "What Happens When Your Scheduled PowerShell Job Is Still Running?"
date: 2027-01-28
description: "Understand how Windows Task Scheduler handles overlapping runs and choose a policy that matches what your PowerShell automation does."
categories:
  - PowerShell
tags:
  - PowerShell
  - automation
  - Task Scheduler
  - Windows
---

Imagine a script that collects data every five minutes and writes the result to a CSV file. Most of the time the script takes less than a minute, so we never really think about what happens when the next execution begins.

Then one day the data source takes eight minutes to respond.

Do we start another copy of the script, wait for the first one or skip this execution? These are three very different decisions, and I would rather make that choice when setting up the automation than discover it by looking at a broken report.

## What does Task Scheduler do?

In Windows Task Scheduler, open the task's properties and look at the *Settings* tab. At the bottom there is a setting for what to do if the task is already running.

Let's take our hypothetical five-minute job. The first execution starts at 09:00 and would normally finish at 09:08 on this particular slow run.

| Setting | What happens at 09:05 |
| --- | --- |
| Do not start a new instance | The second execution is skipped. |
| Queue a new instance | The second execution waits until the running one completes. |
| Run a new instance in parallel | Both executions run at the same time. |
| Stop the existing instance | The first execution is stopped to make way for the new one. |

For a task that periodically refreshes an inventory, skipping an execution may well be the sensible choice. If each execution processes a distinct batch of work that must not be missed, waiting might make more sense, although we still need the script to know which batch it should process.

Running in parallel may be fine if the executions work on independent data. Stopping an existing instance is the option I would be particularly careful about: the script might be halfway through saving a file when Windows stops it.

## What is the task configured to do?

We can inspect this setting without changing the existing task. From Windows PowerShell:

```powershell
$task = Get-ScheduledTask -TaskName 'DailyReport' -TaskPath '\'

$task.Settings.MultipleInstances
```

Replace the name and task folder with your own. The scheduler calls the four policies `IgnoreNew`, `Queue`, `Parallel` and `StopExisting` in its task definition.

To understand the setting in your own environment, try it with a separate lab task. A PowerShell script containing nothing more than the following command is enough to keep one instance busy for longer than a minute:

```powershell
Start-Sleep -Seconds 90
```

Give the lab task two one-time triggers a minute apart and watch its state and history in Task Scheduler (enable task history if necessary). Choose a different instance policy and repeat with two fresh trigger times, after all lab instances have finished. There is no need to interrupt a production job just to find out how the setting behaves.

## What if two jobs touch the same data?

The scheduler's instance policy applies to instances of the *same registered task*. It does not prevent somebody from starting the script manually, or another task from running a different script against the same CSV file.

That is a distinction worth making. The [New-LogEntry function]({% post_url 2026-10-24-PowerShell-New-LogEntry-Revised %}) coordinates concurrent writes to a log file from processes using the same implementation. That protects a particular shared resource, but it does not prevent two complete automation jobs from trying to process the same input.

Depending on what the jobs do, we might need separate output files, a shared lock or a way of claiming each piece of work only once. If several servers process the same work, a local Task Scheduler setting cannot coordinate those servers either.

In [What Happens If My Automation Stops Halfway Through?]({% post_url 2027-01-14-automation-idempotency %}), I looked at what happens when we retry a failed operation. Making a retry safe does not necessarily make two simultaneous executions safe.

For a simple scheduled cleanup or inventory job, I would normally start with *Do not start a new instance*, provided an occasional skipped execution is acceptable. If a job regularly takes longer than its schedule allows, it is time to review the interval or the design of the job.

After all, starting more copies of a slow script doesn't necessarily make the work finish any sooner :)

### References

- [Task Scheduler multiple-instance policies](https://learn.microsoft.com/en-us/windows/win32/taskschd/taskschedulerschema-multipleinstancespolicy-settingstype-element)
