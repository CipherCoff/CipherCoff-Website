// Cipher Coff — Command Palette and Keyboard Shortcuts
(() => {
    // -1- Constants

    const Root = document.documentElement;
    const click = (selector) => document.querySelector(selector)?.click();
    const openTerminal = () => {
        Desktop.open("terminal");
        document.querySelector(".Terminal input")?.focus({ preventScroll: true });
    };
    const command = (text) => {
        openTerminal();
        const Input = document.querySelector(".Terminal input");
        Input.value = text;
        Input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    };
    const GROUPS = {
        app: ["Application", "تطبيق"], project: ["Project", "مشروع"], page: ["Page", "صفحة"],
        setting: ["Setting", "إعداد"], action: ["Action", "إجراء"]
    };
    // group, English, Arabic, run
    const ENTRIES = [
        ["app", "Terminal", "الطرفية", openTerminal],
        ["app", "Event Horizon", "أفق الحدث", () => Horizon.open()],
        ...[["home", "Home", "الرئيسية"], ["about", "About", "نبذة"], ["work", "Work", "الأعمال"], ["experience", "Experience", "الخبرة"], ["contact", "Contact", "تواصل"]]
            .map(([name, en, ar]) => ["page", en, ar, () => Desktop.open(name)]),
        ["setting", "Switch theme", "تغيير المظهر", () => click("#Theme-Toggle")],
        ["setting", "Switch language", "تغيير اللغة", () => click("#Lang-Toggle")],
        ["setting", "Pause or play wallpaper", "إيقاف أو تشغيل الخلفية", () => Wallpaper.toggle()],
        ["action", "Copy email", "نسخ البريد", () => click("[data-copy]")],
        ["action", "Website changes", "تغييرات الموقع", () => click(".Notice-Toggle")],
        ["action", "Close all windows", "إغلاق كل النوافذ", () => Desktop.closeAll()],
        ["action", "fastfetch", "معلومات النظام", () => command("fastfetch")]
    ];

    // -2- Elements

    const Box = document.createElement("dialog");
    Box.className = "Palette";
    Box.innerHTML = `<input type="text" role="combobox" aria-expanded="true" aria-controls="Palette-List" autocomplete="off" spellcheck="false">
        <ul id="Palette-List" role="listbox"></ul>`;
    const Input = Box.querySelector("input");
    const List = Box.querySelector("ul");
    document.body.append(Box);
    let shown = [];
    let active = 0;

    // -3- Functions

    const clean = (text) => text.toLowerCase().replace(/\s+/g, "");

    // Projects are read on each search, so cards from the admin panel appear too
    const projects = () => [...document.querySelectorAll(".Project")].map((card) => {
        const title = card.querySelector(".Project-Monogram").textContent.trim();
        return ["project", title, title, () => card.querySelector(".Project-Link").click()];
    });

    function highlight(index) {
        active = (index + shown.length) % shown.length || 0;
        [...List.children].forEach((row, i) => row.setAttribute("aria-selected", i === active));
        const row = List.children[active];
        Input.setAttribute("aria-activedescendant", row?.id || "");
        row?.scrollIntoView({ block: "nearest" });
    }

    function run(entry) {
        if (!entry) return;
        Box.close();
        // Runs after the dialog has handed focus back, so the new target keeps it
        setTimeout(entry[3]);
    }

    function render() {
        const ar = Root.lang === "ar" ? 1 : 0;
        const query = clean(Input.value);
        shown = [...ENTRIES, ...projects()].filter(([group, en, arabic]) => clean(`${en} ${arabic} ${GROUPS[group].join(" ")}`).includes(query));
        // Names that start with the query come first
        shown.sort((a, b) => clean(b[1 + ar]).startsWith(query) - clean(a[1 + ar]).startsWith(query));
        List.replaceChildren(...shown.map((entry, i) => {
            const row = document.createElement("li");
            row.id = `Palette-Item-${i}`;
            row.setAttribute("role", "option");
            row.append(
                Object.assign(document.createElement("span"), { textContent: entry[1 + ar] }),
                Object.assign(document.createElement("small"), { textContent: GROUPS[entry[0]][ar] })
            );
            row.addEventListener("click", () => run(entry));
            row.addEventListener("pointermove", () => highlight(i));
            return row;
        }));
        if (!shown.length) List.append(Object.assign(document.createElement("li"), { className: "Palette-Empty", textContent: ar ? "لا نتائج" : "No results" }));
        highlight(0);
    }

    function open() {
        Input.value = "";
        Input.placeholder = Root.lang === "ar" ? "ابحث أو نفّذ أمرًا…" : "Search or run a command…";
        Input.setAttribute("aria-label", Input.placeholder);
        Box.showModal();
        render();
    }

    // -4- Event Listeners

    Input.addEventListener("input", render);
    Input.addEventListener("keydown", (event) => {
        const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
        if (step) highlight(active + step);
        else if (event.key === "Enter") run(shown[active]);
        else return;
        event.preventDefault();
    });
    Box.addEventListener("click", (event) => event.target === Box && Box.close());

    // event.code keeps the shortcuts working on an Arabic keyboard layout
    document.addEventListener("keydown", (event) => {
        if (!event.ctrlKey || event.metaKey || event.shiftKey || event.repeat) return;
        if (event.altKey && event.code === "KeyT") {
            event.preventDefault();
            Box.close();
            openTerminal();
        } else if (!event.altKey && (event.code === "KeyK" || event.code === "Space")) {
            event.preventDefault();
            Box.open ? Box.close() : open();
        }
    });
})();
