import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { imlaChapters, wordNumber } from "./imla.js";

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
