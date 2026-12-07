import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { APIRoute, GetStaticPaths } from "astro";
import satori from "satori";
import sharp from "sharp";
import { getBlogPosts, getPostSlug } from "../../lib/blog";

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
Generates one static `/og/<slug>.png` route per published post.
*/
export const getStaticPaths: GetStaticPaths = async () => {
  const posts = await getBlogPosts();
  return posts.map((post) => ({
    params: { slug: getPostSlug(post.id) },
    props: { title: post.data.title },
  }));
};

const HILL =
  "M-120,-20 C-130,-90 -50,-150 30,-140 C110,-130 160,-70 150,0 C140,80 70,140 -10,135 C-90,130 -110,50 -120,-20 Z";
const RINGS = [
  [-10, -10, 1.45],
  [-6, -8, 1.22],
  [0, -4, 1],
  [8, 0, 0.8],
  [16, 4, 0.6],
  [22, 8, 0.4],
  [28, 12, 0.2],
] as const;

const contours = {
  type: "svg",
  props: {
    width: 400,
    height: 383,
    viewBox: "-240 -230 480 460",
    style: { position: "absolute", right: 40, top: 110 },
    children: [
      ...RINGS.map(([x, y, scale]) => ({
        type: "path",
        props: {
          d: HILL,
          transform: `translate(${x} ${y}) scale(${scale})`,
          fill: "none",
          stroke: CONTOUR,
          strokeWidth: 2.5,
          vectorEffect: "non-scaling-stroke",
        },
      })),
      {
        type: "path",
        props: { d: "M28,2 l8,-14 l8,14 z", fill: LILAC },
      },
    ],
  },
};

/**
Renders a post's Open Graph image at build time: lays out the card as an SVG
with satori, then rasterizes it to PNG with sharp.
*/
export const GET: APIRoute = async ({ props }) => {
  const { title } = props as { title: string };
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
          contours,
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
                    children: "25.75° S · 28.23° E · Pretoria",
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
