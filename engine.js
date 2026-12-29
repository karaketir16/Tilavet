import runtimeModule from "onnxruntime-web/ort-wasm-simd-threaded.mjs?url";
import runtimeBinary from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";
import { followRecitation, passage, summarize } from "./tracking";

// Adapted from Tilawa's prepareMicrophone (MIT). Keep both requests inside the
// user gesture on Safari while loading the much larger SDK only after consent.
function prepareMicrophone() {
  if (!globalThis.isSecureContext) throw new Error("HTTPS", { cause: "insecure" });
  const devices = navigator.mediaDevices;
  if (!devices?.getUserMedia) throw new Error("Mikrofon desteklenmiyor.");
  const context = new AudioContext();
  void context.resume().catch(() => {});
  const stream = devices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  let released = false;
  return {
    context, stream,
    release() {
      if (released) return;
      released = true;
      stream.then(s => s.getTracks().forEach(track => track.stop()), () => {});
      void context.close().catch(() => {});
    },
  };
}

function microphoneMessage(error) {
  if (error?.cause === "insecure" || error?.reason === "insecure-context") {
    return "Mikrofon için HTTPS veya localhost gerekli.";
  }
  if (error?.reason === "denied" || error?.name === "NotAllowedError") {
    return "Mikrofon izni verilmedi. Tarayıcı ayarlarından izin verin.";
  }
  return "Mikrofon açılamadı. Mikrofon bağlantısını ve tarayıcı ayarlarını kontrol edin.";
}

export async function start({
  signal = new AbortController().signal,
  surah,
  ayah,
  range,
  saving = false,
  onLevel,
  onStream,
  onIdle,
  pronunciation = false,
  onProgress,
  onUpdate,
  onEvent,
  onTracking,
  onError,
}) {
  let prepared;
  let tilawa;
  let mic;
  let unsubscribe;
  let stopping;
  let idleCheck;
  let stage = "microphone";

  const stop = async () => {
    stopping ??= (async () => {
      clearInterval(idleCheck);
      try {
        if (mic) await mic.stop();
        else prepared?.release();
      } finally {
        unsubscribe?.();
        await tilawa?.dispose();
      }
    })();
    return stopping;
  };

  try {
    // Safari needs the audio context to be opened during the button gesture.
    prepared = prepareMicrophone();
    onProgress?.("Mikrofon izni bekleniyor…");
    signal.throwIfAborted();
    const cancelled = new Promise((_, reject) => {
      signal.addEventListener("abort", () => {
        prepared.release();
        reject(signal.reason);
      }, { once: true });
    });
    const stream = await Promise.race([prepared.stream, cancelled]);
    signal.throwIfAborted();

    stage = "model";
    onProgress?.("Tilavet modeli yükleniyor…");
    const [{ createTilawa }, { default: reference }] = await Promise.all([
      import("@tilawa/core/web"), import("@tilawa/core/assets/ref-v6-45.json"),
    ]);
    signal.throwIfAborted();
    tilawa = await createTilawa({
      signal,
      reference,
      telemetry: false,
      wasmPaths: {
        mjs: new URL(runtimeModule, location.href).href,
        wasm: new URL(runtimeBinary, location.href).href,
      },
      onProgress: ({ stage, fraction }) => {
        onProgress?.(stage === "warmup" ? "Ses motoru hazırlanıyor…" :
          `Tilavet dosyaları yükleniyor (%${Math.round(fraction * 100)})…`);
      },
    });

    signal.throwIfAborted();
    stage = "passage";
    const session = tilawa.startMemorization(passage(reference, surah, ayah, range?.toAyah), {
      pronunciation,
    });
    unsubscribe = session.subscribe(followRecitation(reference, surah, (tracking, event) => {
      onEvent?.(event);
      onTracking?.(tracking, event);
      if (onUpdate && tracking.current) {
        onUpdate({ ...tracking.current, mistakes: summarize(tracking, true).mistakes });
      }
    }, range));

    stage = "microphone";
    let lastSound = performance.now();
    let lastLevel = 0;
    mic = await tilawa.listen(session, {
      prepared,
      vad: saving,
      onLevel(db) {
        const now = performance.now();
        if (db > -48) lastSound = now;
        if (now - lastLevel >= 100) {
          onLevel?.(Math.max(0, Math.min(1, (db + 60) / 50)));
          lastLevel = now;
        }
      },
      onError: () => onError?.("Mikrofon sesi işlenemedi."),
    });
    signal.throwIfAborted();
    if (saving && onIdle) idleCheck = setInterval(() => {
      if (performance.now() - lastSound >= 180000) onIdle();
    }, 5000);
    onStream?.(stream);
    onProgress?.("Dinleniyor…");
    return {
      stop: async () => {
        try {
          await stop();
        } catch (error) {
          onError?.("Tilavet oturumu kapatılırken bir hata oluştu.");
          throw error;
        }
      },
    };
  } catch (error) {
    await stop().catch(() => {});
    if (signal.aborted) throw new Error("Takip iptal edildi.");
    const messages = {
      model:
        "Tilavet modeli yüklenemedi. İnternet bağlantısını ve tarayıcı desteğini kontrol edin.",
      passage: "Seçilen sure ve ayet ile takip başlatılamadı.",
    };
    const message = messages[stage] ?? microphoneMessage(error);
    onError?.(message);
    throw new Error(message, { cause: error });
  }
}
