import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => console.log(e.message));
  page.on("requestfailed", (r) =>
    console.log(r.url().slice(0, 95), r.failure()),
  );
  page.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  await page.goto(process.argv[2] || "http://localhost:4271/Tilavet/");
  await page.waitForSelector("#v7");
  for (const width of [1280, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width, await page.locator("article").boundingBox());
  }
  await page.getByText("Ezber", { exact: true }).click();
  await page.locator("#v2 b").click();
  assert.equal(await page.locator(".covered").count(), 6);
  await page.getByText("Oku", { exact: true }).click();
  await page.getByLabel("Ayeti kaydet").click();
  await page.locator("button.picker").click();
  await page.locator("input").fill("bakara");
  await page.locator(".item").click();
  assert.equal(await page.locator(".verse").count(), 286);
  await page.getByLabel("Yer imleri", { exact: true }).click();
  await page.locator(".item").click();
  assert.equal(await page.locator("select").inputValue(), "2");
  await page.screenshot({
    path: (process.env.TEMP || "/tmp") + "/tilavet-check.png",
  });
  console.log("Arayüz geçti");
  if (process.argv.includes("--mic")) {
    await page.locator(".listen").click();
    await page.waitForFunction(
      () =>
        /Dinleniyor|yüklenemedi|açılamadı|başlatılamadı/.test(
          document.querySelector("[role=status]").textContent,
        ),
      null,
      { timeout: 90000 },
    );
    console.log(await page.locator("[role=status]").innerText());
    assert.equal(await page.locator(".listen").innerText(), "Durdur");
    await page.locator(".listen").click();
  }
} finally {
  await browser.close();
}
