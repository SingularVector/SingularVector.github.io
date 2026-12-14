---
title: "Can You Securely Erase a Disk with dd?"
slug: can-you-securely-erase-a-disk-with-dd
date: 2026-12-23
categories:
  - Linux
tags:
  - linux
  - storage
  - security
  - dd
description: "Overwrite an old hard disk using Linux dd, understand the limits of zero-filling, and learn why SSD sanitization requires a different approach."
---

Preparing a disk for reuse on your own server is one thing. Giving that disk to someone else is quite another.

{% assign wipefs_article = site.posts | where_exp: 'post', 'post.published != false' | where_exp: 'post', 'post.hidden != true' | where_exp: 'post', 'post.date <= site.time' | where: 'slug', 'linux-wipefs-prepare-disk-for-reuse' | first %}
{% if wipefs_article %}
In the previous article on [wipefs]({{ wipefs_article.url | relative_url }}), we removed storage signatures without overwriting the actual data.
{% endif %}

What if we want to overwrite the data itself? We can use an old acquaintance of ours, `dd`. There is a catch, though: a hard disk and an SSD don't necessarily handle writes in the same way.

## Overwriting a hard disk

For this example, assume we have a spare mechanical hard disk that we intend to clear. We are using Linux with GNU coreutils.

The first thing I would do is make sure I'm dealing with the right disk.

```bash
lsblk -o NAME,SIZE,MODEL,SERIAL,ROTA,MOUNTPOINTS
```

Here is illustrative output, showing only the spare disk:

```text
NAME    SIZE MODEL       SERIAL      ROTA MOUNTPOINTS
sdb     100G Example HDD EXAMPLE002     1
└─sdb1  100G                            1
```

`ROTA` indicates whether the device is reported as rotational (1) or not (0). It is a useful clue, but confirm the type from the actual hardware, particularly when using virtual disks or USB adapters.

**The following write operation destroys data.** Verify the model and serial number, back up anything you want to keep, and make sure the entire disk is unused, including its partitions, swap, LVM volumes, RAID membership and virtual machines. An empty mount-point column alone is not sufficient. Throughout this example, replace `/dev/sdX` with your verified spare disk, not a partition.

Let's check the exact capacity in bytes:

```bash
sudo blockdev --getsize64 /dev/sdX
```

```text
107374182400
```

That is 100 GiB. We need the exact size because `/dev/zero` will happily keep supplying zeros until we tell it to stop.

For our example disk only, the command would be:

```bash
sudo dd if=/dev/zero of=/dev/sdX bs=4M count=107374182400B conv=fsync status=progress
```

Use the byte count returned for your own disk, retaining the uppercase `B` suffix. If the size query fails, stop.

Let's have a look at the arguments:

- `if=/dev/zero` reads an endless stream of zero bytes.
- `of=/dev/sdX` writes to the entire disk.
- `bs=4M` uses 4 MiB blocks for reading and writing.
- `count=107374182400B` limits GNU `dd` to that number of bytes rather than blocks.
- `conv=fsync` requests that the output be flushed before the command finishes.
- `status=progress` displays how much data has been transferred while the command is running.

Example final output:

```text
25600+0 records in
25600+0 records out
107374182400 bytes (107 GB, 100 GiB) copied, 800 s, 134 MB/s
```

The timing is illustrative. Check that the command has succeeded and that the reported number of bytes matches the expected capacity. As a separate verification step, we can compare the entire accessible disk against zero bytes using GNU `cmp`:

```bash
sudo cmp -n 107374182400 /dev/sdX /dev/zero
```

Use the same actual byte count here. No output and a successful exit status indicate that the compared bytes match. This reads the entire disk again, so it takes time.

For a modern mechanical hard disk, a single complete overwrite is generally sufficient to clear the user-addressable space. Writing random data seven times is not an improvement we need for that purpose. Neither method, however, can reach sectors that the drive has taken out of service and remapped internally.

## What about SSDs?

On a mechanical hard disk we usually expect a write to replace data in the same physical location. An SSD controller can decide to write the new data somewhere else, distributing writes across its flash memory to reduce wear. The operating system sees the same logical address, while the old physical pages may remain until the controller erases them.

Even if every address we read back contains zeros, that doesn't prove that every old physical copy is gone.

For an SSD, consult the manufacturer's supported sanitization procedure. SATA devices may offer ATA Secure Erase or Sanitize capabilities, and NVMe drives may support Sanitize operations such as block erase or cryptographic erase. The available methods and verification steps depend on the specific drive. Cryptographic erasure also depends on the data having been appropriately encrypted in the first place.

I wouldn't run a generic erase command from an example on an SSD without checking those details first.

If a drive is leaving your control, choose a sanitization method appropriate to the sensitivity of what it held, rather than simply choosing the command you happen to remember. [NIST SP 800-88 Rev. 2](https://csrc.nist.gov/pubs/sp/800/88/r2/final) makes the useful distinction between clearing, purging and destroying media.

`wipefs` changes what storage tools recognise; `dd` changes what we can address and read. Neither alone guarantees the removal of every physical trace from every kind of drive.

### Further reading

- [GNU dd manual](https://www.gnu.org/software/coreutils/manual/html_node/dd-invocation.html)
- [GNU shred manual: limitations of overwriting storage](https://www.gnu.org/software/coreutils/manual/html_node/shred-invocation.html)
- [NIST guidelines for media sanitization](https://csrc.nist.gov/pubs/sp/800/88/r2/final)
