// Run against a production build (vite preview), optionally with --models.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";

const models = process.argv.includes("--models");
const url = process.argv.slice(2).find(arg => !arg.startsWith("--")) ?? "http://localhost:4271/Tilavet/";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"],
});
try {
  const page = await browser.newPage({ viewport: { width: 375, height: 800 } });
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.setDefaultTimeout(25000);
  const button = name => page.getByRole("button", { name, exact: true });
  async function showOffline() {
    await button("Araçlar").click();
    await button("Çevrimdışı kullanım ve kurulum").click();
  }
  await page.goto(url);
  await page.waitForSelector("#v7");
  await showOffline();
  await button("Okumayı hazırla").click();
  await page.getByText(/çevrimdışı okumaya hazır/).waitFor();
  assert.equal(await page.evaluate(async () => (await (await caches.open("tilawa-models-v6")).keys()).length), 0);
  if (models) {
    await button("Takibi hazırla").click();
    await page.getByText(/mikrofonla takip çevrimdışı kullanıma hazır/).waitFor({ timeout: 180000 });
  }
  // Intercept the worker's network request, not the response it returns to the page.
  let failures = 0;
  const unavailable = route => {
    if (!route.request().serviceWorker()) return route.fallback();
    failures++;
    return route.fulfill({ status: 503, contentType: "text/plain", body: "Maintenance" });
  };
  await page.context().route(url, unavailable);
  const recovered = await page.reload();
  assert.equal(failures, 1);
  assert.equal(recovered.status(), 200);
  await page.waitForSelector("#v7");
  await page.context().unroute(url, unavailable);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector("#v7");
  await showOffline();
  await page.getByText(models ? /mikrofonla takip çevrimdışı kullanıma hazır/ : /çevrimdışı okumaya hazır/).waitFor();
  await button("Kapat").click();
  for (const name of ["Osmanî", "Sade (İmlâî)", "Türkiye İmlâsı"]) {
    await button("Arapça yazı tipi").click();
    await button(name).click();
    await button("Kapat").click();
    await page.waitForSelector("#v7");
    assert.equal(await button("Arapça yazı tipi").getAttribute("title"), "Amiri · " + name.split(" (")[0]);
  }
  if (models) {
    await button("Araçlar").click();
    await page.getByLabel("Kaynak tasarrufu").check();
    await button("Kapat").click();
    await page.clock.install();
    await button("Takibi başlat").click();
    await button("Durdur").waitFor({ timeout: 60000 });
    // Skip ahead in the page clock with no new audio events in the interval.
    await page.clock.fastForward(185000);
    await page.getByText(/Üç dakika sessizlikten sonra/).waitFor();
    await button("Takibi başlat").waitFor();
  }
  // With no current shell, keep the original error even when an older shell exists.
  await page.context().setOffline(false);
  await page.evaluate(async () => {
    const { scope } = await navigator.serviceWorker.ready;
    const home = new URL("index.html", scope).href;
    const key = (await caches.keys()).find(name => name.startsWith("tilavet:" + scope + ":"));
    if (!await (await caches.open(key)).delete(home, { ignoreVary: true })) throw new Error("Missing test shell");
    await (await caches.open(key + ":old")).put(home, new Response("Old release"));
  });
  await page.context().route(url, unavailable);
  const failed = await page.reload();
  assert.equal(failures, 2);
  assert.equal(failed.status(), 503);
  assert.equal(await failed.text(), "Maintenance");
  assert.deepEqual(errors, []);
  console.log("Çevrimdışı yenileme ve üç yazım geçti." + (models ? " Mikrofonla takip çevrimdışı başlatıldı." : ""));
} finally {
  await browser.close();
}
