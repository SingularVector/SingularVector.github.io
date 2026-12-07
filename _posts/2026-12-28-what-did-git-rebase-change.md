---
title: "What Did Git Rebase Change?"
date: 2026-12-28
categories:
  - git
  - version-control
tags:
  - git
  - rebase
description: "See where your local commit went after git pull --rebase and compare the old and new patches with git range-diff."
---

You run `git pull --rebase`, Git says it succeeded, and the commit hash you remember has disappeared from the log. The first thing I’d want to know is whether the change I made is still there.

Let’s pick up the diverged branch from [Git Fetch vs Pull vs Push]({{ '/git/version-control/git-fetch-vs-pull-vs-push/#when-git-refuses-your-push' | relative_url }}). In this example, you added a logging configuration locally while someone else updated the README on the remote. Your working tree is clean, you’re on `main`, and your logging commit has never been pushed.

## See where the commit went

Fetch first so `origin/main` reflects the latest remote history. Then show both branch tips and their history.

```bash
git fetch origin
git log --oneline --graph --decorate HEAD origin/main
```

```text
* 03f98ce (HEAD -> main) Add logging configuration
| * 727c750 (origin/main) Update README
|/
* 131da0e Initial commit
```

Save the current commit hash in a shell variable so you can refer to it after the rebase.

```bash
before_rebase=$(git rev-parse HEAD)
git pull --rebase origin main
```

Run the same log command again. In this example, the rebase finishes without a conflict.

```text
* 0121b6c (HEAD -> main) Add logging configuration
* 727c750 (origin/main) Update README
* 131da0e Initial commit
```

The README commit kept its hash. Git replayed the logging change on top of it, creating a commit with a different parent and a new hash. That explains where the commit went. To see what it now changes, use `git show HEAD`.

## Check what changed in the patch

The log shows the new parent and hash. To compare the change itself with what you had before, use `git range-diff`. The `^!` suffix selects just that one commit on each side.

```bash
git range-diff "${before_rebase}^!" 'HEAD^!'
```

```text
1:  03f98ce = 1:  0121b6c Add logging configuration
```

The `=` means Git found an equivalent patch. If you resolved a conflict and changed the patch in the process, look for a `!` and read the differences below it. If you already rebased without saving the old hash, [Git Recovery Without Panic]({{ '/git/version-control/git-recovery-without-panic/#i-reset-the-branch-and-now-my-commit-is-gone' | relative_url }}) shows how to find an earlier commit with `git reflog`.

Once you’ve reviewed the result, `git push origin main` can advance the remote branch normally if it’s still at the README commit.
