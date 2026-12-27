export const wordKey = ({ surah, ayah, word }) => surah + ":" + ayah + ":" + word;
export const isSkip = ({ errorClass }) =>
  errorClass === "omitted_word" || errorClass === "skipped_passage";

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

export function summarize(tracking, active, finished = false) {
  const marks = new Map();
  const verses = new Map();
  const concealed = new Set();
  if (tracking.pendingKey && !(finished && tracking.current)) {
    concealed.add(tracking.pendingKey);
  }
  let mistakes = 0;
  for (const issue of tracking.issues.values()) {
    const confirmed = issue.state === "confirmed";
    const due = active && issue.due && isSkip(issue);
    if (confirmed) mistakes++;
    const mark = isSkip(issue) ? "skipped" : "incorrect";
    for (const location of issue.locations ?? [issue.location]) {
      const key = wordKey(location);
      concealed.add(key);
      if (!confirmed && !due) continue;
      if (mark === "incorrect" || !marks.has(key)) marks.set(key, mark);
      if (confirmed) {
        const { surah, ayah } = location;
        verses.set(surah + ":" + ayah, location);
      }
    }
  }
  let tracked = tracking.read.size;
  for (const [key, mark] of marks) {
    if (mark === "skipped" && tracking.read.has(key)) tracked--;
  }
  return { marks, verses, mistakes, tracked, concealed };
}
