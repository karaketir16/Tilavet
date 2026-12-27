import runtimeModule from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import runtimeBinary from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import { createTilawa, prepareMicrophone } from "@tilawa/core/web";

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
  signal,
  surah,
  ayah,
  onProgress,
  onUpdate,
  onError,
}) {
  let prepared;
  let tilawa;
  let mic;
  let unsubscribe;
  let stopping;
  let position;
  const confirmed = new Set();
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
    signal.addEventListener("abort", () => prepared.release(), { once: true });
    await prepared.stream;
    signal.throwIfAborted();

    stage = "model";
    onProgress?.("Tilavet modeli yükleniyor…");
    tilawa = await createTilawa({
      signal,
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
    const session = tilawa.startMemorization({
      from: { surah, ayah },
      to: { surah: 114, ayah: 6 },
    });
    unsubscribe = session.subscribe((event) => {
      if (event.type === "position" && event.observed[0]) {
        position = event.observed[0].word;
      } else if (event.type === "checker" && event.state === "confirmed") {
        confirmed.add(event.id);
      } else {
        return;
      }
      if (position) onUpdate?.({ ...position, mistakes: confirmed.size });
    });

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
