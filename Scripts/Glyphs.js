// Cipher Coff — page icons drawn like the Luft app icons (128 grid)
(() => {
    // -1- Icon Parts

    const P = "fill:var(--icon-fill-primary);stroke:var(--icon-stroke)";
    const S = "fill:var(--icon-fill-secondary);stroke:var(--icon-stroke)";
    const A = "fill:none;stroke:var(--icon-accent)";
    const path = (d, style) => `<path d="${d}" style="${style}"/>`;
    const box = (x, y, w, h, style) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" style="${style}"/>`;
    const dot = (x, y, r, style) => `<circle cx="${x}" cy="${y}" r="${r}" style="${style}"/>`;

    // -2- Icon Definitions

    const ICONS = {
        globe: dot(64, 64, 46, P) + path("M18 64h92M64 18q-44 46 0 92q44-46 0-92", A),
        mail: box(16, 30, 96, 70, P) + path("M20 38 64 72l44-34", A),
        code: box(16, 24, 96, 80, P) + path("M48 48 32 64l16 16M80 48l16 16-16 16", A),
        copy: box(24, 22, 60, 72, S) + box(44, 40, 60, 72, P) + path("M58 66h32M58 86h22", A),
        check: dot(64, 64, 46, P) + path("m42 66 15 15 30-32", A),
        chat: path("M18 34a14 14 0 0 1 14-14h64a14 14 0 0 1 14 14v40a14 14 0 0 1-14 14H58l-28 22V88a14 14 0 0 1-12-14Z", P) + path("M40 46h48M40 64h30", A)
    };

    // -3- Icon Placement

    const PLACES = {
        "#Lang-Toggle svg": "globe",
        ".Contact-Row[href^='mailto'] .CI, .Contact-Row[href^='mailto'] svg": "mail",
        ".Contact-Row[href*='github'] .CI, .Contact-Row[href*='github'] svg": "code",
        ".Ico-Copy": "copy",
        ".Ico-Check": "check",
        ".Chatic": "chat"
    };
    Object.entries(PLACES).forEach(([selector, name]) => {
        document.querySelectorAll(selector).forEach((icon) => {
            const svg = icon.closest("svg") || icon.querySelector("svg");
            if (!svg || svg.closest(".Topbar")) return; // the header keeps its own icons
            svg.setAttribute("viewBox", "0 0 128 128");
            svg.innerHTML = `<g stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`;
        });
    });
})();
