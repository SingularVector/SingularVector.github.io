---
title: "How to Total File Sizes by Extension in Python"
date: 2026-12-28
categories:
  - Python
tags:
  - Python
  - pathlib
  - filesystems
description: "Use pathlib to inspect one directory and add up file sizes by extension. See how to group uppercase suffixes and files without an extension."
---

Suppose you have a directory full of logs, exports and the occasional file called `README`. A list of names and sizes is useful, but if you want to know which kind of file accounts for most of the bytes, you still have some adding up to do.

The first version of `dirscan.py` lists each file with its extension and size, then prints a grand total. The same scan can answer that second question if we keep a separate total for each extension.

## Start with Four Files

For this example, create a directory named `scan-demo` and put these four files in it. Any contents will do. The sizes below are the sample values used in the output.

| File | Bytes |
| --- | ---: |
| `app.log` | 2,048 |
| `worker.LOG` | 1,024 |
| `export.csv` | 512 |
| `README` | 64 |

With these sizes, the two logs account for 3,072 bytes, the CSV for 512 and the file without an extension for 64.

![Sample byte totals grouped by extension: logs 3,072 bytes, CSV 512 bytes and files without an extension 64 bytes.]({{ '/assets/images/python-directory-size/bytes-by-extension.svg' | relative_url }})

## Keep a Total for Each Extension

Run this example from the directory that contains `scan-demo`. `Path("scan-demo")` points to the directory relative to where you run Python. `iterdir()` visits its immediate entries, and `is_file()` keeps the files.

```python
from pathlib import Path

directory = Path("scan-demo")
bytes_by_extension = {}

for entry in directory.iterdir():
    if not entry.is_file():
        continue

    # Treat .log and .LOG as the same extension.
    extension = entry.suffix.lower() or "(no extension)"
    size_bytes = entry.stat().st_size
    bytes_by_extension[extension] = bytes_by_extension.get(extension, 0) + size_bytes

for extension, size_bytes in sorted(bytes_by_extension.items()):
    print(f"{extension}: {size_bytes:,} bytes")
```

`entry.suffix` gives you the last extension, including the dot. For `worker.LOG`, lowercasing gives `.log`. For `README`, the empty suffix becomes `(no extension)`.

The dictionary holds a running total for each extension. The first time we see `.log`, `get(extension, 0)` starts at zero. When the next log comes along, the same lookup gives us the bytes already counted. The print loop sorts alphabetically so the output is easy to compare between runs. Your byte counts will reflect the files you created.

```text
(no extension): 64 bytes
.csv: 512 bytes
.log: 3,072 bytes
```

Add the integer byte counts first and format the results at the end. That keeps the arithmetic simple even when one file is a few bytes and another is several MiB.

This example scans one directory level. It reports logical file sizes from `st_size`, so use it to compare groups of files. To estimate what deleting those files would free on the filesystem, you would need their allocated disk usage.
