// The microphone belongs to the tracking engine. Never stop its tracks here.
export function startRecording(stream) {
  const recorder = new MediaRecorder(stream, { audioBitsPerSecond: 64000 });
  const chunks = [];
  let timer;
  const done = new Promise((resolve) => {
    const finish = (blob) => {
      clearTimeout(timer);
      recorder.onstop = recorder.ondataavailable = recorder.onerror = null;
      chunks.length = 0;
      resolve(blob);
    };
    recorder.ondataavailable = ({ data }) => {
      if (data.size) chunks.push(data);
    };
    recorder.onstop = () => finish(chunks.length
      ? new Blob(chunks, { type: chunks[0].type || recorder.mimeType })
      : null);
    recorder.onerror = () => finish(null);
  });
  recorder.start(1000);
  return {
    done,
    stop() {
      // An inactive recorder can still have a queued final data event.
      // Don't leave the microphone open if a browser loses that event.
      if (recorder.onstop && !timer) {
        timer = setTimeout(() => recorder.onerror?.(), 3000);
        if (recorder.state !== "inactive") recorder.stop();
      }
      return done;
    },
  };
}

// Aaqib Azeez's murattal recordings, Wikimedia Commons (CC0).
// Al-Baqara has five recordings. All other surahs have one each.
export function sampleSource(paths, surah, ayah) {
  const ends = [101, 150, 202, 237, 286];
  const part = ends.findIndex(end => ayah <= end);
  const path = paths[surah === 1 ? 0 : surah === 2 ? 1 + part : surah + 3];
  const title = path.split("/")[path.startsWith("transcoded/") ? 3 : 2];
  return {
    source: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(title),
    url: "https://upload.wikimedia.org/wikipedia/commons/" +
      path.split("/").map(encodeURIComponent).join("/"),
    range: surah === 2 ? `${(ends[part - 1] ?? 0) + 1}–${ends[part]}. ayetler` : "Tam sure",
  };
}
