/* Keep recently visited spreads available offline, while preferring the deployed edition. */
const VERSION = "mikkauo-quarterly-v1";
const scope = new URL(self.registration.scope);
const home = new URL("./", scope);
const shell = [
  "./",
  "./index.html",
  "./home.css",
  "./home.js",
  "./menu.js",
  "./assets/css/fonts.css",
  "./assets/css/tokens.css",
  "./assets/css/base.css",
  "./assets/css/edition.css",
  "./assets/css/reader.css",
  "./assets/js/edition.js",
  "./assets/js/copy.js",
  "./assets/js/reader.js",
  "./assets/js/cover-air.js",
  "./assets/js/commissions.js",
  "./assets/js/sound.js",
  "./assets/fish.svg",
  "./404.html",
];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => Promise.allSettled(shell.map((path) => cache.add(new URL(path, scope))))),
  );
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith("mikkauo-quarterly-") && key !== VERSION)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (
    request.method !== "GET" ||
    url.origin !== scope.origin ||
    !url.pathname.startsWith(scope.pathname) ||
    request.headers.has("range")
  )
    return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      try {
        const response = await fetch(request);
        if (response.ok && !url.pathname.endsWith(".pdf")) {
          event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
        }
        return response;
      } catch {
        const saved = await cache.match(request, { ignoreSearch: true });
        if (saved) return saved;
        if (request.mode === "navigate") {
          if (url.pathname === home.pathname)
            return (await cache.match(new URL("./index.html", scope))) || Response.error();
          return new Response(
            '<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>三日鱼の屋 · 离线</title><main><h1>这页尚未留在本机</h1><p>恢复网络后可以再打开这页。</p><a href="' +
              home.pathname +
              '">回到三日鱼の屋</a></main></html>',
            { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
          );
        }
        return Response.error();
      }
    })(),
  );
});
