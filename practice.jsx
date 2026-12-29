import React, { useEffect, useState } from "react";
import { Check, ChevronRight, MinusCircle, Pencil, Trash2 } from "lucide-react";
import names from "./names";
import {
  clearPractice, dismissReview, loadPractice, localDay, practiceKey, setGoal,
} from "./practice.js";
import "./practice.css";

const date = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", timeZone: "UTC" });
const stamp = new Intl.DateTimeFormat("tr-TR", { dateStyle: "medium", timeStyle: "short" });

function DailyGoal({ data, onChange, today }) {
  const [editing, setEditing] = useState(false);
  const total = data.day === today ? data.completed.length : 0;
  return (
    <div className="practice-goal">
      <div className="row">
        <strong>Günlük hedef</strong>
        {editing ? (
          <form onSubmit={event => {
            event.preventDefault();
            onChange(setGoal(event.currentTarget.elements.goal.valueAsNumber));
            setEditing(false);
          }}>
            <input name="goal" aria-label="Günlük ayet hedefi" type="number"
              min="1" max="6236" required autoFocus defaultValue={data.goal} />
            <button aria-label="Hedefi kaydet" className="icon"><Check /></button>
          </form>
        ) : (
          <button onClick={() => setEditing(true)} title="Hedefi değiştir">
            {total} / {data.goal} ayet <Pencil size={15} />
          </button>
        )}
      </div>
      <progress aria-label="Bugünkü ilerleme" max={data.goal} value={total} />
      <small>
        {total >= data.goal && "Bugünkü hedefinize ulaştınız. "}
        Ezberde tüm kelimeleri ipucusuz ve uyarısız takip edilen her ayet günde bir kez sayılır.
      </small>
    </div>
  );
}

function Reviews({ data, today, onChange, onPractice }) {
  const [limit, setLimit] = useState(8);
  const rows = Object.entries(data.reviews).sort(([, a], [, b]) =>
    Number(!!b.reason) - Number(!!a.reason) || a.due - b.due);
  const ready = rows.filter(([, item]) => item.due <= today).length;
  return (
    <>
      <p>{ready ? <strong>Bugün tekrar edilecek {ready} ayet</strong> : "Bugün için bekleyen tekrar yok."}</p>
      {!rows.length && <p>Takibi durdurduğunuzda uyarı aldığınız ayetler burada görünür.</p>}
      {rows.slice(0, limit).map(([key, { reason, due }]) => {
        const [s, a] = key.split(":").map(Number);
        const label = names[s - 1] + " · " + a + ". ayet";
        const when = due < today ? "Gecikmiş tekrar" : due === today ? "Bugün" : date.format(due * 86400000);
        return (
          <div key={key} className="practice-entry">
            <button className="item" onClick={() => onPractice(s, a, a)}>
              <span>{label}<small>{reason || when}</small></span>
              <ChevronRight />
            </button>
            <button className="icon" aria-label={label + " için tekrarı kaldır"}
              title="Tekrar listesinden kaldır" onClick={() => onChange(dismissReview(key))}>
              <MinusCircle />
            </button>
          </div>
        );
      })}
      {rows.length > limit && (
        <button className="practice-link" onClick={() => setLimit(limit + 20)}>Daha fazla göster</button>
      )}
      <small>
        İpucu kullandığınız veya uyarı aldığınız ayetler önce gelir. Tekrar için bir ayete dokunun.
        Hedefe sayılan ayetler önce 1, sonra 3, 7, 14 ve 30 gün arayla tekrar edilir.
      </small>
    </>
  );
}

function History({ history, onPractice }) {
  if (!history.length) return <p>Takip ettiğiniz ilk çalışma burada görünecek.</p>;
  return (
    <>
      <small>Son 30 oturum saklanır. Ezbere geçmek için bir çalışmaya veya uyarıya dokunun.</small>
      {history.map(({ time, surah, first, last, hidden, warnings }) => (
        <div key={time} className="practice-session">
          <button className="item" onClick={() => onPractice(surah, first, last)}>
            <span>
              {names[surah - 1]} · {first === last ? first + ". ayet" : first + "–" + last + ". ayetler"}
              <small>{hidden ? "Ezber" : "Oku"} · {stamp.format(time)}</small>
            </span>
            <ChevronRight />
          </button>
          {!!warnings.length && (
            <details>
              <summary>{warnings.length} ayette uyarı veya ipucu</summary>
              {warnings.map(({ ayah, reason }) => (
                <button className="item" key={ayah} onClick={() => onPractice(surah, ayah, ayah)}>
                  <span>{ayah}. ayet · {reason}</span><ChevronRight />
                </button>
              ))}
            </details>
          )}
        </div>
      ))}
    </>
  );
}

export function PracticePanel({ onPractice }) {
  const [data, setData] = useState(loadPractice);
  const [history, setHistory] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState(false);
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const refresh = event => {
      if (!event.key || event.key === practiceKey) setData(loadPractice());
    };
    window.addEventListener("storage", refresh);
    const timer = setInterval(() => setToday(localDay()), 60000);
    return () => {
      window.removeEventListener("storage", refresh);
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="practice">
      <DailyGoal data={data} today={today} onChange={setData} />
      <div className="script-choice" role="group" aria-label="Ezber planı">
        <button aria-pressed={!history} onClick={() => setHistory(false)}>Tekrar listesi</button>
        <button aria-pressed={history} onClick={() => setHistory(true)}>Geçmiş</button>
      </div>
      {history
        ? <History history={data.history} onPractice={onPractice} />
        : <Reviews data={data} today={today} onChange={setData} onPractice={onPractice} />}
      <small>
        Uyarılar motorun tahminidir. Plan yalnızca bu tarayıcıda saklanır ve ses kaydı içermez.
      </small>
      {data.temporary && <p role="alert">Tarayıcıya kaydedilemedi. Değişiklikler sayfa kapanınca silinir.</p>}
      {confirm ? (
        <div>
          <p>Geçmiş, tekrar listesi ve günlük ilerleme silinsin mi?</p>
          <button className="practice-link" onClick={() => setConfirm(false)}>Vazgeç</button>
          <button className="practice-link" onClick={() => {
            try {
              setData(clearPractice());
              setError(false);
              setConfirm(false);
            } catch {
              setData(loadPractice());
              setError(true);
            }
          }}>Evet, sil</button>
          {error && <p role="alert">Tarayıcıdaki geçmiş silinemedi.</p>}
        </div>
      ) : data.history.length > 0 && (
        <button className="practice-link" onClick={() => setConfirm(true)}>
          <Trash2 /> Geçmişi temizle
        </button>
      )}
    </div>
  );
}
