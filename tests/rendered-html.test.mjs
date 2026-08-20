import assert from "node:assert/strict";
import test from "node:test";

async function render() {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request("http://localhost/", { headers: { accept: "text/html" } }),
    { ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) } },
    { waitUntil() {}, passThroughOnException() {} },
  );
}

test("server-renders ReelNear with production metadata", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>ReelNear — UK cinema showtimes near you<\/title>/i);
  assert.match(html, /Great films\./);
  assert.match(html, /Find what’s showing near you/);
  assert.match(html, /Official booking/);
  assert.match(html, /Exact postcode area/);
  assert.match(html, /licensed cinema feed/);
  assert.match(html, /ratings or seat counts/);
  assert.doesNotMatch(html, /The Last Horizon|Sample listings|representative sample data/);
  assert.doesNotMatch(html, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});
