geolint is a linter for GeoJSON. It is a `geolint` command and a TypeScript library, licensed under Apache-2.0, and it finds mistakes that a schema check passes.

## The problem

A GeoJSON file can be valid and still be wrong. The coordinates may be written latitude first, the numbers may be projected metres in a file that claims to be longitude and latitude, a polygon may wind the wrong way or cross itself, and a shape may cross the antimeridian without being split. Each of these draws a map that looks broken, and a schema validator will not mention any of them.

## What it checks

Each check is a rule with its own id and severity. Among them:

- Latitude and longitude swapped.
- Projected coordinates, with a guess at which projected system they came from.
- Rings that are wound the wrong way, left open or repeating a vertex.
- Polygons that cross or touch themselves.
- Shapes that cross the antimeridian unsplit.
- A position at exactly 0, 0, which is often a stand-in for a missing location.
- With a region given, a feature that lies in a different country.
- Structure that does not follow RFC 7946, and the removed `crs` member.

`geolint --rules` lists every rule for the installed version.

## How it works

The linter reads a file as a stream, one feature at a time, so a large file does not need a large amount of memory. What it holds is the feature being read and the findings so far. Each rule is a pure function from a feature to a list of findings. A finding names the file, severity, rule, how sure the rule is, a JSON pointer to the place and a short sentence:

```text
parcels.geojson: error self-intersection (high confidence) /features/12/geometry/coordinates/0 Ring crosses itself at 18.4, -33.9.
```

The swap and projection rules are guesses, so each finding carries a confidence. A `--region` option with an ISO country code sharpens them, using coarse country outlines. The README lists the limits of those guesses, including places where a swapped position cannot be detected.

`--fix` repairs what has one right answer: closing an open ring, removing repeated vertices, rounding to seven decimals and turning rings the right way round. It writes a separate `.fixed.geojson` copy and never changes the original.

Results can be printed for a person, written as JSON, or written as SARIF for code-scanning tools. The engine uses no Node built-ins, so it can also run in a browser or a Worker.

## Naming the projection

The rule with the most judgement in it is `projected-coords`. A file that claims to be in degrees but holds numbers like 262000 and 6247000 (a spot in Cape Town) is plainly wrong, and "this is wrong" is not much help. The useful answer is which coordinate system the numbers came from, so the person can reproject them.

The first decision is what counts as projected. A longitude a little past 180 is the `antimeridian` rule's business, and a pair that is out of range as written but valid with the two numbers swapped belongs to `coordinate-order`. The projection rule only fires when neither explanation fits.

To name a system, geolint runs each candidate backwards. It takes up to 16 evenly spaced positions from the geometry, converts them from metres to longitude and latitude with that system's inverse projection, and checks whether the result lands inside the area where the system is meant to be used. The inverse formulas are written out in the engine: Web Mercator, transverse Mercator for UTM and the British and Irish grids, and Lambert conformal conic for Lambert-93. That means no projection library, and the engine still runs in a browser or a Worker.

What it says depends on how much it can know. Those Cape Town numbers fit Web Mercator, a UTM zone and Lambert-93 all at once, so without a hint geolint lists all three, in a fixed order, and says the UTM zone is not known. It will not pick one and sound sure. With `--region ZA` it tries all 120 UTM zones and the other systems, keeps those that put at least half the sample inside the country's outline, and ranks them. EPSG:32734, UTM zone 34S, comes first. If nothing fits, it says so and lists what it tried.

A guess is never repaired. `--fix` leaves projected coordinates alone, because reprojecting on a guess would replace a visible mistake with a hidden one. The finding is an error with high confidence that the data is projected, and the system is only ever "the most likely".

The list of systems is short. Adding a national grid is one entry in a list, and the rule does not change.

## Try it

geolint 1.0.0 is on npm as `@mapcairn/geolint` and needs Node 22.20 or newer, with Node 22 or 24 recommended. Run it without installing, or install it as a command:

```text
npx @mapcairn/geolint data.geojson
npm install --global @mapcairn/geolint
```

These are the common forms:

```text
geolint data.geojson
geolint --region ZA districts.geojson
geolint "data/**/*.geojson" --format sarif > geolint.sarif
geolint --fix data.geojson
```

Here it is on a small file of Pretoria parcels with a swapped point, a bowtie polygon and a ring that was never closed:

```text
$ geolint --region ZA parcels.geojson
parcels.geojson: warning coordinate-order (high confidence) /features/0/geometry/coordinates The position is outside ZA but inside it when the two numbers are swapped, so the coordinates may be written as latitude, longitude.
parcels.geojson: error self-intersection (high confidence) /features/1/geometry/coordinates/0 Ring crosses itself at 28.21, -25.76.
parcels.geojson: warning winding-order (high confidence) /features/1/geometry/coordinates/0 The outer ring runs clockwise, but RFC 7946 asks for counter-clockwise.
parcels.geojson: error unclosed-ring (high confidence) /features/3/geometry/coordinates/0 The ring is not closed: its last position is not the same as its first.
parcels.geojson: warning winding-order (high confidence) /features/3/geometry/coordinates/0 The outer ring runs clockwise, but RFC 7946 asks for counter-clockwise.
2 errors, 3 warnings, 0 info in 1 file.
```

The exit code is 0 for a clean file, 1 for warnings only, 2 for errors and 3 for input that could not be read.

## Source

The code, rule fixtures, benchmarks and design notes are on GitHub, licensed under Apache-2.0:

- [Valid, and Still Wrong](/blog/geolint), a post on what it catches and where it falls short
- [geolint on GitHub](https://github.com/MapCairn/geolint)
- [geolint on npm](https://www.npmjs.com/package/@mapcairn/geolint)
