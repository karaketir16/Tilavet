// Some single Tilawa positions span several space-separated Imla'i words.
// Keep the original spaces inside each group so both scripts use the same keys.
function groupSize(words, index, surah, ayah) {
  if (surah === 20 && ayah === 94 && index === 1) return 3; // يَا ابْنَ أُمَّ
  if (surah === 72 && ayah === 16 && index === 0) return 2; // وَأَنْ لَوِ
  if (words[index] === "يَا" || words[index] === "وَيَا") return 2;
  if (words[index] === "هَا" && words[index + 1] === "أَنْتُمْ") return 2;
  return 1;
}

export function imlaChapters(source, chapters) {
  const lines = source.split(/\r?\n/);
  const basmala = lines[0].split("|")[2] + " ";
  let row = 0;
  return chapters.map((verses, s) => verses.map((verse, a) => {
    const surah = s + 1;
    const ayah = a + 1;
    const [chapter, number, text] = lines[row++].split("|");
    if (+chapter !== surah || +number !== ayah || !text) throw Error("Ayet sırası");
    // Non-numbered basmalas are outside the recitation engine's word index.
    const intro = ayah === 1 && surah !== 1 && surah !== 9;
    if (intro && !text.startsWith(basmala)) throw Error("Besmele bulunamadı");
    const words = (intro ? text.slice(basmala.length) : text).split(" ");
    const groups = [];
    for (let i = 0; i < words.length;) {
      const width = groupSize(words, i, surah, ayah);
      groups.push(words.slice(i, i + width).join(" "));
      i += width;
    }
    if (groups.length !== verse.length) throw Error("Kelime sırası uyuşmuyor");
    return groups;
  }));
}

export function wordNumber(verse, word) {
  let first = 1;
  for (let i = 0; i < word - 1; i++) first += verse[i].split(" ").length;
  const last = first + verse[word - 1].split(" ").length - 1;
  return last === first ? String(first) : first + "–" + last;
}
