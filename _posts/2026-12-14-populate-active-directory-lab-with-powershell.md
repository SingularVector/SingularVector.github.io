---
title: "Populate an Active Directory Lab with PowerShell"
date: 2026-12-14
categories:
  - Identity_Management
  - PowerShell
tags:
  - Active Directory
  - lab automation
  - group membership
  - reporting chains
description: "Seed an Active Directory lab with nested OUs, 25 synthetic users, job titles, managers and groups using PowerShell."
---

I used to run into the same problem whenever I prepared an Active Directory lab. The domain controller was ready, and I still had to create the people, give them managers and put them in groups before I could test anything. By the time I had enough objects to make the test interesting, I had also given myself a second job as the lab’s HR department.

This script gives an existing lab domain 25 synthetic users and a few relationships worth querying. Use the same seed and PowerShell runtime to reproduce the generated names and titles in a fresh lab.

## Give Each OU a Job

The script creates this tree at the root of the lab domain:

```text
SVLab
├── People
│   ├── Employees
│   └── Contractors
└── Groups
```

Employees and contractors have separate OUs so a lab can give them different user policies or administrative scopes. The groups have their own OU so group administration can be delegated independently. The script creates the structure. You can add GPOs or delegate permissions later, when you have a scenario that needs them. [Microsoft Learn · Creating an OU design](https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/creating-an-organizational-unit-design)

Engineering, Operations and Finance are values of the users’ `Department` attribute. Managers are stored in `Manager`. If someone changes manager while keeping the same policy and administration requirements, there’s no OU move to make.

## Seed the Directory

Clone [AD-Lab-Automation on GitHub](https://github.com/SingularVector/AD-Lab-Automation). The script lives in `scripts/New-ADLabDataset.ps1`, and the repository README has the setup and rerun instructions.

On a Windows machine with the ActiveDirectory PowerShell module installed, open PowerShell at the root of the cloned repository. Use an account that can create OUs, users and groups in a disposable lab domain and set relationships between them. Replace the example values with the hostname of a writable lab domain controller and your lab domain’s DNS name.

```powershell
$lab = @{
    Server    = 'dc01.adlab.test'
    LabDomain = 'adlab.test'
    Seed      = 42
}

$expected = .\scripts\New-ADLabDataset.ps1 @lab
```

The script checks the target domain before writing. On a fresh run, it creates 24 employees across the three departments and one Operations contractor. It generates display names for all 25 users and picks titles for the 18 staff from department-specific lists. Each head, lead and contractor has a fixed title. The new accounts start disabled. Stable logon names such as `svlab-eng-01` let you query the same role in the fixture even when a different seed gives it a different display name.

Run it again with the same seed and PowerShell runtime to reuse the marked objects. It restores the expected manager for each user with an assigned manager and adds missing group memberships. It leaves the heads’ manager fields, existing account attributes and extra group memberships alone. The lab OU carries a marker with the dataset settings, so use a fresh lab or restore a snapshot taken before seeding to try a different seed. The current script also rejects older datasets with a v2 marker; it does not migrate them automatically. The script stops on a conflicting object or directory error. Any successful changes before the failure remain in AD.

## Check the Relationships

Each department has a head, a team lead and six staff. In a fresh lab, the head has no manager, the lead reports to the head, and staff report to the lead. The contractor reports to the Operations lead. The script creates all users first so every manager exists before it assigns the links. [Microsoft Learn · Set-ADUser](https://learn.microsoft.com/en-us/powershell/module/activedirectory/set-aduser?view=windowsserver2025-ps#-manager)

Try it with the first Engineering employee. Active Directory stores the manager’s distinguished name, so follow that value to the lead and again to the head.

```powershell
$server = $lab.Server
$employee = Get-ADUser -Server $server -Identity 'svlab-eng-01' -Properties Manager
$lead = Get-ADUser -Server $server -Identity $employee.Manager -Properties Manager
$head = Get-ADUser -Server $server -Identity $lead.Manager

$employee.SamAccountName
$lead.SamAccountName
$head.SamAccountName
```

Expected output:

```text
svlab-eng-01
svlab-eng-lead
svlab-eng-head
```

That gives you a starting point for [querying a full reporting chain]({% post_url 2020-08-05-Active-Directory-Get-Report-Chain %}).

On a fresh run, `SVLab-FileReaders` contains two direct members, the Engineering lead and the `SVLab-Engineering` group. Querying `SVLab-FileReaders` recursively gives seven users, the lead and six Engineering staff. The contractor is outside both groups.

```powershell
Get-ADGroupMember -Server $server -Identity 'SVLab-FileReaders' |
    Select-Object ObjectClass, SamAccountName

Get-ADGroupMember -Server $server -Identity 'SVLab-FileReaders' -Recursive |
    Select-Object SamAccountName
```

For an optional reference, save the expected results returned by the seed command:

```powershell
$expected | ConvertTo-Json -Depth 5 | Set-Content -Path ./svlab-expected.json
```

Compare the names with `FileReadersDirect` and `FileReadersExpanded` in the JSON file. The manifest describes the intended fixture. The commands read the current directory, including any extra memberships you added. For the LDAP version, see [how to query nested group membership]({% post_url 2020-08-12-Get-User-Group-Membership %}).
