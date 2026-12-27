import runtimeModule from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import runtimeBinary from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import { createTilawa, prepareMicrophone } from "@tilawa/core/web";
import { followRecitation, passage, summarize } from "./tracking";

function microphoneMessage(error) {
  if (error?.reason === "insecure-context") {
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
  let stage = "microphone";

  const stop = async () => {
    stopping ??= (async () => {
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
    await Promise.race([prepared.stream, cancelled]);
    signal.throwIfAborted();

    stage = "model";
    onProgress?.("Tilavet modeli yükleniyor…");
    const { default: reference } = await import("@tilawa/core/assets/ref-v6-45.json");
    signal.throwIfAborted();
    tilawa = await createTilawa({
      signal,
      reference,
      telemetry: false,
      wasmPaths: {
        mjs: new URL(runtimeModule, location.href).href,
        wasm: new URL(runtimeBinary, location.href).href,
      },
      onProgress: ({ fraction }) => {
        onProgress?.(
          `Tilavet dosyaları yükleniyor (%${Math.round(fraction * 100)})…`,
        );
      },
    });

    signal.throwIfAborted();
    stage = "passage";
    const session = tilawa.startMemorization(passage(reference, surah, ayah), {
      pronunciation,
    });
    unsubscribe = session.subscribe(followRecitation(reference, surah, (tracking, event) => {
      onEvent?.(event);
      onTracking?.(tracking, event);
      if (onUpdate && tracking.current) {
        onUpdate({ ...tracking.current, mistakes: summarize(tracking, true).mistakes });
      }
    }));

    stage = "microphone";
    mic = await tilawa.listen(session, {
      prepared,
      onError: () => onError?.("Mikrofon sesi işlenemedi."),
    });
    signal.throwIfAborted();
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
