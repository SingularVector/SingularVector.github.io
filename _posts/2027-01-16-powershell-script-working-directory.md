---
title: "Why Can't My Scheduled PowerShell Script Find Its Files or Modules?"
date: 2027-01-16
categories:
  - PowerShell
tags:
  - powershell
  - automation
  - paths
  - modules
  - Task Scheduler
  - troubleshooting
description: "Troubleshoot missing configuration files and modules in scheduled PowerShell scripts, using PSScriptRoot, PSModulePath and explicit dependencies."
---

Suppose you have a script that reads a configuration file called `settings.json`. You put the two files in the same directory, open PowerShell, run the script and everything works.

You then schedule it, and suddenly PowerShell cannot find the configuration file. Nobody has moved it :)

The directory a script is stored in and the directory it runs from are two different things. And if the script imports a module, there is another set of directories to consider. Let's look at both.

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

## What if the module is missing?

If the missing file is a PowerShell module, the current location isn't the only thing to check. When importing a module by name, PowerShell looks in the directories listed in `$env:PSModulePath`. To display them one per line:

```powershell
$env:PSModulePath -split [System.IO.Path]::PathSeparator
```

The path separator is a semicolon on Windows and a colon on Linux and macOS. On Windows, PowerShell 7 modules installed for `CurrentUser` normally go under `$HOME\Documents\PowerShell\Modules`; modules installed for `AllUsers` normally go under `$env:ProgramFiles\PowerShell\Modules`. Windows PowerShell 5.1 uses `WindowsPowerShell\Modules` instead. Documents can be redirected, so inspect the actual search path.

A different task account won't necessarily see the modules installed in our personal directory. Check what it can discover, using the same account and PowerShell executable as the task:

```powershell
Get-Module -Name IT-ToolBox -ListAvailable |
    Select-Object Name, Version, Path
```

Substitute the module your script needs. Finding a module doesn't guarantee that it will import successfully, so check the version and test the import too.

There is one other thing worth trying. Start a fresh PowerShell 7 session with `pwsh -NoProfile` and run the script. Your profile might have imported the module or extended the search path for you. A child process can still inherit environment variables, so this is not a substitute for testing under the scheduled account.

## A module that travels with the script

For a helper that belongs to a particular script, I like keeping them together. In our practice directory, add a small module beside the configuration file:

```text
scripts/
├── report.ps1
├── settings.json
└── Modules/
    └── SingularVectorModuleLab/
        └── SingularVectorModuleLab.psm1
```

Create `SingularVectorModuleLab.psm1` with a simple function:

```powershell
function Get-LabReport
{
    'Report generated.'
}
```

PowerShell won't normally search that subdirectory when we use `Import-Module SingularVectorModuleLab`. Instead, append these lines to the working version of `report.ps1`:

```powershell
# Resolve the private module just as we resolved the configuration.
$modulePath = Join-Path $PSScriptRoot 'Modules/SingularVectorModuleLab/SingularVectorModuleLab.psm1'

Import-Module $modulePath -ErrorAction Stop
Get-LabReport
```

Try both invocations from the earlier exercise. The script should read its configuration and display `Report generated.` from either directory, without changing the machine's module search path.

For modules shared by several automations, I would normally deploy the appropriate versions to a common, controlled module directory. In either case, deploy the versions the script needs rather than installing whatever is available each time it runs. Importing a module executes PowerShell code, so keep script and module directories readable by the task account but not writable by untrusted users.

Before handing a script to someone else, run it from a different directory and without your profile. Then try it under the intended task account. I don't mind making my interactive shell more convenient; I just don't want my daily report to depend on how I've customised it :)

### References

- [PowerShell automatic variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_automatic_variables)
- [Task Scheduler action working directory](https://learn.microsoft.com/en-us/powershell/module/scheduledtasks/new-scheduledtaskaction#-workingdirectory)
- [PowerShell module search path](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_psmodulepath)
- [PowerShell profiles](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_profiles)
- [Import-Module](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/import-module)
