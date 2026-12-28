---
title: "I Deleted a Large Log. Why Is the Disk Still Full?"
date: 2026-12-30
categories:
  - Linux
tags:
  - linux
  - troubleshooting
  - filesystems
description: "Use lsof to find deleted files that still take up disk space, then count each file once with a small Python utility."
---

You delete a large log, check the disk again, and the space you expected to get back is still in use. Where did the file go?

I tried this on my RHEL 10 VM with a 32 MiB file and two processes that had it open. After I removed the file, `du` showed an empty directory. Both processes could still read the file.

## Find the process holding it open

On the affected Linux machine, start with:

```bash
sudo lsof -nP +L1
```

`lsof` lists open files. `+L1` selects open files with fewer than one link. The `-nP` options skip hostname and service-name lookups. In my lab I narrowed the output to the two test processes. Here are the relevant columns:

```text
COMMAND    PID  TYPE  DEVICE  SIZE/OFF  NLINK      NODE
sleep    17734   REG   253,0  33554432      0  17812946
sleep    17759   REG   253,0  33554432      0  17812946
```

Both rows had `demo.log (deleted)` in the name column. The PIDs are different, but the device and inode are the same. That’s one 32 MiB file with two holders. If you add the two sizes, you’ll go looking for another 32 MiB that was never there :)

## Why df and du disagree

`rm` removed the name from the directory, so `du` could no longer find it. The open file descriptors still referred to the file. The filesystem could reclaim its storage once the last holder closed it.

If the distinction between a name and the file itself is unfamiliar, I covered it in [Two Names, One File: Understanding Linux Links]({% post_url 2026-11-18-linux-hard-and-symbolic-links %}).

I stopped the first process and ran `lsof` again. The second process was still there holding the same inode. I stopped that one too. The immediate `df -B1 /` reading was unchanged, but on a later check the **Used** column had dropped from 5,925,126,144 to 5,891,571,712 bytes. That’s exactly 32 MiB. Both readings refer to the whole filesystem, so on a busy machine other writes can affect the difference you see.

If you’re unsure which filesystem to check, start with [Before Moving Files, Check the Filesystem]({% post_url 2026-12-05-which-filesystem-holds-your-files %}).

## Count the file once

I wrote [open-deleted-files.py](https://github.com/SingularVector/open-deleted-files) for when the list is long enough that I don’t want to match up device and inode numbers by eye. Clone the repository on a Linux machine with Python 3.6 or later installed:

```bash
git clone https://github.com/SingularVector/open-deleted-files.git
cd open-deleted-files
```

Run it with a path on the filesystem you want to check:

```bash
sudo python3 open-deleted-files.py /var/log
```

The path selects the filesystem, not the directory. If `/var/log` is on the root filesystem, the script can find deleted files held open elsewhere on that same filesystem too.

The script shows one row per file, with all the visible PIDs that hold it open. It sorts by allocated bytes and shows the logical file size separately. Those numbers can differ if, for example, a file has holes that take up no blocks. The allocation figure describes the file at scan time. It isn’t a promise of how much space `df` will gain.

The script looks at open file descriptors under Linux’s `/proc`. If permissions block part of the scan, it reports that. Processes can open or close descriptors while the scan is running, and a file held only by a memory mapping can escape this check. [Linux manual · Process file descriptors](https://man7.org/linux/man-pages/man5/proc_pid_fd.5.html)

Once you know which process owns the descriptor, check how the service normally reopens its logs. In the lab I could stop both processes because their only job was to hold the file open. On a real server I’d check the service’s log rotation procedure first.

Have you run into this yourself? I'd be curious to know which process was holding the file open.
