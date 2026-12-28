---
title: "Why Can't I Unmount My Linux Filesystem?"
slug: linux-unmount-target-is-busy
categories:
  - Linux
tags:
  - linux
  - filesystems
  - troubleshooting
  - rhcsa
description: "Find out why Linux reports target is busy when unmounting a filesystem, using fuser and lsof to identify the processes holding it open."
---

You are about to unmount a filesystem and Linux tells you:

```text
umount: /data: target is busy.
```

The service you were working on might not even be running anymore. So what is still using the filesystem?

An application with an open file is the obvious suspect, but something as simple as leaving a terminal in a directory under `/data` can prevent us from unmounting it. Let's reproduce both situations and see how to tell them apart.

## Let's Make a Filesystem Busy

For this exercise, use a Linux lab machine with `fuser` (from the psmisc package) and `lsof` installed. We don't need an extra disk or partition: a small temporary filesystem will do.

Open a terminal outside the mount point and create a new directory:

```bash
mkdir /tmp/sv-mount-lab
```

If the directory already exists, stop here rather than reuse it.

```bash
sudo mount -t tmpfs -o size=16M,uid="$(id -u)",gid="$(id -g)",mode=0700 tmpfs /tmp/sv-mount-lab

findmnt --mountpoint /tmp/sv-mount-lab
```

Here we mount a `tmpfs` limited to 16 MiB, accessible to our user. Its contents will disappear when we unmount it. Once `findmnt` confirms that our new filesystem is mounted, create a small file:

```bash
printf 'example log\n' > /tmp/sv-mount-lab/demo.log
```

Open a second Bash terminal and run:

```bash
cd /tmp/sv-mount-lab

tail -f demo.log
```

Leave it running and return to the first terminal:

```bash
sudo umount /tmp/sv-mount-lab
```

We should now get the familiar `target is busy` error.

There are two processes involved here. Bash has its current working directory inside our mount, and `tail` inherits that directory and keeps the log file open. The kernel cannot unmount the filesystem normally while these references exist.

![The temporary filesystem is busy because Bash has its working directory inside the mount and tail has both a working directory and an open log file there.]({{ '/assets/images/linux-storage/busy-mount.svg' | relative_url }})

## Who Is Using the Filesystem?

The first tool I would reach for is `fuser`:

```bash
sudo fuser -vmM /tmp/sv-mount-lab
```

- `-v` gives us a verbose view, including the user, PID, access type and command.
- `-m` looks for processes using the filesystem, not just the directory itself.
- `-M` requires the supplied path to be a mount point.

Look for Bash and `tail` in the output. In the `ACCESS` column, `c` denotes a current directory and `f` an open file (`F` if open for writing).

We now know which processes to investigate, but we can get a little more information before deciding what to do with them.

## Which File or Directory?

```bash
sudo lsof +f -- /tmp/sv-mount-lab
```

The `+f` option tells `lsof` to interpret the argument as a filesystem. The `--` separates the options from the mount point.

Look at the `FD` and `NAME` columns. An entry marked `cwd` points to a process's current working directory. A numbered file descriptor followed by `r` indicates a file open for reading. In our case, look for `demo.log` under `tail`.

The distinction is important. A shell does not need to have a log file open to hold the mount busy.

## Release the Filesystem

Return to the second terminal and stop `tail` with Ctrl+C. Try to unmount from the first terminal again:

```bash
sudo umount /tmp/sv-mount-lab
```

Still busy? Bash is sitting in that directory. Back in the second terminal, move out of the mount (assuming your home directory is outside it):

```bash
cd ~
```

We can now unmount from the first terminal and remove our empty lab directory:

```bash
sudo umount /tmp/sv-mount-lab && rmdir /tmp/sv-mount-lab
```

No processes needed to be forcibly killed, and we didn't need to reboot anything. :)

## What About a Real Server?

You may be tempted to use `fuser -km`, which by default sends SIGKILL to processes using the filesystem. Think twice about that: there could be a backup in progress, an application writing to a database or someone else's shell on that mount.

Similarly, a lazy unmount (`umount -l`) detaches the mount from the directory hierarchy but does not immediately release existing references.

Identify the processes first, understand what they are doing, and arrange for them to release the filesystem cleanly. If nothing obvious appears in the process listings, also check for nested mounts with `findmnt -R --mountpoint /data` (substitute your actual mount point).

The point is not just to get rid of the error; it's to understand why the filesystem is still in use.

## Further Reading

- [Before Moving Files, Check the Filesystem]({% post_url 2026-12-05-which-filesystem-holds-your-files %})
- [fuser(1)](https://man7.org/linux/man-pages/man1/fuser.1.html)
- [lsof(8)](https://man7.org/linux/man-pages/man8/lsof.8.html)
- [umount(8)](https://man7.org/linux/man-pages/man8/umount.8.html)
