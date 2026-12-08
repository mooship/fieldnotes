---
title: "Valid, and Still Wrong"
description: "I wrote a linter for GeoJSON files that pass every schema check and still draw a broken map. Here is what it catches, and where it is still guessing."
pubDate: 2026-12-08
featured: true
tags:
  - "gis"
  - "open source"
  - "software"
---

A GeoJSON file can pass every schema check and still draw a map that is plainly broken.

A position in GeoJSON is two numbers, longitude first. A validator checks that there are two numbers and moves on. So a point meant for Cape Town, written latitude first as `[-33.9, 18.4]`, is a perfectly good position in the middle of the Atlantic. Nothing complains. The map just looks wrong, and the person looking at it has to work out why.

[geolint](/projects/geolint) is a linter for that kind of mistake. It is a command and a TypeScript library, licensed Apache-2.0, and it has thirteen rules. The ones people would expect from the name are there: rings wound the wrong way (RFC 7946 wants the outer ring counter-clockwise), rings that open and never close, polygons that cross themselves. The ones I care about more are the ones that need a guess: swapped coordinates, projected coordinates in a file that claims to be longitude and latitude, shapes that cross the antimeridian without being split, and, if you tell it the country, features that sit in a different one.

## Naming the projection

If a file holds numbers like 262000 and 6247000, they are not degrees, and saying so is the easy part. The more useful answer is which system they came from, so you know what to reproject them from.

geolint answers by running each candidate system backwards: it turns the metres into longitude and latitude and checks whether the result lands somewhere that system is meant to be used. Those particular numbers are in Cape Town, and they fit Web Mercator, a UTM zone and Lambert-93 all at once. Without a hint, it lists all three and says it cannot choose. With `--region ZA` it ranks them by how many positions land inside South Africa, and UTM zone 34S comes first.

That ranking is a heuristic, and the README says how good it is: in a test of 44 places, the right system was first for 30 and in the top three for 41. I would rather publish that than a vaguer claim.

## What it cannot see

Without a country, geolint can only spot a swapped pair where one order is impossible. Data written latitude first for Perth, Tokyo or Honolulu has a second number above 90, so it is caught. A swap for London, Nairobi or Johannesburg leaves two valid positions, and the rule stays silent. Johannesburg is on that list, which is awkward for something written in Pretoria. Giving it `--region` helps a lot, but you have to know to.

It knows five families of projected system: Web Mercator, UTM, the British National Grid, the Irish grid and Lambert-93. The South African Lo grids are not among them, and neither are State Plane or most national grids. When nothing fits, it says so instead of inventing an answer. I have opened issues for [the Lo grids](https://github.com/MapCairn/geolint/issues/108) and [more national grids](https://github.com/MapCairn/geolint/issues/109), and adding one is a single entry in a list.

The country outlines are coarse, from Natural Earth at 1:110 million scale, so a coastline can be tens of kilometres from where the data draws it. Some islands are missing altogether: the Canaries, Réunion, Marion Island. Istanbul falls through a gap in Turkey's outline. The rule that checks countries stays quiet when it cannot place a position, which means it also stays quiet for a feature that really is in the open sea.

And some invalid polygons go unreported, such as a hole that lies wholly outside its outer ring, or overlapping members of a MultiPolygon.

Each finding carries a confidence, high, medium or low, separate from its severity, because a rule can be sure something is odd without being sure it is a mistake.

## Fixing

`--fix` only repairs things that have one right answer: closing an open ring, removing repeated vertices, rounding to seven decimals and turning rings the right way round. It writes a separate `.fixed.geojson` copy and never changes your original. It never touches a guess. Reprojecting a file because a heuristic thought it was probably UTM 34S would replace an obvious mistake with a hidden one.

## Trying it

```text
npx @mapcairn/geolint data.geojson
geolint --region ZA data.geojson
```

It reads a file one feature at a time, so a big file does not need big memory, and the engine has no Node dependencies, so it can run in a browser or a Worker. The [project page](/projects/geolint) has the full rule list and the [source](https://github.com/MapCairn/geolint) is on GitHub.

If it misjudges one of your files, the most useful thing you can send is an issue with the file, or a small piece of it that shows the problem.
