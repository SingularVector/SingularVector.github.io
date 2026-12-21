#!/usr/bin/env python3
# ===========================================================================
# Created on:     2026-12-07
# Last Modified:  2026-12-14
# Created by:     SingularVector
# Filename:       open-deleted-files.py
# ===========================================================================

"""List unlinked regular files still held open on a Linux filesystem."""

import argparse
import os
import stat
import sys
from pathlib import Path


def scan(device, proc=Path("/proc")):
    files = {}
    denied = set()

    for process in proc.iterdir():
        if not process.name.isdecimal():
            continue

        pid = int(process.name)
        try:
            descriptors = list((process / "fd").iterdir())
        except PermissionError:
            denied.add(pid)
            continue
        except (FileNotFoundError, ProcessLookupError):
            continue

        for descriptor in descriptors:
            # Follow the descriptor to the actual file, even after unlinking.
            try:
                info = descriptor.stat()
                if (
                    info.st_dev != device
                    or info.st_nlink != 0
                    or not stat.S_ISREG(info.st_mode)
                ):
                    continue
                name = os.readlink(descriptor)
                # A running process may close and reuse this descriptor.
                current = descriptor.stat()
                if (current.st_dev, current.st_ino, current.st_nlink) != (
                    info.st_dev, info.st_ino, info.st_nlink
                ):
                    continue
            except PermissionError:
                denied.add(pid)
                continue
            except (FileNotFoundError, ProcessLookupError):
                continue

            # Each inode is counted once, even if several descriptors refer to it.
            key = (current.st_dev, current.st_ino)
            if key not in files:
                files[key] = {"name": name, "pids": set()}
            files[key]["pids"].add(pid)
            files[key]["allocated"] = current.st_blocks * 512
            files[key]["size"] = current.st_size

    return files, denied


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path", type=Path, help="a path on the filesystem to check")
    args = parser.parse_args()

    if not sys.platform.startswith("linux"):
        parser.exit(2, "This script requires Linux and /proc.\n")

    try:
        files, denied = scan(args.path.stat().st_dev)
    except OSError as error:
        parser.exit(2, f"Scan failed: {error}\n")

    if denied:
        print(f"Partial scan: access denied for {len(denied)} process(es).", file=sys.stderr)

    if not files:
        print("No matching open, unlinked regular files found.")
        return 1 if denied else 0

    print("ALLOCATED_BYTES  FILE_BYTES  DEVICE    INODE  PIDS  PATH")
    for (device, inode), entry in sorted(
        files.items(), key=lambda item: (-item[1]["allocated"], item[0])
    ):
        pids = ",".join(str(pid) for pid in sorted(entry["pids"]))
        # Escape control characters so a filename cannot alter terminal output.
        name = ascii(entry["name"])
        print(
            f'{entry["allocated"]:15}  {entry["size"]:10}  '
            f"{os.major(device)}:{os.minor(device)}  {inode}  {pids}  {name}"
        )

    return 1 if denied else 0


if __name__ == "__main__":
    sys.exit(main())
