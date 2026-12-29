export const practiceKey = "tilavet.practice.v1";
const intervals = [1, 3, 7, 14, 30];

// A local calendar day, independent of DST and the time a session ended.
export function localDay(date = new Date()) {
  return Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
}

const empty = (goal = 5) => ({ goal, day: localDay(), completed: [], reviews: {}, history: [] });
let temporary;

export function loadPractice() {
  if (temporary) return temporary;
  try {
    const data = JSON.parse(localStorage.getItem(practiceKey));
    if (data?.reviews && Array.isArray(data.completed) && Array.isArray(data.history)) return data;
    return empty();
  } catch {
    return { ...empty(), temporary: true };
  }
}

function store(data) {
  try {
    const next = { ...data, temporary: false };
    localStorage.setItem(practiceKey, JSON.stringify(next));
    temporary = null;
    return next;
  } catch {
    temporary = { ...data, temporary: true };
    return temporary;
  }
}

export function setGoal(goal) {
  if (Number.isInteger(goal) && goal >= 1 && goal <= 6236) {
    return store({ ...loadPractice(), goal });
  }
  return loadPractice();
}

export function dismissReview(key) {
  const data = loadPractice();
  const reviews = { ...data.reviews };
  delete reviews[key];
  return store({ ...data, reviews });
}

export function clearPractice() {
  const fresh = empty(loadPractice().goal);
  // If a quota error caused memory-only mode, erase the older disk copy too.
  if (temporary) temporary = { ...fresh, temporary: true };
  localStorage.removeItem(practiceKey);
  return store(fresh);
}

function advance(previous, day) {
  // Repeating the same verse in one day cannot skip a review interval.
  if (previous && previous.due > day) return previous;
  const step = Math.min((previous?.step ?? -1) + 1, intervals.length - 1);
  return { step, due: day + intervals[step] };
}

export function savePractice({
  tracking, summary, hidden, surah, fromAyah, toAyah, verseLengths, hints = [],
}, now = new Date()) {
  const verses = new Map();
  function include(key) {
    const [s, a, word] = key.split(":").map(Number);
    if (s !== surah || a < fromAyah || a > toAyah || !a) return;
    if (verseLengths && (!verseLengths[a - 1] || word > verseLengths[a - 1])) return;
    if (!verses.has(a)) verses.set(a, { read: 0, flags: new Set() });
    return verses.get(a);
  }
  // Only use the final, visible warnings. A retracted skip or a suspected
  // pronunciation issue must never appear as a mistake in the archive.
  for (const key of tracking.read) {
    if (summary.marks.get(key) === "skipped") continue;
    const verse = include(key);
    if (verse && !summary.concealed.has(key)) verse.read++;
  }
  for (const [key, mark] of summary.marks) {
    const verse = include(key);
    if (!verse) continue;
    const flag = mark === "skipped" ? "Atlama" : mark === "incorrect" ? "Kelime" :
      summary.pronunciationNotes.get(key)?.split(" · ")[0] ?? "Telaffuz";
    verse.flags.add(flag);
  }
  if (!verses.size) return;
  if (hidden) {
    for (const key of hints) include(key)?.flags.add("İpucu");
  }

  const data = loadPractice();
  const day = localDay(now);
  const completed = new Set(data.day === day ? data.completed : []);
  const reviews = { ...data.reviews };
  const warnings = [];
  const ayahs = [...verses.keys()].sort((a, b) => a - b);
  for (const ayah of ayahs) {
    const key = surah + ":" + ayah;
    const { read, flags } = verses.get(ayah);
    if (flags.size) {
      const reason = [...flags].join(" · ");
      warnings.push({ ayah, reason });
      reviews[key] = { due: day, reason };
    } else if (hidden && read === verseLengths?.[ayah - 1]) {
      completed.add(key);
      reviews[key] = advance(reviews[key], day);
    }
  }
  const session = { time: now.getTime(), surah, first: ayahs[0], last: ayahs.at(-1), hidden, warnings };
  return store({
    goal: data.goal, day, completed: [...completed], reviews,
    history: [session, ...data.history.slice(0, 29)],
  });
}
