---
title: "My PowerShell Script Works Manually. Why Can't It Find Its Files?"
date: 2027-01-17
categories:
  - PowerShell
tags:
  - powershell
  - automation
  - paths
  - troubleshooting
description: "Understand why relative PowerShell paths break when a script runs from another directory, and use PSScriptRoot to locate files beside the script."
---

Suppose you have a script that reads a configuration file called `settings.json`. You put the two files in the same directory, open PowerShell, run the script and everything works.

You then schedule it, and suddenly PowerShell cannot find the configuration file. Nobody has moved it :)

The directory a script is stored in and the directory it runs from are two different things. Let's have a look at what happens when they are not the same.

## Run the same script from two directories

Use PowerShell 7 for this little exercise. Create a new practice directory in a location where you can write files. If the first command fails, stop and choose a different directory name.

```powershell
New-Item -ItemType Directory -Path ./ps-path-lab -ErrorAction Stop
Set-Location ./ps-path-lab
New-Item -ItemType Directory -Path ./scripts
Set-Content -LiteralPath ./scripts/settings.json -Value '{"Department":"Engineering"}'
```

Save the following as `report.ps1` in the new `scripts` directory, next to the JSON file:

```powershell
# Show where PowerShell is looking for the file.
Get-Location
Get-Content -LiteralPath './settings.json'
```

First run it from the directory containing the script:

```powershell
Set-Location ./scripts
./report.ps1
```

PowerShell displays the `scripts` directory and the contents of `settings.json`.

Now go back one level and run the very same script:

```powershell
Set-Location ..
./scripts/report.ps1
```

This time you will see the `ps-path-lab` directory followed by a file-not-found error. The script is still in `scripts`, along with the configuration file. It is the starting location that has changed.

## Where is the script itself?

PowerShell gives us two automatic variables that are rather useful here:

- `$PSScriptRoot` is the directory containing the script.
- `$PSCommandPath` is the full path to the script, including its filename.

Add them to `report.ps1` or display them instead of reading the JSON for a moment. Run the script again from both locations. Their values stay the same, unlike the result of `Get-Location`. These variables describe the script when evaluated inside it; typing them at an interactive prompt is not a way to find a script you ran earlier.

The configuration belongs to the script, so let's build its path from `$PSScriptRoot` instead. Replace the contents of `report.ps1` with:

```powershell
# Resolve the configuration relative to this script, not the current location.
$configPath = Join-Path $PSScriptRoot 'settings.json'
Get-Content -LiteralPath $configPath
```

`Join-Path` combines the directory and filename using the appropriate path separator. `-LiteralPath` prevents characters such as square brackets in a directory name from being interpreted as wildcard patterns.

Try the two invocations again. In both cases PowerShell should now read the same configuration file. There is no need to change the current location inside the script.

## Which directory should I use?

Not every file should be relative to the script. A configuration file distributed alongside it is one thing. A relative input path supplied by the person running the script is another: if I pass `./users.csv` from my current directory, I would expect the script to use that file, not look for it somewhere inside its installation directory.

The same consideration applies to output files. Decide where they belong, and make the destination explicit rather than changing the meaning of all relative paths with a `Set-Location` at the beginning of the script.

My [IT-ToolBox module](https://github.com/SingularVector/IT-ToolBox) also provides `Get-ScriptDirectory` and `Get-ScriptName`, useful when a shared helper needs information about its calling script. In the 3.3.0 implementation, these resolve the immediate calling script rather than necessarily the outermost one. For a configuration file beside the script itself, however, the built-in `$PSScriptRoot` above is all we need.

On Windows, Task Scheduler lets you choose the starting directory in the *Start in* field. If it is not specified, the documented default is the Windows system32 directory. I covered how to inspect a task's working directory and executable in [What Is Actually Running Your Scripts?]({% post_url 2026-11-11-powershell-74-end-of-support-scheduled-tasks %}).

The little experiment here works without a scheduler. It is also an easy test to include before handing a script to someone else: run it from a different directory and see whether it still finds the files it owns.

### References

- [PowerShell automatic variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_automatic_variables)
- [Task Scheduler action working directory](https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtaskaction#-workingdirectory)
