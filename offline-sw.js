// offline-build.js prepends the exact files and model checksums for this release.
const prefix = "tilavet:" + self.registration.scope + ":";
const current = prefix + plan.version;
const url = name => new URL(name, self.registration.scope).href;
const files = new Set([...plan.shell, ...plan.read, ...plan.follow].map(url));
const home = url("index.html");
const oldVersions = async () => (await caches.keys()).filter(key => key.startsWith(prefix) && key !== current);

async function save(cache, files) {
  for (const file of files) {
    const key = url(file);
    if (await cache.match(key, { ignoreVary: true })) continue;
    // Reuse content-addressed files such as the 15 MB runtime between releases.
    const hashed = file.startsWith("assets/");
    const previous = hashed && await caches.match(key, { ignoreVary: true });
    if (previous) await cache.put(key, previous);
    else await cache.add(new Request(key, { cache: hashed ? "default" : "reload" }));
  }
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(current);
    await save(cache, plan.shell);
    // Carry opted-in downloads forward. Keep the old version working until this
    // one is complete and all tabs using the old script have closed.
    for (const key of await oldVersions()) {
      const old = await caches.open(key);
      if (await old.match(url(".follow"))) await prepare(cache, true);
      else if (await old.match(url(".read"))) await prepare(cache, false);
    }
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await oldVersions()) await caches.delete(key);
    await self.clients.claim();
  })());
});

// Never mix a previous release's HTML with the active worker's scripts and styles.
async function navigate(request) {
  const shell = () => caches.match(home, { cacheName: current, ignoreVary: true }).catch(() => undefined);
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const hit = await shell();
    if (hit?.ok) return hit;
    throw error;
  }
  if (response.status < 500 || response.status >= 600) return response;
  const hit = await shell();
  return hit?.ok ? hit : response;
}

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET" || request.headers.has("range")) return;
  const path = request.url.split("?")[0];
  if (request.mode === "navigate" && (path === url("./") || path === home)) {
    event.respondWith(navigate(request));
  } else if (files.has(request.url)) {
    event.respondWith((async () => {
      const cache = await caches.open(current);
      // Vite responds with Vary: Origin. Module fetches carry an Origin
      // header while service worker prefetches of the same static file don't.
      const hit = await cache.match(request, { ignoreVary: true });
      if (hit) return hit;
      const response = await fetch(request);
      if (response.ok) event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
      return response;
    })());
  }
});

// Mirror Tilawa's Cache API convention and integrity checks without starting
// an inference session or requesting microphone permission.
async function prepare(cache, follow, report = () => {}) {
  report("Metinler ve yazı tipleri hazırlanıyor…");
  await save(cache, [...plan.shell, ...plan.read]);
  await cache.put(url(".read"), new Response("1"));
  if (!follow) return;
  report("Takip motoru hazırlanıyor…");
  await save(cache, plan.follow);
  const storage = await caches.open("tilawa-models-v6");
  for (const [index, model] of plan.models.entries()) {
    report(index === 0 ? "Ses modeli hazırlanıyor…" : "Doğrulama modeli hazırlanıyor…");
    if (await storage.match(model.key)) continue;
    const response = await fetch(model.url, { credentials: "omit" });
    if (!response.ok) throw Error("model");
    const bytes = await response.arrayBuffer();
    if (bytes.byteLength !== model.bytes) throw Error("length");
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    const hash = Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, "0")).join("");
    if (hash !== model.sha256) throw Error("integrity");
    await storage.put(model.key, new Response(bytes, { headers: { "Content-Length": String(model.bytes) } }));
  }
  await cache.put(url(".follow"), new Response("1"));
}

async function status(cache) {
  const keys = new Set((await cache.keys()).map(r => r.url));
  const has = files => files.every(file => keys.has(url(file)));
  const reading = has([...plan.shell, ...plan.read]);
  const storage = await caches.open("tilawa-models-v6");
  const models = new Set((await storage.keys()).map(r => r.url));
  const tracking = reading && has(plan.follow) && plan.models.every(m => models.has(m.key));
  return { reading, tracking };
}

self.addEventListener("message", event => {
  const port = event.ports[0];
  if (!port || !event.source?.url.startsWith(self.registration.scope)) return;
  const task = event.data;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(current);
      if (task === "read" || task === "follow") {
        await prepare(cache, task === "follow", progress => port.postMessage({ progress }));
      }
      port.postMessage(await status(cache));
    } catch (error) {
      port.postMessage({ error: error.name === "QuotaExceededError" ? "space" : "network" });
    }
  })());
});
