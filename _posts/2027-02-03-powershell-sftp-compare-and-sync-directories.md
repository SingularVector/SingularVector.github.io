---
title: "PowerShell SFTP: Compare and Synchronise Directories with PowerScp"
date: 2027-02-03
excerpt: "Use PowerScp to inspect the differences between a local directory and an SFTP server before uploading changes or removing obsolete remote files."
categories:
  - PowerShell
  - HowTo
tags:
  - PowerShell
  - SFTP
  - PowerScp
  - WinSCP
  - automation
---

Let's say we have a local directory containing hundreds of files that we need to keep in sync with a remote SFTP server.

We could use `Send-ScpItem`, which I introduced in my [previous article about PowerScp]({% post_url 2027-01-27-powershell-sftp-file-transfers-with-powerscp %}), to upload the entire directory every night. Most of those files, however, might not have changed since our last upload.

Wouldn't it make more sense to compare the two directories and transfer only the files that actually need updating?

There is another question worth considering. What should happen to files that have been deleted locally but are still present on the server? Do we want to remove those as well?

[PowerScp](https://github.com/SingularVector/PowerScp) provides two cmdlets to help us with this:

- `Compare-ScpDirectory` — identifies the differences between local and remote directories.
- `Sync-ScpDirectory` — performs the synchronisation.

In this article, we'll look at how to use them together and, more importantly, how to understand what is going to happen before we start transferring or deleting files.

## What are we synchronising?

For our example, let's assume we have the following files in our local and remote directories:

| File | Local directory | Remote directory |
| --- | --- | --- |
| `summary.csv` | Newer version | Older version |
| `sales.csv` | Present | Absent |
| `old-report.csv` | Absent | Present |

Our goal is to upload the new version of `summary.csv` and the newly created `sales.csv`. For the time being, we want to leave `old-report.csv` where it is.

## Comparing the directories

Using an open SFTP session from the previous article, let's define the parameters for our comparison.

```powershell
$syncOptions = @{
    Session    = $session
    LocalPath  = './reports'
    RemotePath = '/incoming/reports'
    Mode       = 'Remote'
}

Compare-ScpDirectory @syncOptions
```

Both directories must exist; use dedicated test directories for this example. Live Windows/SFTP verification of the current revision is still pending. I'm using [PowerShell splatting]({% post_url 2019-01-12-PowerShell-Command-Splatting %}) here because we will be reusing the same parameters later.

The `Mode` parameter determines the direction of the synchronisation:

| Mode | Behaviour |
| --- | --- |
| Remote | Upload local changes to the remote server |
| Local | Download remote changes to the local directory |
| Both | Synchronise changes in both directions |

In our example, we are interested in updating the remote directory, hence `Remote`.

Based on our example files and the default timestamp-based comparison, we would expect to see two proposed actions:

| File | Action |
| --- | --- |
| `summary.csv` | `UploadUpdate` |
| `sales.csv` | `UploadNew` |

These are expected actions for our hypothetical files, not a result captured from a live test. At this point, nothing has been transferred or deleted. We have simply identified the differences relevant to our synchronisation settings.

## Synchronising the directories

Now that we know which files need updating, we can reuse the same parameters to perform the actual synchronisation:

```powershell
Sync-ScpDirectory @syncOptions
```

This reuses the same directories and synchronisation mode. Unlike the comparison, this command actually applies the changes; add `-WhatIf` to preview the overall operation without applying it.

Bear in mind that files may have changed between the comparison and the actual synchronisation, so the results might differ from our initial comparison.

## What about deleted files?

Going back to our initial example, `old-report.csv` is still present on the remote server even though it no longer exists locally.

What if we want to remove it too?

Both cmdlets support the `-Remove` switch. Before using it to synchronise our directories, let's see what changes in the comparison:

```powershell
Compare-ScpDirectory @syncOptions -Remove
```

| File | Expected action |
| --- | --- |
| `summary.csv` | `UploadUpdate` |
| `sales.csv` | `UploadNew` |
| `old-report.csv` | `DeleteRemote` |

This assumes we are starting again from our original example, before the files were synchronised.

As you can see, we now have an additional action. If we were to run `Sync-ScpDirectory` with the same switch, the obsolete file would also be removed from the remote server.

Whether this is desirable depends entirely on what the remote directory is used for. Personally, I would review the differences before enabling automatic removal.

Once we are done, we can dispose of our session:

```powershell
Remove-ScpSession -Session $session
```

## Final thoughts

Synchronising directories is relatively simple. Deciding what should happen to the files that differ between them requires a little more thought.

Having separate commands to compare and synchronise directories gives us the opportunity to make that decision before applying any changes.

You can find the complete PowerScp module and its documentation on [GitHub](https://github.com/SingularVector/PowerScp).
