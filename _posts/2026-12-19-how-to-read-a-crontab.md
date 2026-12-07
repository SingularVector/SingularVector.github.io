---
title: "How to Read a Crontab on Linux"
date: 2026-12-19
categories:
  - Linux
tags:
  - cron
  - rhcsa
  - linux
description: "Learn what the five crontab fields mean, read a weekday schedule, and practise writing a cron expression of your own."
---

Suppose someone asks you when a report runs and sends you this line.

```cron
30 8 * * 1-5 /home/singularvector/bin/report.sh
```

It runs at **08:30, Monday to Friday**. The trick is knowing where the schedule ends and the command begins.

On Linux, **cron** runs scheduled commands. A **crontab** is the table that tells it what to run and when. These examples use the format of a personal crontab, where the command runs as the user who owns the table.

**Cronie** is an implementation of cron used on distributions such as Fedora. It provides `crond`, the background service that runs scheduled jobs, and `crontab`, the command you use to manage your schedule. The five fields shown here are common across traditional cron implementations. For implementation-specific options, check the manual on your system.

## Read the five fields

![The schedule 30 8 * * 1-5 means minute 30, hour 8, any day of the month, any month, and Monday to Friday. The script path is the command.]({{ '/assets/images/crontab/five-fields.svg' | relative_url }})

The first two fields read in the opposite order from a clock. For 08:30, write the **minute first** (`30`), then the **hour** (`8`). Cron uses a 24-hour clock, so half past eight in the evening would be `30 20`.

| Field | Values | This example |
| --- | --- | --- |
| Minute | 0–59 | `30` |
| Hour | 0–23 | `8` |
| Day of month | 1–31 | `*` |
| Month | 1–12 | `*` |
| Day of week | 0–7, with 0 and 7 both meaning Sunday | `1-5` |

An asterisk means **any value in this field**. Here the two asterisks let the job run in any month and on any date that falls on a weekday. The range `1-5` includes both ends, Monday through Friday.

## Read a step

```cron
*/15 * * * * /home/singularvector/bin/report.sh
```

In the minute field, `*/15` selects minutes **00, 15, 30 and 45** of every hour. If you add the entry at 08:07, the next matching time is 08:15. Cron matches the clock, so there's no need to count 15 minutes from when you saved the entry.

One detail worth knowing with Cronie. If you restrict **both** the day of month and the day of week, either day field can match. For example, `0 8 1 * 1` runs at 08:00 on the first of each month **and** every Monday. With one day field set to `*`, the other one supplies the restriction, as in the weekday example above.

## Try it on paper

1. When would `45 17 * * 5` run?
2. How would you write a schedule for 06:10 every day?

<details markdown="1">
<summary>Show the answers</summary>

1. At **17:45 every Friday**.
2. `10 6 * * *`. Put the command after the fifth field to make it a job.

</details>

On a Linux lab machine with cron installed, `crontab -l` lists your personal crontab without editing it. If you look at `/etc/crontab` instead, there is an extra field between the schedule and the command. It names the account that will run the job.

[Read the Cronie crontab manual](https://man7.org/linux/man-pages/man5/crontab.5.html) for the full syntax.
