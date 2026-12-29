import assert from "node:assert/strict";
import { clearPractice, dismissReview, loadPractice, localDay, savePractice, setGoal } from "./practice.js";
import { emptyTracking, summarize, trackEvent } from "./tracking.js";

let stored = null;
Object.defineProperty(globalThis, "localStorage", { value: {
  getItem: () => stored,
  setItem: (_, value) => { stored = value; },
  removeItem: () => { stored = null; },
} });
const a = { surah: 1, ayah: 1, word: 1 };
const b = { ...a, word: 2 };
const c = { ...a, ayah: 2 };
const now = new Date(2026, 11, 31, 23, 59);
const tomorrow = new Date(2027, 0, 1, 0, 1);
const day = localDay(now);
assert.equal(localDay(tomorrow), day + 1);
function read(...words) {
  return words.reduce((s, word) => trackEvent(s, {
    type: "position", state: "locked", observed: [{ word }],
  }), emptyTracking());
}
const full = read(a, b);
function save(tracking, opts = {}, when = now) {
  return savePractice({
    tracking, summary: summarize(tracking, false, true), surah: 1, fromAyah: 1, toAyah: 2,
    verseLengths: [2, 1, 1], hidden: true, ...opts,
  }, when);
}
setGoal(8);
assert.equal(setGoal(0).goal, 8);
save(read());
save(read({ ...a, surah: 2 }, { ...a, ayah: 3 }));
assert.equal(loadPractice().history.length, 0);
assert.deepEqual(save(read(a)).completed, []);
assert.deepEqual(save(full, { hidden: false }).reviews, {});
assert.deepEqual(save(full, { hints: ["1:1"] }).completed, []);
assert.equal(loadPractice().reviews["1:1"].reason, "İpucu");
assert.equal(save(full).reviews["1:1"].due, day + 1);
assert.equal(save(full).reviews["1:1"].due, day + 1);
assert.deepEqual(save(read(a, b, c)).completed, ["1:1", "1:2"]);
assert.equal(save(full, {}, tomorrow).reviews["1:1"].due, day + 4);
assert.deepEqual(loadPractice().completed, ["1:1"]);
assert.equal(save(full, {}, new Date(2027, 0, 2)).reviews["1:1"].due, day + 4);
const med = { type: "checker", id: "v6-pron-1", state: "confirmed", errorClass: "madd_natural", location: a };
const skip = { ...med, id: "skip", errorClass: "skipped_passage", locations: [a, b, c] };
clearPractice();
const pending = trackEvent(full, { ...med, state: "suspected" });
assert.deepEqual(save(pending).reviews, {});
assert.deepEqual(loadPractice().completed, []);
const warned = trackEvent(full, med);
assert.equal(save(warned).reviews["1:1"].reason, "Med (uzatma)");
assert.deepEqual(save(trackEvent(warned, skip)).history[0].warnings, [
  { ayah: 1, reason: "Atlama" }, { ayah: 2, reason: "Atlama" },
]);
assert.deepEqual(dismissReview("1:2").reviews, { "1:1": { due: day, reason: "Atlama" } });
const resolved = trackEvent(warned, { ...med, state: "resolved" });
assert.equal(save(resolved).reviews["1:1"].due, day + 1);
assert.deepEqual(loadPractice().history[0].warnings, []);
for (let i = 0; i < 31; i++) save(full);
assert.equal(loadPractice().history.length, 30);
clearPractice();
assert.equal(loadPractice().goal, 8);
assert.deepEqual(loadPractice().history, []);
assert.deepEqual(loadPractice().completed, []);
assert.deepEqual(loadPractice().reviews, {});
localStorage.setItem = () => { throw Error("QuotaExceededError"); };
assert.equal(save(full).temporary, true);
assert.equal(loadPractice().history.length, 1);
clearPractice();
assert.equal(loadPractice().history.length, 0);
assert.equal(stored, null);
console.log("Ezber hedefi, geçmiş ve aralıklı tekrar denetimleri geçti.");
