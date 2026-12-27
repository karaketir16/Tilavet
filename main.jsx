import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  EyeOff,
  Info,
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
import "@fontsource/eb-garamond/latin-500.css";
import "@fontsource/eb-garamond/latin-ext-500.css";
import { start } from "./engine";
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
function Icon({ label, children, ...props }) {
  return (
    <button className="icon" title={label} aria-label={label} {...props}>
      {children}
    </button>
  );
}
function App({ chapters }) {
  const [[s, a], setPlace] = useState(() => saved("place", [1, 1]));
  const [panel, setPanel] = useState("");
  const [filter, setFilter] = useState("");
  const [hidden, setHidden] = useState(false);
  const [revealed, setRevealed] = useState([]);
  const [dark, setDark] = useState(() => saved("dark", false));
  const [size, setSize] = useState(() => saved("size", 0));
  const [stars, setStars] = useState(() => saved("stars", []));
  const [state, setState] = useState("idle");
  const [status, setStatus] = useState("");
  const [position, setPosition] = useState(null);
  const session = useRef(null);
  const pending = useRef(null);
  const dialog = useRef(null);
  const verses = chapters[s - 1];
  const key = s + ":" + a;
  const marked = stars.includes(key);
  const busy = state !== "idle";
  useEffect(() => {
    remember("place", [s, a]);
    if (a === 1) window.scrollTo(0, 0);
    else document.getElementById("v" + a)?.scrollIntoView({ block: "center" });
  }, [s, a]);
  useEffect(() => {
    if (panel) dialog.current.showModal();
    else dialog.current.close();
  }, [panel]);
  useEffect(() => {
    if (position)
      document.querySelector(".spoken")?.scrollIntoView({ block: "nearest" });
  }, [position]);
  function go(surah, ayah = 1) {
    setPlace([surah, ayah]);
    setPanel("");
    setFilter("");
    setPosition(null);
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
        setStatus("Takip sona erdi.");
      } catch {
        setStatus("Takip kapatılamadı. Sayfayı yenileyin.");
      }
      session.current = null;
      setState("idle");
      return;
    }
    setPosition(null);
    setState("loading");
    try {
      pending.current = new AbortController();
      session.current = await start({
        signal: pending.current.signal,
        surah: s,
        ayah: a,
        onProgress: setStatus,
        onError: setStatus,
        onUpdate: (p) => {
          setPosition(p);
          setPlace([p.surah, p.ayah]);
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
          <span className="type">Aa</span>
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
            <p className="hint">
              Görmek istediğiniz ayete dokunun. Tekrar dokunarak
              gizleyebilirsiniz.
            </p>
          )}
          <div
            className="verses"
            dir="rtl"
            lang="ar"
            style={{ "--delta": size * 3 + "px" }}
          >
            {verses.map((words, i) => {
              const num = i + 1;
              const covered = hidden && !revealed.includes(num);
              return (
                <span
                  key={num}
                  id={"v" + num}
                  role="button"
                  tabIndex={0}
                  aria-label={covered ? "Ayet " + num : undefined}
                  className={
                    "verse " +
                    (num === a ? "chosen " : "") +
                    (covered ? "covered" : "")
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      e.currentTarget.click();
                    }
                  }}
                  onClick={() => {
                    if (hidden)
                      setRevealed(
                        covered
                          ? [...revealed, num]
                          : revealed.filter((n) => n !== num),
                      );
                    if (!busy) {
                      setPlace([s, num]);
                      setPosition(null);
                    }
                  }}
                >
                  {words.map((w, j) => (
                    <React.Fragment key={j}>
                      <span
                        className={
                          num === position?.ayah && j + 1 === position.word
                            ? "spoken"
                            : ""
                        }
                      >
                        {w}
                      </span>{" "}
                    </React.Fragment>
                  ))}
                  <b>{digits.format(num)}</b>{" "}
                </span>
              );
            })}
          </div>
        </article>
        <footer>
          Okuma motoru <a href="https://tilawa.dev/">Tilawa</a> · Kur’an metni{" "}
          <a href="https://tanzil.net/">Tanzil Project</a> ·{" "}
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
            <small role="status">
              {status || "Sesiniz cihazınızda işlenir."}
              {position ? " · " + position.mistakes + " olası hata" : ""}
            </small>
          </div>
        </div>
        <button
          className="listen"
          disabled={state === "closing"}
          onClick={listen}
        >
          {busy ? <Square /> : <Mic />}
          {state === "active"
            ? "Durdur"
            : state === "loading"
              ? "İptal"
              : busy
                ? "Bekleyin…"
                : "Takibi başlat"}
        </button>
      </div>
      <dialog
        ref={dialog}
        onCancel={() => setPanel("")}
        onClick={(e) => {
          if (e.target === dialog.current) setPanel("");
        }}
      >
        <section>
          <div className="row">
            <h2>{panel}</h2>
            <Icon label="Kapat" onClick={() => setPanel("")}>
              <X />
            </Icon>
          </div>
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
                Ses tarayıcınızda işlenir. İlk kullanımda{" "}
                <a href="https://tilawa.dev/">Tilawa</a> model dosyaları
                internetten indirilir. Yer imleri ve son ayet bu tarayıcıda
                saklanır.
              </p>
              <p>
                <a href="https://github.com/yazinsai/tilawa">Tilawa v6</a> ·
                MIT, yazinsai
                <br />
                <a href="https://tanzil.net/">Tanzil Project</a> · Kur’an metni
                © 2007–2021, CC BY 3.0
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
