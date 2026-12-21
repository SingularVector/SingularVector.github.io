---
title: "Does Your Active Directory Inventory Cover the Whole Forest?"
slug: active-directory-forest-inventory-powershell
date: 2027-01-12
description: "Generate a standalone Active Directory inventory with PowerShell and see which domains contributed to the report."
categories:
  - PowerShell
tags:
  - Active Directory
  - PowerShell
  - reporting
---

I found an old PowerShell script of mine that gathers Active Directory information and writes it to an HTML file. The idea still holds up. If I'm preparing for a handover or an upgrade, I want to open one file and see the domains, sites, domain controllers and who holds the FSMO roles.

I’ve brought the old script up to date as AD Forest Reporting, with a more useful inventory and an HTML report that’s easier to browse. I’d like to build on it over time and add Active Directory health checks.

## What the report shows

The report opens with a forest overview and a coverage line showing how many domains were fully collected. Each domain has a collapsible section with its functional level, FSMO role holders and domain controllers. The controller table shows the site and operating system, and identifies read-only controllers and Global Catalogs.

If a domain query fails, the report shows the error under the affected domain and keeps the information it gathered from the rest of the forest. The controller and Global Catalog totals reflect what the script was able to collect.

## Try it without Active Directory

Get the script from the [AD Forest Reporting repository](https://github.com/SingularVector/AD-Forest-Reporting) and run this from its directory in PowerShell.

```powershell
./Get-ADForestInventory.ps1 -Demo -OutputPath ./demo.html
```

`-Demo` uses a synthetic forest and skips loading the ActiveDirectory module. Open `demo.html` in a browser and look at the coverage line. It shows **1 of 2 domains fully collected** and one observed Global Catalog. Select a domain heading to collapse or expand its section.

![Illustrated demo report showing the forest overview, collection coverage, and the warning for the unavailable branch domain.]({{ '/assets/images/ad-forest-reporting/sample-report.svg' | relative_url }})
*Illustrated excerpt from the report generated with synthetic data.*

## Run it against your forest

For a live inventory, run the script on Windows with the RSAT ActiveDirectory module and an account with directory read access. Replace the example hostname with a domain controller in your forest.

```powershell
./Get-ADForestInventory.ps1 -Server dc01.example.test
```

`-Server` gives the script a starting point for forest discovery. The command writes `AD-Forest-Inventory.html` in the current directory. The report carries its own styles and opens offline. Add `-JsonPath ./forest.json` if you also want to save the underlying inventory as JSON.

## Using the report for a handover

Suppose you’re taking over a forest and a domain controller is due to be retired. Start with the coverage line to see whether the inventory includes every domain. Then find the controller in its domain section. You can see which site it serves, whether it’s a Global Catalog, and whether its name appears among the domain’s FSMO role holders. The forest overview lists the Schema Master and Domain Naming Master separately, so check those too.

I’d keep a dated copy with the handover notes. It gives the next engineer a point-in-time reference and a short list of things to verify before making changes.

## Where I’d take it next

I’d start with a replication check. The inventory gives me the list of controllers to look at. The next useful question is when each controller last replicated successfully with its partners and whether there are any current failures. That would make the report useful for a second question during a handover: where should I look first if something is wrong?

What else would you want to see in the report?
