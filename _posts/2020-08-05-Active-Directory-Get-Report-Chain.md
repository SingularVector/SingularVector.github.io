---
title: "PowerShell - Get users reporting to manager"
excerpt: "Subtitle - How do I get the full report chain for a specific manager from Active Directory"
categories:
  - PowerShell
  - HowTo
  - Identity Management
tags:
  - PowerShell
  - Active Directory
  - Identity Management

header:
    teaser: "/assets/images/shared/AD_Logo.png"

last_modified_at: 2026-12-01
---

## Scope and corrections

This guide queries the AD `manager` relationship; it does not infer a reporting hierarchy from HR data. Missing or stale manager attributes produce an incomplete report. The examples require directory read access and a reachable DC; the ActiveDirectory module is needed for the native cmdlets, while the ADSI example targets Windows.

The original 20-second result below is a measurement from my 2020 environment, not a performance guarantee. The Active Roles example requires the vendor’s Management Shell and an established connection. It keeps track of visited users so a circular manager relationship cannot keep the query running indefinitely.

## The problem

One request we receive rather frequently is to create groups containing all users in a specific reporting chain. In other words groups containing all users reporting to *Manager 1* and all their direct reports recursively.

While this kind of reports is usually available through any decent HR software, like *Workday*, getting this kind of information out of Active Directory poses some unique challenges.

While we can get direct reports of a specific user via the *DirectReports* AD property like this

```powershell

# Get user direct reports
$paramGetADUser = @{
    Identity   = 'Test-User'
    Properties = 'DirectReports'
}

Get-ADUser @paramGetADUser | Select-Object -ExpandProperty DirectReports
```

But this only solves half of the problem as if any of the above users has direct reports it will not be shown in the output. Once solution would be to get all direct reports, cycle through them and recursively get direct reports.

While a valid approach it is inefficient and not so elegant at least for my personal taste.

## Get management report chain - Approach 1

If like me you are lucky enough to have access to *OneIdentity ActiveRoles* (once *Quest*) cmdlets the *Get-QADUser* has a *-Manager* parameter that effectively works like the above example.

Start with the manager’s distinguished name. Query each set of direct reports, then queue any users you haven’t seen before.

```powershell
function Get-ReportChain
{
    param
    (
        [Parameter(Mandatory = $true)]
        [ValidateNotNullOrEmpty()]
        [string]
        $Identity
    )

    $pending = [System.Collections.Generic.Queue[string]]::new()
    $seen = [System.Collections.Generic.HashSet[string]]::new([System.StringComparer]::OrdinalIgnoreCase)

    # Mark the starting manager as seen so a cycle cannot return that manager.
    $pending.Enqueue($Identity)
    $null = $seen.Add($Identity)

    while ($pending.Count -gt 0)
    {
        $query = @{
            Manager     = $pending.Dequeue()
            SizeLimit   = 0
            ErrorAction = 'Stop'
        }

        foreach ($report in (Get-QADUser @query))
        {
            if ($seen.Add($report.DN))
            {
                $pending.Enqueue($report.DN)
                $report
            }
        }
    }
}

$managerDn = 'CN=CEO,OU=Users,DC=automation,DC=lab'
Get-ReportChain -Identity $managerDn
```

`SizeLimit = 0` removes the cmdlet’s result cap. The queue walks the chain a level at a time, and the set of visited distinguished names prevents duplicate output.

This approach served me very well and I've been using it in my automation solutions for quite some time. Only drawback is, as I already mentioned, for this to work is you will need access to Active Roles cmdlets.

## Get management report chain - Approach 2 (The native way)

A little know fact is that *[Active Directory schema](https://docs.microsoft.com/en-us/windows/win32/adschema/active-directory-schema)* has an *[OID](https://en.wikipedia.org/wiki/Object_identifier)* named **LDAP_MATCHING_RULE_IN_CHAIN** which does exactly what you're thinking of giving us the full report chain. Let's see it in action.

```powershell
# Define user DN
[string]$ceoUser = 'CN=ceo\, user,OU=Users,DC=automation,DC=lab'


# Define LDAP filter
# Escape the DN for use as an LDAP filter value
$escapedDn = $ceoUser.Replace('\', '\5c').Replace('*', '\2a').Replace('(', '\28').Replace(')', '\29').Replace([string][char]0, '\00')
[string]$ldapFilter = "(manager:1.2.840.113556.1.4.1941:=$escapedDn)"


# Get report chain
[array]$allUsers = Get-ADUser -LDAPFilter $ldapFilter -ErrorAction Stop
```

As you can see we can easily query the OID via standard LDAP filter specifying the user DN using *Get-AdUser* cmdlet which is included with the *Active Directory* module. The best part is yet to come, this is **blazing fast**! In an environment with over 15.000 objects getting the full report chain from the CEO down to the most humble IT peon, me, it took a whopping **20 seconds** to run the command all of this from a VPN connection.

This method works great, but what if you don't have or cannot install the AD module for some reason? Don't despair, there is a third way which we're going to explore in a second.

## Get management report chain - Approach 3 (The poor man's approach)

If for some reason the active directory module is not available on the machine where you need to run your code you can still leverage .Net to achieve the same result

```powershell
# Windows ADSI example; use the same filter escaping as above
$ceoUser = 'CN=ceo\, user,OU=Users,DC=automation,DC=lab'
$escapedDn = $ceoUser.Replace('\', '\5c').Replace('*', '\2a').Replace('(', '\28').Replace(')', '\29').Replace([string][char]0, '\00')
$ldapFilter = "(&(objectCategory=person)(objectClass=user)(manager:1.2.840.113556.1.4.1941:=$escapedDn))"
$searcher = [adsisearcher]$ldapFilter
$results = $null
try {
    $searcher.PageSize = 200
    $null = $searcher.PropertiesToLoad.Add('distinguishedName')
    $null = $searcher.PropertiesToLoad.Add('samAccountName')
    $results = $searcher.FindAll()
    foreach ($result in $results) {
        [pscustomobject]@{
            DistinguishedName = [string]$result.Properties['distinguishedname'][0]
            SamAccountName = [string]$result.Properties['samaccountname'][0]
        }
    }
}
finally {
    if ($null -ne $results) { $results.Dispose() }
    $searcher.Dispose()
}
```

This Windows ADSI example limits the search to user accounts and returns selected properties as PowerShell objects. Paging requests result pages; it does not remove server time limits or make a query span every domain in a forest. Set the search root explicitly when the current domain is not the intended scope, and dispose both the result collection and searcher after use.

## Closing thoughts - Which method to use

When developing some automation solution I try to use *native* tools as much as possible to make code portable and implementation easier. This does not imply that I consider using modules or external binaries a bad practice, far from it, but we cannot give for granted they will be available on all servers where our code will run and trust me in some environments something as simple as installing a module can be a real pain.

As a personal suggestion I would say if the *AD Module* is available on the system go for [Method 2](https://singularvector.github.io/powershell/howto/identity%20management/Active-Directory-Get-Report-Chain/#get-management-report-chain---approach-2-the-native-way) which avoids client-side recursion with the added flexibility of PowerShell native cmdlets.

**Note:** The maintained [Get-ReportChain command in IT-ToolBox](https://github.com/SingularVector/IT-ToolBox/blob/master/Public/Get-ReportChain.ps1) uses the native ActiveDirectory module and the LDAP matching rule from Approach 2. It accepts a manager’s SAM account name, UPN or distinguished name and excludes the manager from the results. [The companion article]({% post_url 2020-08-11-PowerShell-Get-Users-Manager %}) describes the original version.
{: .notice--primary}
