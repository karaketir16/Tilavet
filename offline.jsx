import React, { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import "./offline.css";

const workers = import.meta.env.PROD && navigator.serviceWorker;
const registration = workers && workers.register(import.meta.env.BASE_URL + "sw.js")
  .catch(() => workers.getRegistration(import.meta.env.BASE_URL))
  .catch(() => null);

let prompt;
let installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
const changes = new EventTarget();
window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  prompt = event;
  changes.dispatchEvent(new Event("change"));
});
window.addEventListener("appinstalled", () => {
  installed = true;
  prompt = null;
  changes.dispatchEvent(new Event("change"));
});

// Keep downloads alive when the tools dialog closes.
let state = { progress: "Dosyalar denetleniyor…" };
function update(next) {
  state = next;
  changes.dispatchEvent(new Event("change"));
}
let busy = false;
async function run(task) {
  if (busy) return;
  busy = true;
  update({ ...state, error: null, progress: "Dosyalar denetleniyor…" });
  let port;
  let timer;
  try {
    const setup = await registration;
    if (!setup) {
      update({ unsupported: true });
      return;
    }
    const response = await new Promise((resolve, reject) => {
      timer = setTimeout(reject, task === "status" ? 20000 : 300000);
      workers.ready.then(reg => {
        if (!busy) return;
        const { port1, port2 } = new MessageChannel();
        port = port1;
        port1.onmessage = ({ data }) => {
          if (data.progress) update({ ...state, progress: data.progress });
          else resolve(data);
        };
        reg.active.postMessage(task, [port2]);
      }).catch(reject);
    });
    if (response.error) throw Error(response.error);
    update(response);
  } catch (error) {
    update({ error: error?.message === "space"
      ? "Yeterli alan yok. Cihazınızda yer açıp tekrar deneyin."
      : "Dosyalara ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin." });
  } finally {
    clearTimeout(timer);
    port?.close();
    busy = false;
  }
}

export function OfflinePanel() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const refresh = () => redraw(n => n + 1);
    changes.addEventListener("change", refresh);
    run("status");
    return () => changes.removeEventListener("change", refresh);
  }, []);
  const { reading, tracking, progress, unsupported, error } = state;
  return (
    <div className="offline-panel">
      <p role="status">
        {unsupported ? "Bu tarayıcıda çevrimdışı dosyalar hazırlanamadı."
          : progress || error || (tracking ? "Okuma ve mikrofonla takip çevrimdışı kullanıma hazır."
            : reading ? "Üç yazım ve yazı tipleri çevrimdışı okumaya hazır."
            : "İnternetsiz okumak için üç yazımı ve yazı tiplerini bu cihaza indirin.")}
      </p>
      {!unsupported && !tracking && <>
        {!reading && <button type="button" disabled={!!progress} onClick={() => run("read")}>
          <Download /> Okumayı hazırla
        </button>}
        <button type="button" disabled={!!progress} onClick={() => run("follow")}>
          <Download /> Takibi hazırla
        </button>
        <p>Takip paketine okuma da dahil. Model ve motor için yaklaşık 57 MB depolama gerekir.
          İndirme sırasında mikrofon açılmaz.</p>
      </>}
      {installed ? <p>Tilavet bu cihaza kuruldu.</p>
        : prompt ? <button type="button" onClick={() => {
          prompt.prompt();
          prompt = null;
          changes.dispatchEvent(new Event("change"));
        }}><Smartphone /> Tilavet’i yükle</button>
        : <p>Kurulum için tarayıcı menüsünden veya iPhone’da Safari’nin Paylaş menüsünden
          “Ana Ekrana Ekle”yi seçin.</p>}
    </div>
  );
}
