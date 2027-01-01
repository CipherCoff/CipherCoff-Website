// Cipher Coff — Site Behaviour

// -1- DOM Elements

const Tabs = [...document.querySelectorAll(".Tab")];
const Nav = document.getElementById("Primary-Nav");
const HeroPlot = document.querySelector(".HV-Plot");

// -2- Helpers

// 2.1 - Get View
// Returns the view element for a section name.

const getView = (name) => document.getElementById(`View-${name.charAt(0).toUpperCase() + name.slice(1)}`);

// 2.2 - Current Language
// Reads the active language from the html element.

const currentLang = () => document.documentElement.getAttribute("lang") || "en";

// 2.3 - Translate
// Returns the text for a key, with fallback and variables.

function t(key, fallback = "", vars = {}) {
    const dict = window.I18N?.[currentLang()] || window.I18N?.en;
    let text = dict?.[key] ?? fallback;
    Object.entries(vars).forEach(([name, value]) => {
        text = text.replaceAll(`{${name}}`, value);
    });
    return text;
}

// -3- Hero Plot

const HERO_UNIT = 400 / 15;
const HERO_X0 = HERO_UNIT;
const HERO_Y0 = HERO_UNIT * 7;
const HERO_W = HERO_UNIT * 13;
const HERO_AMP = HERO_UNIT * 4;
const HERO_TANGENT = 54;
const HERO_TRACE_START = 2.2;
const HERO_TRACE_PERIOD = 12;

const HeroParts = HeroPlot && {
    trace: HeroPlot.querySelector(".HV-Trace"),
    guide: HeroPlot.querySelector(".HV-Guide"),
    tangent: HeroPlot.querySelector(".HV-Tangent"),
    halo: HeroPlot.querySelector(".HV-Halo"),
    dotSin: HeroPlot.querySelector(".HV-Dot.Sin"),
    dotCos: HeroPlot.querySelector(".HV-Dot.Cos"),
    readX: HeroPlot.querySelector(".HV-Read .X"),
    readSlope: HeroPlot.querySelector(".HV-Read .S")
};

let heroFrame = 0;

// 3.1 - Format Number
// Formats a number with a true minus sign.

const fixed = (value, digits = 2) => value.toFixed(digits).replace("-", "−");

// 3.2 - Set Line
// Updates the end points of an SVG line.

function setLine(line, x1, y1, x2, y2) {
    line.setAttribute("x1", x1.toFixed(2));
    line.setAttribute("y1", y1.toFixed(2));
    line.setAttribute("x2", x2.toFixed(2));
    line.setAttribute("y2", y2.toFixed(2));
}

// 3.3 - Set Dot
// Updates the centre of an SVG circle.

function setDot(dot, x, y) {
    dot.setAttribute("cx", x.toFixed(2));
    dot.setAttribute("cy", y.toFixed(2));
}

// 3.4 - Draw Tracer
// Draws the tracer, tangent and readout for a given time.

function drawHeroTrace(seconds) {
    if (!HeroParts) return;

    const t = Math.max(0, seconds - HERO_TRACE_START);
    const fade = Math.min(1, t / 0.4);

    // Eased sweep from 0 to 2π and back
    const x = Math.PI * (1 - Math.cos((2 * Math.PI * t) / HERO_TRACE_PERIOD));
    const sin = Math.sin(x);
    const cos = Math.cos(x);

    const px = HERO_X0 + (HERO_W * x) / (2 * Math.PI);
    const py = HERO_Y0 - HERO_AMP * sin;
    const qy = HERO_Y0 - HERO_AMP * cos;

    // Tangent in screen space, so it matches the drawn curve exactly
    const slope = -(HERO_AMP * cos) / (HERO_W / (2 * Math.PI));
    const norm = Math.hypot(1, slope);
    const dx = HERO_TANGENT / norm;
    const dy = (HERO_TANGENT * slope) / norm;

    setLine(HeroParts.guide, px, py, px, qy);
    setLine(HeroParts.tangent, px - dx, py - dy, px + dx, py + dy);
    setDot(HeroParts.halo, px, py);
    setDot(HeroParts.dotSin, px, py);
    setDot(HeroParts.dotCos, px, qy);

    HeroParts.readX.textContent = `= ${fixed(x)}`;
    HeroParts.readSlope.textContent = `= ${fixed(cos)}`;
    HeroParts.trace.setAttribute("opacity", fade.toFixed(2));
}

// 3.5 - Plot Frame
// Redraws the plot while the home view is visible.

function tickHeroPlot() {
    heroFrame = 0;
    if (getView("home").hidden) return;

    drawHeroTrace(HeroPlot.getCurrentTime());
    heroFrame = requestAnimationFrame(tickHeroPlot);
}

// 3.6 - Play Plot
// Restarts the plot, or shows a still frame under reduced motion.

function playHeroPlot() {
    const plot = HeroPlot;
    if (!plot || !plot.setCurrentTime) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        cancelAnimationFrame(heroFrame);
        heroFrame = 0;
        plot.setCurrentTime(3);
        plot.pauseAnimations();
        drawHeroTrace(3);
    } else {
        plot.setCurrentTime(0);
        plot.unpauseAnimations();
        if (!heroFrame) heroFrame = requestAnimationFrame(tickHeroPlot);
    }
}

// -4- Navigation

// 4.1 - Show View
// Opens the window of a section.

function showView(name, { updateHash = true } = {}) {
    if (!getView(name)) return;
    Desktop.open(name);
    if (name === "home") playHeroPlot();
}

// 4.2 - View from Hash
// Returns the section named in the URL, or home.

function viewNameFromHash() {
    const name = location.hash.replace("#", "");
    return getView(name) ? name : "home";
}

// Tab Events
Tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
        if (Desktop.toggle(tab.dataset.tab)) showView(tab.dataset.tab);
    });
});

// Hash Change Listener
window.addEventListener("hashchange", () => {
    showView(viewNameFromHash(), { updateHash: false });
});

showView(viewNameFromHash(), { updateHash: false });

// Global Key & Click Handlers
document.addEventListener("click", (event) => {
    const trigger = event.target.closest("[data-goto]");
    if (trigger) {
        event.preventDefault();
        showView(trigger.dataset.goto);
        return;
    }

    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash.length > 1) {
        const name = link.hash.slice(1);
        if (getView(name)) {
            event.preventDefault();
            showView(name);
        }
    }
});

// -5- Work Filters

const FilterBtns = [...document.querySelectorAll(".Filter-Btn")];
let ProjectCards = [...document.querySelectorAll(".Project[data-category]")];
const WorkEmpty = document.getElementById("Work-Empty");

// 5.1 - Card Tones
// Gives the visible cards alternating dark and light tones, starting with dark.
function setCardTones() {
    ProjectCards.filter((card) => !card.hidden).forEach((card, i) => {
        card.classList.toggle("Tone-Dark", i % 2 === 0);
        card.classList.toggle("Tone-Light", i % 2 === 1);
    });
}

// 5.2 - Set Filter
// Shows the project cards of one category.

function setFilter(name) {
    let shown = 0;

    FilterBtns.forEach((btn) => {
        btn.setAttribute("aria-pressed", btn.dataset.filter === name);
    });

    ProjectCards.forEach((card) => {
        const match = name === "all" || card.dataset.category === name;
        card.hidden = !match;
        card.classList.remove("Pop");

        if (match) {
            void card.offsetWidth;
            card.classList.add("Pop");
            shown += 1;
        }
    });

    if (WorkEmpty) WorkEmpty.hidden = shown > 0;
    setCardTones();
}

// 5.3 - Render Counts
// Fills each filter counter from the cards.

function renderFilterCounts() {
    FilterBtns.forEach((btn) => {
        const key = btn.dataset.filter;
        const count = key === "all"
            ? ProjectCards.length
            : ProjectCards.filter((card) => card.dataset.category === key).length;

        const badge = btn.querySelector(".Filter-Count");
        if (badge) badge.textContent = count;
        btn.classList.toggle("Is-Empty", count === 0);
    });
}

FilterBtns.forEach((btn) => {
    btn.addEventListener("click", () => setFilter(btn.dataset.filter));
});

renderFilterCounts();

// Re-reads the cards after Projects.js adds or removes some
function refreshProjects() {
    ProjectCards = [...document.querySelectorAll(".Project[data-category]")];
    renderFilterCounts();
    setFilter(FilterBtns.find((btn) => btn.getAttribute("aria-pressed") === "true")?.dataset.filter || "all");
}
setCardTones();

// -6- Clipboard

// 6.1 - Legacy Copy
// Copies text through a hidden field and returns success.

function legacyCopy(text) {
    const field = document.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.position = "fixed";
    field.style.opacity = "0";
    document.body.appendChild(field);
    field.select();

    let ok = false;
    try {
        ok = document.execCommand("copy");
    } catch {
        // Ignore and return false
    }
    field.remove();
    return ok;
}

// 6.2 - Copy Text
// Uses the Clipboard API with a legacy fallback.

async function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch {
            // Fall back to legacy copy
        }
    }
    return legacyCopy(text);
}

// Copy Buttons
document.querySelectorAll(".Copy-Btn").forEach((btn) => {
    let resetTimer;
    let originalLabel;

    btn.addEventListener("click", async () => {
        const copied = await copyText(btn.dataset.copy || "");
        if (!copied) return;

        if (!btn.classList.contains("Is-Copied")) {
            originalLabel = btn.getAttribute("aria-label");
        }
        btn.classList.add("Is-Copied");
        btn.setAttribute("aria-label", t("copied", "Copied"));

        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            btn.classList.remove("Is-Copied");
            const key = btn.dataset.i18nAriaLabel;
            btn.setAttribute("aria-label", key ? t(key, originalLabel) : originalLabel);
        }, 2000);
    });
});

// -7- Theme

// 7.1 - Reduced Motion
// Reports whether the system asks for less motion.

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 7.2 - Wait
// Returns a promise that resolves after a delay.

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Theme
const Favicon = document.getElementById("Favicon");
const FAVICONS = {
    academia: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='30' fill='%2330231C'/%3E%3Cg fill='none' stroke='%23D8C0A0' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M28 40h36v18a14 14 0 0 1-14 14H42a14 14 0 0 1-14-14z'/%3E%3Cpath d='M64 44h5a8 8 0 0 1 0 16h-5M38 24c0 5 4 5 4 10M52 24c0 5 4 5 4 10'/%3E%3C/g%3E%3C/svg%3E",
    gothic: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='9' fill='%23181818'/%3E%3Cpath fill='%23D8D8D8' fill-rule='evenodd' transform='translate(3 3) scale(.81)' d='M1 10.5C3.5 8 6 7 9 7C10.5 4 15.5 3.5 17.5 6.5C18.5 8.5 19.5 10 22 12C25.5 15 27 19 28 22L31.5 29.5L25 25.5C23 26 21 26 19.5 25.5L20 28L22.5 29V30H17.5L16.5 25L15 24.5L15.5 28L18 29V30H13L12.5 23C10 21 9.5 17 10.5 13C10.5 12 10 11.5 9 11C6 10.5 3.5 10.5 1 10.5ZM13 7.8a1.1 1.1 0 1 0 .01 0z'/%3E%3C/svg%3E"
};

const ThemeBtn = document.getElementById("Theme-Toggle");

// 7.3 - Is Gothic
// Reports whether the Gothic theme is active.

function isGothic() {
    return document.documentElement.getAttribute("data-theme") === "gothic";
}

// 7.4 - Set Theme
// Applies and saves a theme, and updates the favicon.

function setTheme(theme) {
    const gothic = theme === "gothic";
    if (gothic) document.documentElement.setAttribute("data-theme", "gothic");
    else document.documentElement.removeAttribute("data-theme");

    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", gothic ? "#101114" : "#FCF9F3");
    updateThemeLabels();
    if (Favicon) Favicon.href = FAVICONS[gothic ? "gothic" : "academia"];

    try { localStorage.setItem("theme", theme); } catch {}
}

// 7.5 - Theme Labels
// Updates the theme button label and tooltip.

function updateThemeLabels() {
    const gothic = isGothic();
    ThemeBtn.setAttribute("aria-label", gothic ? t("theme.toAcademia", "Switch to the Dark Academia theme") : t("theme.toGothic", "Switch to the Gothic theme"));
    const title = gothic ? t("theme.academiaTitle", "Dark Academia") : t("theme.gothicTitle", "Gothic");
    // The tooltip moves "title" into data-tip on hover, so keep both in sync
    ThemeBtn.setAttribute("title", title);
    if (ThemeBtn.dataset.tip) ThemeBtn.dataset.tip = title;
}

// 7.6 - Init Theme
// Applies the saved theme.

function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch {}

    // Carry over choices saved by the old dark/light themes
    if (saved === "dark") saved = "gothic";
    if (saved === "light") saved = "academia";

    // Dark Academia is the main style, Gothic only when chosen
    setTheme(saved || "academia");
}

// Theme Transition
const THEME_MS = 750;

// 7.7 - Switch Theme
// Spreads the new theme as a circle from the toggle button.

function switchTheme(theme) {
    if (!document.startViewTransition || reducedMotion()) {
        setTheme(theme);
        return;
    }

    const rect = ThemeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));

    const transition = document.startViewTransition(() => setTheme(theme));
    transition.ready.then(() => {
        document.documentElement.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: THEME_MS, easing: "cubic-bezier(.7, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" }
        );
    }).catch(() => {}); // A skipped transition still applies the theme
}

ThemeBtn.addEventListener("click", () => {
    switchTheme(isGothic() ? "academia" : "gothic");
});

initTheme();

// -8- Language

const LANGS = ["en", "ar"];
const LangBtn = document.getElementById("Lang-Toggle");
const LangCode = LangBtn?.querySelector(".Lang-Code");
const Root = document.documentElement;

const FADE_OUT_MS = 220;


// 8.1 - Translate Page
// Writes the chosen language into all marked elements.

function translatePage(lang) {
    const dict = window.I18N?.[lang];
    if (!dict) {
        console.warn("No translations found. Is Language.js loaded before script.js?");
        return;
    }

    const apply = (attr, setter) => {
        document.querySelectorAll(`[${attr}]`).forEach((el) => {
            const text = dict[el.getAttribute(attr)];
            if (text != null) setter(el, text);
        });
    };

    if (dict["meta.title"]) document.title = dict["meta.title"];

    // {year} is always the current year
    const year = new Date().getFullYear();
    apply("data-i18n", (el, text) => { el.textContent = text.replaceAll("{year}", year); });
    apply("data-i18n-html", (el, text) => { el.innerHTML = text; });
    apply("data-i18n-title", (el, text) => el.setAttribute("title", text));
    apply("data-i18n-aria-label", (el, text) => el.setAttribute("aria-label", text));
}

// 8.2 - Apply Language
// Sets language and direction, redraws dynamic text and saves the choice.

function applyLang(lang) {
    Root.setAttribute("lang", lang);
    Root.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");

    const code = lang.toUpperCase();
    if (LangCode) LangCode.textContent = code;
    if (LangBtn) {
        LangBtn.setAttribute("aria-label", t("lang.aria", `Language: ${code}`, { code }));
        LangBtn.setAttribute("title", t("lang.title", `Language: ${code}`, { code }));
    }

    translatePage(lang);
    updateThemeLabels();
    renderExperience();
    renderNotes();
    DatePicker.render();
    try { localStorage.setItem("lang", lang); } catch {}
}

// 8.3 - Experience Years
// Counts the full years since a start date.

function experienceYears(since, now = new Date()) {
    const start = new Date(`${since}T00:00:00`);
    if (Number.isNaN(start.getTime())) return null;

    let years = now.getFullYear() - start.getFullYear();
    const anniversary = new Date(now.getFullYear(), start.getMonth(), start.getDate());
    if (now < anniversary) years -= 1;
    return Math.max(0, years);
}

// 8.4 - Render Experience
// Writes the years with the correct plural form.

function renderExperience() {
    const el = document.querySelector("[data-since]");
    if (!el) return;

    const years = experienceYears(el.dataset.since);
    if (years === null) return;

    // Plural category comes from the language itself (Arabic has six forms, English two)
    const category = years < 1 ? "lt1" : new Intl.PluralRules(currentLang()).select(years);
    const text = t(`fact.experience.${category}`, t("fact.experience.other", "{n}+ years"));
    el.textContent = text.replaceAll("{n}", years);
}

let switching = false;

// 8.5 - Switch Language
// Fades the page out, applies the language and fades back.

async function switchLang(lang) {
    if (switching || !LANGS.includes(lang)) return;
    switching = true;

    Root.classList.add("Lang-Out");
    if (!reducedMotion()) await wait(FADE_OUT_MS);

    applyLang(lang);

    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    Root.classList.remove("Lang-Out");
    switching = false;
}

LangBtn?.addEventListener("click", () => {
    const current = Root.getAttribute("lang") || "en";
    switchLang(LANGS[(LANGS.indexOf(current) + 1) % LANGS.length]);
});

// -9- Developer Notes

const NoteList = document.querySelector(".Writing");
const NoteBox = document.getElementById("Note-Box");
const NoteForm = document.getElementById("Note-Form");

let notes = [];

// 9.1 - Save Notes
// Sends the edited entries to the data store.

function saveNotes() {
    Store.replace("news", notes).catch((error) => window.alert(error.code || error.message));
}

// 9.2 - Create Span
// Returns a span with a class and text.

function createSpan(className, text) {
    const span = document.createElement("span");
    span.className = className;
    span.textContent = text;
    return span;
}

// 9.3 - Render Notes
// Rebuilds the added entries with their delete buttons.

function renderNotes() {
    NoteList.querySelectorAll(".Is-Own").forEach((item) => item.remove());

    notes.forEach((note) => {
        const item = document.createElement("li");
        item.className = "Is-Own";

        const link = document.createElement("a");
        if (note.link && !/^\s*(javascript|data):/i.test(note.link)) link.href = note.link;

        const date = new Date(`${note.date}T00:00:00`).toLocaleDateString(currentLang(), { month: "short", year: "numeric" });
        const body = createSpan("WBody", "");
        body.append(createSpan("WTitle", note.title));
        const desc = (currentLang() === "ar" && note.descAr) || note.desc;
        if (desc) body.append(createSpan("WDesc", desc));
        link.append(createSpan("Date", date), body, createSpan("Arrow", link.href ? "↗" : ""));

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "Note-Delete";
        remove.textContent = t("note.delete", "Delete");
        remove.addEventListener("click", async () => {
            if (!await confirmSheet(t("note.confirm", "Delete this entry?"))) return;
            notes = notes.filter((entry) => entry !== note);
            saveNotes();
            renderNotes();
        });

        item.append(link, remove);
        NoteList.appendChild(item);
    });
}

// Export: downloads the added entries as a JSON file
document.getElementById("Note-Export").addEventListener("click", () => {
    const file = new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "cipher-coff-notes.json";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

// Import: merges a JSON file into the current entries, duplicates are skipped
const NoteFile = document.getElementById("Note-File");
const noteKey = (note) => JSON.stringify([note.title, note.date, note.link, note.desc || "", note.descAr || ""]);
const isNote = (note) =>
    typeof note?.title === "string" && note.title.trim() !== "" &&
    /^\d{4}-\d{2}-\d{2}$/.test(note.date) && typeof note.link === "string" &&
    [note.desc, note.descAr].every((text) => text === undefined || typeof text === "string");

document.getElementById("Note-Import").addEventListener("click", () => NoteFile.click());

NoteFile.addEventListener("change", async () => {
    const file = NoteFile.files[0];
    NoteFile.value = ""; // lets the same file be picked again
    if (!file) return;

    try {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data) || !data.every(isNote)) throw new Error("Invalid notes file");

        const known = new Set(notes.map(noteKey));
        data.forEach(({ title, date, link, desc = "", descAr = "" }) => {
            const note = { title, date, link, desc, descAr };
            if (known.has(noteKey(note))) return;
            known.add(noteKey(note));
            notes.push(note);
        });
        saveNotes();
        renderNotes();
    } catch {
        window.alert(t("note.invalid", "This file is not a valid notes export."));
    }
});

document.getElementById("Note-Add").addEventListener("click", () => {
    NoteForm.reset();
    DatePicker.set(new Date());
    NoteBox.showModal();
});

document.getElementById("Note-Cancel").addEventListener("click", () => NoteBox.close());

NoteForm.addEventListener("submit", () => {
    const data = new FormData(NoteForm);
    const title = data.get("title").trim();
    if (!title) return;

    notes.push({ title, date: data.get("date"), link: data.get("link").trim(), desc: data.get("desc").trim(), descAr: data.get("descAr").trim() });
    saveNotes();
    renderNotes();
});

Store.watch("news", (list) => {
    notes = [...list];
    renderNotes();
});

// -10- Initial Language

let savedLang = "en";
try { savedLang = localStorage.getItem("lang") || "en"; } catch {}
applyLang(LANGS.includes(savedLang) ? savedLang : "en");

// -11- Tooltips

(function setupTooltips() {
    const tip = document.createElement("div");
    tip.id = "Tip";
    document.body.appendChild(tip);

    let showTimer = null;
    let currentEl = null;

    // 11.1 - Hide Tip
    // Cancels and hides the tooltip.

    function hideTip() {
        clearTimeout(showTimer);
        currentEl = null;
        tip.classList.remove("On");
    }

    // 11.2 - Link Text
    // Returns the best description of a link.

    function linkText(el) {
        const link = el.closest("a");
        if (!link) return "";
        const text =
            link.getAttribute("aria-label") ||
            link.getAttribute("title") ||
            link.textContent.trim() ||
            link.getAttribute("href") ||
            "";
        return text.trim();
    }

    // 11.3 - Place Tip
    // Keeps the tooltip beside its element and on screen.

    function placeTip(el) {
        const rect = el.getBoundingClientRect();
        const box = tip.getBoundingClientRect();

        let x = rect.left + rect.width / 2 - box.width / 2;
        let y = rect.top - box.height - 10;
        if (y < 8) y = rect.bottom + 10;

        x = Math.max(8, Math.min(window.innerWidth - box.width - 8, x));
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
    }

    document.addEventListener("mouseover", (event) => {
        const el = event.target.closest?.("a, [title], [data-tip]");
        if (!el || el === currentEl) return;
        hideTip();

        if (el.hasAttribute("title")) {
            el.dataset.tip = el.getAttribute("title");
            el.removeAttribute("title");
        }

        const text = el.dataset.tip || (el.tagName === "A" ? linkText(el) : "");
        if (!text) return;

        currentEl = el;
        showTimer = setTimeout(() => {
            tip.textContent = text;
            tip.classList.add("On");
            placeTip(el);
        }, 350);
    });

    document.addEventListener("mouseout", (event) => {
        if (currentEl && !currentEl.contains(event.relatedTarget)) hideTip();
    });

    ["scroll", "mousedown", "keydown"].forEach((type) => {
        document.addEventListener(type, hideTip, true);
    });
})();

// -12- Loading Screen

(function setupLoader() {
    const loader = document.getElementById("Loader");
    if (!loader) return;

    const LOADER_MIN_MS = 2600; // only used if Boot.js did not run
    const LOADER_MAX_MS = 5000;

    // 12.1 - Hide Loader
    // Fades out and removes the loading screen.

    function hideLoader() {
        loader.classList.add("Done");
        setTimeout(() => loader.remove(), 500);
    }

    const loaded = new Promise((resolve) => {
        if (document.readyState === "complete") resolve();
        else window.addEventListener("load", resolve, { once: true });
    });

    Promise.race([Promise.all([loaded, window.BootDone ?? wait(LOADER_MIN_MS)]), wait(LOADER_MAX_MS)]).then(hideLoader);
})();