// Cipher Coff — Site Behaviour

// DOM Elements
const Tabs = [...document.querySelectorAll(".Tab")];
const Views = [...document.querySelectorAll(".View")];
const Nav = document.getElementById("Primary-Nav");
const Burger = document.getElementById("Burger");
const HeroPlot = document.querySelector(".HV-Plot");

// Helpers
const getView = (name) => document.getElementById(`View-${name.charAt(0).toUpperCase() + name.slice(1)}`);
const visibleTabs = () => Tabs.filter((tab) => !tab.hidden);

// Reads the active language straight from <html>, so it is safe to call at any point
const currentLang = () => document.documentElement.getAttribute("lang") || "en";

// Translation Lookup
function t(key, fallback = "", vars = {}) {
    const dict = window.I18N?.[currentLang()] || window.I18N?.en;
    let text = dict?.[key] ?? fallback;
    Object.entries(vars).forEach(([name, value]) => {
        text = text.replaceAll(`{${name}}`, value);
    });
    return text;
}

// Navigation & Menu
function setMenuOpen(open) {
    Nav.classList.toggle("Open", open);
    Burger.setAttribute("aria-expanded", open);
    Burger.setAttribute("aria-label", open ? t("menu.close", "Close menu") : t("menu.open", "Open menu"));
}

// Hero Plot Animation
// Geometry mirrors the SVG: a 400 x 400 viewBox split into 15 x 15 grid cells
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

const fixed = (value, digits = 2) => value.toFixed(digits).replace("-", "−");

function setLine(line, x1, y1, x2, y2) {
    line.setAttribute("x1", x1.toFixed(2));
    line.setAttribute("y1", y1.toFixed(2));
    line.setAttribute("x2", x2.toFixed(2));
    line.setAttribute("y2", y2.toFixed(2));
}

function setDot(dot, x, y) {
    dot.setAttribute("cx", x.toFixed(2));
    dot.setAttribute("cy", y.toFixed(2));
}

// Draws the tracer for a given SMIL time (seconds)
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

function tickHeroPlot() {
    heroFrame = 0;
    if (getView("home").hidden) return;

    drawHeroTrace(HeroPlot.getCurrentTime());
    heroFrame = requestAnimationFrame(tickHeroPlot);
}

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

// View Switching
function showView(name, { focus = false, updateHash = true } = {}) {
    const target = getView(name);
    if (!target) return;

    Tabs.forEach((tab) => {
        const selected = tab.dataset.tab === name;
        tab.setAttribute("aria-selected", selected);
        tab.tabIndex = selected && !tab.hidden ? 0 : -1;
        if (selected && focus) tab.focus();
    });

    Views.forEach((view) => {
        if (view !== target) {
            view.classList.remove("Active");
            view.hidden = true;
            return;
        }
        view.hidden = false;

        view.classList.remove("Active");
        void view.offsetWidth;
        view.classList.add("Active");
        view.scrollTop = 0;
    });

    setMenuOpen(false);
    if (name === "home") playHeroPlot();
    if (updateHash) history.replaceState(null, "", `#${name}`);
}

// Hash Routing
function viewNameFromHash() {
    const name = location.hash.replace("#", "");
    return getView(name) ? name : "home";
}

// Tab Events
Tabs.forEach((tab) => {
    tab.addEventListener("click", () => showView(tab.dataset.tab));

    // Keyboard Navigation
    tab.addEventListener("keydown", (event) => {
        const list = visibleTabs();
        const index = list.indexOf(tab);
        if (index === -1) return;

        // Arrow keys mirror in right-to-left languages
        const rtl = document.documentElement.getAttribute("dir") === "rtl";
        let key = event.key;
        if (rtl && (key === "ArrowLeft" || key === "ArrowRight")) {
            key = key === "ArrowLeft" ? "ArrowRight" : "ArrowLeft";
        }

        let next;
        switch (key) {
            case "ArrowRight":
            case "ArrowDown":
                next = (index + 1) % list.length;
                break;
            case "ArrowLeft":
            case "ArrowUp":
                next = (index - 1 + list.length) % list.length;
                break;
            case "Home":
                next = 0;
                break;
            case "End":
                next = list.length - 1;
                break;
            default:
                return;
        }

        event.preventDefault();
        showView(list[next].dataset.tab, { focus: true });
    });
});

// Hash Change Listener
window.addEventListener("hashchange", () => {
    showView(viewNameFromHash(), { updateHash: false });
});

showView(viewNameFromHash(), { updateHash: false });

// Mobile Menu Events
Burger.addEventListener("click", () => {
    setMenuOpen(Burger.getAttribute("aria-expanded") !== "true");
});

// Global Key & Click Handlers
document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setMenuOpen(false);
});

document.addEventListener("click", (event) => {
    if (Nav.classList.contains("Open") && !event.target.closest(".Topbar")) {
        setMenuOpen(false);
    }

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

// Work Filters
const FilterBtns = [...document.querySelectorAll(".Filter-Btn")];
const ProjectCards = [...document.querySelectorAll(".Project[data-category]")];
const WorkEmpty = document.getElementById("Work-Empty");

// Shows only the cards of one category ("all" shows everything)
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
}

// Fills each tab's counter from the cards themselves, no manual numbers to maintain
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

// Clipboard Copy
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

// Theme
const ThemeBtn = document.getElementById("Theme-Toggle");

function setTheme(theme) {
    const dark = theme === "dark";
    if (dark) document.documentElement.setAttribute("data-theme", "dark");
    else document.documentElement.removeAttribute("data-theme");

    updateThemeLabels();

    try { localStorage.setItem("theme", theme); } catch {}
}

function updateThemeLabels() {
    const dark = document.documentElement.getAttribute("data-theme") === "dark";
    ThemeBtn.setAttribute("aria-label", dark ? t("theme.toLight", "Switch to light theme") : t("theme.toDark", "Switch to dark theme"));
    ThemeBtn.setAttribute("title", dark ? t("theme.lightTitle", "Light theme") : t("theme.darkTitle", "Dark theme"));
}

function initTheme() {
    let saved = null;
    try { saved = localStorage.getItem("theme"); } catch {}

    if (!saved) {
        const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
        saved = prefersDark ? "dark" : "light";
    }
    setTheme(saved);
}

ThemeBtn.addEventListener("click", () => {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    setTheme(isDark ? "light" : "dark");
});

initTheme();

// Language
const LANGS = ["en", "ar"];
const LangBtn = document.getElementById("Lang-Toggle");
const LangCode = LangBtn?.querySelector(".Lang-Code");
const Root = document.documentElement;

const FADE_OUT_MS = 220;

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Translation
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

    apply("data-i18n", (el, text) => { el.textContent = text; });
    apply("data-i18n-html", (el, text) => { el.innerHTML = text; });
    apply("data-i18n-title", (el, text) => el.setAttribute("title", text));
    apply("data-i18n-aria-label", (el, text) => el.setAttribute("aria-label", text));
}

// Language State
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
    setMenuOpen(Nav.classList.contains("Open"));
    renderExperience();
    try { localStorage.setItem("lang", lang); } catch {}
}

// Experience Years
// Reads the start date from data-since (YYYY-MM-DD) and counts full years completed.
// The number goes up by itself on each anniversary, no edits needed.
function experienceYears(since, now = new Date()) {
    const start = new Date(`${since}T00:00:00`);
    if (Number.isNaN(start.getTime())) return null;

    let years = now.getFullYear() - start.getFullYear();
    const anniversary = new Date(now.getFullYear(), start.getMonth(), start.getDate());
    if (now < anniversary) years -= 1;
    return Math.max(0, years);
}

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

// Language Transition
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

// Initial Language
let savedLang = "en";
try { savedLang = localStorage.getItem("lang") || "en"; } catch {}
applyLang(LANGS.includes(savedLang) ? savedLang : "en");

// Tooltips
(function setupTooltips() {
    const tip = document.createElement("div");
    tip.id = "Tip";
    document.body.appendChild(tip);

    let showTimer = null;
    let currentEl = null;

    function hideTip() {
        clearTimeout(showTimer);
        currentEl = null;
        tip.classList.remove("On");
    }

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