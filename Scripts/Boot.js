// Cipher Coff — Boot Log shown while the page loads
(() => {
    const Log = document.getElementById("Boot-Log");
    const LINES = [
        "Cipher Coff OS 2026 (tty1)",
        "",
        "[    0.000000] Booting kernel: coff-6.0-cipher",
        "[    0.004211] Command line: root=/dev/portfolio ro quiet coffee=always",
        "[    0.018377] Memory: ideas available, sleep limited",
        "[    0.042906] CPU0: analytical core online",
        "[    0.071530] CPU1: design core online",
        "[  OK  ] Mounted /home/cipher",
        "[  OK  ] Loaded theme engine (light, dark)",
        "[  OK  ] Loaded language tables (en, ar)",
        "[  OK  ] Started window manager",
        "[  OK  ] Started terminal service",
        "         Compiling Study Deck ...",
        "         Compiling Crow Compiler ...",
        "         Compiling Obsidian ...",
        "[  OK  ] Reached target Projects",
        "[  OK  ] Brewed coffee.service",
        "[  OK  ] Started desktop session",
        "",
        "cipher@coff:~$ startx"
    ];
    const add = (text) => {
        const line = document.createElement("span");
        const ok = text.startsWith("[  OK  ]");
        if (ok) {
            const tag = document.createElement("b");
            tag.textContent = "[  OK  ]";
            line.append(tag, text.slice(8));
        } else line.textContent = text || " ";
        Log.append(line);
    };

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return LINES.forEach(add);
    let index = 0;
    const next = () => {
        add(LINES[index++]);
        if (index < LINES.length) setTimeout(next, 60 + Math.random() * 110);
    };
    next();
})();
