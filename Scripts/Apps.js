// Cipher Coff — Terminal, Context Menu, Clock
(() => {
    // -1- Shared Helpers

    const byId = (id) => document.getElementById(id);
    const Root = document.documentElement;
    const APPS = ["home", "about", "work", "experience", "contact"];
    const langToggle = () => document.querySelector('[id^="Lang"]');

    // -2- Terminal

    const Term = document.createElement("div");
    Term.className = "Terminal";
    Term.innerHTML = `<div aria-live="polite"></div><label>cipher@coff:~$ <input type="text" autocomplete="off" spellcheck="false" aria-label="Command"></label>`;
    const Log = Term.firstElementChild;
    const Input = Term.querySelector("input");
    const Win = Desktop.app("terminal", Term);
    const history = [];
    let cursor = 0;

    // 2.1 - Print
    // Adds one line of output to the terminal.

    const print = (text) => {
        // One element per line, so long output cascades in
        Log.append(...text.split("\n").map((part, i) => {
            const line = document.createElement("p");
            line.textContent = part;
            line.style.setProperty("--Line-Delay", `${Math.min(i, 12) * 45}ms`);
            return line;
        }));
    };

    // 2.2 - Open Terminal
    // Shows the terminal window and focuses its input.

    const openTerminal = () => {
        Desktop.show(Win);
        Input.focus({ preventScroll: true });
    };

    // 2.3 - Launch
    // Minimizes the terminal, then opens the requested app in front.

    const launch = (run) => {
        Desktop.act(Win, "min");
        run();
    };

    // 2.4 - Fastfetch
    // Prints a system summary of the portfolio and this browser.

    function fastfetch() {
        // The Coff emblem in ASCII: steam, cup, saucer and name
        const logo = [
            "             (",
            "              )",
            "        (    (",
            "         )    )    (",
            "        (    (      )",
            "         )         (",
            "",
            "      _______________",
            "     |_______________|___",
            "     |               |__ \\",
            "     |               |  ) |",
            "      \\             /__/ /",
            "       \\___________/____/",
            "  _____/___________\\_____",
            "  \\_____________________/",
            "",
            " *-----------------------*",
            "        C   O   F   F"
        ];
        const minutes = Math.floor(performance.now() / 60000);
        const info = [
            "cipher@coff", "-----------", "OS: Cipher Coff OS 2026", "Kernel: coff-6.0-cipher",
            `Uptime: ${minutes} min`, "Shell: coffsh", `Resolution: ${innerWidth}x${innerHeight}`,
            `Theme: ${Root.dataset.theme === "gothic" ? "Gothic" : "Dark Academia"}`, `Language: ${Root.lang}`,
            `Projects: ${document.querySelectorAll(".Project").length}`, `Cores: ${navigator.hardwareConcurrency || "?"}`
        ];
        const make = (i) => {
            const row = document.createElement("span");
            row.style.setProperty("--Line-Delay", `${i * 45}ms`);
            return row;
        };
        const output = document.createElement("pre");
        output.className = "Fastfetch";
        output.dir = "ltr";
        // Side by side when there is room, emblem above the details on narrow windows
        const wide = Term.clientWidth >= 520;
        const top = wide ? Math.floor((logo.length - info.length) / 2) : logo.length + 1;
        const rows = Array.from({ length: Math.max(logo.length, top + info.length) }, (_, i) => {
            const row = make(i);
            const art = logo[i] || "";
            row.append(Object.assign(document.createElement("b"), { textContent: wide ? art.padEnd(29) : art }), `${info[i - top] || ""}\n`);
            return row;
        });
        output.append(...rows);
        Log.append(output);
    }

    const COMMANDS = {
        fastfetch,
        help: () => print("help            list commands\nls              list apps and projects\nopen <name>     open an app or project\nfastfetch       system summary\ntheme           switch Dark Academia / Gothic\nlang            switch EN / AR\nwhoami · date · echo <text> · clear · exit"),
        ls: () => print([...APPS, ...[...document.querySelectorAll(".Project-Monogram")].map((el) => `"${el.textContent.trim()}"`)].join("  ")),
        open: (arg) => {
            const name = arg.replace(/"/g, "").toLowerCase();
            if (APPS.includes(name)) return launch(() => Desktop.open(name));
            const card = [...document.querySelectorAll(".Project")].find((el) => el.querySelector(".Project-Monogram")?.textContent.trim().toLowerCase() === name);
            if (card) return launch(() => card.querySelector(".Project-Link").click());
            print(`open: no such app: ${arg || "(none)"}`);
        },
        // Hidden command: absent from help and ls
        coff: (arg) => {
            const name = arg.toLowerCase();
            if (name === "writing") return launch(() => Desktop.open("writing"));
            if (name === "admin") return launch(Admin.open);
            if (name === "matrix") return Matrix.start(Term, Win);
            if (name === "evenh") return launch(Horizon.open);
            if (name === "brew") return launch(Eggs.coffee);
            if (name === "raven") return Eggs.raven();
            if (name === "blackhole") return Wallpaper.blackHole();
            if (name === "bootexp") {
                return location.reload();
            }
            if (name === "widget") return print(Widgets.toggle() ? "widgets: shown" : "widgets: hidden");
            if (name === "404") return window.open("404.html", "_blank", "noopener");
            if (name === "hidden") return print(["coff writing      notes", "coff admin        owner sign-in", "coff matrix       code rain",
                "coff evenh        Event Horizon game", "coff brew         coffee break", "coff raven        call the raven",
                "coff blackhole    bend the background (Esc to stop)", "coff 404          the lost page", "coff bootexp      replay the boot screen", "coff widget       show or hide desktop widgets", "coff hidden       this list"].join("\n"));
            print("coff: nothing brewing");
        },
        theme: () => byId("Theme-Toggle").click(),
        lang: () => langToggle()?.click(),
        whoami: () => print("Cipher Coff — Engineer & Developer"),
        date: () => print(new Date().toString()),
        echo: (arg) => print(arg),
        clear: () => Log.replaceChildren(),
        exit: () => Desktop.act(Win, "close")
    };

    print("Cipher Coff shell. Type 'help'.");
    Input.addEventListener("keydown", (event) => {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            cursor = Math.min(Math.max(cursor + (event.key === "ArrowUp" ? -1 : 1), 0), history.length);
            Input.value = history[cursor] || "";
        }
        if (event.key !== "Enter") return;
        const line = Input.value.trim();
        Input.value = "";
        if (!line) return;
        cursor = history.push(line);
        print(`$ ${line}`);
        const [command, ...rest] = line.split(/\s+/);
        if (Object.hasOwn(COMMANDS, command)) COMMANDS[command](rest.join(" "));
        else print(`command not found: ${command}`);
        Term.scrollTop = Term.scrollHeight;
    });
    Term.addEventListener("click", () => Input.focus({ preventScroll: true }));

    // -3- Context Menu

    const Menu = document.createElement("div");
    Menu.className = "Menu";
    Menu.hidden = true;
    Menu.setAttribute("role", "menu");
    document.body.append(Menu);
    const hide = () => (Menu.hidden = true);

    document.addEventListener("contextmenu", (event) => {
        // Fields, selected text and Shift+click keep the browser menu
        const link = event.target.closest("a[href]");
        if (event.shiftKey || event.target.closest("input, textarea") || (!link && String(getSelection()))) return;
        event.preventDefault();
        const ar = Root.lang === "ar";
        const win = event.target.closest(".Window");
        const items = [
            ...(link ? [
                [ar ? "فتح الرابط" : "Open link", () => link.click()],
                [ar ? "فتح في تبويب جديد" : "Open in new tab", () => window.open(link.href, "_blank", "noopener")],
                [ar ? "نسخ الرابط" : "Copy link", () => navigator.clipboard?.writeText(link.href).catch(() => {})]
            ] : []),
            ...(win ? [
                [ar ? "تصغير" : "Minimize", () => Desktop.act(win, "min")],
                [ar ? "تكبير / استعادة" : "Maximize / Restore", () => Desktop.act(win, "max")],
                [ar ? "إغلاق النافذة" : "Close window", () => Desktop.act(win, "close")]
            ] : []),
            [ar ? "فتح الطرفية" : "Open terminal", openTerminal],
            [ar ? "تبديل المظهر" : "Switch theme", COMMANDS.theme],
            [ar ? "English" : "العربية", COMMANDS.lang],
            [ar ? "إغلاق كل النوافذ" : "Close all windows", Desktop.closeAll]
        ];
        Menu.replaceChildren(...items.map(([label, run]) => {
            const button = document.createElement("button");
            button.type = "button";
            button.setAttribute("role", "menuitem");
            button.textContent = label;
            button.addEventListener("click", () => { hide(); run(); });
            return button;
        }));
        Menu.hidden = false;
        Menu.style.left = `${Math.min(event.clientX, innerWidth - Menu.offsetWidth - 8)}px`;
        Menu.style.top = `${Math.min(event.clientY, innerHeight - Menu.offsetHeight - 8)}px`;
        Menu.firstElementChild.focus();
    });
    document.addEventListener("pointerdown", (event) => { if (!Menu.contains(event.target)) hide(); });
    window.addEventListener("blur", hide);
    window.addEventListener("resize", hide);
    Menu.addEventListener("keydown", (event) => {
        if (event.key === "Escape") return hide();
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (!step) return;
        event.preventDefault();
        const list = [...Menu.children];
        list[(list.indexOf(document.activeElement) + step + list.length) % list.length].focus();
    });

    // -4- Menu Bar Clock

    const Clock = document.createElement("time");
    Clock.className = "Clock";
    byId("Theme-Toggle").before(Clock);

    // 4.1 - Update Clock
    // Writes the current time and date in the active language.

    const tick = () => {
        const now = new Date();
        const locale = Root.lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
        const time = document.createElement("b");
        const date = document.createElement("span");
        time.textContent = now.toLocaleTimeString(Root.lang === "ar" ? locale : "en-US", { hour: "numeric", minute: "2-digit", hour12: true });
        date.textContent = now.toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });
        Clock.replaceChildren(time, date);
    };
    tick();
    setInterval(tick, 5000);
    new MutationObserver(tick).observe(Root, { attributeFilter: ["lang"] });
})();
