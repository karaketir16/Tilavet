import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { imlaChapters } from "./imla.js";

const revision = "80d5378fb42511c731248178b32a73bdd47b5d4c";
const source = `https://github.com/Mythpwr/Quran-Data/blob/${revision}/sayfa%20d%C3%BCzenli%20%28sadece%20ayetler%29.json`;
const input = readFileSync(process.argv[2]);
assert.equal(createHash("sha256").update(input).digest("hex"),
  "21f0da05eb61d9e68537a61df2128f3669c991403a040862f6358128c7327591",
  "Kaynak sürümü değişmiş. Ayetleri ve kelime eşlemesini yeniden kontrol edin.");
const { chapters } = JSON.parse(readFileSync("public/quran.json", "utf8"));
const simple = imlaChapters(readFileSync("public/tanzil-simple-plain.txt", "utf8"), chapters);
const output = chapters.map(verses => Array(verses.length));

// Keys are 1-based Tilawa positions. A null slot continues the preceding
// printed word, so the position of every word after it stays stable.
const joined = new Set(["4:91:8", "23:44:5", "37:130:3", "39:46:13", "63:10:2"]);
const split = new Set(["4:78:1", "31:27:2", "33:61:2"]);

function align(text, surah, ayah) {
  const words = text.split(" ");
  const template = simple[surah - 1][ayah - 1];
  const groups = [];
  let offset = 0;
  while (groups.length < template.length) {
    const key = [surah, ayah, groups.length + 1].join(":");
    // The vocative and demonstrative prefixes usually match Simple Plain.
    let width = template[groups.length].split(" ").length;
    if (key === "20:94:2") width = 1;
    if (split.has(key)) width = 2;
    if (key === "18:1:11") width = 2; // The trailing pause sign has its own space.
    const group = words.slice(offset, offset + width).join(" ");
    assert.match(group, /\p{Letter}/u, key);
    groups.push(group);
    if (joined.has(key)) groups.push(null);
    offset += width;
  }
  assert.equal(offset, words.length, [surah, ayah].join(":"));
  assert.equal(groups.filter(Boolean).join(" "), text);
  return groups;
}

let count = 0;
const digits = new Intl.NumberFormat("ar-EG", { useGrouping: false });
for (const page of JSON.parse(input).pages) {
  for (const { sureId: surah, ayetler } of page.surahs) {
    for (const { ayetId: ayah, ayetText } of ayetler) {
      if (ayah === 0) continue;
      const chapter = output[surah - 1];
      assert.ok(ayah >= 1 && ayah <= chapter.length && !chapter[ayah - 1]);
      const comma = surah === 108 && (ayah === 2 || ayah === 3);
      const prefix = "﴿" + digits.format(ayah) + "﴾ " + (comma ? ", " : "");
      assert.ok(ayetText.startsWith(prefix), [surah, ayah].join(":"));
      chapter[ayah - 1] = align(ayetText.slice(prefix.length), surah, ayah);
      count++;
    }
  }
}
assert.equal(count, 6236);
const metadata = {
  source,
  license: "Apache-2.0",
  licenseFile: "mythpwr-LICENSE.txt",
  changes: "Tilavet, Mythpwr/Quran-Data sayfa verisini sure, ayet ve takip konumlarına göre grupladı. Numarasız besmeleler, ayet numarası etiketleri ve Kevser 2 ile 3 başındaki virgüller ayrıldı.",
};
const json = JSON.stringify(metadata).slice(0, -1) +
  ',"chapters":[\n' + output.map(chapter => JSON.stringify(chapter)).join(",\n") + "\n]}\n";
writeFileSync("public/turkiye.json", json);
