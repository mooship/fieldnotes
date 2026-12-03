import { expect, test } from "@playwright/test";

test("/health is served by the Worker, not the 404 page or static assets", async ({
  request,
}) => {
  const get = await request.get("/health");
  expect(get.status()).toBe(200);
  expect(get.headers()["content-type"]).toContain("application/json");
  expect(get.headers()["cache-control"]).toBe("no-store");
  expect(await get.json()).toEqual({ status: "ok" });

  const head = await request.head("/health");
  expect(head.status()).toBe(200);
  expect(head.headers()["cache-control"]).toBe("no-store");
});
