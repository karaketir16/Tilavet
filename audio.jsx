import React, { useEffect, useRef, useState } from "react";
import { Headphones, Play, Trash2 } from "lucide-react";
import { sampleSource, startRecording } from "./audio.js";
import names from "./names";
import "./audio.css";

function useBlobUrl(blob) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) return;
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [blob]);
  return blob ? url : "";
}

function stopPlayer(player) {
  if (!player) return;
  player.pause();
  player.removeAttribute("src");
  player.load();
}

function Player({ label, source, onError, startAt, ayah, playing }) {
  const ref = useRef(null);
  useEffect(() => {
    const player = ref.current;
    return () => {
      if (playing.current === player) playing.current = null;
      stopPlayer(player);
    };
  }, [playing]);
  function cue() {
    const player = ref.current;
    player.currentTime = startAt;
    player.play().catch(error => {
      if (error.name !== "AbortError") onError();
    });
  }
  return (
    <>
      <audio ref={ref} src={source} aria-label={label} controls preload={startAt ? "metadata" : "none"}
        onPlay={({ currentTarget }) => {
          if (playing.current !== currentTarget) playing.current?.pause();
          playing.current = currentTarget;
        }}
        onError={onError} />
      {startAt && (
        <button className="voice-action" onClick={cue}>
          <Play /> {ayah}. ayetten başlat
        </button>
      )}
    </>
  );
}

// Pauses between the istiâze and each verse in recitation-fatiha.mp3.
const fatiha = [7.25, 13.87, 20.19, 24.82, 29.60, 36.93, 43.41];

function Example({ surah, ayah, playing }) {
  const [paths, setPaths] = useState(null);
  const [local, setLocal] = useState(null);
  const [error, setError] = useState(false);
  const url = useBlobUrl(local);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      const get = async path => {
        const r = await fetch(path, { signal: controller.signal });
        if (!r.ok) throw new Error();
        return r;
      };
      setPaths(await (await get("./recitation.json")).json());
      if (surah === 1) setLocal(await (await get("./recitation-fatiha.mp3")).blob());
    };
    load().catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [surah]);
  const sample = paths && sampleSource(paths, surah, ayah);
  const src = surah === 1 ? url : sample?.url;
  return (
    <div className="voice-box">
      <strong><Headphones /> Örnek okuyuş</strong>
      {sample && (
        <>
          <span>{names[surah - 1]} · {sample.range}</span>
          <small>
            <a href={sample.source} target="_blank" rel="noreferrer">Aaqib Azeez</a>
            {" · "}<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer">CC0</a>
            {surah !== 1 && " · Oynatınca Wikimedia’dan yüklenir."}
          </small>
        </>
      )}
      {src && <Player label="Örnek okuyuş" source={src} ayah={ayah} playing={playing}
        startAt={surah === 1 ? fatiha[ayah - 1] : undefined} onError={() => setError(true)} />}
      {error && <small role="alert">Örnek açılamadı. Bağlantınızı kontrol edip yeniden deneyin.</small>}
    </div>
  );
}

export function useRecitationAudio({ busy, surah, ayah }) {
  const supported = typeof MediaRecorder === "function";
  const [armed, setArmed] = useState(false);
  const [recording, setRecording] = useState(false);
  const [clip, setClip] = useState(null);
  const [current, setCurrent] = useState(false);
  const [error, setError] = useState("");
  const active = useRef(null);
  const playing = useRef(null);
  const url = useBlobUrl(clip?.blob);

  useEffect(() => () => {
    const session = active.current;
    active.current = null;
    session?.stop();
  }, []);

  function onStream(stream, run) {
    setCurrent(false);
    if (!armed || active.current) return;
    setArmed(false);
    setError("");
    try {
      const session = startRecording(stream);
      active.current = session;
      setRecording(true);
      session.done.then(blob => {
        if (active.current !== session) return;
        active.current = null;
        setRecording(false);
        if (blob) {
          setClip({ blob, location: run?.detected });
          setCurrent(true);
        }
        else setError("Ses kaydı alınamadı.");
      });
    } catch {
      setError("Ses kaydı başlatılamadı. Takip devam ediyor.");
    }
  }
  async function stopRecording() {
    await active.current?.stop();
  }

  const playback = !busy && url && (
    <div className="voice-box">
      <strong>Son kaydım</strong>
      {clip.location && <small>İlk eşleşme · {names[clip.location.surah - 1]} {clip.location.ayah}. ayet</small>}
      <Player label="Son kaydım" source={url} playing={playing}
        onError={() => setError("Bu tarayıcı kaydı oynatamadı.")} />
      <button className="voice-action" onClick={() => { setClip(null); setError(""); }}>
        <Trash2 /> Kaydı sil
      </button>
    </div>
  );

  const panel = (
    <div className="voice-panel">
      <div className="voice-box">
        <label className="check-option">
          <input type="checkbox" disabled={busy || !supported} checked={armed || recording}
            onChange={e => { setArmed(e.target.checked); setError(""); }} />
          {recording ? "Ses kaydediliyor" : "Sonraki takipte sesimi kaydet"}
        </label>
        <small>
          {supported
            ? "Ses yalnızca bu sekmede kalır. Sayfayı yenileyince veya kapatınca silinir. Yeni kayıt öncekinin yerini alır."
            : "Bu tarayıcı ses kaydını desteklemiyor."}
        </small>
        {error && <small role="alert">{error}</small>}
      </div>
      {playback}
      {busy ? <small>Dinlemek için takibi durdurun.</small> :
        <Example key={surah} surah={surah} ayah={ayah} playing={playing} />}
    </div>
  );
  return { panel, playback, summaryPlayback: current && playback,
    onStream, stopRecording, armed, recording, hasRecording: !!clip, error };
}
