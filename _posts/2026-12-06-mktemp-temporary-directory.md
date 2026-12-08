---
title: "mktemp: Give Your Script Its Own Temporary Directory"
slug: mktemp-temporary-directory
date: 2026-12-06
categories:
  - Linux
tags:
  - bash
  - scripting
  - linux
  - temporary-files
description: "Create a private temporary directory with mktemp and have your Bash script clean it up when it exits."
---

A script needs somewhere to unpack an archive or prepare a report. `/tmp/report` sounds reasonable, until another run uses the same directory. Or yesterday's files are still there, patiently waiting to become today's input.

We could keep inventing directory names, but there is a command for that already :)

## Create a temporary directory

Run this in your terminal:

```bash
mktemp -d
```

The `-d` makes a directory. Each call creates a new one and prints its path. Try it twice and you’ll see two different paths. When you’re done, use `rmdir` with each printed path to remove the empty directories.

## Clean it up when the script exits

In a script, capture the path with `$(...)` so you can use it again. Save this example as `report.sh` and run it with `bash report.sh`.

```bash
#!/usr/bin/env bash

work_dir=$(mktemp -d) || exit 1
trap 'rm -rf -- "$work_dir"' EXIT

echo "Report prepared" > "$work_dir/report.txt"
cat "$work_dir/report.txt"
```

If `mktemp` fails, `|| exit 1` stops the script before it tries to use the directory. Once creation succeeds, `trap` tells Bash to run the cleanup command on exit. The outer single quotes leave `$work_dir` for Bash to expand when the trap runs, so keep that variable pointing to the directory you created.

The cleanup deletes the temporary directory and its contents. The double quotes keep the path together, and `--` marks the end of the options to `rm`. If you want to keep the report, copy it somewhere permanent before the script exits. A crash or forced kill can leave the directory behind.

### Further Reading

- [mktemp command reference](https://man7.org/linux/man-pages/man1/mktemp.1.html)
- [Bash manual: expansions and the trap builtin](https://man7.org/linux/man-pages/man1/bash.1.html)
