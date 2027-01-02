import React, { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Info,
  LoaderCircle,
  Mic,
  Moon,
  Square,
  Sun,
  X,
  Search,
  Minus,
  Plus,
  AudioLines,
  SlidersHorizontal,
  ListChecks,
  CalendarDays,
  Headphones,
  Download,
  Leaf,
  Lightbulb,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/scheherazade-new/arabic-400.css";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/eb-garamond/latin-500.css";
import "@fontsource/eb-garamond/latin-ext-500.css";
import { start } from "./engine";
import { OfflinePanel } from "./offline";
import { PracticePanel } from "./practice.jsx";
import { savePractice } from "./practice.js";
import { useRecitationAudio } from "./audio.jsx";
import { imlaChapters, turkiyeChapters, wordNumber } from "./imla";
import { emptyTracking, lockedWord, summarize, wordKey } from "./tracking";
import names from "./names";
import "./style.css";

function saved(key, initial) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? initial;
  } catch {
    return initial;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
const normalize = (text) =>
  text
    .toLocaleLowerCase("tr")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replaceAll("ı", "i");
const digits = new Intl.NumberFormat("ar-EG");
const fonts = ["Amiri", "Scheherazade New", "Noto Naskh Arabic"];
const scripts = {
  uthmani: { name: "Osmanî", description: "Osmanî yazım · Tanzil Uthmani",
    file: "./quran.json", parse: source => JSON.parse(source).chapters },
  simple: {
    name: "Sade",
    description: "Harekeli imlâî yazım · Tanzil Simple Plain",
    file: "./tanzil-simple-plain.txt",
    parse: imlaChapters,
  },
  turkiye: {
    name: "Türkiye İmlâsı",
    description: "Türkiye İmlâsı · Mythpwr/Quran-Data",
    file: "./turkiye.json",
    parse: turkiyeChapters,
  },
};
const labels = {
  spoken: "Güncel kelime",
  tracked: "Takip edildi",
  incorrect: "Olası hata",
  skipped: "Olası atlama",
  pronunciation: "Tecvid ve telaffuz",
};
function Icon({ label, children, ...props }) {
  return (
    <button className="icon" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}

function PronunciationDetail({ selection, words, notes, font }) {
  const { surah, ayah, index, masked } = selection;
  const first = index + 1;
  const last = words[index + 1] === null ? first + 1 : first;
  const details = notes.filter(({ word }) => word >= first && word <= last);
  return (
    <div className="pronunciation-detail">
      <small>{names[surah - 1]} · {ayah}. ayet · {wordNumber(words, first)}. kelime</small>
      {!masked && <p lang="ar" dir="rtl" style={{ fontFamily: font }}>{words[index]}</p>}
      {details.map(({ note }, i) => <p key={i}>{note}</p>)}
      <small>{details.length ? "Bu uyarı motorun tahminidir." : "Bu uyarı geri çekildi."}</small>
    </div>
  );
}

const noWords = [];
const noMarks = new Map();
const Verse = React.memo(function Verse({
  s, num, words, verseKey, busy, hidden, autoReveal, chosen, covered, hint, read: seen, currentKey,
  marks, concealed, pronunciationNotes, hasNotes, setPlace, setPanel, setSelection, setRevealed, hints,
}) {
    const progressive = covered && autoReveal;
    const visibleWords = [];
    const descriptions = [];
    const hasDetails = (!covered || progressive) && hasNotes;
    const content = words.map((word, j) => {
      if (word === null) return null;
      const key = verseKey + ":" + (j + 1);
      const endKey = words[j + 1] === null ? verseKey + ":" + (j + 2) : key;
      const current = key === currentKey || endKey === currentKey;
      const read = seen.includes(j + 1) && (endKey === key || seen.includes(j + 2));
      const masked = key !== hint && covered && (!progressive || !read || concealed.has(key) || concealed.has(endKey));
      const firstMark = marks.get(key);
      const secondMark = marks.get(endKey);
      const issue = firstMark === "pronunciation" ? secondMark ?? firstMark : firstMark ?? secondMark;
      const note = issue === "pronunciation"
        ? pronunciationNotes.get(key) ?? pronunciationNotes.get(endKey)
        : undefined;
      let mark = "";
      if (!covered || progressive) {
        if (issue) {
          mark = issue;
          descriptions.push(wordNumber(words, j + 1) + ". kelime, " + (masked ? labels[issue] : note ?? labels[issue]));
        } else if (current) mark = "spoken";
        else if (read && !masked) mark = "tracked";
      }
      if (covered && !masked) visibleWords.push(word);
      const interactive = mark === "pronunciation";
      const Word = interactive ? "button" : "span";
      const detailLabel = interactive ? wordNumber(words, j + 1) + ". kelime · Telaffuz ayrıntısı" : undefined;
      return (
        <React.Fragment key={j}>
          <Word
            className={masked ? "masked " + mark : key === hint ? "prompted" : mark}
            aria-hidden={(masked && !interactive) || undefined}
            aria-label={detailLabel}
            aria-haspopup={interactive ? "dialog" : undefined}
            aria-current={current && !masked ? "true" : undefined}
            aria-description={masked ? undefined : note ?? labels[mark]}
            title={detailLabel ?? labels[mark]}
            onClick={interactive ? (event) => {
              event.stopPropagation();
              setSelection({ surah: s, ayah: num, index: j, masked });
              setPanel("Telaffuz ayrıntısı");
            } : undefined}
          >
            {masked ? <span>{word}</span> : word}
          </Word>{" "}
        </React.Fragment>
      );
    });
    return (
      <span
        key={num}
        id={"v" + num}
        role={hasDetails ? "group" : "button"}
        tabIndex={hasDetails ? -1 : 0}
        aria-label={covered ? ["Ayet", num, ...visibleWords].join(" ") : undefined}
        aria-description={descriptions.join(". ") || undefined}
        className={
          "verse " +
          (chosen ? "chosen " : "") +
          (covered ? "covered" : "")
        }
        onKeyDown={(e) => {
          if (e.target.tagName === "BUTTON") return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            e.currentTarget.click();
          }
        }}
        onClick={() => {
          if (hidden) {
            if (covered) hints.current.add(verseKey);
            setRevealed(prev => covered ? [...prev, verseKey] : prev.filter(v => v !== verseKey));
          }
          if (!busy) {
            setPlace([s, num]);
          }
        }}
      >
        {content}
        <b
          role={hasDetails ? "button" : undefined}
          tabIndex={hasDetails ? 0 : undefined}
          aria-label={hasDetails ? "Ayet " + num : undefined}
        >{digits.format(num)}</b>{" "}
      </span>
    );
}, (prev, next) => Object.keys(next).every(key => {
  if (next[key] === prev[key]) return true;
  return key === "read" && prev.read.length === next.read.length &&
    prev.read.every((word, i) => word === next.read[i]);
}));

const lengths = __VERSE_LENGTHS__;
const chapters = lengths.map(c => c.map(length => ({ length })));

function RangeForm({ surah, from, to, onPractice, clear }) {
  const [first, setFirst] = useState(from);
  const [last, setLast] = useState(to);
  const count = lengths[surah - 1].length;
  return (
    <>
      <p>{names[surah - 1]} · {count} ayet</p>
      <div className="range-fields">
        <label>İlk ayet
          <select value={first} onChange={e => {
            setFirst(+e.target.value);
            setLast(Math.max(+e.target.value, last));
          }}>
            {chapters[surah - 1].map((_, i) => <option key={i}>{i + 1}</option>)}
          </select>
        </label>
        <label>Son ayet
          <select value={last} onChange={e => setLast(+e.target.value)}>
            {chapters[surah - 1].slice(first - 1).map((_, i) => <option key={i}>{first + i}</option>)}
          </select>
        </label>
      </div>
      <p>Yalnızca seçtiğiniz ayetler gösterilir. Okumayı bitirdiğinizde Durdur’a dokunun.</p>
      <button className="apply-range" onClick={() => onPractice(surah, first, last)}>Ezberde çalış</button>
      {clear && <button className="item" onClick={clear}>Aralığı kaldır</button>}
    </>
  );
}

function App() {
  const [[s, a], setPlace] = useState(() => saved("place", [1, 1]));
  const [panel, setPanel] = useState("");
  const [selection, setSelection] = useState(null);
  const [filter, setFilter] = useState("");
  const [hidden, setHidden] = useState(false);
  const [autoReveal, setAutoReveal] = useState(() => saved("autoReveal", true));
  const [pronunciation, setPronunciation] = useState(() => saved("pronunciation", false));
  const [font, setFont] = useState(() => saved("font", "Amiri"));
  const [script, setScript] = useState(() => {
    const id = saved("script", null);
    if (Object.hasOwn(scripts, id)) return id;
    const legacyBasic = saved("basic", null);
    if (typeof legacyBasic === "boolean") return legacyBasic ? "simple" : "uthmani";
    return "turkiye";
  });
  const [texts, setTexts] = useState({});
  const [range, setRange] = useState(null);
  const [hint, setHint] = useState(null);
  const hints = useRef(new Set());
  const [saving, setSaving] = useState(() => saved("saving", false));
  const meter = useRef(null);
  const latest = useRef(null);
  const run = useRef(null);
  const [scriptError, setScriptError] = useState("");
  const [revealed, setRevealed] = useState([]);
  const [dark, setDark] = useState(() => saved("dark", false));
  const [size, setSize] = useState(() => saved("size", 0));
  const [stars, setStars] = useState(() => saved("stars", []));
  const [state, setState] = useState("idle");
  const [status, setStatus] = useState("");
  const [tracking, setTracking] = useState(emptyTracking);
  const [finished, setFinished] = useState(false);
  const position = state === "active" ? tracking.current : null;
  const { marks, verses: issueVerses, mistakes, tracked, concealed, pronunciationNotes } =
    useMemo(() => summarize(tracking, state === "active", finished), [tracking, state, finished]);
  const readByVerse = useMemo(() => {
    const grouped = new Map();
    for (const key of tracking.read) {
      const index = key.lastIndexOf(":");
      const verse = key.slice(0, index);
      if (!grouped.has(verse)) grouped.set(verse, []);
      grouped.get(verse).push(+key.slice(index + 1));
    }
    return grouped;
  }, [tracking.read]);
  const warnings = new Set([...marks.keys(), ...concealed].map(key => key.slice(0, key.lastIndexOf(":"))));
  const currentKey = position && wordKey(position);
  const session = useRef(null);
  const pending = useRef(null);
  const dialog = useRef(null);
  const loadingText = !texts[script];
  const displayed = texts[script] ?? chapters;
  const textStyle = scripts[script];
  const verses = displayed[s - 1];
  const key = s + ":" + a;
  const marked = stars.includes(key);
  const busy = state !== "idle";
  const audio = useRecitationAudio({ busy, surah: s, ayah: a });
  useEffect(() => {
    if (!loadingText || scriptError === "uthmani") {
      if (!scriptError) remember("script", script);
      return;
    }
    const controller = new AbortController();
    fetch(textStyle.file, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw Error("İmlâî metin yüklenemedi");
        return response.text();
      })
      .then((source) => {
        if (controller.signal.aborted) return;
        const parsed = textStyle.parse(source, chapters);
        setTexts(previous => ({ ...previous, [script]: parsed }));
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setScript("uthmani");
        setScriptError(script);
      });
    return () => controller.abort();
  }, [script, textStyle, loadingText, scriptError]);
  useEffect(() => {
    remember("place", [s, a]);
    if (a === 1) window.scrollTo(0, 0);
    else document.getElementById("v" + a)?.scrollIntoView({ block: "center" });
  }, [s, a, displayed]);
  useEffect(() => {
    if (panel) {
      dialog.current.showModal();
      dialog.current.scrollTop = 0;
    }
    else dialog.current.close();
  }, [panel]);
  useEffect(() => {
    if (position)
      document.querySelector(".verse .spoken")?.scrollIntoView({ block: "nearest" });
  }, [currentKey]);
  useEffect(() => {
    if (!hint) return;
    document.querySelector(".prompted")?.scrollIntoView({ block: "nearest" });
    const timer = setTimeout(() => setHint(null), 4500);
    return () => clearTimeout(timer);
  }, [hint]);
  function go(surah, ayah = 1) {
    if (panel === "Oturum özeti") {
      requestAnimationFrame(() => {
        const target = document.getElementById("v" + ayah);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "center" });
      });
    }
    setHint(null);
    setRange(null);
    setPlace([surah, ayah]);
    setPanel("");
    setFilter("");
    setStatus("");
    setRevealed([]);
  }
  function practice(surah, fromAyah, toAyah) {
    go(surah, fromAyah);
    setRange({ fromAyah, toAyah });
    setHidden(true);
    setFinished(false);
    setTracking(emptyTracking());
    window.scrollTo(0, 0);
  }
  function showHint() {
    let num = position?.ayah ?? a;
    let word = position?.word ?? 1;
    if (hint) {
      const [, priorAyah, priorWord] = hint.split(":").map(Number);
      if (priorAyah > num || (priorAyah === num && priorWord >= word)) {
        num = priorAyah;
        word = priorWord + (verses[num - 1][priorWord] === null ? 2 : 1);
      }
    }
    const end = range?.toAyah ?? verses.length;
    while (num <= end) {
      const words = verses[num - 1];
      const verseKey = s + ":" + num;
      if (words[word - 1] === null) word--;
      if (!revealed.includes(verseKey)) {
        for (; word <= words.length; word++) {
          const key = verseKey + ":" + word;
          if (!words[word - 1]) continue;
          if (autoReveal && tracking.read.has(key) && !concealed.has(key) &&
              (words[word] !== null || tracking.read.has(verseKey + ":" + (word + 1)))) continue;
          hints.current.add(verseKey);
          setHint(key);
          return;
        }
      }
      num++;
      word = 1;
    }
  }
  function toggleStar() {
    const next = marked ? stars.filter((v) => v !== key) : [key, ...stars];
    remember("stars", next);
    setStars(next);
  }
  async function finish(reason = "") {
    const active = session.current;
    if (!active) return;
    session.current = null;
    setState("closing");
    try {
      try { await audio.stopRecording(); } catch { /* Always release the microphone. */ }
      await active.stop();
      const final = latest.current;
      savePractice({ ...run.current, tracking: final, summary: summarize(final, false, true), hints: hints.current });
      setFinished(true);
      setStatus(reason);
    } catch {
      setStatus("Takip kapatılamadı. Sayfayı yenileyin.");
    } finally {
      setState("idle");
      setHint(null);
    }
  }
  async function listen() {
    if (state === "loading") {
      pending.current.abort();
      setState("closing");
      return;
    }
    if (session.current) return finish();
    const fromAyah = range?.fromAyah ?? a;
    run.current = { surah: s, fromAyah, toAyah: range?.toAyah ?? verses.length,
      hidden, verseLengths: lengths[s - 1] };
    hints.current.clear();
    latest.current = emptyTracking();
    setTracking(latest.current);
    setPlace([s, fromAyah]);
    setHint(null);
    setFinished(false);
    setRevealed([]);
    setState("loading");
    try {
      pending.current = new AbortController();
      session.current = await start({
        signal: pending.current.signal,
        surah: s,
        ayah: fromAyah,
        range,
        saving,
        onStream: stream => audio.onStream(stream, run.current),
        onLevel: level => {
          if (meter.current) meter.current.value = level;
        },
        onIdle: () => finish("Üç dakika sessizlikten sonra mikrofon kapatıldı."),
        pronunciation,
        onProgress: setStatus,
        onError: message => session.current ? finish(message) : setStatus(message),
        onTracking: (next, event) => {
          latest.current = next;
          setTracking(next);
          const word = lockedWord(event);
          if (word) {
            if (!run.current.detected) {
              run.current.detected = word;
              if (!range) {
                run.current.surah = word.surah;
                run.current.fromAyah = 1;
                run.current.toAyah = lengths[word.surah - 1].length;
                run.current.verseLengths = lengths[word.surah - 1];
              }
            }
            setPlace(prev => prev[0] === word.surah && prev[1] === word.ayah ? prev : [word.surah, word.ayah]);
          }
        },
      });
      setState("active");
    } catch (error) {
      setStatus(error.message);
      setState("idle");
    } finally {
      pending.current = null;
    }
  }
  function mode(value) {
    if (!value && run.current) run.current.hidden = false;
    setHint(null);
    setHidden(value);
    setRevealed([]);
  }
  const heading = names[s - 1] + " Suresi";
  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="bar">
          <div className="brand">
            <span className="seal">
              <BookOpen size={22} />
            </span>
            Tilavet
          </div>
          <nav>
            <button aria-pressed={!hidden} onClick={() => mode(false)}>
              <BookOpen />
              Oku
            </button>
            <button aria-pressed={hidden} onClick={() => mode(true)}>
              <EyeOff />
              Ezber
            </button>
          </nav>
          <div className="actions">
            <Icon label="Araçlar" onClick={() => setPanel("Araçlar")}>
              <SlidersHorizontal />
            </Icon>
            <Icon
              label="Yer imleri"
              disabled={busy}
              onClick={() => setPanel("Yer imleri")}
            >
              <Bookmark />
            </Icon>
            <Icon
              label="Tema değiştir"
              onClick={() => {
                remember("dark", !dark);
                setDark(!dark);
              }}
            >
              {dark ? <Sun /> : <Moon />}
            </Icon>
            <Icon
              label="Tilavet hakkında"
              onClick={() => setPanel("Tilavet hakkında")}
            >
              <Info />
            </Icon>
          </div>
        </div>
      </header>
      <main>
        <div className="tools">
          <button
            className="picker"
            disabled={busy}
            onClick={() => {
              setFilter("");
              setPanel("Sure seç");
            }}
          >
            {s}. {names[s - 1]} <ChevronDown />
          </button>
          <label className="picker">
            Ayet {a}
            <ChevronDown />
            <select
              aria-label="Ayet seç"
              disabled={busy}
              value={a}
              onChange={(e) => go(s, +e.target.value)}
            >
              {verses.map((_, i) => (
                <option key={i} value={i + 1}>
                  Ayet {i + 1}
                </option>
              ))}
            </select>
          </label>
          <div className="spacer" />
          <Icon
            label="Yazıyı küçült"
            disabled={size <= -2}
            onClick={() => {
              setSize(size - 1);
              remember("size", size - 1);
            }}
          >
            <Minus />
          </Icon>
          <button
            className="type"
            aria-label="Arapça yazı tipi"
            title={font + " · " + textStyle.name}
            onClick={() => setPanel("Arapça yazı tipi")}
          >
            Aa <ChevronDown />
          </button>
          <Icon
            label="Yazıyı büyüt"
            disabled={size >= 4}
            onClick={() => {
              setSize(size + 1);
              remember("size", size + 1);
            }}
          >
            <Plus />
          </Icon>
          <Icon
            label={marked ? "İmi kaldır" : "Ayeti kaydet"}
            onClick={toggleStar}
          >
            <Bookmark fill={marked ? "currentColor" : "none"} />
          </Icon>
        </div>
        <article>
          <div className="hero">
            <Icon
              label="Önceki sure"
              disabled={busy || s === 1}
              onClick={() => go(s - 1)}
            >
              <ChevronLeft />
            </Icon>
            <div>
              <div className="meta">
                SURE {s} <span>✦</span> {verses.length} AYET
              </div>
              <h1>{heading}</h1>
            </div>
            <Icon
              label="Sonraki sure"
              disabled={busy || s === 114}
              onClick={() => go(s + 1)}
            >
              <ChevronRight />
            </Icon>
          </div>
          <div className="study-bar">
            <button disabled={busy} onClick={() => setPanel("Ayet aralığı")}>
              <ListChecks />{range
                ? (range.fromAyah === range.toAyah ? range.fromAyah : range.fromAyah + "–" + range.toAyah) + ". ayet"
                : "Ayet aralığı"}
            </button>
            <button disabled={busy} onClick={() => setPanel("Ezber planı")}><CalendarDays />Ezber planı</button>
            <button disabled={busy} onClick={() => setPanel("Ses ve kayıt")}><Headphones />Ses{audio.armed && " •"}</button>
          </div>
          {hidden && (
            <div className="memory-options">
              <label className="check-option">
                <input
                  type="checkbox"
                  checked={autoReveal}
                  onChange={(event) => {
                    setAutoReveal(event.target.checked);
                    remember("autoReveal", event.target.checked);
                  }}
                />
                Okudukça aç
              </label>
              <p className="hint">
                {autoReveal && "Takip ilerledikçe önceki kelime açılır. "}
                Tek kelime için ampule, tamamı için ayete dokunun.
              </p>
            </div>
          )}
          {loadingText && !scriptError && <p className="hint" role="status">{textStyle.name} yükleniyor…</p>}
          {scriptError && <p className="hint" role="alert">{scripts[scriptError].name} yüklenemedi. {loadingText
            ? <button onClick={() => setScriptError("")}>Yeniden dene</button>
            : "Osmanî metin gösteriliyor."}</p>}
          <div
            className="verses"
            data-script={script}
            data-font={font}
            dir="rtl"
            lang="ar"
            style={{ "--delta": size * 3 + "px", "--arabic-font": font }}
          >
            {!loadingText && verses.map((words, i) => {
              const num = i + 1;
              if (range && (num < range.fromAyah || num > range.toAyah)) return null;
              const verseKey = s + ":" + num;
              const impacted = warnings.has(verseKey);
              return (
                <Verse key={verseKey} {...{ s, num, words, verseKey, busy, hidden, autoReveal,
                  setPlace, setSelection, setPanel, setRevealed, hints }}
                  chosen={num === a} covered={hidden && !revealed.includes(verseKey)}
                  hint={hint?.startsWith(verseKey + ":") ? hint : null}
                  currentKey={position?.ayah === num ? currentKey : null}
                  read={readByVerse.get(verseKey) ?? noWords}
                  marks={impacted ? marks : noMarks}
                  concealed={impacted ? concealed : noMarks}
                  pronunciationNotes={impacted ? pronunciationNotes : noMarks}
                  hasNotes={issueVerses.get(verseKey)?.notes.length > 0}
                />
              );
            })}
          </div>
        </article>
        {(busy || finished) && (
          <div className="legend">
            {Object.entries(labels).filter(([mark]) =>
              mark !== "pronunciation" || pronunciationNotes.size || (busy && pronunciation)
            ).map(([mark, label]) => (
              <span key={mark} className={mark}>
                {mark === "pronunciation" ? "Ayrıntı için mor kelimeye dokunun" : label}
              </span>
            ))}
          </div>
        )}
        <footer>
          Okuma motoru <a href="https://tilawa.dev/">Tilawa</a> · Kur’an metni{" "}
          {displayed === texts.turkiye
            ? <a href="https://github.com/Mythpwr/Quran-Data">Mythpwr</a>
            : <a href="https://tanzil.net/">Tanzil Project</a>} ·{" "}
          <button onClick={() => setPanel("Tilavet hakkında")}>
            Kaynaklar ve gizlilik
          </button>
        </footer>
      </main>
      <div className="dock">
        <div className="summary">
          {state === "active"
            ? <meter ref={meter} aria-label="Mikrofon seviyesi" min="0" max="1" />
            : <AudioLines />}
          <div>
            <strong>
              {names[s - 1]} · {a}. ayet
            </strong>
            {audio.recording && <small className="recording">● Kaydediliyor</small>}
            {saving && !busy && !finished && <small className="saving"><Leaf /> Tasarruf</small>}
            {finished && status && <small role="status">{status}</small>}
            {finished ? (
              <button className="review" onClick={() => setPanel("Oturum özeti")}>
                Oturum özeti · {mistakes} olası hata
              </button>
            ) : (
              <small role="status">
                {status || "Sesiniz cihazınızda işlenir."}
                {state === "active" && !tracking.read.size && (range
                  ? " Seçili ayetler bekleniyor."
                  : " Sure aranıyor, okumaya devam edin.")}
                {state === "active" && mistakes > 0 && " · " + mistakes + " olası hata"}
              </small>
            )}
          </div>
        </div>
        {hidden && <button className="hint-word icon" title="Kelime ipucu" aria-label="Kelime ipucu"
          disabled={loadingText || state === "loading" || state === "closing"}
          onClick={showHint}><Lightbulb /></button>}
        <label className="check-option">
          <input
            type="checkbox"
            checked={pronunciation}
            disabled={busy}
            onChange={(event) => {
              setPronunciation(event.target.checked);
              remember("pronunciation", event.target.checked);
            }}
          />
          Tecvid ve telaffuz
        </label>
        <button
          className={state === "loading" ? "listen loading" : "listen"}
          aria-label={state === "loading" ? "Yükleniyor… İptal" : undefined}
          title={state === "loading" ? "Yüklemeyi iptal et" : undefined}
          disabled={state === "closing" || (loadingText && !busy)}
          onClick={listen}
        >
          {state === "loading" ? (
            <><LoaderCircle className="spinner" /> Yükleniyor… <X /></>
          ) : (
            <>
              {busy ? <Square /> : <Mic />}
              {state === "active" ? "Durdur" : busy ? "Bekleyin…" : "Takibi başlat"}
            </>
          )}
        </button>
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="panel-title"
        onCancel={() => setPanel("")}
        onClick={(e) => {
          if (e.target === dialog.current) setPanel("");
        }}
      >
        <section>
          <div className="row">
            <h2 id="panel-title">{panel}</h2>
            <Icon label="Kapat" onClick={() => setPanel("")}>
              <X />
            </Icon>
          </div>
          {panel === "Araçlar" && <>
            <button className="item" disabled={busy} onClick={() => setPanel("Ayet aralığı")}><ListChecks /> Ayet aralığı <ChevronRight /></button>
            <button className="item" disabled={busy} onClick={() => setPanel("Ezber planı")}><CalendarDays /> Ezber planı ve geçmiş <ChevronRight /></button>
            <button className="item" disabled={busy} onClick={() => setPanel("Ses ve kayıt")}><Headphones /> Örnek okuyuş ve ses kaydı <ChevronRight /></button>
            <button className="item" onClick={() => setPanel("Çevrimdışı kullanım")}><Download /> Çevrimdışı kullanım ve kurulum <ChevronRight /></button>
            <div className="saver">
              <label className="check-option">
                <input type="checkbox" checked={saving} disabled={busy}
                  onChange={e => { setSaving(e.target.checked); remember("saving", e.target.checked); }} />
                Kaynak tasarrufu
              </label>
              <small>Sessizlikte işlemeyi azaltır ve üç dakika sessizlikten sonra mikrofonu kapatır.
                Çok kısık sesle okurken kapatabilirsiniz. Tecvid tercihiniz korunur.</small>
            </div>
          </>}
          {panel === "Ayet aralığı" && (
            <RangeForm surah={s} from={range?.fromAyah ?? a} to={range?.toAyah ?? verses.length}
              onPractice={practice} clear={range && (() => go(s, a))} />
          )}
          {panel === "Ezber planı" && <PracticePanel onPractice={practice} />}
          {panel === "Çevrimdışı kullanım" && <OfflinePanel />}
          {panel === "Ses ve kayıt" && audio.panel}
          {panel === "Telaffuz ayrıntısı" && selection && !loadingText && (
            <PronunciationDetail
              selection={selection}
              font={font}
              words={displayed[selection.surah - 1][selection.ayah - 1]}
              notes={issueVerses.get(selection.surah + ":" + selection.ayah)?.notes ?? []}
            />
          )}
          {panel === "Arapça yazı tipi" && (
            <>
              <div className="script-choice" role="group" aria-label="Metin stili">
                {Object.entries(scripts).map(([id, style]) => (
                  <button key={id} aria-pressed={script === id} onClick={() => {
                    setScriptError("");
                    setScript(id);
                  }}>
                    {id === "simple" ? "Sade (İmlâî)" : style.name}
                  </button>
                ))}
              </div>
              <p className="hint" role="status">
                {scriptError ? scripts[scriptError].name + " yüklenemedi." : loadingText ? textStyle.name + " yükleniyor…" : textStyle.description}
              </p>
              {fonts.map((name) => (
                <button key={name} className="item font-option" aria-pressed={font === name}
                  onClick={() => {
                    setFont(name);
                    remember("font", name);
                    setPanel("");
                  }}
                >
                  <span>
                    <span className="font-label">
                      {name}
                      {font === name && <Check />}
                    </span>
                    <span lang="ar" dir="rtl" style={{ fontFamily: name }}>
                      {hidden || loadingText ? "الخط العربي" : verses[a - 1].filter(Boolean).slice(0, 4).join(" ")}
                    </span>
                  </span>
                </button>
              ))}
            </>
          )}
          {panel === "Oturum özeti" && (
            <>
              <p>
                {tracked} farklı kelime takip edildi. {mistakes} olası hata.
                {" "}Yeşil çizgi motorun takip ettiği kelimeleri gösterir.
              </p>
              {pronunciationNotes.size > 0 && (
                <p>Olası telaffuz hatalarını aşağıda görebilir veya metindeki mor kelimeye dokunabilirsiniz.</p>
              )}
              {audio.summaryPlayback}
              {audio.error && <small role="alert">{audio.error}</small>}
              {issueVerses.size > 0 && <button className="apply-range" onClick={() => {
                const { surah, ayah } = issueVerses.values().next().value;
                practice(surah, ayah, ayah);
              }}><RotateCcw /> İlk uyarılı ayeti çalış</button>}
              {[...issueVerses.entries()].map(([key, { surah, ayah, notes }]) => (
                <button className="item" key={key} onClick={() => go(surah, ayah)}>
                  <span className="review-verse">
                    {names[surah - 1]} · {ayah}. ayete dön
                    {!loadingText && notes.map(({ word, note }, index) => (
                      <small key={index}>{wordNumber(displayed[surah - 1][ayah - 1], word)}. kelime · {note}</small>
                    ))}
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </>
          )}
          {panel === "Sure seç" && (
            <>
              <label className="search">
                <Search />
                <input
                  placeholder="Sure adı veya numarası"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                />
              </label>
              {names.map((name, i) =>
                normalize(name).includes(normalize(filter)) ||
                String(i + 1) === filter ? (
                  <button key={name} className="item" onClick={() => go(i + 1)}>
                    {i + 1}. {name}
                    <small>{chapters[i].length} ayet</small>
                  </button>
                ) : null,
              )}
              {!names.some(
                (n, i) =>
                  normalize(n).includes(normalize(filter)) ||
                  String(i + 1) === filter,
              ) && <p>Sure bulunamadı.</p>}
            </>
          )}
          {panel === "Yer imleri" &&
            (stars.length ? (
              stars.map((v) => {
                const [x, y] = v.split(":").map(Number);
                return (
                  <button className="item" key={v} onClick={() => go(x, y)}>
                    {names[x - 1]} · {y}. ayet
                    <ChevronRight />
                  </button>
                );
              })
            ) : (
              <p>Bir ayete dokunup yer imi simgesiyle kaydedin.</p>
            ))}
          {panel === "Tilavet hakkında" && (
            <>
              <p>
                Tilavet, kâr amacı gütmeyen bağımsız bir Türkçe Kur’an okuma ve
                ezber uygulamasıdır.
              </p>
              <p>
                “Takibi başlat”a dokunun. Başka bir sure okursanız konum
                belirlenince o sure açılır. Ortak ifadelerde birkaç kelime daha okuyun.
                “Ayet aralığı” seçtiğinizde takip o aralıkta kalır. Olası hatalar tahmindir.
                Sonucu bir hocayla doğrulayın.
              </p>
              <p>
                Takibe başlamadan önce “Tecvid ve telaffuz”u seçerseniz motor
                hareke, mahreç, şedde, med, gunne, tefhîm ve kalkaleyi de
                kontrol eder. Mor noktalı çizgiyle işaretlenen kelimelerin
                ayrıntılarını oturum özetinde bulabilirsiniz.
              </p>
              <p>
                Turuncu kesik çizgi, motorun bir kelimeyi veya bölümü atlamış
                olabileceğinizi düşündüğü yeri gösterir. Geri dönüp okursanız
                geçici işaret kalkabilir.
              </p>
              <p>
                Ses tarayıcınızda işlenir. İlk kullanımda{" "}
                <a href="https://tilawa.dev/">Tilawa</a> model dosyaları
                internetten indirilir. Yer imleri, son ayet ve son 30 çalışma
                bu tarayıcıda saklanır. Geçmişi Ezber planı’ndan silebilirsiniz.
                İsteğe bağlı ses kaydı yalnızca bu sekmede tutulur.
                Fâtiha dışındaki örnek okuyuşlar Wikimedia’dan açılır.
              </p>
              <p>
                <a href="https://github.com/yazinsai/tilawa">Tilawa v6</a> ·
                MIT, yazinsai
                <br />
                <a href="https://tanzil.net/">Tanzil Project</a> · Osmanî metin
                © 2007–2021 ve <a href="./tanzil-simple-plain.txt">Simple Plain 1.1</a>
                {" "}© 2007–2026, CC BY 3.0
                <br />
                <a href="https://github.com/Mythpwr/Quran-Data">Mythpwr/Quran-Data</a>
                {" "}· Türkiye İmlâsı, <a href="./mythpwr-LICENSE.txt">Apache 2.0</a>
              </p>
              <p>
                Türkiye İmlâsı’nda özel esre işareti yazı tipleriyle uyum için
                standart esreyle gösterilir. <a href="./turkiye.json">Metin ve kaynak bilgisi</a>
              </p>
              <a href="./notices.txt">Lisanslar ve atıflar</a> ·{" "}
              <a href="https://github.com/karaketir16/Tilavet">Kaynak kodu</a>
            </>
          )}
        </section>
      </dialog>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
