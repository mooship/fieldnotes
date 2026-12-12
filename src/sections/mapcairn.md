MapCairn is an open source SDK that puts a finished interface on top of MapLibre GL JS. The interface is a single standard custom element, `<mapcairn-map>`, so it works in any framework or in none. It is built on MapLibre and Lit, written in TypeScript and licensed under Apache-2.0.

<figure>
  <img src="/img/mapcairn-playground.webp" width="1280" height="800" decoding="async" alt="The MapCairn playground over Africa with two layers on, countries shaded by population and recent earthquakes, a map key at bottom left, and a line drawn from West Africa across the Congo basin to the Indian Ocean coast. The search box and tools panel are at top left.">
  <figcaption>The playground with two layers on and a line drawn across Africa.</figcaption>
</figure>

## The problem

A map renderer draws a map and leaves everything around it to you: search, zoom controls, measuring, drawing, a layers panel, credits, keyboard support, translations. For a public-interest site that needs a good map without a map team, that is a lot of interface to build and keep accessible. MapCairn supplies that interface so a page can have a working map from one tag.

## What it includes

- Search, zoom and compass controls, measuring, and drawing and editing shapes, with GeoJSON, CSV and WKT import and export.
- A layers panel with keys and feature cards, for open data such as earthquakes or rainfall.
- Links that carry the view, the basemap, the layers and drawn shapes.
- A design system of typed tokens in a light and a dark theme, with WCAG 2.2 AA as the target.
- A British English interface, with a message catalogue a host can replace or translate, including for right-to-left languages.

## How it works

The map is one custom element. Everything it talks to (search, routing, geolocation, storage, the clipboard, the map engine) sits behind a small interface, and each interface has an in-memory fake. That lets the whole interface be tested without WebGL or a network, and lets a host swap in its own provider.

A layer is data: one definition describes a feed, a set of raster or vector tiles, a heatmap or a query for what is in view, and the SDK draws it, builds its key and validates it. Apart from the basemap, nothing is requested until a person asks, so a layer loads when it is switched on and a search when it is submitted. The one exception is optional search suggestions, which a host can turn on and which send the text typed so far. The SDK has no accounts and no tracking.

The SDK is split into five packages: `core`, `map`, `theme`, the MapLibre adapter and the `sdk` package that bundles them. Most apps install only `@mapcairn/sdk`.

## Why it exists

I could not find a free, open-source SDK that gave a developer the finished interface around a map, not only the map itself. Commercial toolkits do that well. The open ones I found draw the map and leave search, measuring, drawing, layers, credits, keyboard support and translation to you. MapCairn is my attempt at the open version.

I also wanted to learn GIS properly, and building a toolkit forces that: to offer a layer you have to understand tiles, web mercator and the services real data comes from, and to measure a line you have to decide what a distance means on a globe.

## One decision: a layer is data

Most of the design follows from one choice: a layer is a definition written as data. One object says where the data comes from, how to colour it and what to say in its key and its card. The SDK draws it, builds the key, and checks it. To add a source of data, you write an object and no map code.

The checking is where most of the care went. The validator is written by hand, so the core package has no dependencies. It rejects a URL that is not https, a template variable with nothing to fill it, and a style where colour is the only thing telling two categories apart. That last rule turns an accessibility guideline into a check the validator enforces.

A list of definitions is treated as untrusted. One bad definition costs one layer, not the whole list: it is left out with the reasons, and when two share an id the first valid one wins. This matters because a host can load layers at runtime, and a typo in a config should not blank the map.

Real services need a little translation. A WMS layer, for example, asks for a picture by bounding box, so the URL template has a placeholder that the SDK fills with the tile's bounds in web mercator metres (`EPSG:3857`). The documentation has worked layers for OGC API Features, WMS and WMTS.

## What it does not do

MapCairn is a map interface, not a GIS analysis engine. It measures, draws and has geometry helpers, but it does no overlay analysis or geoprocessing. It works only with MapLibre GL JS, has no 3D terrain, and is code you host with your own tile, search and routing providers. Before 1.0 a minor release can break the API, and the changelog lists each break.

## Try it

The playground is a complete map built from the SDK's own packages. Search for a place, draw a shape, read its length or area, turn on a data layer, or switch the interface between English and Afrikaans. It has no accounts and sets no cookies.

- [Open the playground](https://mapcairn.com/map)
- [Read the documentation](https://docs.mapcairn.com/)

To use the SDK in a project, install it with MapLibre:

```text
npm install @mapcairn/sdk maplibre-gl
```

A page with no build step can load the element from files copied out of the package and then use it as plain HTML:

```text
<mapcairn-map latitude="-33.92" longitude="18.42" zoom="11" label="Cape Town" tools="draw settings"></mapcairn-map>
```

The documentation has the complete page, the files to copy and a guide for apps that use a bundler.

## What to know before using it

The SDK is before 1.0. While the version starts with 0, a minor release can break the public API, and the changelog names each breaking change. It is code, not a hosted service: you choose and host your own tile, search and routing providers. It does not do GIS analysis, it works only with MapLibre GL JS, and it does not offer 3D terrain.

## Source

The code, issues and changelog are on GitHub, licensed under Apache-2.0:

- [MapCairn on GitHub](https://github.com/MapCairn/mapcairn)
