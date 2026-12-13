import { readdirSync, writeFileSync } from "node:fs";
let urls = readdirSync("dist", { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map(
    (f) =>
      "/" +
      f.parentPath.replaceAll("\\", "/").replace(/^dist\/?/, "") +
      (f.parentPath === "dist" ? "" : "/") +
      f.name,
  );
writeFileSync(
  "dist/sw.js",
  `
const name="archiform-${Date.now()}"
self.addEventListener("install",e=>e.waitUntil(caches.open(name).then(c=>c.addAll(${JSON.stringify(urls)})).then(()=>self.skipWaiting())))
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('archiform-')&&k!==name).map(k=>caches.delete(k)))).then(()=>self.clients.claim())))
self.addEventListener("fetch",e=>{let u=new URL(e.request.url);if(u.origin===location.origin)e.respondWith(caches.open(name).then(c=>c.match(u.pathname==='/'?'/index.html':u.pathname)).then(r=>r||fetch(e.request)))})
`,
);
