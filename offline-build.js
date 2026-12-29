import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

// Use the installed SDK's registry so new model versions invalidate the offline pack.
function models() {
  const sdk = dirname(createRequire(import.meta.url).resolve("@tilawa/core/package.json"));
  const registry = JSON.parse(readFileSync(join(sdk, "dist/models-v6.json")));
  return [registry.tiers.find(t => t.tier === "lite"), registry.verifier].map(spec => {
    const { id, version, bytes, sha256, base } = spec;
    const file = spec.file ?? spec.manifest.file;
    return {
      url: "https://tilawa.dev/v6/" + base + file,
      key: "https://tilawa.models/" + id + "@" + version + "/" + file,
      bytes, sha256,
    };
  });
}

export function offlinePlugin() {
  return {
    name: "tilavet-offline",
    apply: "build",
    writeBundle({ dir }, bundle) {
      const shell = new Set(["index.html", "manifest.webmanifest", "tilavet-192.png", "tilavet-512.png"]);
      function initial(chunk) {
        if (!chunk || shell.has(chunk.fileName)) return;
        shell.add(chunk.fileName);
        for (const name of chunk.imports) initial(bundle[name]);
      }
      for (const asset of Object.values(bundle)) {
        if (asset.isEntry) initial(asset);
        if (asset.fileName.endsWith(".css")) shell.add(asset.fileName);
      }
      const read = ["quran.json", "turkiye.json", "tanzil-simple-plain.txt", "notices.txt", "mythpwr-LICENSE.txt"];
      for (const name of ["recitation.json", "recitation-fatiha.mp3"]) {
        if (existsSync(join(dir, name))) read.push(name);
      }
      const follow = [];
      for (const name of Object.keys(bundle).sort()) {
        if (shell.has(name)) continue;
        if (/\.(m?js|wasm)$/.test(name)) follow.push(name);
        else if (/\.(woff2?|png|svg|json)$/.test(name)) read.push(name);
      }
      const plan = { shell: [...shell], read, follow, models: models() };
      const worker = readFileSync(new URL("./offline-sw.js", import.meta.url), "utf8");
      const hash = createHash("sha256").update(worker).update(JSON.stringify(plan));
      for (const name of [...shell, ...read, ...follow]) hash.update(readFileSync(join(dir, name)));
      plan.version = hash.digest("hex").slice(0, 16);
      writeFileSync(join(dir, "sw.js"), "const plan = " + JSON.stringify(plan) + "\n" + worker);
    },
  };
}
