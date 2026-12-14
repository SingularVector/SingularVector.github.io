---
title: "Linux wipefs: Preparing an Old Disk for Reuse"
slug: linux-wipefs-prepare-disk-for-reuse
date: 2026-12-21
categories:
  - Linux
tags:
  - linux
  - filesystems
  - storage
  - proxmox
description: "Use wipefs to inspect and remove old filesystem and partition table signatures when repurposing a Linux disk, without confusing it with secure data erasure."
---

While working on my Proxmox server I had to dust off a Linux command I rarely use: `wipefs`.

Suppose you want to reuse a disk that was previously part of an LVM configuration. You no longer need the old volume, but the disk still carries information about it. How does Linux know what was there in the first place?

Filesystems, RAID members and partition tables have identifying information at specific locations on a device. These **signatures** help Linux storage tools recognise what is on the disk. With `wipefs`, part of util-linux, we can inspect and remove them.

## Inspect the disk

Whenever dealing with disks, I like to start by making sure I am looking at the right one:

```bash
lsblk -o NAME,SIZE,MODEL,SERIAL,FSTYPE,MOUNTPOINTS
```

Here is a simplified example showing just our spare 100 GiB disk. All the output in this article is illustrative, not captured from my Proxmox server.

```text
NAME    SIZE MODEL        SERIAL       FSTYPE      MOUNTPOINTS
sdb     100G Example SSD  EXAMPLE001
└─sdb1  100G                           LVM2_member
```

This gives us the device names, capacities, hardware identifiers, filesystem types and mount points. It also shows the relationships between disks and partitions.

{% assign filesystem_article = site.posts | where_exp: 'post', 'post.published != false' | where_exp: 'post', 'post.hidden != true' | where_exp: 'post', 'post.date <= site.time' | where: 'slug', 'which-filesystem-holds-your-files' | first %}
{% if filesystem_article %}
If you're unfamiliar with the relationship between block devices and mounted filesystems, I covered it in [Before Moving Files, Check the Filesystem]({{ filesystem_article.url | relative_url }}).
{% endif %}

Throughout the examples, `/dev/sdX` is a placeholder for an identified spare disk and `/dev/sdX1` for its first partition. The sample output uses `sdb` and `sdb1`; substitute the actual device on your Linux machine.

```bash
sudo wipefs /dev/sdX
```

```text
DEVICE OFFSET        TYPE UUID LABEL
sdb    0x200         gpt
sdb    0x18fffffe00  gpt
sdb    0x1fe         PMBR
```

Without removal options, the command simply lists recognised signatures. In our example we can see the primary and backup GPT signatures and the protective MBR (`PMBR`). The `OFFSET` column tells us where each signature is located on the device, in hexadecimal.

To inspect a filesystem or LVM signature inside a partition, query that partition separately:

```bash
sudo wipefs /dev/sdX1
```

```text
DEVICE OFFSET TYPE        UUID                                   LABEL
sdb1   0x218  LVM2_member a1b2c3-d4e5-f6g7-h8i9-j0k1-l2m3-n4o5p6
```

There it is: the old LVM physical volume signature at offset `0x218` within the partition.

## Removing signatures

Only proceed if you intend to discard the existing storage configuration. Verify the disk by model and serial number, back up anything you need, and make sure neither the disk nor its partitions are in use, including by LVM, RAID, swap or virtual machines. An empty mount-point column alone doesn't establish that a disk is unused.

Let's assume we want to remove an old signature from the first partition of our spare disk. We can first preview the operation:

```bash
sudo wipefs --all --no-act /dev/sdX1
```

```text
/dev/sdb1: 8 bytes were erased at offset 0x00000218 (LVM2_member): 4c 56 4d 32 20 30 30 31
```

`--all` selects the recognised signatures on the specified device and `--no-act` prevents the writes. Some versions still say "were erased" in the dry-run output. A slightly alarming choice of words :) With `--no-act`, those bytes have not actually been changed.

If the preview matches our intention and we have verified that the partition is safe to repurpose, run the command without `--no-act`:

```bash
sudo wipefs --all /dev/sdX1
```

**This is destructive.** Removing the signatures can make the existing filesystem or volume inaccessible.

The actual removal can produce the same message as the preview:

```text
/dev/sdb1: 8 bytes were erased at offset 0x00000218 (LVM2_member): 4c 56 4d 32 20 30 30 31
```

Run `wipefs` on the same partition again without options to check the result.

```bash
sudo wipefs /dev/sdX1
```

This time we expect no output: the command no longer recognises a signature on that partition. If it reports an error, investigate rather than assuming the wipe succeeded.

There is one detail worth noting: on a partitioned disk, running `wipefs --all` on the whole disk removes the partition table signatures, not the filesystem signatures inside its partitions. If you intend to clear both, deal with the partitions first while their device names are still available, then the disk itself.

## Does wipefs actually wipe the disk?

Despite the name, no. Removing a signature makes the corresponding storage structure unrecognisable to tools such as `libblkid`, but does not overwrite all the data that was stored on it.

That is precisely why the command is useful when preparing storage for reuse. It is not a secure erasure method, nor does an empty signature listing mean that the disk contains no recoverable data.

{% assign erase_article = site.posts | where_exp: 'post', 'post.published != false' | where_exp: 'post', 'post.hidden != true' | where_exp: 'post', 'post.date <= site.time' | where: 'slug', 'can-you-securely-erase-a-disk-with-dd' | first %}
{% if erase_article %}
If you actually need to overwrite the data, [Can You Securely Erase a Disk with dd?]({{ erase_article.url | relative_url }}) explains what a full overwrite achieves and why SSDs require a different approach.
{% endif %}

For the full list of options, including removing individual signatures by offset and backing up signature bytes, see the [wipefs manual](https://man7.org/linux/man-pages/man8/wipefs.8.html).
