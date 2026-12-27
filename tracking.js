export const wordKey = ({ surah, ayah, word }) => surah + ":" + ayah + ":" + word;
export const isSkip = ({ errorClass }) =>
  errorClass === "omitted_word" || errorClass === "skipped_passage";

const pronunciationLabels = {
  short_vowel: "Hareke",
  long_vowel: "Uzun ünlü",
  vowel_length: "Ünlü uzunluğu",
  missing_shadda: "Şedde",
  madd_natural: "Med süresi",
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

export function pronunciationLabel(issue) {
  if (issue.errorClass === "madd_natural" && issue.madd?.direction) {
    return issue.madd.direction === "short" ? "Med kısa kalmış olabilir" : "Med uzun sürmüş olabilir";
  }
  return pronunciationLabels[issue.errorClass];
}

export function passage(reference, surah, ayah) {
  const toAyah = reference.packedAyahs.findLast(([s]) => s === surah)[1];
  return { surah, fromAyah: ayah, toAyah };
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

export function followRecitation(reference, surah, update) {
  const locations = indexOmissions(reference);
  let tracking = emptyTracking();
  let started = false;
  return (event) => {
    if (event.type === "position") {
      if (lockedWord(event)?.surah === surah) started = true;
      if (!started) return;
    } else if (event.type === "checker") {
      if (!started && event.location.surah !== surah) return;
      event = { ...event, locations: locations(event) };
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
  const read = new Set(state.read);
  let pendingKey = state.pendingKey;
  if (current) {
    const key = wordKey(current);
    // A lock can point to the next expected word before the checker notices a gap.
    if (key !== pendingKey) pendingKey = read.has(key) ? null : key;
    read.add(key);
  }
  for (const word of event.withdrawn ?? []) {
    const key = wordKey(word);
    read.delete(key);
    if (key === pendingKey) pendingKey = null;
  }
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
    if (!pronunciationLabel(issue)) return true;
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
