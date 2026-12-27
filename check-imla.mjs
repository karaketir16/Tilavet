import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { imlaChapters, turkiyeChapters, wordNumber } from "./imla.js";

const { chapters } = JSON.parse(readFileSync("public/quran.json", "utf8"));
const source = readFileSync("public/tanzil-simple-plain.txt", "utf8");
const imla = imlaChapters(source, chapters);
const lines = source.split(/\r?\n/).filter(line => /^\d+\|/.test(line));
assert.equal(lines.length, 6236);
const basmala = imla[0][0].join(" ");
let row = 0;
let different = 0;
for (const [s, chapter] of imla.entries()) {
  for (const [a, words] of chapter.entries()) {
    const prefix = a === 0 && s !== 0 && s !== 8 ? basmala + " " : "";
    assert.equal(words.length, chapters[s][a].length);
    assert.equal(lines[row++], [s + 1, a + 1, prefix + words.join(" ")].join("|"));
    if (words.some(word => word.includes(" "))) different++;
  }
}
assert.equal(row, 6236);
assert.equal(different, 363);
assert.equal(imla[97][0][6], "الْكِتَابِ");
assert.equal(imla[1][20][0], "يَا أَيُّهَا");
assert.equal(wordNumber(imla[1][20], 2), "3");
assert.equal(wordNumber(imla[19][93], 2), "2–4");
assert.equal(imla[71][15][0], "وَأَنْ لَوِ");
assert.throws(() => imlaChapters(source.replace("1|2|", "1|3|"), chapters));
console.log("İmlâî metin ve kelime konumları doğrulandı. 6.236 ayet, 363 farklı kelime ayrımı.");

const turkiyeFile = readFileSync("public/turkiye.json", "utf8");
const original = JSON.parse(turkiyeFile).chapters;
const turkiye = turkiyeChapters(turkiyeFile, chapters);
const recovered = [];
let joined = 0;
for (const [s, chapter] of original.entries()) {
  for (const [a, groups] of chapter.entries()) {
    const text = groups.filter(Boolean).join(" ");
    recovered.push([s + 1, a + 1, text].join("|"));
    const display = turkiye[s][a].filter(Boolean).join(" ");
    assert.equal(display, text.replaceAll("\u06ea", "\u0650"));
    assert.doesNotMatch(display, /[,0-9٠-٩﴿﴾]/);
    joined += groups.filter(group => group === null).length;
  }
}
// Digest of the 6,236 numbered rows before grouping, excluding number labels
// and the two stray commas at the start of 108:2 and 108:3.
assert.equal(createHash("sha256").update(recovered.join("\n")).digest("hex"),
  "6291d40dd38d951cb3f64565c538a1738b8e7020977f4c651971f45901a9dd13");
assert.equal(joined, 5);
assert.equal(turkiye[97][0][2], "الَّذِينَ");
assert.equal(wordNumber(turkiye[3][90], 8), "8");
assert.equal(wordNumber(turkiye[3][90], 9), "8");
assert.equal(wordNumber(turkiye[3][90], 10), "9");
assert.equal(wordNumber(turkiye[3][77], 1), "1–2");
assert.equal(wordNumber(turkiye[17][0], 11), "11");
assert.throws(() => turkiyeChapters('{"chapters":[]}', chapters));
console.log("Türkiye İmlâsı doğrulandı. 6.236 ayet, 77.433 takip konumu.");
