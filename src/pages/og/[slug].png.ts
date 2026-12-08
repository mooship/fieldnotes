import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { APIRoute, GetStaticPaths } from "astro";
import satori from "satori";
import sharp from "sharp";
import { getBlogPosts, getPostSlug } from "../../lib/blog";
import {
  CONTOUR_VIEWBOX,
  COORDINATES,
  HILL,
  RINGS,
  ringTransform,
  SUMMIT,
} from "../../lib/contour";
import {
  TATREEZ_ACCENT,
  TATREEZ_INK,
  TATREEZ_VIEWBOX,
} from "../../lib/tatreez";

const require = createRequire(import.meta.url);

// Satori cannot read CSS custom properties, so these repeat the night sheet in tokens.css.
const PAPER = "#17141f";
const INK = "#ece8f4";
const MUTED = "#b3acc4";
const CONTOUR = "#8e78c4";
const LILAC = "#cdbcf5";

type OgFonts = { regular: Buffer; semibold: Buffer };

const fonts = {
  promise: undefined as Promise<OgFonts> | undefined,
};

/**
Reads the Newsreader files satori needs (the same face as the site), caching
the read as a module-level promise so each font is only loaded from disk once
no matter how many OG images are generated during the build.
*/
async function loadFonts(): Promise<OgFonts> {
  if (!fonts.promise) {
    const paths = [
      require.resolve(
        "@fontsource/newsreader/files/newsreader-latin-400-normal.woff"
      ),
      require.resolve(
        "@fontsource/newsreader/files/newsreader-latin-600-normal.woff"
      ),
    ];
    fonts.promise = (async () => {
      const [regular, semibold] = await Promise.all(
        paths.map((p) => readFile(p))
      );
      return { regular, semibold };
    })();
  }
  return fonts.promise;
}

/**
Generates one static `/og/<slug>.png` route per published post, plus
`/og/default.png`, the card `Layout.astro` uses for every page without its own,
and `/og/malak.png` for the Malak page.
*/
export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getBlogPosts();
  return [
    {
      params: { slug: "default" },
      props: { title: "Software developer in Pretoria" },
    },
    {
      params: { slug: "malak" },
      props: {
        title: "Help Malak continue her studies and support her family",
        motif: "tatreez",
      },
    },
    ...posts.map((post) => ({
      params: { slug: getPostSlug(post.id) },
      props: { title: post.data.title },
    })),
  ];
};

const contours = {
  type: "svg",
  props: {
    width: 400,
    height: 383,
    viewBox: CONTOUR_VIEWBOX,
    style: { position: "absolute", right: 40, top: 110 },
    children: [
      ...RINGS.map((ring) => ({
        type: "path",
        props: {
          d: HILL,
          transform: ringTransform(ring),
          fill: "none",
          stroke: CONTOUR,
          strokeWidth: 2.5,
          vectorEffect: "non-scaling-stroke",
        },
      })),
      {
        type: "path",
        props: { d: SUMMIT, fill: LILAC },
      },
    ],
  },
};

const tatreez = {
  type: "svg",
  props: {
    width: 380,
    height: 380,
    viewBox: TATREEZ_VIEWBOX,
    style: { position: "absolute", right: 50, top: 125 },
    children: [
      {
        type: "path",
        props: {
          d: TATREEZ_INK,
          fill: "none",
          stroke: CONTOUR,
          strokeWidth: 2.4,
          strokeLinecap: "round",
        },
      },
      {
        type: "path",
        props: {
          d: TATREEZ_ACCENT,
          fill: "none",
          stroke: LILAC,
          strokeWidth: 2.4,
          strokeLinecap: "round",
        },
      },
    ],
  },
};

/**
Renders a post's Open Graph image at build time: lays out the card as an SVG
with satori, then rasterizes it to PNG with sharp.
*/
export const GET: APIRoute = async ({ props }) => {
  const { title, motif } = props as { title: string; motif?: "tatreez" };
  const { regular, semibold } = await loadFonts();

  const svg = await satori(
    {
      type: "div",
      props: {
        style: {
          position: "relative",
          boxSizing: "border-box",
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: PAPER,
          padding: "64px 80px",
          fontFamily: "Newsreader",
        },
        children: [
          {
            type: "div",
            props: {
              style: {
                position: "absolute",
                top: 0,
                left: 0,
                width: "100%",
                height: "8px",
                borderTop: `1px solid ${INK}`,
                borderBottom: `1px solid ${INK}`,
              },
            },
          },
          motif === "tatreez" ? tatreez : contours,
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                fontSize: "34px",
                fontWeight: 600,
                color: INK,
              },
              children: "Timothy Brits",
            },
          },
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "column",
                maxWidth: "760px",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "72px",
                      fontWeight: 600,
                      lineHeight: 1.05,
                      letterSpacing: "-0.02em",
                      color: INK,
                    },
                    children: title,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      marginTop: "32px",
                      fontSize: "26px",
                      letterSpacing: "0.06em",
                      color: MUTED,
                    },
                    children: COORDINATES,
                  },
                },
              ],
            },
          },
        ],
      },
    },
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Newsreader", data: regular, weight: 400, style: "normal" },
        { name: "Newsreader", data: semibold, weight: 600, style: "normal" },
      ],
    }
  );

  const png = await sharp(Buffer.from(svg)).png().toBuffer();

  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=604800, stale-while-revalidate=86400",
    },
  });
};
