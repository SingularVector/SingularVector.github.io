---
title: "Beyond 25 Users in an Active Directory Lab"
date: 2027-01-05
categories:
  - Identity_Management
  - PowerShell
tags:
  - Active Directory
  - lab automation
  - PowerShell
description: "Use the revamped Active Directory lab seeder to choose your account mix and test PowerShell reports against duplicate names, missing managers and geographic OUs."
---

In [Populate an Active Directory Lab with PowerShell]({% post_url 2026-12-14-populate-active-directory-lab-with-powershell %}), I used 25 accounts to test a reporting chain and a nested group. That worked nicely. But suppose I want to test a report for employees without managers, or check what happens when two people have exactly the same name. I could edit the accounts by hand every time I rebuild the lab but I wrote the script to get out of that job in the first place :)

So I updated `New-ADLabDataset.ps1`. You can now choose how many people to create, how many are contractors and how many employees should have no manager. I also added service accounts and an optional set of awkward records for testing reports. The original 25-user setup is still the default. You can find the script in [AD-Lab-Automation](https://github.com/SingularVector/AD-Lab-Automation/blob/main/scripts/New-ADLabDataset.ps1).

## Choose who goes in the lab

Let's say I want to test a report that handles employees, contractors and service accounts differently. I'd start with a small set so I can look through the results in AD Users and Computers. From the repository root, with the ActiveDirectory module available, set the hostname and domain for a fresh, disposable lab.

```powershell
$lab = @{
    Server              = 'dc01.adlab.test'
    LabDomain           = 'adlab.test'
    UserCount           = 30
    ContractorCount     = 2
    ServiceAccountCount = 2
    UsersWithoutManager = 3
}
```

That gives me 28 employees and two contractors, plus two service accounts in their own OU. The contractors are included in `UserCount`. The service accounts are added on top and are ordinary AD user objects for testing reports. The script creates every account disabled.

If account types are all you need, run the script with that splat as it stands. For the examples below, add `ExtendedScenarios` before the first run. It gives human accounts fields such as employee ID, employee type and office, and deliberately leaves some records incomplete.

```powershell
$lab.ExtendedScenarios = $true
$expected = .\scripts\New-ADLabDataset.ps1 @lab
```

Rerun with the same settings to reuse the dataset. If you want to change the counts or turn on the extended scenarios after a run, start from a fresh lab or restore a pre-seed snapshot. The script stores the configuration on the lab OU and checks it before reusing the objects.

You can also create a separate dataset by adding `Prefix = 'DemoLab'` to the splat before running the script. This gives it a different root OU, account names and group names. The examples below use the default prefix, `SVLab`.

## Which Clara did the script find?

This was my favourite result from testing on the domain controller in Proxmox. In AD Users and Computers, I saw `Reed, Clara` and `Reed, Clara (svlab-ops-01)`. Both accounts had the display name `Reed, Clara`.

You can look up the same two accounts in your own lab. The generated names may differ.

```powershell
$server = $lab.Server

Get-ADUser -Server $server -Identity 'svlab-eng-01' -Properties DisplayName
Get-ADUser -Server $server -Identity 'svlab-ops-01' -Properties DisplayName
```

The script now creates human accounts with `LastName, FirstName` in both `Name` and `DisplayName`. When two accounts in the same OU would get the same object name, the later one gets its logon name appended to `Name`. Both display names still match, so a script that looks people up by display name has a real duplicate to deal with.

I also want to use the two Claras to test [`Get-UniqueUPN`]({% post_url 2024-07-27-PowerShell-Generate-Unique-Upn %}) from my [IT-ToolBox module](https://github.com/SingularVector/IT-ToolBox). The seeder builds UPNs from the fixture’s logon names, so seeding the lab doesn’t exercise that function. What I’d like to try next is to create an account that already holds the first name-based UPN candidate, then see what the function proposes for the second Clara.

## Try a report with something missing

Suppose I need a list of employees who have no manager. I can query the seeded OU and use the synthetic `EmployeeType` field to keep contractors and service accounts out of the result.

```powershell
$query = @{
    Server     = $server
    SearchBase = $expected.RootOU
    Filter     = "EmployeeType -eq 'Employee' -and Manager -notlike '*'"
}

Get-ADUser @query | Select-Object SamAccountName, Name
```

The result includes the three department heads as well as the three staff members I asked for. If the report is meant to flag missing assignments, it still needs to allow for people at the top of the reporting chain. That's exactly the sort of thing I'd like to catch in the lab.

The extended dataset also gives you an Operations employee with a blank department, a Finance employee with a blank title and an empty group called `SVLab-Empty`. Try the recursive group query from the first article against that group as well as `SVLab-FileReaders`. Does your report still list the empty group when the membership query returns no users?

## Give the lab a few offices

The simple layout works well when I want to check a report quickly. I added a geographic layout for a different question. If I start a search in London, what happens when the group or manager I need is in Zurich?

For a fresh lab, add this to the same `$lab` settings **before** running the seeder. If you already ran the earlier example, use a fresh lab or restore your pre-seed snapshot first.

```powershell
$lab.Layout = 'Geographic'
$expected = .\scripts\New-ADLabDataset.ps1 @lab
```

Under `SVLab/Sites`, the script creates Europe, America, Asia and Oceania with two cities in each region. Every city has its own `People/Employees`, `People/Contractors` and `Groups` OUs. The seed determines the distribution, and each person's `Office` matches their city. In extended mode the two Claras still land in the same London OU, so we can test the naming collision there too.

Try listing the people under London, then look at the direct members of `SVLab-FileReaders`:

```powershell
$london = "OU=London,OU=Europe,OU=Sites,$($expected.RootOU)"

Get-ADUser -Server $lab.Server -SearchBase $london -Filter * -Properties Office |
    Select-Object SamAccountName, Office

Get-ADGroupMember -Server $lab.Server -Identity 'SVLab-FileReaders' |
    Select-Object SamAccountName, DistinguishedName
```

The first command stays under London. The second starts with a group in Zurich and returns the Engineering group from London's Groups OU, alongside the Engineering lead in Zurich. If a report needs to follow a relationship across city boundaries, this gives it a fixture to try.

I tried this layout in my lab with 250 human accounts, including 30 contractors, and another 20 service accounts. In a separate run with the simple layout, I seeded 516 accounts and got the same directory counts after a rerun. For most report changes I'd start with the smaller example above, pick the case I care about and see what the report does with it. The [repository README](https://github.com/SingularVector/AD-Lab-Automation#readme) has the full parameter list and setup.

What other AD scenarios should I add to the lab? Let me know in the comments.
