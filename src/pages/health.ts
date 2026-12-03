import type { APIRoute } from "astro";
import { healthResponse } from "../lib/health";

// eslint-disable-next-line unicorn/consistent-boolean-name -- `prerender` is Astro's own required export name for opting a route out of static rendering
export const prerender = false;

/**
Serves `GET /health` and `HEAD /health` for uptime monitoring. On demand on
purpose: a prerendered file would be answered by the static assets layer and
prove nothing about the Worker.
*/
export const GET: APIRoute = () => healthResponse("GET");
export const HEAD: APIRoute = () => healthResponse("HEAD");
