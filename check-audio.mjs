import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createTilawa, readWav } from "@tilawa/core/node";
import reference from "@tilawa/core/assets/ref-v6-45.json" with { type: "json" };
import { emptyTracking, followRecitation, indexOmissions, isSkip, lockedWord, startRecitation, summarize, wordKey } from "./tracking.js";

const locations = indexOmissions(reference);
const pronunciation = process.argv.includes("--pronunciation");

async function measure(tilawa, name, path, surah, ayah) {
  const { samples, sampleRate } = await readWav(path);
  const session = startRecitation(tilawa, reference, { surah, ayah, pronunciation });
  const locked = new Map();
  const confirmed = new Map();
  let consumed = 0;
  let tracking = emptyTracking();
  let firstDisplayedMs;
  session.subscribe(followRecitation(reference, surah, next => {
    tracking = next;
    if (next.current) firstDisplayedMs ??= Math.round(consumed / sampleRate * 1000);
  }));
  session.subscribe((event) => {
    const word = lockedWord(event);
    const receivedMs = Math.round(consumed / sampleRate * 1000);
    if (word && !locked.has(wordKey(word))) locked.set(wordKey(word), receivedMs);
    if (event.type === "checker" && event.state === "confirmed") {
      confirmed.set(event.id, {
        errorClass: event.errorClass,
        words: locations(event).map(wordKey),
        receivedMs,
      });
    }
  });
  const start = performance.now();
  const chunk = Math.round(sampleRate / 10);
  for (let offset = 0; offset < samples.length; offset += chunk) {
    const block = samples.subarray(offset, offset + chunk);
    consumed += block.length;
    await session.pushAudio(block, sampleRate);
  }
  await session.end();
  const processingMs = Math.round(performance.now() - start);
  session.dispose();
  return {
    name, pronunciation, audioSeconds: samples.length / sampleRate, processingMs,
    firstLockMs: locked.values().next().value ?? null,
    firstTargetMs: [...locked].find(([key]) => key.startsWith(surah + ":"))?.[1] ?? null,
    lockedWords: [...locked.keys()],
    firstDisplayedMs, displayedWords: [...tracking.read],
    confirmed: [...confirmed.values()],
    pronunciationNotes: Object.fromEntries(summarize(tracking, false, true).pronunciationNotes),
  };
}

async function verifySource(path, hash) {
  const digest = createHash("sha256").update(await readFile(path)).digest("hex");
  assert.equal(digest, hash, "Kaynak kayıt değişmiş. Sürümü ve lisansı kontrol edin.");
}

async function suite(tilawa, first, second) {
  await verifySource(first, "46fe21a5118957d52ac76f5a6a7fdd7e75d52e4a569619ae3e174a23ce5c82bc");
  await verifySource(second, "59a4eef339d3e42aeaf9b77a6423297a0f830e4872783fc0718a64862b02df32");
  const dir = await mkdtemp(join(tmpdir(), "tilavet-"));
  const cases = [
    ["Azeez", first],
    ["Ibrahimmusa4", second],
    ["1.2x", first, "atempo=1.2"],
    ["tekrar", first, "aloop=loop=1:size=76800:start=392000"],
    ["kelime", first, "atrim=end=31.22", 32.03, ["1:5:2"]],
    ["ayet", first, "atrim=end=24.5", 29.3, ["1:4:1", "1:4:2", "1:4:3"]],
  ];
  const results = [];
  try {
    for (const [name, source, filter, resume, omitted = []] of cases) {
      const wav = join(dir, name + ".wav");
      const filters = ["aresample=16000", "aformat=channel_layouts=mono"];
      if (resume) {
        filters.push("asplit=2[a][b];[a]" + filter + "[l];[b]atrim=start=" + resume +
          ",asetpts=PTS-STARTPTS[r];[l][r]concat=n=2:v=0:a=1");
      } else if (filter) filters.push(filter);
      execFileSync("ffmpeg", ["-v", "error", "-i", source, "-filter_complex", filters.join(","), wav]);
      const result = await measure(tilawa, name, wav, 1, 1);
      const targets = result.lockedWords.filter(key => key.startsWith("1:") && !omitted.includes(key));
      const skips = result.confirmed.filter(isSkip).flatMap(issue => issue.words);
      result.coverage = targets.length + "/" + (29 - omitted.length);
      result.outside = result.lockedWords.filter(key => !key.startsWith("1:"));
      result.detected = omitted.filter(key => skips.includes(key));
      console.log(JSON.stringify(result));
      results.push(result);
    }
    for (const result of results) {
      assert.ok(result.firstTargetMs, result.name + " için Fâtiha izlenemedi.");
    }
    for (const result of results.slice(0, 4)) {
      const memoryErrors = result.confirmed.filter(issue =>
        ["wrong_word", "added_word", "omitted_word", "skipped_passage"].includes(issue.errorClass));
      assert.equal(memoryErrors.length, 0, result.name);
      if (!pronunciation) assert.equal(result.confirmed.length, 0, result.name);
    }
    assert.equal(results[0].coverage, "29/29");
    assert.deepEqual(results.at(-2).detected, ["1:5:2"]);
    assert.deepEqual(results.at(-1).detected, ["1:4:1", "1:4:2", "1:4:3"]);
    for (const name of ["Azeez", "Ibrahimmusa4", "ayet"]) {
      const cross = await measure(tilawa, name, join(dir, name + ".wav"), 55, 1);
      console.log(JSON.stringify({ ...cross, startSurah: 55 }));
      assert.ok(cross.displayedWords.length > 0);
      assert.ok(cross.displayedWords.every(key => key.startsWith("1:")), name + " Fâtiha dışında konum gösterildi.");
      if (name === "ayet") assert.ok(cross.confirmed.some(issue =>
        isSkip(issue) && issue.words.includes("1:4:1")));
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

const [path, ...args] = process.argv.slice(2).filter(arg => arg !== "--pronunciation");
if (!path) throw new Error("Kullanım: node check-audio.mjs kayıt.wav [sure ilkAyet] veya --suite ilk.mp3 ikinci.ogg");
const tilawa = await createTilawa({ telemetry: false });
try {
  if (path === "--suite") await suite(tilawa, ...args);
  else console.log(JSON.stringify(await measure(tilawa, "WAV", path, Number(args[0] ?? 1), Number(args[1] ?? 1)), null, 2));
} finally {
  await tilawa.dispose();
}
