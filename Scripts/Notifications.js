// Cipher Coff — Notification Center
(() => {
    // -1- Constants and State

    const Root = document.documentElement;
    const WORDS = {
        en: { title: "Website changes", clear: "Clear all", empty: "No new changes." },
        ar: { title: "تغييرات الموقع", clear: "مسح الكل", empty: "لا تغييرات جديدة." }
    };
    // Each visitor keeps their own cleared and seen entries
    const read = (key) => {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            if (Array.isArray(saved)) return new Set(saved);
        } catch {}
        return new Set();
    };
    const write = (key, set) => {
        try { localStorage.setItem(key, JSON.stringify([...set])); } catch {}
    };
    const cleared = read("cipher-cleared");
    const seen = read("cipher-seen");
    let items = [];

    // -2- Elements

    const Button = document.createElement("button");
    Button.type = "button";
    Button.className = "Hdr-Btn Notice-Toggle";
    Button.setAttribute("aria-expanded", "false");
    Button.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8M10 21h4"/></svg><span class="Notice-Badge" hidden></span>`;
    const Badge = Button.lastElementChild;
    document.getElementById("Theme-Toggle").before(Button);

    const Panel = document.createElement("section");
    Panel.className = "Notice-Panel";
    Panel.tabIndex = -1;
    Panel.hidden = true;
    document.body.append(Panel);

    // -3- Rendering

    const element = (tag, content, className = "") => Object.assign(document.createElement(tag), { textContent: content, className });

    // 3.1 - Render
    // Draws the badge and the list in the active language.

    function render() {
        const word = WORDS[Root.lang] || WORDS.en;
        const shown = items.filter((item) => !cleared.has(item.id));
        const unread = shown.filter((item) => !seen.has(item.id)).length;
        Button.title = word.title;
        Button.setAttribute("aria-label", word.title);
        Panel.setAttribute("aria-label", word.title);
        Badge.hidden = !unread;
        Badge.textContent = unread > 9 ? "9+" : unread;

        const head = element("header", "");
        const clear = element("button", word.clear);
        clear.type = "button";
        clear.disabled = !shown.length;
        clear.addEventListener("click", () => {
            shown.forEach((item) => cleared.add(item.id));
            write("cipher-cleared", cleared);
            render();
            Panel.focus();
        });
        head.append(element("h2", word.title), clear);

        const list = element("ul", "");
        list.append(...shown.map((item) => {
            const row = element("li", "");
            const date = new Date(`${item.date}T00:00:00`).toLocaleDateString(Root.lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
            const title = element("p", item.title);
            title.dir = "auto";
            row.append(title, element("time", date));
            return row;
        }));
        Panel.replaceChildren(head, shown.length ? list : element("p", word.empty, "Notice-Empty"));
    }

    // 3.2 - Mark Seen
    // Removes the badge for everything currently listed.

    function markSeen() {
        items.forEach((item) => seen.add(item.id));
        write("cipher-seen", seen);
        render();
    }

    // -4- Panel Behaviour

    function close() {
        Panel.hidden = true;
        Button.setAttribute("aria-expanded", "false");
    }

    Button.addEventListener("click", () => {
        if (!Panel.hidden) return close();
        Panel.hidden = false;
        Button.setAttribute("aria-expanded", "true");
        markSeen();
        const box = Button.getBoundingClientRect();
        Panel.style.left = `${Math.max(8, Math.min(box.right - Panel.offsetWidth, innerWidth - Panel.offsetWidth - 8))}px`;
        Panel.style.top = `${box.bottom + 10}px`;
        Panel.focus();
    });
    document.addEventListener("pointerdown", (event) => { if (!Panel.contains(event.target) && !Button.contains(event.target)) close(); });
    document.addEventListener("keydown", (event) => {
        if (event.key !== "Escape" || Panel.hidden) return;
        close();
        Button.focus();
    });
    window.addEventListener("resize", close);
    window.addEventListener("blur", close);

    // -5- Source

    Store.watch("notifications", (list) => {
        items = list;
        if (Panel.hidden) render();
        else markSeen();
    });
    new MutationObserver(render).observe(Root, { attributeFilter: ["lang"] });
})();
