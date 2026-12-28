---
title: "What Happens If My Automation Stops Halfway Through?"
date: 2027-01-30
description: "See how retrying a partially completed job can duplicate data, and use a simple Bash experiment to understand idempotent automation."
categories:
  - Linux
  - DevOps
tags:
  - bash
  - automation
  - idempotency
  - troubleshooting
---

Suppose you have a script that collects information from a list of servers and writes the results to a CSV file. Halfway through the execution, one of the servers stops responding and the script fails.

You fix the problem and run the script again.

What happens to the information we collected before the failure? Will we end up with two entries for each of the servers we had already processed?

This is something worth considering when writing an automation, particularly if we are going to configure it to retry automatically.

## Let's interrupt a report

For this little exercise, we don't need any actual servers. Open Bash in a new, empty practice directory and save the following as `inventory.csv`:

```csv
Server,Status
WEB01,Online
APP01,Online
SQL01,Online
```

Imagine our script creates a report with a header and writes one record at a time. It fails after collecting the information for the first server.

We can reproduce the resulting file with a single command:

```bash
head -n 2 inventory.csv > report.csv
```

`head -n 2` takes the first two lines of the file: the CSV header and the record for WEB01.

Now suppose the retry keeps our existing report and appends the data it collects from all three servers:

```bash
tail -n +2 inventory.csv >> report.csv

cat report.csv
```

`tail -n +2` starts reading at the second line, so we don't append another header. The `>>` operator sends its output to the end of the report.

Here's what we get:

```csv
Server,Status
WEB01,Online
WEB01,Online
APP01,Online
SQL01,Online
```

The retry completed successfully, but we have four records describing only three servers. Bash did exactly what we asked it to do :)

For more on how these redirection operators work, see [Linux Redirection and Pipes]({% post_url 2026-11-16-linux-redirection-and-pipes %}).

## Think about the result we want

If the purpose of this report is to show the current state of our inventory, we don't need to append anything. We can generate the entire report from the input instead:

```bash
cat inventory.csv > report.csv

cat report.csv
```

With a single `>`, Bash replaces the file's contents rather than appending to them. Repeat those two commands and you'll still have exactly three server records.

This is an example of **idempotency**: applying the same operation repeatedly leaves the intended result unchanged. In our case, with the same input, that result is a report containing one record per server.

It is not the same as guaranteeing that the operation runs only once. The second execution actually writes the file again, and its modification date may change. What matters here is that the contents are the same.

If this were a historical log rather than an inventory snapshot, overwriting the file would obviously be the wrong solution.

## What if writing the report fails?

There is still one thing I don't particularly like about our script: Bash opens and truncates the destination before `cat` reads the input. If reading fails, we might lose the previous complete report.

For a small inventory like this I would write the new report to a temporary file first:

```bash
# Write the new report, then replace the old one only on success.
cat inventory.csv > report.tmp.csv && mv -f report.tmp.csv report.csv
```

The `&&` operator runs the second command only if the first one succeeds. The `mv` command then replaces the previous report; `-f` allows replacement without an interactive prompt.

We can also simulate a failure by asking Bash to read a file that doesn't exist:

```bash
cat missing.csv > report.tmp.csv && mv -f report.tmp.csv report.csv

cat report.csv
```

The first command reports an error, but our previous report is still there. Rerunning the example with `inventory.csv` recreates the temporary file and publishes a complete report.

This example assumes one writer, a complete input file and two regular output filenames in the same practice directory. In a real inventory, check that collection succeeded before replacing the report. Preparing a temporary file protects the previous report during generation, not against every possible failure during replacement or a loss of power.

## Not everything is a report

Some operations have side effects that cannot simply be overwritten. Sending an email twice, for example, means sending two emails. Recording a database event twice may create two events unless we give each operation a stable identifier and enforce its uniqueness.

Before adding automatic retries to an automation, I would ask myself which operations can run again safely and which need a way to recognise work that has already been completed.

I'd rather be able to start a failed job again without having to edit the input file, remove the first few rows from the report or remember where I left off :)
