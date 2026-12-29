import fs from "node:fs";
const ref = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const chapters = [];
for (const [s, a, ids] of ref.packedAyahs) {
  chapters[s - 1] ??= [];
  if (chapters[s - 1].length !== a - 1) throw Error("Ayet sırası");
  chapters[s - 1].push(ids.map((id) => ref.dict[id][0]));
}
if (chapters.length !== 114 || chapters.flat().length !== 6236)
  throw Error("Eksik veri");
fs.mkdirSync("public", { recursive: true });
fs.writeFileSync(
  "public/quran.json",
  JSON.stringify({ source: ref.source, copyright: ref.copyright, chapters }),
);
const notices = [
  "TILAWA-LICENSE.txt",
  "TILAWA-NOTICE.md",
  "ONNX-LICENSE.txt",
  "ONNX-NOTICES.txt",
].map((f) => fs.readFileSync(f, "utf8"));
notices.unshift(ref.copyright);
for (const name of Object.keys(
  JSON.parse(fs.readFileSync("package-lock.json")).packages,
)) {
  if (!name) continue;
  if (!fs.existsSync(name)) continue;
  const license = fs
    .readdirSync(name, { throwIfNoEntry: false })
    ?.find((f) => /^(license|licence|ofl)(\.(txt|md))?$/i.test(f));
  if (license)
    notices.push(name + "\n" + fs.readFileSync(name + "/" + license, "utf8"));
}
fs.writeFileSync("public/notices.txt", notices.join("\n\n").replace(/[ \t]+(?=\r?$)/gm, ""));
