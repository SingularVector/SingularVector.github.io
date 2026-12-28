---
title: "Generate Mock Data with PowerShell"
date: 2027-01-07
categories:
  - PowerShell
tags:
  - powershell
  - synthetic data
  - csv
  - testing
description: "Generate a synthetic server inventory with repeatable random values, export it to CSV or JSON, and create known changes to test a comparison script."
---

Say you're writing a script that reads a server inventory and produces a report. A CSV with three rows will probably do while you're writing the script, but what about 1,000 or 10,000 servers? And do we really need to borrow an inventory from a production environment to do that?

Let's generate our own. We need some variation in the data, a unique ID for each server and, ideally, a way to reproduce the same dataset.

## Generate a sample inventory

The [New-MockServerInventory.ps1](https://github.com/SingularVector/MockDataGenerator/blob/main/powershell/New-MockServerInventory.ps1) script uses PowerShell 7 and doesn't require any additional modules. Download it into a practice directory and run:

```powershell
./New-MockServerInventory.ps1 -Count 5 -Seed 42
```

Each server has an ID, a fictional hostname, an environment, an operating system, a memory size in GB and a status. The script generates records as PowerShell objects; it doesn't create servers or write any files.

The ID comes from the loop counter. The other attributes, apart from the hostname, are picked from small lists. For instance, this is how we pick a memory size:

```powershell
$random = [System.Random]::new(42)
$memorySizes = @(4, 8, 16, 32, 64, 128, 256)

# Pick a valid index in the array.
$memorySizes[$random.Next($memorySizes.Count)]
```

Why `42`? Well, if it was good enough to answer the ultimate question in Douglas Adams' *The Hitchhiker's Guide to the Galaxy*, it's good enough for our random number generator. :)

Technically, that's the seed, the starting value for the random number generator. Run the same script with the same seed and runtime and you get the same sequence of values. This is rather useful when debugging a report: you don't want the test data changing every time you try a fix.

These values are synthetic, not an attempt to reproduce the distribution of a real server estate.

## Use the data in another script

Since we're returning objects, we can decide what to do with them without having to touch the generator. To produce a CSV with 1,000 records:

```powershell
./New-MockServerInventory.ps1 -Count 1000 -Seed 42 |
    Export-Csv ./inventory.csv -NoClobber
```

Or, if we're working with JSON instead:

```powershell
./New-MockServerInventory.ps1 -Count 1000 -Seed 42 |
    ConvertTo-Json -AsArray |
    Out-File ./inventory.json -NoClobber
```

The example writes to the current directory and refuses to overwrite an existing file.

## But what if we need specific changes?

Random data alone isn't always enough. In the article on [comparing CSV files by ID]({% post_url 2026-12-18-compare-two-csv-files-in-powershell-by-id %}), we needed to know which records had changed, appeared or disappeared. We can use the generator to create a pair of inventories with precisely those differences.

```powershell
$before = ./New-MockServerInventory.ps1 -Count 5 -Seed 42
$after = ./New-MockServerInventory.ps1 -Count 6 -Seed 42

# Remove the first server and change the status of the second.
$after = $after | Where-Object ServerID -ne 'srv-000001'
$after[0].Status = 'Maintenance'

$before | Export-Csv ./before.csv -NoClobber
$after | Export-Csv ./after.csv -NoClobber
```

If we compare these files using `ServerID` as our key, we should get exactly three differences:

| Server ID | Expected change |
| --- | --- |
| srv-000001 | Removed |
| srv-000002 | Status changed to Maintenance |
| srv-000006 | Added |

We can now test the comparison script against a bigger dataset by increasing the two counts, without changing the principle of the exercise. The point is not just to produce more data but to know what we expect our script to find in it.
