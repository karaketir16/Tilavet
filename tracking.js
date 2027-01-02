export const wordKey = ({ surah, ayah, word }) => surah + ":" + ayah + ":" + word;
export const isSkip = ({ errorClass }) =>
  errorClass === "omitted_word" || errorClass === "skipped_passage";

const pronunciationLabels = {
  short_vowel: "Hareke",
  long_vowel: "Uzun ünlü",
  vowel_length: "Ünlü uzunluğu",
  missing_shadda: "Şedde",
  madd_natural: "Med (uzatma)",
  tafkheem: "Tefhîm (kalın okuma)",
  ghunna: "Gunne (genizden okuma)",
  qalqalah: "Kalkale",
  consonant_other: "Harf telaffuzu",
  consonant_h_ha: "Mahreç (ح / ه)",
  consonant_ain_hamza: "Mahreç (ع / ء)",
  consonant_sad_sin: "Mahreç (ص / س)",
  consonant_dad_dal: "Mahreç (ض / د)",
  consonant_ta_ta: "Mahreç (ط / ت)",
  consonant_qaf_kaf: "Mahreç (ق / ك)",
  consonant_dhal_zay: "Mahreç (ذ / ز / د)",
  consonant_tha_sin: "Mahreç (ث / س / ت)",
  consonant_zha_dhal: "Mahreç (ظ / ذ / ز / ض)",
  consonant_kha_ha: "Mahreç (خ / ح / غ)",
  consonant_shin_sin: "Mahreç (ش / س)",
};

const vowels = { a: "üstün", i: "esre", u: "ötre", ā: "uzun a", ī: "uzun i", ū: "uzun u" };
const consonants = { "ʀ": "ر", "ɫ": "ل", "ŋ": "ن", "ɱ": "م", Q: "ق", T: "ط", B: "ب", J: "ج", D: "د" };

function letter(token) {
  return consonants[token] ?? (token && /[ء-غف-ي]/u.test(token) ? token : null);
}

// The public v6 checker sends whole phoneme strings, not an edit offset.
// Connected and paused forms can differ too, so only describe a single edit.
function soundChange({ expected, observed, errorClass }) {
  if (!expected || !observed || expected === observed) return null;
  const delta = expected.length - observed.length;
  if (Math.abs(delta) > 1) return null;
  let i = 0;
  while (expected[i] === observed[i]) i++;
  const from = delta < 0 ? "" : expected[i];
  const to = delta > 0 ? "" : observed[i];
  if (expected.slice(i + from.length) !== observed.slice(i + to.length)) return null;

  if (errorClass.startsWith("consonant_")) {
    const target = letter(from);
    const heard = letter(to);
    if (target && !to) return `${target} sesi algılanmadı.`;
    if (heard && !from) return `Fazladan ${heard} sesi algılandı.`;
    if (!target || !heard || target === heard) return null;
    return `${target} bekleniyordu, ${heard} algılandı.`;
  }
  if (!["short_vowel", "long_vowel", "vowel_length"].includes(errorClass)) return null;
  const edits = [from, to].filter(Boolean);
  if (!edits.every(token => vowels[token])) return null;
  if (errorClass === "short_vowel" && !edits.every(token => "aiu".includes(token))) return null;
  if (errorClass !== "short_vowel" && !edits.some(token => "āīū".includes(token))) return null;

  const base = letter(expected[i - 1]);
  const where = base ? `${base} harfinde ` : "";
  if (!from) return `${where}fazladan ${vowels[to]} algılandı.`;
  const heard = to ? `${vowels[to]} algılandı` : "bu ses algılanmadı";
  return `${where}${vowels[from]} bekleniyordu, ${heard}.`;
}

function maddDetail({ id, madd }) {
  // Tilawa's v6 verifier tests for shortening only. Its pronunciation
  // events omit MaddDetail, so they support a warning but no haraka count.
  const direction = !madd && id?.startsWith("v6-pron-") ? "short" : madd?.direction;
  if (direction !== "short" && direction !== "long") {
    return "Uzatmanın eksik mi fazla mı olduğu belirlenemedi.";
  }
  const message = direction === "short"
    ? "Sesi eksik uzatmış olabilirsiniz."
    : "Sesi fazla uzatmış olabilirsiniz.";
  const { held, expected } = madd ?? {};
  const { min, max } = expected ?? {};
  if (![held, min, max].every(Number.isFinite) || held < 0 || min <= 0 || max < min) return message;
  const rounded = Math.round(held * 10) / 10;
  if (direction === "short" ? rounded >= min : rounded <= max) return message;
  const range = min === max ? min : `${min}–${max}`;
  const count = rounded.toLocaleString("tr-TR");
  return `${message} Beklenen ${range} hareke, algılanan yaklaşık ${count} hareke.`;
}

export function pronunciationLabel(issue) {
  const label = pronunciationLabels[issue.errorClass];
  if (!label) return;
  if (issue.errorClass === "madd_natural") return label + " · " + maddDetail(issue);
  const change = soundChange(issue);
  if (change) return label + " · " + change;
  if (issue.errorClass === "short_vowel") return "Hareke · Hangi harekenin değiştiği belirlenemedi.";
  return label;
}

export function passage(reference, surah, ayah, end) {
  const toAyah = end ?? reference.packedAyahs.findLast(([s]) => s === surah)[1];
  return { surah, fromAyah: ayah, toAyah };
}

export function startRecitation(tilawa, reference, { surah, ayah, range, pronunciation }) {
  // A declared passage sets the verifier's lower bound. Only pin it for an
  // explicit exercise or at the very beginning of the Quran, where declaring
  // 1:1 also lets Tilawa track the opening basmala as four words.
  if (range || (surah === 1 && ayah === 1)) {
    return tilawa.startMemorization(passage(reference, surah, ayah, range?.toAyah), { pronunciation });
  }
  return tilawa.startFreeRecitation({ pronunciation });
}

export function lockedWord(event) {
  if (event.type !== "position" || event.state !== "locked" || event.hold || event.spanHold) {
    return null;
  }
  return event.observed[0]?.word ?? null;
}

// Tilawa v6 gives the first word and the connected phonemes of the entire gap.
// Expand only an exact match, including gaps spanning multiple verses.
export function indexOmissions(reference) {
  const { packedAyahs, dict } = reference;
  const rows = new Map(packedAyahs.map(([s, a], i) => [s + ":" + a, i]));
  return (event) => {
    const { location, expected } = event;
    if (!isSkip(event) || !expected) return [location];
    const locations = [];
    let row = rows.get(location.surah + ":" + location.ayah);
    let index = location.word - 1;
    let offset = 0;
    while (row < packedAyahs.length && offset < expected.length) {
      const [surah, ayah, ids] = packedAyahs[row];
      const phonemes = dict[ids[index]]?.[1];
      if (!phonemes || !expected.startsWith(phonemes, offset)) return [location];
      locations.push({ surah, ayah, word: index + 1 });
      offset += phonemes.length;
      if (++index === ids.length) {
        row++;
        index = 0;
      }
    }
    return offset === expected.length ? locations : [location];
  };
}

export function emptyTracking() {
  return { current: null, pendingKey: null, read: new Set(), issues: new Map() };
}

// The invocation before a recitation overlaps the tail of Nahl 98. In v6 it
// can even lock onto the first word of 99 without hearing that word.
function invocation(event) {
  const { word, span, support } = event.observed[0];
  const start = span?.start;
  if (start?.surah !== 16 || start.ayah !== 98 || start.word < 4 || word.surah !== 16) return false;
  return word.ayah === 98 || (word.ayah === 99 && word.word === 1 && !support?.matched);
}

export function followRecitation(reference, surah, update, range) {
  const locations = indexOmissions(reference);
  const inside = word => !range || (word.surah === surah &&
    word.ayah >= range.fromAyah && word.ayah <= range.toAyah);
  let tracking = emptyTracking();
  let started = false;
  const seenSurahs = new Set();
  return (event) => {
    if (event.type === "position") {
      const word = lockedWord(event);
      if (word && !inside(word)) event = { ...event, observed: [] };
      else if (word) {
        if (!started && word.surah !== surah) {
          if (invocation(event)) return;
          // Discard provisional warnings for the original selection.
          tracking = emptyTracking();
        }
        seenSurahs.add(word.surah);
        started = true;
      }
      if (!started) return;
    } else if (event.type === "checker") {
      if (!tracking.issues.has(event.id) && (started
        ? !seenSurahs.has(event.location.surah)
        : event.location.surah !== surah)) return;
      const affected = locations(event).filter(inside);
      if (!affected.length && !tracking.issues.has(event.id)) return;
      event = { ...event, locations: affected };
    } else {
      return;
    }
    tracking = trackEvent(tracking, event);
    update(tracking, event);
  };
}

export function trackEvent(state, event) {
  if (event.type === "checker") {
    const issues = new Map(state.issues);
    if (event.state === "confirmed" || event.state === "suspected") {
      issues.set(event.id, event);
    } else if (event.state === "resolved" || event.state === "uncertain") {
      issues.delete(event.id);
    } else {
      return state;
    }
    return { ...state, issues };
  }
  if (event.type !== "position") return state;
  const current = lockedWord(event);
  // A matched span can contain skipped or disputed words. Only mark observed heads.
  let read = state.read;
  let pendingKey = state.pendingKey;
  if (current) {
    const key = wordKey(current);
    // A lock can point to the next expected word before the checker notices a gap.
    if (key !== pendingKey) pendingKey = read.has(key) ? null : key;
    if (!read.has(key)) read = new Set(read).add(key);
  }
  for (const word of event.withdrawn ?? []) {
    const key = wordKey(word);
    if (read.has(key)) {
      if (read === state.read) read = new Set(read);
      read.delete(key);
    }
    if (key === pendingKey) pendingKey = null;
  }
  if (read === state.read && pendingKey === state.pendingKey &&
      (current && state.current ? wordKey(current) === wordKey(state.current) : current === state.current)) return state;
  return { ...state, current, pendingKey, read };
}

// Pronunciation checks can arrive before a whole passage is recognised as
// skipped, or after an initial lock on a different surah has been discarded.
function visibleIssues(tracking) {
  const issues = [...tracking.issues.values()];
  const skipped = new Set();
  for (const issue of issues) {
    if (isSkip(issue) && (issue.state === "confirmed" || issue.due)) {
      for (const word of issue.locations ?? [issue.location]) skipped.add(wordKey(word));
    }
  }
  return issues.filter(issue => {
    if (!pronunciationLabels[issue.errorClass]) return true;
    const key = wordKey(issue.location);
    return tracking.read.has(key) && !skipped.has(key);
  });
}

export function summarize(tracking, active, finished = false) {
  const marks = new Map();
  const verses = new Map();
  const pronunciationNotes = new Map();
  const concealed = new Set();
  if (tracking.pendingKey && !(finished && tracking.current)) {
    concealed.add(tracking.pendingKey);
  }
  let mistakes = 0;
  for (const issue of visibleIssues(tracking)) {
    const confirmed = issue.state === "confirmed";
    const due = active && issue.due && isSkip(issue);
    if (confirmed) mistakes++;
    const note = pronunciationLabel(issue);
    const mark = note ? "pronunciation" : isSkip(issue) ? "skipped" : "incorrect";
    for (const location of issue.locations ?? [issue.location]) {
      const key = wordKey(location);
      concealed.add(key);
      if (!confirmed && !due) continue;
      if (confirmed && note) pronunciationNotes.set(key, note);
      if (!marks.has(key) || marks.get(key) === "pronunciation" || mark === "incorrect") {
        marks.set(key, mark);
      }
      if (confirmed) {
        const { surah, ayah } = location;
        const verseKey = surah + ":" + ayah;
        if (!verses.has(verseKey)) verses.set(verseKey, { surah, ayah, notes: [] });
        if (note) verses.get(verseKey).notes.push({ word: location.word, note });
      }
    }
  }
  let tracked = tracking.read.size;
  for (const [key, mark] of marks) {
    if (mark === "skipped" && tracking.read.has(key)) tracked--;
  }
  return { marks, verses, mistakes, tracked, concealed, pronunciationNotes };
}
