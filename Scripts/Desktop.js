// Cipher Coff — Window Manager
const Desktop = (() => {
    // -1- DOM Elements and Constants

    const Stage = document.getElementById("Main");
    const Tabs = [...document.querySelectorAll(".Tab")];
    const Root = document.documentElement;
    const Compact = matchMedia("(max-width: 760px)");
    const Windows = new Map(); // name -> window element
    const WORDS = {
        en: { min: "Minimize", max: "Maximize or restore", close: "Close", term: "Terminal", tab: "Open in new tab ↗" },
        ar: { min: "تصغير", max: "تكبير أو استعادة", close: "إغلاق", term: "الطرفية", tab: "فتح في تبويب جديد ↗" }
    };
    const STEP = 24;
    let top = 1;

    // -2- Window Helpers

    // 2.1 - Name of View
    // Returns the section name of a view element.

    const nameOfView = (view) => view.id.replace("View-", "").toLowerCase();
    const isShown = (win) => !win.hidden && !win.dataset.leaving;
    const front = () => [...Windows.values()].filter(isShown).sort((a, b) => b.style.zIndex - a.style.zIndex)[0];

    // Motion
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    const EASE = "cubic-bezier(.22, 1, .36, 1)";

    // 2.2 - Dock Transform
    // Returns the transform that shrinks a window onto its tab or icon.

    function docked(win) {
        const name = win.dataset.route || (win.dataset.app ?? "work");
        const tab = Tabs.find((item) => item.dataset.tab === name) || Icons.querySelector(`[data-app="${name}"]`);
        const from = win.getBoundingClientRect();
        let to = tab ? tab.getBoundingClientRect() : { width: 0 };
        if (!to.width) to = { left: innerWidth / 2, top: innerHeight, width: 0, height: 0 };
        const x = to.left + to.width / 2 - (from.left + from.width / 2);
        const y = to.top + to.height / 2 - (from.top + from.height / 2);
        return `translate(${x}px, ${y}px) scale(.08)`;
    }

    // 2.3 - Animate Window
    // Runs a window animation, or finishes at once under reduced motion.

    function animate(win, frames, duration, done) {
        win.getAnimations().forEach((motion) => motion.cancel());
        if (Still.matches) return done?.();
        const motion = win.animate(frames, { duration, easing: EASE, fill: done ? "forwards" : "none" });
        if (done) motion.onfinish = () => { done(); motion.cancel(); };
    }

    // 2.4 - Relabel
    // Translates window controls missing from the language table.

    function relabel() {
        const words = WORDS[Root.lang] || WORDS.en;
        Stage.querySelectorAll("[data-word]").forEach((el) => {
            if (el.dataset.act) el.setAttribute("aria-label", words[el.dataset.word]);
            else el.textContent = words[el.dataset.word];
        });
    }

    // 2.5 - Sync State
    // Updates tabs, view visibility and the URL hash.

    function sync() {
        const active = front();
        Windows.forEach((win, name) => {
            win.classList.toggle("Is-Focused", win === active);
            const view = win.querySelector(".View");
            if (view) view.hidden = win.hidden;
        });
        Tabs.forEach((tab) => {
            const win = Windows.get(tab.dataset.tab);
            tab.classList.toggle("Is-Open", win.dataset.open === "true");
            tab.setAttribute("aria-selected", win === active);
        });
        history.replaceState(null, "", active?.dataset.route ? `#${active.dataset.route}` : location.pathname + location.search);
    }

    // 2.6 - Focus Window
    // Brings a window to the front.

    function focus(win) {
        if (win !== front()) win.style.zIndex = ++top;
        // Keyboard input must not stay behind in another window
        const held = document.activeElement?.closest?.(".Window");
        if (held && held !== win) document.activeElement.blur();
        sync();
    }

    // 2.7 - Show Window
    // Opens or restores a window with its animation.

    function show(win) {
        if (!isShown(win)) {
            const restoring = win.dataset.open === "true";
            delete win.dataset.leaving;
            win.getAnimations().forEach((motion) => motion.cancel());
            win.hidden = false;
            win.dataset.open = "true";
            // Active replays the text reveal, so it moves only when a window appears
            const view = win.querySelector(".View");
            if (view) {
                view.hidden = false;
                document.querySelectorAll(".View.Active").forEach((el) => el.classList.remove("Active"));
                view.classList.add("Active");
            }
            focus(win);
            const start = restoring ? docked(win) : "translateY(40px) scale(.82)";
            animate(win, [{ transform: start, opacity: 0, filter: "blur(10px)" }, { transform: "none", opacity: 1, filter: "blur(0)" }], 480);
            return;
        }
        focus(win);
    }

    // 2.8 - Window Action
    // Minimizes, maximizes or closes a window.

    function act(win, action) {
        if (action === "max") {
            const before = win.getBoundingClientRect();
            win.classList.toggle("Is-Max");
            focus(win);
            const after = win.getBoundingClientRect();
            const start = `translate(${before.left - after.left}px, ${before.top - after.top}px) scale(${before.width / after.width}, ${before.height / after.height})`;
            return animate(win, [{ transform: start, transformOrigin: "0 0" }, { transform: "none", transformOrigin: "0 0" }], 340);
        }
        const closing = action === "close";
        const end = closing ? "translateY(30px) scale(.82)" : docked(win);
        win.dataset.leaving = "true";
        if (closing) win.dataset.open = "false";
        sync();
        animate(win, [{ transform: "none", opacity: 1, filter: "blur(0)" }, { transform: end, opacity: 0, filter: "blur(10px)" }], closing ? 300 : 400, () => {
            delete win.dataset.leaving;
            win.hidden = true;
            if (closing) {
                win.classList.remove("Is-Max");
                win.querySelector("iframe")?.removeAttribute("src"); // stops the project
            }
            sync();
        });
    }

    // 2.9 - Move Window
    // Positions a window while keeping its title bar reachable.

    const move = (win, x, y) => {
        win.style.left = `${Math.min(Math.max(x, 80 - win.offsetWidth), Stage.clientWidth - 80)}px`;
        win.style.top = `${Math.min(Math.max(y, 0), Stage.clientHeight - 44)}px`;
    };

    // -3- Content Scaling

    const fitter = new ResizeObserver((entries) => entries.forEach(({ target, contentRect }) => {
        const view = target.querySelector(".View");
        const { width, height } = contentRect;
        if (!view || !width) return;
        const scale = width < 600 ? 0.92 : Math.min(Math.max(Math.min(width / 1100, height / 640), 0.76), 1.12);
        view.style.zoom = scale.toFixed(3);
    }));

    // A project is laid out on a larger page, then shrunk to fit its window
    const projectFitter = new ResizeObserver((entries) => entries.forEach(({ target, contentRect }) => {
        const { width, height } = contentRect;
        if (!width) return;
        const scale = width < 600 ? 1 : Math.min(Math.max(Math.min(width / 1200, height / 640), 0.65), 1);
        const size = `${100 / scale}%`;
        Object.assign(target.firstElementChild.style, { width: size, height: size, transform: `scale(${scale})` });
    }));

    // -4- Window Creation

    // 4.1 - Create Window
    // Builds a window with its title bar, dragging and keyboard movement.

    function create(name, title, content) {
        const win = document.createElement("div");
        const offset = (Windows.size % 6) * STEP;
        win.className = "Window";
        win.hidden = true;
        win.setAttribute("role", "dialog");
        win.style.cssText = `left:calc(128px + ${offset}px);top:${16 + offset}px`;
        win.innerHTML = `
            <div class="Window-Bar" tabindex="0">
                <span class="Window-Title"></span>
                <button type="button" data-act="min" data-word="min">–</button>
                <button type="button" data-act="max" data-word="max">□</button>
                <button type="button" data-act="close" data-word="close">×</button>
            </div>
            <div class="Window-Body"></div>`;
        win.querySelector(".Window-Title").append(title);
        win.querySelector(".Window-Body").append(...content);
        const Bar = win.querySelector(".Window-Bar");

        win.addEventListener("pointerdown", () => focus(win));
        Bar.addEventListener("click", (event) => {
            const action = event.target.dataset.act;
            if (action) act(win, action);
        });
        Bar.addEventListener("dblclick", (event) => {
            if (!event.target.dataset.act) act(win, "max");
        });

        // Dragging
        Bar.addEventListener("pointerdown", (event) => {
            if (event.button || event.target.dataset.act || Compact.matches || win.classList.contains("Is-Max")) return;
            const dx = event.clientX - win.offsetLeft;
            const dy = event.clientY - win.offsetTop;
            const drag = (e) => move(win, e.clientX - dx, e.clientY - dy);
            const drop = () => {
                Stage.classList.remove("Is-Dragging");
                Bar.removeEventListener("pointermove", drag);
            };
            Bar.setPointerCapture(event.pointerId);
            Stage.classList.add("Is-Dragging");
            Bar.addEventListener("pointermove", drag);
            Bar.addEventListener("lostpointercapture", drop, { once: true });
        });

        // Arrow keys move the focused title bar
        Bar.addEventListener("keydown", (event) => {
            const step = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[event.key];
            if (!step || event.target !== Bar) return;
            event.preventDefault();
            move(win, win.offsetLeft + step[0], win.offsetTop + step[1]);
        });

        Stage.append(win);
        Windows.set(name, win);
        fitter.observe(win.querySelector(".Window-Body"));
        relabel();
        return win;
    }

    // -5- Desktop Icons

    const Icons = document.createElement("div");
    Icons.className = "Desk-Icons";
    Stage.prepend(Icons);

    [...document.querySelectorAll(".View")].forEach((view) => {
        const name = nameOfView(view);
        const tab = Tabs.find((item) => item.dataset.tab === name);
        const label = () => {
            const span = document.createElement("span");
            span.dataset.i18n = `nav.${name}`;
            span.textContent = tab.textContent;
            return span;
        };
        view.setAttribute("role", "region");
        create(name, label(), [view]).dataset.route = name;
        tab.removeAttribute("role");
        tab.tabIndex = 0;
        if (tab.hidden) return;

        const icon = document.createElement("button");
        icon.type = "button";
        icon.className = "Desk-Icon";
        const glyph = document.createElement("b");
        glyph.setAttribute("aria-hidden", "true");
        glyph.innerHTML = ICONS[name];
        icon.dataset.app = name;
        icon.append(glyph, label());
        icon.addEventListener("click", () => tab.click());
        Icons.append(icon);
    });

    // -6- Projects

    // 6.1 - Appearance
    // Returns the theme and language that project pages need.

    function appearance() {
        const state = { theme: Root.dataset.theme === "gothic" ? "dark" : "light", lang: Root.lang || "en" };
        try {
            state.storedTheme = localStorage.getItem("theme") || "";
            state.storedLang = localStorage.getItem("lang") || "";
        } catch {}
        return state;
    }

    new MutationObserver(() => {
        Stage.querySelectorAll("iframe[src]").forEach((frame) => frame.contentWindow.postMessage(appearance(), "*"));
    }).observe(Root, { attributeFilter: ["lang", "data-theme"] });

    // 6.2 - Open Project
    // Creates or reuses a project window and loads its page.

    function openProject(link) {
        const card = link.closest(".Project");
        const title = card.querySelector(".Project-Monogram").textContent.trim();
        const key = `project:${title}`;
        const href = link.getAttribute("href");
        let win = Windows.get(key);

        if (!win) {
            const info = document.createElement("div");
            info.className = "Project-Info";
            info.append(card.querySelector("h3").cloneNode(true), card.querySelector("p").cloneNode(true));
            const frame = document.createElement("iframe");
            frame.title = title;
            const holder = document.createElement("div");
            holder.className = "Project-Stage";
            holder.append(frame);
            win = create(key, title, [info, holder]);
            projectFitter.observe(holder);
            win.classList.add("Window--Project");
        }
        const frame = win.querySelector("iframe");
        if (!frame.getAttribute("src")) frame.src = `${href}?${new URLSearchParams({ embed: 1, ...appearance() })}`;
        show(win);
    }

    document.addEventListener("click", (event) => {
        const link = event.target.closest(".Project-Link");
        if (!link || link.target === "_blank" || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        openProject(link);
    });

    // Clicks inside an iframe never reach the page, the blur does
    window.addEventListener("blur", () => setTimeout(() => {
        const win = document.activeElement?.closest?.(".Window");
        if (win) focus(win);
    }));

    new MutationObserver(relabel).observe(Root, { attributeFilter: ["lang"] });

    // -7- Public Interface

    // 7.1 - Standalone App
    // Creates a window and desktop icon for an app without a page section.

    function app(name, content) {
        const label = document.createElement("span");
        label.dataset.word = "term";
        const win = create(name, label, [content]);
        win.dataset.app = name;
        const icon = document.createElement("button");
        icon.type = "button";
        icon.className = "Desk-Icon";
        icon.dataset.app = name;
        const glyph = document.createElement("b");
        glyph.innerHTML = ICONS[name];
        const caption = label.cloneNode();
        icon.append(glyph, caption);
        icon.addEventListener("click", () => show(win));
        Icons.append(icon);
        relabel();
        return win;
    }

    return {
        // Window without a desktop icon or tab
        panel(name, title, content) {
            const win = create(name, title, [content]);
            win.dataset.app = name;
            return win;
        },
        app,
        show,
        act,
        front,
        closeAll: () => Windows.forEach((win) => isShown(win) && act(win, "close")),
        open(name) { show(Windows.get(name)); },
        // Taskbar behaviour: pressing the front window's icon minimizes it
        toggle(name) {
            const win = Windows.get(name);
            if (win === front()) act(win, "min");
            else return true;
            return false;
        }
    };
})();
