import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import type { APIRoute, GetStaticPaths } from "astro";
import satori from "satori";
import sharp from "sharp";
import { getBlogPosts, getPostSlug } from "../../lib/blog";

const require = createRequire(import.meta.url);

// Satori cannot read CSS custom properties, so these repeat tokens.css.
const WALLPAPER = "#0d3a45";
const WHITE = "#ffffff";
const ACCENT = "#5b7fc4";
const ACCENT_LIGHT = "#b9cdf5";

type OgFonts = { regular: Buffer; bold: Buffer };

const fonts = {
  promise: undefined as Promise<OgFonts> | undefined,
};

/**
Reads the Ubuntu Sans files satori needs (the same face as the site), caching the
read as a module-level promise so each font is only loaded from disk once no
matter how many OG images are generated during the build.
*/
async function loadFonts(): Promise<OgFonts> {
  if (!fonts.promise) {
    const paths = [
      require.resolve(
        "@fontsource/ubuntu-sans/files/ubuntu-sans-latin-400-normal.woff"
      ),
      require.resolve(
        "@fontsource/ubuntu-sans/files/ubuntu-sans-latin-700-normal.woff"
      ),
    ];
    fonts.promise = (async () => {
      const [regular, bold] = await Promise.all(paths.map((p) => readFile(p)));
      return { regular, bold };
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

const mark = {
  type: "svg",
  props: {
    width: 56,
    height: 56,
    viewBox: "0 0 24 24",
    children: [
      {
        type: "circle",
        props: { cx: 12, cy: 12, r: 11.5, fill: ACCENT },
      },
      {
        type: "path",
        props: {
          d: "M12 5c2.6 3 4.5 4.8 4.5 7.4a4.5 4.5 0 0 1-9 0C7.5 9.8 9.4 8 12 5z",
          fill: WHITE,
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
  const { title } = props as { title: string };
  const { regular, bold } = await loadFonts();

  const svg = await satori(
    {
      type: "div",
      props: {
        style: {
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: WALLPAPER,
          padding: "80px 90px",
          fontFamily: "Ubuntu Sans",
        },
        children: [
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                alignItems: "center",
                gap: "20px",
              },
              children: [
                mark,
                {
                  type: "div",
                  props: {
                    style: {
                      display: "flex",
                      fontSize: "30px",
                      fontWeight: 700,
                      color: WHITE,
                    },
                    children: "Timothy Brits",
                  },
                },
              ],
            },
          },
          {
            type: "div",
            props: {
              style: {
                display: "flex",
                flexDirection: "column",
              },
              children: [
                {
                  type: "div",
                  props: {
                    style: {
                      fontSize: "76px",
                      fontWeight: 700,
                      lineHeight: 1.1,
                      letterSpacing: "-0.02em",
                      color: WHITE,
                      maxWidth: "100%",
                    },
                    children: title,
                  },
                },
                {
                  type: "div",
                  props: {
                    style: {
                      width: "120px",
                      height: "8px",
                      borderRadius: "4px",
                      backgroundColor: ACCENT_LIGHT,
                      marginTop: "36px",
                    },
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
        {
          name: "Ubuntu Sans",
          data: regular,
          weight: 400,
          style: "normal",
        },
        {
          name: "Ubuntu Sans",
          data: bold,
          weight: 700,
          style: "normal",
        },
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
