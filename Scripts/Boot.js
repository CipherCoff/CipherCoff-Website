// Cipher Coff — Boot Log shown while the page loads
(() => {
    // -1- Elements and Boot Messages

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
        "[  OK  ] Loaded theme engine (dark academia, gothic)",
        "[  OK  ] Loaded language tables (en, ar)",
        "[  OK  ] Started window manager",
        "[  OK  ] Started terminal service",
        "         Compiling Study Deck ...",
        "         Compiling Crow Compiler ...",
        "         Compiling Obsidian ...",
        "[  OK  ] Reached target Projects",
        document.documentElement.dataset.theme === "gothic" ? "[  OK  ] Summoned raven.service" : "[  OK  ] Brewed coffee.service",
        "[  OK  ] Started desktop session",
        "",
        "cipher@coff:~$ startx"
    ];

    // -2- Functions

    // 2.1 - Add Line
    // Appends an empty log line and returns its text pieces.

    const ACCENT = /(\[  OK  \]|Cipher Coff OS 2026|coff-6\.0-cipher|Study Deck|Crow Compiler|Obsidian|cipher@coff:~\$)/;
    const addLine = (text) => {
        const line = document.createElement("span");
        // Odd pieces are the matches of ACCENT, they are wrapped in the accent colour
        const parts = (text || " ").split(ACCENT).map((part, i) => {
            const node = document.createTextNode("");
            if (i % 2) {
                const mark = document.createElement("b");
                mark.append(node);
                line.append(mark);
            } else line.append(node);
            return { node, text: part };
        });
        Log.append(line);
        return parts;
    };
    const fill = (parts) => parts.forEach(({ node, text }) => (node.data = text));

    // Script.js waits for this before it lifts the loading screen
    let finish;
    window.BootDone = new Promise((resolve) => (finish = resolve));

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
        LINES.forEach((text) => fill(addLine(text)));
        return finish();
    }

    const LOG_CHARS_PER_MS = 0.45;  // kernel messages stream quickly
    const KEY_MS = 95;              // the typed command is slower and uneven, like a hand
    const HOLD_MS = 350;            // pause on the finished screen
    const PROMPT = "cipher@coff:~$ ";
    const command = LINES[LINES.length - 1].slice(PROMPT.length);
    const output = LINES.slice(0, -1);

    let index = 0;
    let line = null;
    let budget = 0;
    let last = performance.now();

    // 2.2 - Type Command
    // Types the final command key by key, then releases the loader.

    function typeCommand() {
        const prompt = addLine(PROMPT);
        fill(prompt);
        const input = prompt[prompt.length - 1].node;
        let typed = 0;
        const key = () => {
            if (typed === command.length) return setTimeout(finish, HOLD_MS);
            input.data += command[typed++];
            setTimeout(key, KEY_MS + Math.random() * 60);
        };
        setTimeout(key, 220);
    }

    // 2.3 - Stream Log
    // Writes kernel messages at a speed based on elapsed time.

    function stream(now) {
        budget += Math.min(now - last, 64) * LOG_CHARS_PER_MS;
        last = now;
        while (budget >= 1) {
            if (!line) {
                if (index === output.length) return typeCommand();
                line = addLine(output[index++]);
            }
            const part = line.find(({ node, text }) => node.length < text.length);
            if (!part) { line = null; continue; }
            const count = Math.min(Math.floor(budget), part.text.length - part.node.length);
            part.node.data = part.text.slice(0, part.node.length + count);
            budget -= count;
        }
        requestAnimationFrame(stream);
    }
    requestAnimationFrame(stream);
})();
