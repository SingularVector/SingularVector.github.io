---
title: "Why Can't I Unmount My Linux Filesystem?"
slug: linux-unmount-target-is-busy
date: 2026-12-29
categories:
  - Linux
tags:
  - linux
  - filesystems
  - troubleshooting
  - rhcsa
description: "Find out why Linux reports target is busy when unmounting a filesystem, using fuser and lsof to distinguish open files from working directories."
---

You are about to unmount a filesystem and Linux tells you:

```text
umount: /data: target is busy.
```

You've stopped the service that was using it, but the filesystem is still busy. Perhaps you left a terminal open in a directory under `/data`. That alone can be enough to prevent an unmount.

Let's reproduce the problem and find out what is actually keeping the filesystem in use.

## Make a filesystem busy

For this exercise, use a Linux lab machine with `fuser` (from the psmisc package), `lsof` and the usual util-linux tools. You'll need permission to mount a filesystem. We don't need an extra disk or partition: a small temporary filesystem will do.

In your first terminal, create a new directory:

```bash
mkdir /tmp/sv-mount-lab
```

If it already exists, stop here rather than reuse it.

```bash
sudo mount -t tmpfs -o size=16M,uid="$(id -u)",gid="$(id -g)",mode=0700 tmpfs /tmp/sv-mount-lab

findmnt --mountpoint /tmp/sv-mount-lab
```

`tmpfs` uses virtual memory rather than a dedicated disk, and here we limit it to 16 MiB. The ownership and mode options make its root directory accessible to our user. Anything we put in this temporary filesystem will disappear when we unmount it.

Only continue once `findmnt` confirms that our new `tmpfs` is mounted. Create a small file:

```bash
printf 'example log\n' > /tmp/sv-mount-lab/demo.log
```

Open a **second terminal** running Bash and run:

```bash
cd /tmp/sv-mount-lab
tail -f demo.log
```

Leave it running and return to the first terminal, which should still be outside the mount. Try to unmount it:

```bash
sudo umount /tmp/sv-mount-lab
```

We should get the familiar `target is busy` error.

There are two processes involved. Bash has its current working directory inside the filesystem. Tail inherits that directory and also opens the log file for reading. Linux can't normally unmount the filesystem while these references exist.

![Bash holds the mount's root directory as its working directory. Tail inherits that reference and also holds an open file descriptor for demo.log.]({{ '/assets/images/linux-storage/busy-mount.svg' | relative_url }})

## Which processes are using it?

The first tool I would reach for is `fuser`:

```bash
sudo fuser -vmM /tmp/sv-mount-lab
```

- `-v` displays details such as the PID, command and access type.
- `-m` looks for processes using the filesystem, not just the named directory.
- `-M` requires the supplied path to be a mount point.

That last option is worth remembering. Pointing the command at an ordinary directory with `-m` could otherwise inspect the whole filesystem containing it.

Look for Bash and tail in the `COMMAND` column. In the verbose `ACCESS` column, `c` denotes a working directory, `f` an open file and `F` a file open for writing.

## What exactly are they holding?

We know which processes to look at, but I'd also like to see which files or directories they are using.

```bash
sudo lsof +f -- /tmp/sv-mount-lab
```

The `+f` option tells `lsof` to interpret the argument as a filesystem. The `--` separates the options from the mount point.

Look at the `FD` (file descriptor) and `NAME` columns. An entry marked `cwd` refers to a process's current working directory. A numbered descriptor followed by `r` refers to a file open for reading.

In our exercise, we expect these three relevant references, irrespective of the actual PIDs or descriptor number:

| Process | FD | What it holds |
| --- | --- | --- |
| bash | `cwd` | Mount root |
| tail | `cwd` | Mount root |
| tail | Number + `r` | `demo.log` |

Bash doesn't need to have a log file open to hold the mount busy.

## Release the filesystem

Return to the second terminal and stop tail with Ctrl+C. From the first terminal, try to unmount again:

```bash
sudo umount /tmp/sv-mount-lab
```

Still busy? Bash is sitting in that directory. Repeat the same `fuser` or `lsof` command and Bash should now be the only lab process holding the mount.

In the second terminal, move out of the mount:

```bash
cd /
```

Now return to the first terminal and unmount the temporary filesystem. Remove the empty mount-point directory only if that succeeds:

```bash
sudo umount /tmp/sv-mount-lab && rmdir /tmp/sv-mount-lab
```

No processes needed to be forcibly killed, and we didn't need to reboot anything. :)

## What about a real server?

Start by checking the mount itself, especially if the path contains other mounted filesystems:

```bash
findmnt -R --mountpoint /data
```

Replace `/data` with your actual mount point. The `-R` option includes nested mounts. If there are any, investigate them before trying to unmount the parent.

You might be tempted to use `fuser -km`, which by default sends SIGKILL to processes using the filesystem. A backup could be running, an application could be writing to a database, or someone might have work open on that mount. Similarly, a lazy unmount (`umount -l`) detaches the mount now but does not release existing references immediately.

Identify the processes, understand what they are doing and arrange for them to release the filesystem cleanly. If the mount is still busy and the process listings are inconclusive, consider other mount namespaces, such as those used by containers, before concluding that nobody is using it.

I'd rather spend a minute finding out what is holding a filesystem than force it out of the way and find out what was using it afterwards.

### Further reading

- [Before Moving Files, Check the Filesystem]({% post_url 2026-12-05-which-filesystem-holds-your-files %})
- [fuser(1)](https://man7.org/linux/man-pages/man1/fuser.1.html)
- [lsof(8)](https://man7.org/linux/man-pages/man8/lsof.8.html)
- [findmnt(8)](https://man7.org/linux/man-pages/man8/findmnt.8.html)
- [umount(8)](https://man7.org/linux/man-pages/man8/umount.8.html)
