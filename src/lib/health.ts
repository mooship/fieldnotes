/**
Builds the `/health` liveness response: 200 with `{"status":"ok"}`, never
cached. It touches no binding, secret or version string, so it only proves the
Worker is serving requests. A HEAD gets the same status and headers, no body.
*/
export function healthResponse(method: "GET" | "HEAD"): Response {
  const headers = {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  };
  return new Response(method === "HEAD" ? null : '{"status":"ok"}', {
    status: 200,
    headers,
  });
}
