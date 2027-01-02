import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { resolve } from "node:path";
const wav = process.env.TILAVET_MIC_WAV;
const fromRahman = process.argv.includes("--from-rahman");
if (fromRahman) assert.ok(wav, "TILAVET_MIC_WAV ile Fâtiha kaydını seçin.");
const browser = await chromium.launch({
  channel: "chrome",
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
    ...(wav ? [`--use-file-for-fake-audio-capture=${resolve(wav)}%noloop`] : []),
  ],
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("requestfailed", r => {
    if (r.url().startsWith("blob:") && r.failure()?.errorText === "net::ERR_ABORTED") return;
    console.log(r.url().slice(0, 95), r.failure());
  });
  page.on("response", (response) => {
    if (response.status() >= 400 && !response.url().endsWith("/favicon.ico")) {
      errors.push(response.status() + " " + response.url());
    }
  });
  await page.goto(process.argv[2] || "http://localhost:4271/Tilavet/");
  await page.waitForSelector("#v7");
  const resources = await page.evaluate(() => performance.getEntriesByType("resource").map(r => r.name));
  assert.ok(resources.some(name => name.endsWith("/turkiye.json")));
  assert.ok(!resources.some(name => /quran\.json$|\.wasm$|\/web-[\w-]+\.js$|\.onnx$/.test(name)));
  const typography = page.getByLabel("Arapça yazı tipi", { exact: true });
  assert.equal(await typography.getAttribute("title"), "Amiri · Türkiye İmlâsı");
  assert.equal(await page.locator("#v1 > span").last().textContent(), "الرَّحِيمِ");
  assert.ok(await page.locator(".verses").evaluate(el => getComputedStyle(el).fontFamily.startsWith("Amiri")));
  for (const width of [1280, 320, 375]) {
    await page.setViewportSize({ width, height: 850 });
    await page.evaluate(() => document.fonts.ready);
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log(width, await page.locator("article").boundingBox());
  }
  await typography.click();
  await page.getByRole("button", { name: "Osmanî" }).click();
  await page.getByRole("button", { name: "Kapat" }).click();
  await page.waitForSelector("#v7");
  const original = await page.locator(".verses").textContent();
  const pronunciation = page.getByLabel("Tecvid ve telaffuz", { exact: true });
  assert.equal(await pronunciation.isChecked(), false);
  await pronunciation.check();
  for (const name of ["Amiri", "Noto Naskh Arabic", "Scheherazade New"]) {
    await page.getByLabel("Arapça yazı tipi").click();
    await page.getByRole("button", { name: new RegExp("^" + name) }).click();
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.evaluate(font => document.fonts.check('29px "' + font + '"', 'بِسْمِ'), name));
    assert.ok((await page.locator(".verses").evaluate(el => getComputedStyle(el).fontFamily)).includes(name));
    assert.equal(await page.locator(".verses").textContent(), original);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  }
  await page.reload();
  await page.waitForSelector("#v7");
  assert.ok(await pronunciation.isChecked());
  assert.equal(await typography.getAttribute("title"), "Scheherazade New · Osmanî");
  await typography.click();
  await page.getByRole("button", { name: "Sade (İmlâî)" }).click();
  await page.getByText("Harekeli imlâî yazım", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Kapat" }).click();
  assert.match(await page.locator("#v4").textContent(), /مَالِكِ/);
  await page.reload();
  await page.locator("#v4").filter({ hasText: "مَالِكِ" }).waitFor();
  assert.equal(await typography.getAttribute("title"), "Scheherazade New · Sade");
  await typography.click();
  await page.getByRole("button", { name: "Osmanî" }).click();
  await page.getByRole("button", { name: "Kapat" }).click();
  await page.waitForSelector("#v7");
  assert.equal(await page.locator(".verses").textContent(), original);
  await typography.click();
  await page.getByRole("button", { name: "Sade (İmlâî)" }).click();
  await page.getByRole("button", { name: "Kapat" }).click();
  if (!process.argv.includes("--pronunciation")) await pronunciation.uncheck();
  await page.getByText("Ezber", { exact: true }).click();
  const autoReveal = page.getByLabel("Okudukça aç");
  assert.ok(await autoReveal.isChecked());
  assert.equal(await page.locator(".masked").count(), 29);
  await page.locator("#v2 b").click();
  assert.equal(await page.locator(".covered").count(), 6);
  await page.getByText("Oku", { exact: true }).click();
  await page.getByLabel("Ayeti kaydet").click();
  await page.locator("button.picker").click();
  await page.getByPlaceholder("Sure adı veya numarası").fill("bakara");
  await page.locator(".item").click();
  assert.equal(await page.locator(".verse").count(), 286);
  assert.equal(await page.locator("#v21 > span").count(), 11);
  assert.equal(await page.locator("#v21 > span").first().textContent(), "يَا أَيُّهَا");
  await typography.click();
  await page.getByRole("button", { name: "Türkiye İmlâsı" }).click();
  await page.getByText("Türkiye İmlâsı · Mythpwr/Quran-Data", { exact: true }).waitFor();
  await page.getByRole("button", { name: "Kapat" }).click();
  assert.equal(await page.locator("#v21 > span").first().textContent(), "يَٓا اَيُّهَا");
  await page.reload();
  await page.locator("#v21").filter({ hasText: "يَٓا اَيُّهَا" }).waitFor();
  assert.equal(await typography.getAttribute("title"), "Scheherazade New · Türkiye İmlâsı");
  await page.locator("button.picker").click();
  await page.getByPlaceholder("Sure adı veya numarası").fill("55");
  await page.locator(".item").first().click();
  await page.locator("select").selectOption("2");
  await typography.click();
  // A high mark in 55:2 used to extend beyond the CSS line box into the font name.
  for (const width of [375, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    const gaps = await page.locator(".font-option").evaluateAll(async buttons => {
      await document.fonts.ready;
      const context = document.createElement("canvas").getContext("2d");
      return buttons.map(button => {
        const sample = button.querySelector("[lang=ar]");
        const style = getComputedStyle(sample);
        context.font = style.fontSize + " " + style.fontFamily;
        const ascent = context.measureText(sample.textContent).actualBoundingBoxAscent;
        const marker = document.createElement("span");
        marker.style.display = "inline-block";
        sample.append(marker);
        const baseline = marker.getBoundingClientRect().top;
        marker.remove();
        return baseline - ascent - button.querySelector(".font-label").getBoundingClientRect().bottom;
      });
    });
    assert.equal(gaps.length, 3);
    assert.ok(gaps.every(gap => gap >= 4), "Önizleme boşlukları (px) " + gaps.join(", "));
    assert.match(await page.locator(".font-option [lang=ar]").first().textContent(), /نَۜ$/u);
  }
  await page.setViewportSize({ width: 375, height: 850 });
  await page.getByRole("button", { name: "Kapat" }).click();
  await page.locator("button.picker").click();
  await page.getByPlaceholder("Sure adı veya numarası").fill("4");
  await page.locator(".item").first().click();
  assert.equal(await page.locator("#v91 > span").count(), 31);
  assert.equal(await page.locator("#v91 > span").nth(7).textContent(), "كُلَّمَا");
  await page.getByLabel("Yer imleri", { exact: true }).click();
  await page.locator(".item").click();
  assert.equal(await page.locator("select").inputValue(), "2");
  assert.equal(await page.locator("#v1 > span").last().textContent(), "الرَّحِيمِ");
  assert.equal(await page.locator("footer a").nth(1).innerText(), "Mythpwr");
  await page.screenshot({
    path: (process.env.TEMP || "/tmp") + "/tilavet-check.png",
  });
  const button = name => page.getByRole("button", { name, exact: true });
  await button("Ayet aralığı").click();
  await page.getByLabel("Son ayet").selectOption("3");
  await button("Ezberde çalış").click();
  assert.equal(await page.locator(".verse").count(), 2);
  assert.equal(await page.locator("#v1").count(), 0);
  await button("Kelime ipucu").click();
  assert.equal(await page.locator("#v2 .prompted").count(), 1);
  const first = await page.locator(".prompted").textContent();
  await button("Kelime ipucu").click();
  assert.notEqual(await page.locator(".prompted").textContent(), first);
  await page.locator(".study-bar button").first().click();
  await button("Aralığı kaldır").click();
  assert.equal(await page.locator(".verse").count(), 7);
  await button("Ezber planı").click();
  await page.getByTitle("Hedefi değiştir").click();
  await page.getByLabel("Günlük ayet hedefi").fill("7");
  await button("Hedefi kaydet").click();
  await button("Kapat").click();
  await button("Araçlar").click();
  await page.getByLabel("Kaynak tasarrufu").check();
  await button("Kapat").click();
  await page.reload();
  await page.waitForSelector("#v7");
  await page.locator(".saving").waitFor();
  await button("Ezber planı").click();
  await page.getByText("0 / 7 ayet").waitFor();
  await button("Kapat").click();
  await button("Ses").click();
  await page.getByLabel("Örnek okuyuş", { exact: true }).waitFor();
  if (process.argv.includes("--mic")) await page.getByLabel("Sonraki takipte sesimi kaydet").check();
  await button("Kapat").click();
  console.log("Arayüz geçti");
  if (process.argv.includes("--mic")) {
    await page.locator("select").selectOption("1");
    if (fromRahman) {
      await page.locator("button.picker").click();
      await page.getByPlaceholder("Sure adı veya numarası").fill("55");
      await page.locator(".item").first().click();
      assert.match(await page.locator("h1").innerText(), /Rahmân/);
    }
    await page.getByText("Ezber", { exact: true }).click();
    await page.locator(".listen").click();
    await page.locator(".listen.loading .spinner").waitFor();
    assert.match(await page.locator(".listen").innerText(), /Yükleniyor/);
    await page.getByRole("button", { name: "İptal" }).click();
    await page.getByText("Takip iptal edildi.").waitFor();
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
    assert.ok(await pronunciation.isDisabled());
    assert.equal(await page.locator(".listen").innerText(), "Durdur");
    await page.locator("meter").waitFor();
    await page.locator(".recording").waitFor();
    if (wav) {
      if (fromRahman) {
        await page.locator("h1").filter({ hasText: "Fâtiha" }).waitFor({ timeout: 65000 });
        assert.match(await page.locator(".summary strong").innerText(), /Fâtiha/);
      }
      await page.waitForSelector(".verse .masked.spoken", { timeout: 40000 });
      await page.waitForSelector(".verse .tracked", { timeout: 15000 });
      assert.equal(await page.locator(".tracked.masked").count(), 0);
      assert.equal(await page.locator("#v7 .masked").count(), 9);
      assert.equal(await page.locator("#v7").getAttribute("aria-label"), "Ayet 7");
      await autoReveal.uncheck();
      assert.equal(await page.locator(".masked").count(), 29);
      await autoReveal.check();
      await page.waitForSelector(".verse .tracked");
      await page.locator("#v7 b").click();
      assert.equal(await page.locator("#v7 .masked").count(), 0);
      await page.locator("#v7 b").click();
      assert.equal(await page.locator("#v7 .masked").count(), 9);
      if (process.argv.includes("--skip")) {
        await page.waitForFunction(
          () => document.querySelectorAll("#v4 .masked.skipped").length === 3 &&
            /[1-9]\d* olası hata/.test(document.querySelector("[role=status]")?.textContent),
          null,
          { timeout: 60000 },
        );
      }
    }
    await page.locator(".listen").click();
    await page.getByRole("button", { name: "Takibi başlat" }).waitFor();
    const purple = page.locator(".verse button.pronunciation").first();
    if (await purple.count()) {
      const covered = await page.locator(".covered").count();
      await purple.click();
      await page.getByRole("dialog", { name: "Telaffuz ayrıntısı" }).waitFor();
      assert.equal(await page.locator(".pronunciation-detail [lang=ar]").count(), 0);
      assert.equal(await page.locator(".covered").count(), covered);
      await page.getByRole("button", { name: "Kapat" }).click();
    }
    await page.locator(".review").click();
    await page.getByRole("heading", { name: "Oturum özeti" }).waitFor();
    await page.getByLabel("Son kaydım", { exact: true }).waitFor();
    if (fromRahman) {
      assert.match(await page.locator(".voice-box").innerText(), /İlk eşleşme · Fâtiha/);
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("tilavet.practice.v1")));
      assert.equal(saved.history[0].surah, 1);
    }
    await button("Kaydı sil").click();
    assert.equal(await page.locator("dialog audio").count(), 0);
    assert.ok(await pronunciation.isEnabled());
    console.log("Telaffuz notları", await page.locator(".review-verse small").allTextContents());
    if (process.argv.includes("--skip")) {
      await page.getByText("4. ayete dön", { exact: false }).click();
      await button("Ezber planı").click();
      await page.locator(".practice-entry").filter({ hasText: "Atlama" }).first().waitFor();
      await button("Kapat").click();
      assert.equal(await page.locator("select").inputValue(), "4");
      assert.equal(await page.locator("#v4 .skipped").count(), 3);
      assert.equal(await page.locator("#v4").getAttribute("aria-label"), "Ayet 4");
      await page.getByText("Oku", { exact: true }).click();
      assert.equal(await page.locator("#v4 .skipped:not(.masked)").count(), 3);
      await page.getByText("Ezber", { exact: true }).click();
      await page.locator(".listen").click();
      assert.equal(await page.locator(".verse .tracked, .verse .skipped").count(), 0);
      assert.equal(await page.locator(".masked").count(), 29);
      await page.locator(".listen").click();
      await page.getByRole("button", { name: "Takibi başlat" }).waitFor();
    }
    console.log("Mikrofon ve oturum özeti geçti");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
