import assert from "node:assert/strict";
import { emptyTracking, followRecitation, indexOmissions, passage as makePassage, pronunciationLabel, startRecitation, summarize, trackEvent } from "./tracking.js";

const [a, b, c, d, e] = [[1, 1, 1], [1, 1, 2], [1, 1, 3], [1, 2, 1], [2, 1, 1]]
  .map(([surah, ayah, word]) => ({ surah, ayah, word }));
let state = emptyTracking();
const send = (event) => { state = trackEvent(state, event); };
const position = (start, end, extras = {}) => send({
  type: "position", state: "locked", observed: [{ word: end, span: { start, end } }], ...extras,
});
position(a, b, { state: "ambiguous" });
assert.equal(state.read.size, 0);
position(a, a);
assert.ok(summarize(state, true).concealed.has("1:1:1"));
position(a, a);
assert.ok(summarize(state, true).concealed.has("1:1:1"));
position(a, a, { state: "ambiguous" });
assert.ok(summarize(state, true).concealed.has("1:1:1"));
position(a, b);
assert.deepEqual([...summarize(state, true).concealed], ["1:1:2"]);
assert.equal(summarize(state, false, true).concealed.size, 0);
position(a, d);
position(d, e);
assert.deepEqual([...state.read], ["1:1:1", "1:1:2", "1:2:1", "2:1:1"]);
position(d, e, { withdrawn: [b] });
assert.equal(state.read.has("1:1:2"), false);
position(a, b);
assert.equal(state.read.has("1:1:2"), true);
position(c, c, { hold: "start" });
position(c, c, { spanHold: true });
position(c, c, { state: "lost" });
assert.equal(state.current, null);
assert.equal(state.read.has("1:1:3"), false);
const skip = { type: "checker", id: "skip", errorClass: "omitted_word", location: c };
send({ ...skip, state: "suspected" });
assert.ok(summarize(state, true).concealed.has("1:1:3"));
assert.equal(summarize(state, true).marks.size, 0);
send({ ...skip, state: "suspected", due: true });
assert.equal(state.issues.size, 1);
assert.equal(summarize(state, true).marks.get("1:1:3"), "skipped");
assert.equal(summarize(state, false).marks.size, 0);
send({ ...skip, state: "resolved" });
assert.equal(state.issues.size, 0);
assert.ok(!summarize(state, true).concealed.has("1:1:3"));
send({ ...skip, state: "suspected", due: true });
send({ ...skip, state: "uncertain" });
assert.equal(state.issues.size, 0);
const locations = indexOmissions({
  packedAyahs: [[1, 1, [0, 1, 2]], [1, 2, [3]], [2, 1, [4]]],
  dict: ["a", "b", "c", "d", "e"].map(p => ["", p]),
});
const passage = { ...skip, errorClass: "skipped_passage", expected: "cde" };
assert.deepEqual(locations(passage), [c, d, e]);
assert.deepEqual(locations({ ...passage, expected: "cx" }), [c]);
send({ ...passage, state: "confirmed", locations: locations(passage) });
send({ ...passage, state: "confirmed", locations: locations(passage) });
assert.equal(summarize(state, false).mistakes, 1);
assert.equal(summarize(state, false).verses.size, 3);
assert.equal(summarize(state, false).tracked, 2);
assert.ok(summarize(state, false, true).concealed.has("2:1:1"));
send({ ...skip, id: "wrong", state: "confirmed", errorClass: "wrong_word" });
assert.equal(summarize(state, false).marks.get("1:1:3"), "incorrect");
assert.equal(summarize(state, false).marks.get("2:1:1"), "skipped");
assert.equal(emptyTracking().read.size, 0);
assert.equal(emptyTracking().issues.size, 0);
const follow = followRecitation({ packedAyahs: [], dict: [] }, 1, next => { state = next; });
const at = word => follow({ type: "position", state: "locked", observed: [{ word }] });
const note = { type: "checker", id: "v6-pron-1", state: "confirmed", location: a, errorClass: "madd_natural" };
const invocation = { surah: 16, ayah: 98, word: 4 };
for (const word of [{...invocation, word: 8}, {...invocation, ayah: 99, word: 1}]) {
  follow({ type: "position", state: "locked", observed: [{ word, span: { start: invocation, end: word } }] });
}
at(a);
assert.deepEqual([...state.read], ["1:1:1"]);
follow({ ...note, id: "outside", location: e });
follow({ ...note, state: "suspected" });
assert.equal(summarize(state, true).mistakes, 0);
follow(note);
const review = summarize(state, false, true);
assert.equal(review.mistakes, 1);
assert.equal(review.marks.get("1:1:1"), "pronunciation");
const shortMadd = "Med (uzatma) · Sesi eksik uzatmış olabilirsiniz.";
assert.equal(summarize(state, true).pronunciationNotes.get("1:1:1"), shortMadd);
assert.deepEqual(review.verses.get("1:1").notes, [{ word: 1, note: shortMadd }]);
const med = madd => pronunciationLabel({ ...note, madd });
assert.equal(med({ direction: "short", held: 1.5, expected: { min: 2, max: 2 } }),
  shortMadd + " Beklenen 2 hareke, algılanan yaklaşık 1,5 hareke.");
assert.equal(med({ direction: "long", held: 5, expected: { min: 2, max: 4 } }),
  "Med (uzatma) · Sesi fazla uzatmış olabilirsiniz. Beklenen 2–4 hareke, algılanan yaklaşık 5 hareke.");
assert.equal(med({ direction: "short", held: 1.99, expected: { min: 2, max: 2 } }), shortMadd);
assert.match(med({ direction: "unknown" }), /belirlenemedi/);
assert.match(pronunciationLabel({ ...note, id: "med" }), /belirlenemedi/);
assert.ok(review.concealed.has("1:1:1"));
follow({ ...skip, location: a, state: "confirmed" });
assert.equal(summarize(state, true).mistakes, 1);
assert.equal(summarize(state, true).marks.get("1:1:1"), "skipped");
assert.equal(summarize(state, true).pronunciationNotes.size, 0);
const vowel = { ...note, id: "vowel", errorClass: "short_vowel", expected: "ʀaبi", observed: "ʀaبa" };
assert.match(pronunciationLabel(vowel), /ب harfinde esre bekleniyordu, üstün algılandı/);
assert.match(pronunciationLabel({ ...vowel, observed: "ʀaبu" }), /ötre algılandı/);
assert.match(pronunciationLabel({ ...vowel, observed: "ʀaب" }), /esre bekleniyordu, bu ses algılanmadı/);
assert.match(pronunciationLabel({ ...vowel, expected: "ʀaب" }), /fazladan üstün/);
for (const observed of [undefined, "", "ʀaبi", "ʀuبa", "ʀaتi", "ʀaبī"]) {
  assert.match(pronunciationLabel({ ...vowel, observed }), /belirlenemedi/);
}
assert.match(pronunciationLabel({ ...vowel, errorClass: "consonant_other", expected: "ʀaحīم", observed: "ʀaحī" }), /م sesi algılanmadı/);
const warned = trackEvent(state, { ...vowel, location: b });
const detail = summarize(trackEvent(warned, {
  type: "position", state: "locked", observed: [{ word: b }],
}), false, true);
assert.equal(detail.pronunciationNotes.get("1:1:2"), pronunciationLabel(vowel));
assert.equal(detail.verses.get("1:1").notes[0].note, pronunciationLabel(vowel));
const range = { fromAyah: 2, toAyah: 2 };
let auto = emptyTracking();
const detect = followRecitation({ packedAyahs: [], dict: [] }, 55, next => { auto = next; });
for (const extra of [{ state: "ambiguous" }, { hold: "start" }, { spanHold: true }]) {
  detect({ type: "position", state: "locked", observed: [{ word: d }], ...extra });
}
assert.equal(auto.read.size, 0);
detect({ type: "position", state: "locked", observed: [{ word: d }] });
assert.deepEqual(auto.current, d);
detect({ ...note, location: d });
assert.equal(summarize(auto, false).mistakes, 1);
const reference = { packedAyahs: [[1, 1, [0, 1, 2]], [1, 2, [3]], [1, 3, [4]]],
  dict: ["a", "b", "c", "d", "e"].map(p => ["", p]) };
const sdk = {
  startFreeRecitation: policy => ({ mode: "free", ...policy }),
  startMemorization: (target, policy) => ({ mode: "declared", ...target, ...policy }),
};
assert.deepEqual(startRecitation(sdk, reference, { surah: 55, ayah: 2, pronunciation: true }),
  { mode: "free", pronunciation: true });
assert.deepEqual(startRecitation(sdk, reference, { surah: 1, ayah: 2, range, pronunciation: false }),
  { mode: "declared", surah: 1, fromAyah: 2, toAyah: 2, pronunciation: false });
assert.equal(startRecitation(sdk, reference, { surah: 1, ayah: 1 }).mode, "declared");
assert.equal(makePassage(reference, 1, 2).toAyah, 3);
assert.equal(makePassage(reference, 1, 2, 2).toAyah, 2);
let limited = emptyTracking();
const receive = followRecitation(reference, 1, next => { limited = next; }, range);
for (const word of [a, d, e]) receive({ type: "position", state: "locked", observed: [{ word }] });
assert.deepEqual([...limited.read], ["1:2:1"]);
receive({ ...passage, state: "confirmed" });
assert.deepEqual([...summarize(limited, false).verses.keys()], ["1:2"]);
console.log("Sentetik takip olayları geçti.");
