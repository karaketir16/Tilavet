import React, { useEffect, useRef, useState } from "react";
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
} from "lucide-react";
import "@fontsource-variable/manrope";
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/scheherazade-new/arabic-400.css";
import "@fontsource/noto-naskh-arabic/arabic-400.css";
import "@fontsource/eb-garamond/latin-500.css";
import "@fontsource/eb-garamond/latin-ext-500.css";
import { start } from "./engine";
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
  uthmani: { name: "Osmanî", description: "Osmanî yazım · Tanzil Uthmani" },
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

function App({ chapters }) {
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
  const [texts, setTexts] = useState({ uthmani: chapters });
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
    summarize(tracking, state === "active", finished);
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
  useEffect(() => {
    if (!loadingText) {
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
        setScriptError(textStyle.name + " yüklenemedi. Osmanî metin gösteriliyor.");
      });
    return () => controller.abort();
  }, [script, textStyle, loadingText, chapters, scriptError]);
  useEffect(() => {
    remember("place", [s, a]);
    if (a === 1) window.scrollTo(0, 0);
    else document.getElementById("v" + a)?.scrollIntoView({ block: "center" });
  }, [s, a, displayed]);
  useEffect(() => {
    if (panel) dialog.current.showModal();
    else dialog.current.close();
  }, [panel]);
  useEffect(() => {
    if (position)
      document.querySelector(".verse .spoken")?.scrollIntoView({ block: "nearest" });
  }, [position]);
  function go(surah, ayah = 1) {
    if (panel === "Oturum özeti") {
      requestAnimationFrame(() => {
        const target = document.getElementById("v" + ayah);
        target?.focus({ preventScroll: true });
        target?.scrollIntoView({ block: "center" });
      });
    }
    setPlace([surah, ayah]);
    setPanel("");
    setFilter("");
    setStatus("");
    setRevealed([]);
  }
  function toggleStar() {
    const next = marked ? stars.filter((v) => v !== key) : [key, ...stars];
    remember("stars", next);
    setStars(next);
  }
  async function listen() {
    if (state === "loading") {
      pending.current.abort();
      setState("closing");
      return;
    }
    if (session.current) {
      setState("closing");
      try {
        await session.current.stop();
        setFinished(true);
      } catch {
        setStatus("Takip kapatılamadı. Sayfayı yenileyin.");
      }
      session.current = null;
      setState("idle");
      return;
    }
    setTracking(emptyTracking());
    setFinished(false);
    setRevealed([]);
    setState("loading");
    try {
      pending.current = new AbortController();
      session.current = await start({
        signal: pending.current.signal,
        surah: s,
        ayah: a,
        pronunciation,
        onProgress: setStatus,
        onError: setStatus,
        onTracking: (next, event) => {
          setTracking(next);
          const word = lockedWord(event);
          if (word) {
            setPlace([word.surah, word.ayah]);
          }
        },
      });
      setState("active");
    } catch (error) {
      setStatus(error.message);
      setState("idle");
    }
  }
  function mode(value) {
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
                Ayetin tamamını görmek için dokunun.
              </p>
            </div>
          )}
          {loadingText && <p className="hint" role="status">{textStyle.name} yükleniyor…</p>}
          {scriptError && <p className="hint" role="alert">{scriptError}</p>}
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
              const verseKey = s + ":" + num;
              const covered = hidden && !revealed.includes(verseKey);
              const progressive = covered && autoReveal;
              const visibleWords = [];
              const descriptions = [];
              const hasDetails = (!covered || progressive) && issueVerses.get(verseKey)?.notes.length > 0;
              const content = words.map((word, j) => {
                if (word === null) return null;
                const key = verseKey + ":" + (j + 1);
                const endKey = words[j + 1] === null ? verseKey + ":" + (j + 2) : key;
                const current = key === currentKey || endKey === currentKey;
                const read = tracking.read.has(key) && tracking.read.has(endKey);
                const masked = covered && (!progressive || !read || concealed.has(key) || concealed.has(endKey));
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
                      className={masked ? "masked " + mark : mark}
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
                    (num === a ? "chosen " : "") +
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
                    if (hidden)
                      setRevealed(
                        covered
                          ? [...revealed, verseKey]
                          : revealed.filter((v) => v !== verseKey),
                      );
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
          <AudioLines />
          <div>
            <strong>
              {names[s - 1]} · {a}. ayet
            </strong>
            {finished ? (
              <button className="review" onClick={() => setPanel("Oturum özeti")}>
                Oturum özeti · {mistakes} olası hata
              </button>
            ) : (
              <small role="status">
                {status || "Sesiniz cihazınızda işlenir."}
                {state === "active" && mistakes > 0 && " · " + mistakes + " olası hata"}
              </small>
            )}
          </div>
        </div>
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
          disabled={state === "closing"}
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
          {panel === "Telaffuz ayrıntısı" && selection && (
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
                {scriptError || (loadingText ? textStyle.name + " yükleniyor…" : textStyle.description)}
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
              {[...issueVerses.entries()].map(([key, { surah, ayah, notes }]) => (
                <button className="item" key={key} onClick={() => go(surah, ayah)}>
                  <span className="review-verse">
                    {names[surah - 1]} · {ayah}. ayete dön
                    {notes.map(({ word, note }, index) => (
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
                Bir başlangıç ayeti seçin ve “Takibi başlat”a dokunun. Mikrofon
                izniyle okuduğunuz kelime takip edilir. Olası hatalar tahmindir.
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
                internetten indirilir. Yer imleri ve son ayet bu tarayıcıda
                saklanır.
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
const root = createRoot(document.getElementById("root"));
fetch("./quran.json")
  .then((r) => r.json())
  .then((data) => root.render(<App chapters={data.chapters} />))
  .catch(() =>
    root.render(
      <p>
        Kur’an metni yüklenemedi.{" "}
        <button onClick={() => location.reload()}>Yeniden dene</button>
      </p>,
    ),
  );
