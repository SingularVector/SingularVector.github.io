---
title: "Why Can't My Scheduled PowerShell Script Find Its Modules?"
date: 2027-02-11
description: "Understand how PowerShell discovers modules, why installation scope matters for Task Scheduler and how to make script dependencies explicit."
categories:
  - PowerShell
tags:
  - PowerShell
  - automation
  - modules
  - Task Scheduler
  - troubleshooting
---

Suppose we have a PowerShell script that imports a module and generates a report. Everything works manually, but as soon as we schedule it, PowerShell tells us that no valid module file was found.

But we installed that module yesterday!

The question is not necessarily whether the module is installed, but whether it is available to the PowerShell process running the script.

## Where does PowerShell look for modules?

PowerShell searches a list of directories stored in `$env:PSModulePath`. Let's display one directory per line:

```powershell
$env:PSModulePath -split [System.IO.Path]::PathSeparator
```

The path separator is a semicolon on Windows and a colon on Linux and macOS.

On Windows, modules installed for PowerShell 7 usually end up in one of these locations:

| Installation scope | Typical module directory |
| --- | --- |
| `CurrentUser` | `$HOME\Documents\PowerShell\Modules` |
| `AllUsers` | `$env:ProgramFiles\PowerShell\Modules` |

These are the usual destinations for the `-Scope` parameter of `Install-Module`. Documents can be redirected, so check the actual search path.

Windows PowerShell 5.1 uses folders named `WindowsPowerShell\Modules` instead. I discussed how to identify the executable a scheduled task uses in [What Is Actually Running Your Scripts?]({% post_url 2026-11-11-powershell-74-end-of-support-scheduled-tasks %}).

A task running as another account does not automatically search our personal module directory. Installing for `AllUsers` instead uses a common location, provided the task account can access it and the module supports its runtime.

We can also ask PowerShell which copies of a particular module it can discover:

```powershell
Get-Module -Name IT-ToolBox -ListAvailable |
    Select-Object Name, Version, Path
```

I used my IT-ToolBox module as an example. Substitute the module you need and run the command under the task's account and PowerShell executable. Check the version and path, not just whether a module appears. Discovery does not guarantee a successful import.

## Is your profile doing some of the work?

PowerShell profiles are scripts that run when a session starts. They can import modules or extend the module search path without us ever thinking about it.

Start another PowerShell 7 session without loading profiles:

```powershell
pwsh -NoProfile
```

Try your script there. If a profile was loading a module behind the scenes, declare that dependency in the script. If it was extending `PSModulePath`, make the module available as part of the deployment.

A child process can still inherit environment variables, so `-NoProfile` does not recreate the scheduled account's environment.

## A module that travels with the script

Sometimes a module belongs to one specific automation and I would rather distribute it alongside the script. Let's try this with a small module of our own. Create the following structure in a new practice directory:

```text
ModuleLab/
├── Report.ps1
└── Modules/
    └── SingularVectorModuleLab/
        └── SingularVectorModuleLab.psm1
```

The `.psm1` file is a PowerShell script module. For this exercise, all it needs to contain is one function:

```powershell
function Get-LabReport
{
    'Report generated.'
}
```

Save the following as `Report.ps1`:

```powershell
Import-Module SingularVectorModuleLab -ErrorAction Stop

Get-LabReport
```

Open a fresh PowerShell 7 session with `pwsh -NoProfile` and navigate to the new `ModuleLab` directory. Run the script:

```powershell
./Report.ps1
```

Unless a module with that name is already discoverable, the import fails. The module is right there, but importing by name does not search arbitrary subdirectories beside the script.

Change the script to import the module using its path:

```powershell
# Locate the module relative to the script itself.
$modulePath = Join-Path $PSScriptRoot 'Modules/SingularVectorModuleLab/SingularVectorModuleLab.psm1'

Import-Module $modulePath -ErrorAction Stop

Get-LabReport
```

Run `./Report.ps1` again. This time the script should display:

```text
Report generated.
```

Just as with a configuration file, `$PSScriptRoot` gives us a location that is independent of the current directory. No need to modify the module search path for the whole machine.

## Which approach would I use?

For modules used by multiple automations, I would normally deploy the appropriate versions to a common, controlled module directory. For helpers specific to one script, I like the second approach: keeping the module and script together.

In either case, deploy the required versions instead of installing whatever is available each time the job runs. If a necessary import fails, stop the job.

There is one other thing to keep in mind: importing a module executes PowerShell code. Keep the module files and the script in directories that the automation account can read but that untrusted users cannot modify.

I don't mind making my interactive shell more convenient. I just don't want my daily report to depend on how I've customised it :)

### References

- [PowerShell module search path](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_psmodulepath)
- [PowerShell profiles](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_profiles)
- [Import-Module](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/import-module)
