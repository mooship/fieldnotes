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

## Try it

geolint 1.0.0 is on npm as `@mapcairn/geolint` and supports Node 22 and newer, with Node 22 or 24 recommended. Run it without installing, or install it as a command:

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

- [geolint on GitHub](https://github.com/MapCairn/geolint)
- [geolint on npm](https://www.npmjs.com/package/@mapcairn/geolint)
