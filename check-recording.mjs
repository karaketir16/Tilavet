import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { sampleSource, startRecording } from "./audio.js";

const paths = JSON.parse(await readFile(new URL("./public/recitation.json", import.meta.url)));
assert.equal(paths.length, 118);
for (let surah = 1; surah <= 114; surah++) {
  const { source, url } = sampleSource(paths, surah, 1);
  assert.ok(source.startsWith("https://commons.wikimedia.org/wiki/File:Chapter_" + surah));
  assert.ok(url.startsWith("https://upload.wikimedia.org/"));
  assert.ok(url.endsWith(".mp3"));
  assert.equal(+decodeURIComponent(url).match(/Chapter_(\d+)/)[1], surah);
}
for (const [from, to] of [[1,101],[102,150],[151,202],[203,237],[238,286]]) {
  for (const verse of [from, to]) {
    const { source, range } = sampleSource(paths, 2, verse);
    assert.equal(range, from + "–" + to + ". ayetler");
    assert.ok(decodeURIComponent(source).replaceAll("_", "").includes(from + "-" + to));
  }
}

// Optional online check. No audio files or user data are sent to Commons.
if (process.argv.includes("--licenses")) {
  const titles = paths.map(path => "File:" + path.split("/")[path.startsWith("transcoded/") ? 3 : 2]);
  for (let i = 0; i < titles.length; i += 16) {
    const batch = titles.slice(i, i + 16);
    const params = new URLSearchParams({
      action: "query", format: "json", prop: "imageinfo", titles: batch.join("|"),
      iiprop: "extmetadata", iiextmetadatafilter: "LicenseShortName",
    });
    const response = await fetch("https://commons.wikimedia.org/w/api.php?" + params, {
      headers: { "User-Agent": "Tilavet/1.0 (https://github.com/karaketir16/Tilavet)" },
    });
    assert.ok(response.ok);
    const { query } = await response.json();
    const pages = Object.values(query.pages);
    assert.equal(pages.length, batch.length);
    for (const page of pages) {
      assert.ok(batch.includes(page.title.replaceAll(" ", "_")));
      assert.equal(page.imageinfo?.[0]?.extmetadata?.LicenseShortName?.value, "CC0", page.title);
    }
  }
  console.log("Wikimedia Commons, 118 dosyada CC0 lisansını doğruladı.");
}

let latest;
globalThis.MediaRecorder = class {
  constructor() { latest = this; }
  start() { this.state = "recording"; }
  stop() {
    this.state = "inactive";
    queueMicrotask(() => {
      this.ondataavailable({ data: new Blob(["b"], { type: "audio/webm" }) });
      this.onstop();
    });
  }
};
const recording = startRecording({});
latest.ondataavailable({ data: new Blob(["a"], { type: "audio/webm" }) });
const result = await recording.stop();
assert.equal(await result.text(), "ab");
assert.equal(result.type, "audio/webm");
assert.equal(await recording.stop(), result);
const failed = startRecording({});
latest.onerror();
assert.equal(await failed.done, null);
delete globalThis.MediaRecorder;
console.log("118 örnek okuyuş bağlantısı, kayıt ve hata yönetimi doğrulandı.");
