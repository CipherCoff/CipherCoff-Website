// Cipher Coff — Offline Support
const CACHE = "cipher-coff-v1";
const FILES = [
    "CipherCoff.html",
    "404.html",
    "Images/Coff.png",
    "Images/Me.png",
    "Scripts/Admin.js",
    "Scripts/Apps.js",
    "Scripts/Boot.js",
    "Scripts/Confirm.js",
    "Scripts/DatePicker.js",
    "Scripts/Decor.js",
    "Scripts/Desktop.js",
    "Scripts/Eggs.js",
    "Scripts/Embed.js",
    "Scripts/Experience.js",
    "Scripts/Firebase-Config.js",
    "Scripts/Glyphs.js",
    "Scripts/Guard.js",
    "Scripts/Horizon-Physics.js",
    "Scripts/Horizon.js",
    "Scripts/Icons.js",
    "Scripts/Language.js",
    "Scripts/Matrix.js",
    "Scripts/Notifications.js",
    "Scripts/Palette.js",
    "Scripts/Projects.js",
    "Scripts/Reveal.js",
    "Scripts/Script.js",
    "Scripts/Store.js",
    "Scripts/Wallpaper.js",
    "Scripts/Widgets.js",
    "Styles/Coff.css",
    "Styles/Desktop.css",
    "Styles/Embed.css",
    "Styles/Styles.css",
    "Work/Projects/Calculator/Calculator.html",
    "Work/Projects/Crow - Compiler/Crow Compiler.html",
    "Work/Projects/Crow - Compiler/Script/Script.js",
    "Work/Projects/Crow - Compiler/Style/Style.css",
    "Work/Projects/Obsidian - Chess/Obsidian.html",
    "Work/Projects/Obsidian - Chess/Scripts/engine.js",
    "Work/Projects/Obsidian - Chess/Scripts/pieces.js",
    "Work/Projects/Obsidian - Chess/Scripts/script.js",
    "Work/Projects/Obsidian - Chess/Styles/styles.css",
    "Work/Projects/StudyDeck/Scripts/Board.js",
    "Work/Projects/StudyDeck/Scripts/Language.json",
    "Work/Projects/StudyDeck/Scripts/Script.js",
    "Work/Projects/StudyDeck/StudyDeck.html",
    "Work/Projects/StudyDeck/Styles/Style.css"
];
const CDN = ["fonts.googleapis.com", "fonts.gstatic.com", "cdn.jsdelivr.net", "www.gstatic.com"];

// Install: saves every local file, then the stylesheets the page links from CDNs
async function install() {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES.map(encodeURI));
    const html = await (await cache.match("CipherCoff.html")).text();
    const sheets = [...html.matchAll(/href="(https:[^"]+(?:css2|\.css)[^"]*)"/g)].map((match) => match[1]);
    await Promise.allSettled(sheets.map(async (url) => cache.put(url, await fetch(url, { mode: "no-cors" }))));
}

// Network first, so visitors online never see stale files
async function respond(request) {
    const cache = await caches.open(CACHE);
    const local = new URL(request.url).origin === location.origin;
    try {
        const response = await fetch(request);
        if (response.ok || response.type === "opaque") cache.put(request, response.clone());
        return response;
    } catch (error) {
        const saved = await cache.match(request, { ignoreSearch: local })
            || (request.mode === "navigate" && await cache.match("CipherCoff.html"));
        if (saved) return saved;
        throw error;
    }
}

self.addEventListener("install", (event) => event.waitUntil(install().then(() => self.skipWaiting())));
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
    const url = new URL(event.request.url);
    if (event.request.method !== "GET" || (url.origin !== location.origin && !CDN.includes(url.hostname))) return;
    event.respondWith(respond(event.request));
});
