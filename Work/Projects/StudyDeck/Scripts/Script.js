"use strict";

/* Configuration */
const APP_ICON = "";
let WEEK_START = 6;
const KEYS = { store: "studydeck.v2", legacy: "studydeck.v1", theme: "studydeck.v1.theme" };

const SWATCHES = [
    { bg: "#8e8a82", fg: "#fff8ee" }, { bg: "#a7aca2", fg: "#2f261c" },
    { bg: "#c9a56b", fg: "#2f261c" }, { bg: "#dcc59c", fg: "#2f261c" },
    { bg: "#a46f4c", fg: "#fff8ee" }, { bg: "#8a5539", fg: "#fff8ee" },
    { bg: "#5b4636", fg: "#fff8ee" }, { bg: "#7d6552", fg: "#fff8ee" }
];
const NEUTRAL = { bg: "rgba(133,123,110,.3)", fg: "var(--Text)" };

const DEFAULT_PALETTE = { accent: "#8f6240", accent2: "#b99063", bg1: "#ebe3d4", bg2: "#d9c5a3" };
const DEFAULT_DARK_PALETTE = { accent: "#A58A6C", accent2: "#D8C0A0", bg1: "#211815", bg2: "#30231C" };
const PRESETS = {
    dunes: DEFAULT_PALETTE,
    misty: { accent: "#6d6a63", accent2: "#a8a49a", bg1: "#e9e7e2", bg2: "#cdc9c0" },
    sea: { accent: "#5d6b64", accent2: "#93a199", bg1: "#e5e8e3", bg2: "#c8d0c8" },
    clay: { accent: "#a05a3a", accent2: "#c98d6c", bg1: "#f1e3d7", bg2: "#dcb59c" },
    ferret: { accent: "#5b4636", accent2: "#8d7260", bg1: "#e7ddd0", bg2: "#c5b19c" }
};

/* Translator */
class Translator {
    constructor(texts) {
        this.texts = texts;
        this.code = "en";
    }
    get meta() { return this.texts.meta[this.code]; }
    get locale() { return this.meta.locale; }
    other() { return Object.keys(this.texts.meta).find(c => c !== this.code); }

    use(code) {
        this.code = code;
        document.documentElement.lang = code;
        document.documentElement.dir = this.meta.dir;
    }

    text(key, vars = {}) {
        let s = (this.texts[this.code] || {})[key] ?? this.texts.en[key] ?? key;
        for (const name in vars) s = s.split("{" + name + "}").join(vars[name]);
        return s;
    }

    applyToPage() {
        document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = this.text(el.dataset.i18n); });
        document.querySelectorAll("[data-i18n-ph]").forEach(el => { el.placeholder = this.text(el.dataset.i18nPh); });
    }
}

let i18n = null;
const tr = (key, vars) => i18n.text(key, vars);

/* State */
let DB = { profiles: [], active: null, settings: {} };
let S;
let view = "today";
let animate = true;
const cal = { month: new Date(), sel: null };
const dash = { p: "monthly", off: 0, subject: null, fresh: false };
const form = { id: null, type: "lecture", date: "", swatch: 0, chapterId: null };
const dp = { month: new Date() };
let pEdit = null, pImg = null, pBanner = null, pBannerPos = { x: 50, y: 50 }, pBannerDims = null;
let dragId = null;

/* Helpers */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfWeek = d => addDays(d, -((d.getDay() - WEEK_START + 7) % 7));
const fmt = (d, o) => d.toLocaleDateString(i18n.locale, o);
const today = () => ymd(new Date());
const dowLabels = style => [...Array(7)].map((_, i) => fmt(new Date(2023, 0, 1 + (WEEK_START + i) % 7), {
    weekday: style || (matchMedia("(max-width:700px)").matches ? "narrow" : "short")
}));
const byDate = d => S.tasks.filter(x => x.date === d);
const findTask = id => S.tasks.find(x => x.id === id);
const byDateAsc = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0);
const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0);
const isUniversity = level => ["bachelor", "master", "phd"].includes(level);
const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const pct = (n, total) => (total ? Math.min(100, Math.round(n / total * 100)) : 0);
const restart = (el, cls) => { el.classList.remove(cls); void el.getBoundingClientRect(); el.classList.add(cls); };

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mixHex = (a, b, w) => "#" + rgb(a).map((v, i) => Math.round(v * (1 - w) + rgb(b)[i] * w).toString(16).padStart(2, "0")).join("");
const onColor = h => { const [r, g, b] = rgb(h); return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.6 ? "#2a1d12" : "#fff8ee"; };

function toast(msg) {
    const el = $("#Toast");
    el.textContent = msg;
    el.classList.add("On");
    clearTimeout(toast.h);
    toast.h = setTimeout(() => el.classList.remove("On"), 2200);
}

function twoClick(btn, idleText, action) {
    if (btn.dataset.arm) { action(); return; }
    btn.dataset.arm = 1;
    btn.textContent = tr("task.sure");
    setTimeout(() => { if (btn.isConnected) { delete btn.dataset.arm; btn.textContent = idleText; } }, 2500);
}

function countUp() {
    if (matchMedia("(prefers-reduced-motion:reduce)").matches) return;
    $$(".Stat b, .Ring b").forEach(el => {
        const m = el.textContent.match(/^(\d+)(.*)$/);
        if (!m) return;
        const n = +m[1], suffix = m[2], t0 = performance.now();
        const step = now => {
            const p = Math.min(1, (now - t0) / 800);
            el.textContent = Math.round(n * (1 - (1 - p) ** 3)) + suffix;
            if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
}

/* Storage */
function load() {
    try { DB = JSON.parse(localStorage.getItem(KEYS.store)) || DB; } catch (e) {}
    DB.settings = DB.settings || {};
    i18n.use(DB.settings.lang && i18n.texts[DB.settings.lang] ? DB.settings.lang : "en");
    if (DB.settings.weekStart != null) WEEK_START = DB.settings.weekStart;

    if (!DB.profiles || !DB.profiles.length) {
        let old = null;
        try { old = JSON.parse(localStorage.getItem(KEYS.legacy)); } catch (e) {}
        DB.profiles = [{ id: "p1", name: tr("profile.defaultName"), img: null, tasks: (old && old.tasks) || [] }];
        DB.active = "p1";
    }
    DB.profiles.forEach(p => {
        p.tasks = p.tasks || [];
        p.colors = p.colors || {};
        p.boards = p.boards || {};
        p.academic = p.academic || {};
        p.banner = p.banner || null;
        p.bannerPos = p.bannerPos || { x: 50, y: 50 };
    });
    S = DB.profiles.find(p => p.id === DB.active) || DB.profiles[0];
    DB.active = S.id;
}

const save = () => {
    try { localStorage.setItem(KEYS.store, JSON.stringify(DB)); }
    catch (e) { toast(tr("settings.storageFull")); }
};

/* Appearance */
function applyTheme(mode, animated) {
    const root = document.documentElement;
    if (animated) {
        root.classList.add("Theme-Fade");
        setTimeout(() => root.classList.remove("Theme-Fade"), 500);
    }
    root.dataset.theme = mode;
    applyPalette();
    try { localStorage.setItem(KEYS.theme, mode); } catch (e) {}
}

function applyPalette() {
    const key = document.documentElement.dataset.theme === "dark" ? "darkPalette" : "palette";
    const p = DB.settings[key], st = document.documentElement.style;
    const names = ["--Primary-Background", "--Secondary-Background", "--Primary-Accent", "--Secondary-Accent", "--On-Accent"];
    if (!p) { names.forEach(n => st.removeProperty(n)); updateFavicon(); return; }
    st.setProperty("--Primary-Accent", p.accent);
    st.setProperty("--On-Accent", onColor(p.accent));
    st.setProperty("--Secondary-Accent", p.accent2);
    st.setProperty("--Primary-Background", p.bg1);
    st.setProperty("--Secondary-Background", p.bg2);
    updateFavicon();
}

function currentPalette() {
    const dark = document.documentElement.dataset.theme === "dark";
    return DB.settings[dark ? "darkPalette" : "palette"] || (dark ? DEFAULT_DARK_PALETTE : DEFAULT_PALETTE);
}

function presetPalette(id) {
    if (id === "dunes") return document.documentElement.dataset.theme === "dark" ? DEFAULT_DARK_PALETTE : null;
    const palette = PRESETS[id];
    return document.documentElement.dataset.theme === "dark"
        ? { ...DEFAULT_DARK_PALETTE, accent: palette.accent, accent2: palette.accent2 }
        : palette;
}

function updateFavicon() {
    const color = currentPalette().accent;
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'><rect width='64' height='64' rx='16' fill='${color}'/><g fill='none' stroke='${onColor(color)}' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' transform='translate(10 10) scale(1.8)'><path d='M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2z'/><path d='M12 6.5v13'/></g></svg>`;
    let link = $('link[rel="icon"]');
    if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
    link.href = APP_ICON || "data:image/svg+xml," + encodeURIComponent(svg);
}

function applyIcon() {
    updateFavicon();
    if (!APP_ICON) return;
    $("#LogoImg").src = APP_ICON;
    $("#LogoImg").hidden = false;
    $("#LogoMark").hidden = true;
    $("#Logo").classList.add("Icon");
}

function applyStaticTexts() {
    i18n.applyToPage();
    document.title = tr("doc.title");
    const chat = $("#Chat");
    if (chat) {
        chat.title = tr("chat.title");
        chat.setAttribute("aria-label", tr("chat.title"));
    }
    const burger = $("#Burger");
    if (burger) burger.setAttribute("aria-label", tr("menu.label"));
    const language = $("#Language");
    if (language) language.textContent = i18n.texts.meta[i18n.other()].name;
    const copyright = $("#Footer-Copyright");
    if (copyright) {
        const name = i18n.code === "ar" ? "سايفر كوف" : "Cipher Coff";
        copyright.innerHTML = tr("footer.managed", { name: `<b>${name}</b>` });
    }
}

function setLanguage(code, withAnimation = true) {
    i18n.use(code);
    DB.settings.lang = code;
    save();
    applyStaticTexts();
    render();
    if ($("#SettingsModal").classList.contains("On")) syncSettingsUI();
    if (withAnimation) {
        restart($(".App"), "Lang-Swap");
        restart($("#Logo"), "Flip");
        restart($(".Cup"), "Flip");
    }
}

/* Subject Colors */
function subjColor(name) {
    if (!name) return NEUTRAL;
    const i = S.colors[name];
    return SWATCHES[i != null ? i : hash(name) % SWATCHES.length];
}

const subjChip = name => {
    if (!name) return "";
    const c = subjColor(name);
    return `<span class="Chip" style="background:${c.bg};color:${c.fg}">${esc(name)}</span>`;
};

function taskHTML(task, dateLabel) {
    return `<div class="Task ${task.done ? "Done" : ""}" data-id="${task.id}" draggable="true">
        <div class="CHK" data-chk="${task.id}"></div>
        <div class="TT">${esc(task.title)}${task.note ? `<span class="NT">${tr("task.note")}</span>` : ""}</div>
        <div class="Meta">${dateLabel ? `<span class="Sub">${dateLabel}</span>` : ""}${task.teacher ? `<span class="Sub">${esc(task.teacher)}</span>` : ""}${subjChip(task.subject)}<span class="Tag">${tr("type." + task.type)}</span>${task.group ? `<span class="Tag">${esc(task.group)}</span>` : ""}</div>
    </div>`;
}

const taskList = (arr, emptyMsg, showDate) => arr.length
    ? arr.map(x => taskHTML(x, showDate ? x.date.slice(5) : "")).join("")
    : `<div class="Empty">${emptyMsg}</div>`;

function barRow(label, n, total, color, subject) {
    const p = pct(n, total);
    return `<div class="Brow ${subject ? "Click" : ""} ${subject && subject === dash.subject ? "Selrow" : ""}" ${subject ? `data-subj="${esc(subject)}"` : ""}>
        <div class="BL"><span>${esc(label)}</span><span class="Sub">${n}/${total} · ${p}%</span></div>
        <div class="Bar"><i style="width:${p}%;background:${color}"></i></div>
    </div>`;
}

function doneCounts() {
    const cnt = {};
    S.tasks.forEach(x => { if (x.done) { const d = x.date || x.doneAt; if (d) cnt[d] = (cnt[d] || 0) + 1; } });
    return cnt;
}

function streakOf(cnt) {
    let n = 0, d = new Date();
    if (!cnt[ymd(d)]) d = addDays(d, -1);
    while (cnt[ymd(d)]) { n++; d = addDays(d, -1); }
    return n;
}

/* Task Groups */
function groupsHTML() {
    const groups = {};
    S.tasks.filter(x => x.group || (!x.date && !x.done)).forEach(x => (groups[x.group || ""] = groups[x.group || ""] || []).push(x));
    const body = Object.keys(groups).sort().map(k => `<h3>${esc(k || tr("group.none"))} <span class="Sub">${groups[k].filter(x => x.done).length}/${groups[k].length}</span></h3>${taskList(groups[k], "")}`).join("");
    return body ? `<div class="Card Glass"><h2>${tr("group.title")}</h2>${body}</div>` : "";
}

function renderGroupChips() {
    const all = [...new Set(S.tasks.map(x => x.group).filter(Boolean))];
    $("#Groups").innerHTML = all.map(g => `<button type="button" class="SC" data-g="${esc(g)}">${esc(g)}</button>`).join("");
}

/* View: Today */
function renderToday() {
    const td = today(), list = byDate(td), done = list.filter(x => x.done).length;
    const overdue = S.tasks.filter(x => !x.done && x.date && x.date < td).sort(byDateAsc);
    const next = S.tasks.filter(x => x.date > td && x.date <= ymd(addDays(new Date(), 7))).sort(byDateAsc);
    const goal = +S.academic.dailyGoal || 0, a = S.academic;
    const barPct = goal ? pct(done, goal) : pct(done, list.length);
    const who = [a.school, isUniversity(a.level) ? a.major : "", a.year, a.term].filter(Boolean).join(" · ");
    const line = goal ? tr("today.goal", { done, goal, planned: list.length }) : tr("today.done", { done, planned: list.length });

    return `<div class="Grid Cols">
        <div class="Grid">
            <div class="Card Glass">
                <h2><bdi>${esc(S.name)}</bdi> · ${fmt(new Date(), { weekday: "long", day: "numeric", month: "long" })}</h2>
                ${who ? `<div class="Sub" style="margin:-6px 0 12px;white-space:normal"><bdi>${esc(who)}</bdi></div>` : ""}
                <div class="Bar" style="margin-bottom:12px"><i style="width:${barPct}%"></i></div>
                <div class="Sub" style="margin-bottom:10px">${line}</div>
                ${taskList(list, tr("today.empty"))}
            </div>
            ${overdue.length ? `<div class="Card Glass"><h2>${tr("today.overdue")}</h2>${taskList(overdue, "", true)}</div>` : ""}
        </div>
        <div class="Grid"><div class="Card Glass"><h2>${tr("today.next7")}</h2>${taskList(next, tr("today.none"), true)}</div>${groupsHTML()}</div>
    </div>`;
}

/* View: Calendar */
function renderCal() {
    const m = cal.month, mo = m.getMonth(), start = startOfWeek(new Date(m.getFullYear(), mo, 1));
    let cells = dowLabels().map(d => `<div class="DOW">${d}</div>`).join("");
    for (let i = 0; i < 42; i++) {
        const d = addDays(start, i), s = ymd(d), ts = byDate(s);
        const shown = ts.length > 3 ? 2 : ts.length;
        const pills = ts.slice(0, shown).map(x => {
            const c = subjColor(x.subject);
            return `<div class="Pill ${x.done ? "Done" : ""}" draggable="true" data-id="${x.id}" title="${esc(x.title)}" style="background:${c.bg};color:${c.fg}"><span>${esc(x.title)}</span></div>`;
        }).join("");
        cells += `<div class="Day ${d.getMonth() !== mo ? "Out" : ""} ${s === today() ? "Today" : ""} ${s === cal.sel ? "Sel" : ""}" data-d="${s}" style="--i:${i}">
            <div class="Dnum">${d.getDate()}</div>${pills}${ts.length > 3 ? `<div class="More">${tr("cal.more", { n: ts.length - 2 })}</div>` : ""}
        </div>`;
    }
    return `<div class="Grid Cols">
        <div class="Card Glass">
            <div class="Calhead">
                <button class="Button Ghost SM" data-nav="-1">${tr("cal.prev")}</button>
                <b>${fmt(m, { month: "long", year: "numeric" })}</b>
                <button class="Button Ghost SM" data-nav="1">${tr("cal.next")}</button>
            </div>
            <div class="Cal">${cells}</div>
        </div>
        <div class="Card Glass">
            <h2>${fmt(parse(cal.sel), { weekday: "long", day: "numeric", month: "short" })}</h2>
            ${taskList(byDate(cal.sel), tr("cal.noTasks"))}
            <div class="Row"><button class="Button" data-add="${cal.sel}">${tr("cal.add")}</button></div>
        </div>
    </div>`;
}

/* View: Dashboard & Subject Board */
function periodRange(p, off) {
    const now = new Date();
    if (p === "weekly") {
        const s = startOfWeek(addDays(now, off * 7)), e = addDays(s, 6);
        return { s, e, label: `${fmt(s, { day: "numeric", month: "short" })} – ${fmt(e, { day: "numeric", month: "short", year: "numeric" })}` };
    }
    if (p === "yearly") {
        const y = now.getFullYear() + off;
        return { s: new Date(y, 0, 1), e: new Date(y, 11, 31), label: String(y) };
    }
    const s = new Date(now.getFullYear(), now.getMonth() + off, 1);
    return { s, e: new Date(s.getFullYear(), s.getMonth() + 1, 0), label: fmt(s, { month: "long", year: "numeric" }) };
}

const level = c => (c ? "L" + Math.min(4, c) : "");
const weeksIn = (s, e) => Math.ceil((Math.round((e - startOfWeek(s)) / 864e5) + 1) / 7);

function weekHTML(s, cnt) {
    return '<div class="WK">' + [...Array(7)].map((_, i) => {
        const d = addDays(s, i), c = cnt[ymd(d)] || 0;
        return `<div class="WD ${level(c)}" style="--i:${i}" title="${ymd(d)}"><small>${fmt(d, { weekday: matchMedia("(max-width:700px)").matches ? "narrow" : "short" })}</small><b>${c}</b><small>${d.getDate()}</small></div>`;
    }).join("") + "</div>";
}

function monthHTML(s, e, cnt) {
    const first = startOfWeek(s);
    let h = dowLabels().map(d => `<div class="DOW">${d}</div>`).join("");
    for (let i = 0; i < weeksIn(s, e) * 7; i++) {
        const d = addDays(first, i), out = d < s || d > e, c = cnt[ymd(d)] || 0;
        h += `<div class="MC ${out ? "Out" : level(c)}" style="--i:${i}" title="${tr("dash.cell", { date: ymd(d), n: c })}"><span>${d.getDate()}</span>${c ? `<b>${c}</b>` : ""}</div>`;
    }
    return `<div class="MH">${h}</div>`;
}

function yearHTML(s, e, cnt) {
    const first = startOfWeek(s), cols = weeksIn(s, e);
    let h = "";
    for (let i = 0; i < cols * 7; i++) {
        const d = addDays(first, i), out = d < s || d > e, c = cnt[ymd(d)] || 0;
        h += `<i class="${level(c)}" style="--i:${i}${out ? ";visibility:hidden" : ""}" title="${tr("dash.cell", { date: ymd(d), n: c })}"></i>`;
    }
    return `<div class="Scroll"><div class="Heat" style="grid-template-columns:repeat(${cols},1fr);min-width:${cols * 13}px">${h}</div></div>`;
}

const mvBtn = (id, dir, cls, label) => `<button type="button" class="MV ${cls}" data-mv="${id}" data-dir="${dir}" aria-label="${label}" title="${label}"></button>`;

function boardHTML(subject) {
    const fresh = dash.fresh ? "Fresh" : "";
    dash.fresh = false;
    const same = x => (x.subject || "").toLowerCase() === subject.toLowerCase();
    const chapters = S.tasks.filter(x => x.type === "chapter" && same(x)).sort(byOrder);
    const lectures = S.tasks.filter(x => x.type === "lecture" && same(x));

    const lectureBox = x => `<div class="Lbox ${x.done ? "Done" : ""}" data-id="${x.id}">
        <div class="LT"><div class="CHK" data-chk="${x.id}"></div><span class="Lname" data-open="${x.id}" title="${tr("board.open")}">${esc(x.title)}</span></div>
        <div class="Sub">${x.date ? fmt(parse(x.date), { day: "numeric", month: "short" }) : tr("date.none")}${x.teacher ? " · " + esc(x.teacher) : ""}</div>
        <div class="Acts Spread">
            <button type="button" class="Mini" data-rn="${x.id}">${tr("board.rename")}</button>
            <span class="Acts">${mvBtn(x.id, -1, "E", tr("board.earlier"))}${mvBtn(x.id, 1, "L", tr("board.later"))}</span>
        </div>
    </div>`;

    const chapterBlock = ch => {
        const ls = lectures.filter(x => x.chapterId === ch.id).sort(byOrder), n = ls.filter(x => x.done).length;
        return `<div class="Chap ${ch.done ? "Cdone" : ""}" data-id="${ch.id}">
            <div class="Chead">
                <div class="Cinfo"><div class="CHK" data-chk="${ch.id}"></div><span class="Cname" data-open="${ch.id}" title="${tr("board.open")}">${esc(ch.title)}</span><span class="Sub">${tr("board.lectures", { done: n, total: ls.length })}</span></div>
                <div class="Acts">
                    <button type="button" class="Mini" data-rn="${ch.id}">${tr("board.rename")}</button>
                    <button type="button" class="Mini" data-addlec="${ch.id}">${tr("board.addLecture")}</button>
                    ${mvBtn(ch.id, -1, "U", tr("board.up"))}${mvBtn(ch.id, 1, "D", tr("board.down"))}
                </div>
            </div>
            <div class="Bar"><i style="width:${pct(n, ls.length)}%"></i></div>
            <div class="Lgrid">${ls.map(lectureBox).join("") || `<div class="Empty">${tr("board.noLectures")}</div>`}</div>
        </div>`;
    };

    const loose = lectures.filter(x => !chapters.some(ch => ch.id === x.chapterId)).sort(byOrder);
    const looseBlock = loose.length ? `<div class="Chap"><div class="Chead"><span class="Cname" style="cursor:default">${tr("board.unassigned")}</span></div><div class="Lgrid">${loose.map(lectureBox).join("")}</div></div>` : "";
    const sc = subjColor(subject);

    return `<div class="Card Glass Board ${fresh}">
        <div class="Bhead">
            <h2><span class="Chip" style="background:${sc.bg};color:${sc.fg}">${esc(subject)}</span> ${tr("board.title")}</h2>
            <div class="Acts">
                <button type="button" class="Button SM" data-addchap="1">${tr("board.addChapter")}</button>
                <button type="button" class="Button Ghost SM" data-boardclose="1">${tr("board.close")}</button>
            </div>
        </div>
        ${chapters.map(chapterBlock).join("") || (loose.length ? "" : `<div class="Empty">${tr("board.empty")}</div>`)}${looseBlock}
    </div>`;
}

function moveItem(id, dir) {
    const x = findTask(id), same = y => (y.subject || "").toLowerCase() === (x.subject || "").toLowerCase();
    const sibs = S.tasks.filter(y => y.type === x.type && same(y) && (x.type === "chapter" || (y.chapterId || null) === (x.chapterId || null))).sort(byOrder);
    const i = sibs.indexOf(x), j = i + dir;
    if (j < 0 || j >= sibs.length) return;
    sibs.splice(j, 0, sibs.splice(i, 1)[0]);
    sibs.forEach((y, k) => { y.order = k; });
    save();
    render();
}

function startRename(id, el) {
    const x = findTask(id);
    if (!x || !el) return;
    const input = document.createElement("input");
    input.className = "RN";
    input.value = x.title;
    el.replaceWith(input);
    input.focus();
    input.select();
    let finished = false;
    const finish = ok => {
        if (finished) return;
        finished = true;
        if (ok && input.value.trim()) { x.title = input.value.trim(); save(); }
        render();
    };
    input.onkeydown = e => { if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); };
    input.onblur = () => finish(true);
}

function renderDash() {
    const { s, e, label } = periodRange(dash.p, dash.off), a = ymd(s), b = ymd(e);
    const inRange = d => d >= a && d <= b;
    const cnt = doneCounts();
    const doneIn = S.tasks.filter(x => x.done && inRange(x.date || x.doneAt || ""));
    const planned = S.tasks.filter(x => inRange(x.date));
    const rate = pct(planned.filter(x => x.done).length, planned.length);

    const subs = {};
    planned.forEach(x => {
        const k = x.subject || tr("dash.noSubject");
        (subs[k] = subs[k] || { n: 0, total: 0, subject: x.subject }).total++;
        if (x.done) subs[k].n++;
    });
    const subjHTML = Object.keys(subs).map(k => barRow(k, subs[k].n, subs[k].total, subjColor(subs[k].subject).bg === NEUTRAL.bg ? "var(--L3)" : subjColor(subs[k].subject).bg, subs[k].subject)).join("") || `<div class="Empty">${tr("dash.noPlanned")}</div>`;

    const exams = S.tasks.filter(x => x.type === "exam" && !x.done && x.date >= today()).sort(byDateAsc).slice(0, 5);
    const examHTML = exams.map(x => {
        const n = Math.ceil((parse(x.date) - parse(today())) / 864e5);
        return `<div class="Task" data-id="${x.id}"><div class="TT">${esc(x.title)}</div>${subjChip(x.subject)}<span class="Chip" style="background:var(--Primary-Accent);color:var(--On-Accent)">${n === 0 ? tr("dash.today") : tr("dash.days", { n })}</span></div>`;
    }).join("") || `<div class="Empty">${tr("dash.noExams")}</div>`;

    const body = dash.p === "weekly" ? weekHTML(s, cnt) : dash.p === "monthly" ? monthHTML(s, e, cnt) : yearHTML(s, e, cnt);
    const tab = k => `<button data-per="${k}" class="${dash.p === k ? "On" : ""}">${tr("dash." + k)}</button>`;
    const typeCount = k => doneIn.filter(x => x.type === k).length;

    return `<div class="Grid">
        <div class="Card Glass Dashbar">
            <div class="SEG">${tab("weekly")}${tab("monthly")}${tab("yearly")}</div>
            <div class="Navrow"><button class="Button Ghost SM" data-doff="-1">${tr("cal.prev")}</button><b>${label}</b><button class="Button Ghost SM" data-doff="1">${tr("cal.next")}</button></div>
        </div>
        <div class="Grid Stats">
            <div class="Card Glass Stat"><b>${typeCount("lecture")}</b><span>${tr("dash.lectures")}</span></div>
            <div class="Card Glass Stat"><b>${typeCount("chapter")}</b><span>${tr("dash.chapters")}</span></div>
            <div class="Card Glass Stat"><b>${streakOf(cnt)}</b><span>${tr("dash.streak")}</span></div>
            <div class="Card Glass Stat"><b>${rate}%</b><span>${tr("dash.completion")}</span></div>
        </div>
        <div class="Card Glass">
            <h2>${tr("dash.activity")} · ${label}</h2>${body}
            <div class="Leg">${tr("dash.less")} <i style="background:var(--L0)"></i><i class="L1"></i><i class="L2"></i><i class="L3"></i><i class="L4"></i> ${tr("dash.more")}</div>
        </div>
        <div class="Grid Cols">
            <div class="Card Glass"><h2>${tr("dash.bySubject")}</h2>${subjHTML}<div class="Sub" style="white-space:normal">${tr("board.hint")}</div></div>
            <div class="Card Glass"><h2>${tr("dash.exams")}</h2>${examHTML}</div>
        </div>
        ${dash.subject ? boardHTML(dash.subject) : ""}
    </div>`;
}

/* View: Profile */
function ringHTML(percent, label, sub) {
    const C = 2 * Math.PI * 44;
    return `<div class="Card Glass Ringcard">
        <div class="Ring">
            <svg viewBox="0 0 100 100"><circle class="RT" cx="50" cy="50" r="44"/><circle class="RF" cx="50" cy="50" r="44" style="--c:${C};stroke-dasharray:${C};stroke-dashoffset:${C * (1 - percent / 100)}"/></svg>
            <b>${percent}%</b>
        </div>
        <div><h3 class="RL">${label}</h3><div class="Sub">${sub}</div></div>
    </div>`;
}

function renderMe() {
    const a = S.academic, td = today(), now = new Date();
    const todayList = byDate(td), todayDone = todayList.filter(x => x.done).length, goal = +a.dailyGoal || 0;
    const ws = startOfWeek(now), wa = ymd(ws), wb = ymd(addDays(ws, 6));
    const weekList = S.tasks.filter(x => x.date >= wa && x.date <= wb), weekDone = weekList.filter(x => x.done).length;
    const doneAll = S.tasks.filter(x => x.done).length;
    const todayTotal = goal || todayList.length;

    const typeBars = ["lecture", "chapter", "exam", "other"].map(k => {
        const all = S.tasks.filter(x => x.type === k);
        return barRow(tr("types." + k), all.filter(x => x.done).length, all.length, "var(--L3)");
    }).join("");

    const subs = {};
    S.tasks.forEach(x => {
        if (x.subject) {
            (subs[x.subject] = subs[x.subject] || { n: 0, total: 0 }).total++;
            if (x.done) subs[x.subject].n++;
        }
    });
    const subjNames = Object.keys(subs).sort((p, q) => subs[q].total - subs[p].total);
    const subjBars = subjNames.slice(0, 6).map(k => barRow(k, subs[k].n, subs[k].total, subjColor(k).bg)).join("") || `<div class="Empty">${tr("me.noData")}</div>`;

    const facts = [
        ["settings.school", a.school],
        ["settings.major", isUniversity(a.level) ? a.major : ""],
        ["settings.level", a.level ? tr("level." + a.level) : ""],
        ["settings.year", a.year],
        ["settings.term", a.term],
        ["settings.grad", a.grad],
        ["settings.gpa", a.gpa],
        ["settings.dailyGoal", a.dailyGoal]
    ].filter(f => f[1]);
    const factsHTML = facts.length ? `<div class="Facts">${facts.map(f => `<div class="Fact"><span>${tr(f[0])}</span><b>${esc(f[1])}</b></div>`).join("")}</div>` : `<div class="Empty">${tr("me.noFacts")}</div>`;
    const who = [a.school, isUniversity(a.level) ? a.major : ""].filter(Boolean).join(" · ");

    return `<div class="Grid">
        <div class="Card Glass Hero">
            <div class="Banner" ${S.banner ? `style="background-image:url(${S.banner});background-position:${S.bannerPos.x}% ${S.bannerPos.y}%"` : ""}></div>
            <div class="Hero-Body">
                ${avatar(S, "XL")}
                <div class="Hero-Text"><h2 class="Pname">${esc(S.name)}</h2><div class="Sub" style="white-space:normal">${esc(who)}</div></div>
                <div class="Hero-Actions">
                    <button class="Button" data-me="edit">${tr("me.edit")}</button>
                    <button class="Button Ghost" data-me="details">${tr("me.details")}</button>
                </div>
            </div>
        </div>
        <div class="Grid Rings">
            ${ringHTML(pct(todayDone, todayTotal), tr("me.today"), tr("me.ringSub", { done: todayDone, total: todayTotal }))}
            ${ringHTML(pct(weekDone, weekList.length), tr("me.week"), tr("me.ringSub", { done: weekDone, total: weekList.length }))}
            ${ringHTML(pct(doneAll, S.tasks.length), tr("me.overall"), tr("me.ringSub", { done: doneAll, total: S.tasks.length }))}
        </div>
        <div class="Grid Stats">
            <div class="Card Glass Stat"><b>${doneAll}</b><span>${tr("me.doneTotal")}</span></div>
            <div class="Card Glass Stat"><b>${S.tasks.length}</b><span>${tr("me.totalTasks")}</span></div>
            <div class="Card Glass Stat"><b>${streakOf(doneCounts())}</b><span>${tr("dash.streak")}</span></div>
            <div class="Card Glass Stat"><b>${subjNames.length}</b><span>${tr("me.subjectCount")}</span></div>
        </div>
        <div class="Grid Cols">
            <div class="Grid">
                <div class="Card Glass"><h2>${tr("me.byType")}</h2>${typeBars}</div>
                <div class="Card Glass"><h2>${tr("me.subjects")}</h2>${subjBars}</div>
            </div>
            <div class="Grid">
                <div class="Card Glass"><h2>${tr("me.facts")}</h2>${factsHTML}</div>
                <div class="Card Glass"><h2>${tr("me.goal")}</h2>${a.goal ? `<div class="Goaltext">${esc(a.goal)}</div>` : `<div class="Empty">${tr("me.noGoal")}</div>`}</div>
            </div>
        </div>
    </div>`;
}

/* Render */
function render() {
    $("#Profile").innerHTML = avatar(S) + "<span>" + esc(S.name) + "</span>";
    const main = $("#Main");
    main.className = animate ? "App-main Anim" : "App-main";
    main.innerHTML = { today: renderToday, calendar: renderCal, dashboard: renderDash, profile: renderMe, board: renderBoard }[view]();
    $("#FAB").hidden = view === "board";
    if (view === "board") mountBoard();
    if (animate) { countUp(); animate = false; }
    $$("#Navigation button").forEach(b => b.classList.toggle("On", b.dataset.view === view));
}

/* Task Renderer */
function setType(type) {
    form.type = type;
    $$("#F-Type button").forEach(b => b.classList.toggle("On", b.dataset.type === type));
}

function setDate(s) {
    form.date = s;
    dp.month = s ? parse(s) : new Date();
    $("#F-Date").textContent = !s ? tr("date.none") : fmt(parse(s), { weekday: "short", day: "numeric", month: "long", year: "numeric" });
}

function renderSwatches() {
    $("#Swatches").innerHTML = SWATCHES.map((c, i) => `<button type="button" data-sw="${i}" title="${tr("swatch." + i)}" class="${i === form.swatch ? "On" : ""}" style="background:${c.bg}"></button>`).join("");
}

function renderSubjectChips() {
    const all = [...new Set(S.tasks.map(x => x.subject).filter(Boolean))];
    $("#Subjects").innerHTML = all.map(s => `<button type="button" class="SC" data-s="${esc(s)}">${esc(s)}</button>`).join("");
}

const nextTitle = title => (/\d+(?!.*\d)/.test(title) ? title.replace(/(\d+)(?!.*\d)/, n => +n + 1) : null);

function renderSeries() {
    const subj = $("#F-Subject").value.trim(), seen = [];
    (subj ? S.tasks.filter(x => x.type === form.type && (x.subject || "").toLowerCase() === subj.toLowerCase()) : [])
        .forEach(x => { if (!seen.includes(x.title)) seen.push(x.title); });
    $("#SeriesBox").style.display = seen.length ? "" : "none";
    $("#Series-Label").textContent = tr("task.continueIn", { type: tr("types." + form.type), subject: subj });
    const nxt = seen.length ? nextTitle(seen[seen.length - 1]) : null;
    const chip = (title, cls) => `<button type="button" class="SC ${cls || ""}" data-title="${esc(title)}">${cls ? tr("task.next", { title: esc(title) }) : esc(title)}</button>`;
    $("#Series").innerHTML = (nxt && !seen.includes(nxt) ? chip(nxt, "Next") : "") + seen.slice(-10).reverse().map(x => chip(x)).join("");
}

function renderChapters() {
    const subj = $("#F-Subject").value.trim(), show = form.type !== "chapter";
    $("#ChapterBox").style.display = show ? "" : "none";
    if (!show) return;
    const list = S.tasks.filter(x => x.type === "chapter" && subj && (x.subject || "").toLowerCase() === subj.toLowerCase()).sort(byOrder);
    const chip = (id, label) => `<button type="button" class="SC ${(form.chapterId || "") === id ? "On" : ""}" data-chap="${id}">${esc(label)}</button>`;
    $("#Chapters").innerHTML = list.length
        ? chip("", tr("task.noChapter")) + list.map(c => chip(c.id, c.title)).join("")
        : `<span class="Sub" style="white-space:normal">${tr("task.noChapters")}</span>`;
}

function getTeachersForSubject(subject) {
    if (!subject) return [];
    return [...new Set(S.tasks
        .filter(x => x.teacher && (x.subject || "").toLowerCase() === subject.toLowerCase())
        .map(x => x.teacher.trim())
        .filter(Boolean)
    )];
}

function renderTeacherChips() {
    const subj = $("#F-Subject").value.trim();
    const teachers = getTeachersForSubject(subj);
    $("#Teachers").innerHTML = teachers.length
        ? teachers.map(t => `<button type="button" class="SC" data-teacher="${esc(t)}">${esc(t)}</button>`).join("")
        : "";
}

function syncSubject(resetSwatch) {
    const name = $("#F-Subject").value.trim();
    if (name && S.colors[name] != null) form.swatch = S.colors[name];
    else if (resetSwatch) form.swatch = name ? hash(name) % SWATCHES.length : 0;
    if (form.chapterId) {
        const ch = findTask(form.chapterId);
        if (!ch || (ch.subject || "").toLowerCase() !== name.toLowerCase()) form.chapterId = null;
    }
    if (!form.id && name && !$("#F-Teacher").value) {
        const last = [...S.tasks].reverse().find(x => x.teacher && (x.subject || "").toLowerCase() === name.toLowerCase());
        if (last) $("#F-Teacher").value = last.teacher;
    }
    renderSwatches();
    renderSeries();
    renderChapters();
    renderTeacherChips();
}

function openTask(id, date, preset) {
    const task = id ? findTask(id) : null;
    form.id = id;
    $("#Modal-Title").textContent = tr(task ? "task.edit" : "task.new");
    setType(task ? task.type : (preset && preset.type) || "lecture");
    $("#F-Subject").value = task ? task.subject : (preset && preset.subject) || "";
    $("#F-Title").value = task ? task.title : "";
    $("#F-Notes").value = task ? task.note : "";
    $("#F-Teacher").value = task ? task.teacher || "" : "";
    form.chapterId = task ? task.chapterId || null : (preset && preset.chapterId) || null;
    setDate(task ? task.date : (date ?? today()));
    $("#F-Group").value = task ? task.group || "" : "";
    renderGroupChips();
    $("#DP").classList.remove("On");
    renderSubjectChips();
    syncSubject(true);
    const del = $("#F-Delete");
    del.style.display = task ? "" : "none";
    del.textContent = tr("task.delete");
    delete del.dataset.arm;
    $("#Modal").classList.add("On");
    $("#F-Title").focus();
}

function saveTask() {
    const title = $("#F-Title").value.trim();
    if (!title) { $("#F-Title").focus(); return null; }
    const subject = $("#F-Subject").value.trim();
    if (subject) S.colors[subject] = form.swatch;
    const data = {
        title,
        type: form.type,
        date: form.date,
        subject,
        note: $("#F-Notes").value,
        teacher: $("#F-Teacher").value.trim(),
        chapterId: form.type !== "chapter" ? form.chapterId : null,
        group: $("#F-Group").value.trim()
    };
    if (form.id) Object.assign(findTask(form.id), data);
    else S.tasks.push({ id: form.id = uid(), done: false, doneAt: null, order: Date.now(), ...data });
    save();
    closeModals();
    render();
    return form.id;
}

const closeModals = () => {
    $("#Modal").classList.remove("On");
    profileClose();
    closeSettings();
    closeReport();
};

function renderDP() {
    const y = dp.month.getFullYear(), m = dp.month.getMonth(), start = startOfWeek(new Date(y, m, 1));
    let h = `<div class="Calhead"><button type="button" class="Button Ghost SM" data-dm="-1">${tr("cal.prev")}</button><b>${fmt(dp.month, { month: "long", year: "numeric" })}</b><button type="button" class="Button Ghost SM" data-dm="1">${tr("cal.next")}</button></div><div class="Cal">`;
    h += dowLabels("narrow").map(d => `<div class="DOW">${d}</div>`).join("");
    for (let i = 0; i < 42; i++) {
        const d = addDays(start, i), s = ymd(d);
        h += `<button type="button" class="DPD ${d.getMonth() !== m ? "Out" : ""} ${s === today() ? "Today" : ""} ${s === form.date ? "Sel" : ""}" data-ds="${s}">${d.getDate()}</button>`;
    }
    h += `</div><div class="Row" style="margin-top:10px;justify-content:flex-start"><button type="button" class="Button Ghost SM" data-ds="${today()}">${tr("date.today")}</button><button type="button" class="Button Ghost SM" data-ds="${ymd(addDays(new Date(), 1))}">${tr("date.tomorrow")}</button><button type="button" class="Button Ghost SM" data-ds="">${tr("date.none")}</button></div>`;
    $("#DP").innerHTML = h;
}

/* Profile */
function avatar(p, size = "") {
    return `<span class="AV ${size}">${p.img ? `<img src="${p.img}" alt="">` : esc((p.name || "?").trim().charAt(0).toUpperCase())}</span>`;
}

function renderProfileList() {
    $("#ProfileList").innerHTML = DB.profiles.map(p => `<div class="Prow ${p.id === DB.active ? "On" : ""}" data-p="${p.id}">${avatar(p)}<b>${esc(p.name)}</b><span class="Sub">${tr("profile.tasks", { n: p.tasks.length })}</span>
        <button class="Button Ghost" data-ren="${p.id}">${tr("profile.edit")}</button><button class="Button Ghost" data-del="${p.id}" ${DB.profiles.length < 2 ? "disabled" : ""}>${tr("profile.remove")}</button>
    </div>`).join("");
}

function renderPreviews() {
    $("#Profile-Preview").innerHTML = pImg ? `<img src="${pImg}" alt="">` : esc(($("#Profile-Name").value.trim().charAt(0) || "?").toUpperCase());
    const bp = $("#Photo-BannerPreview");
    bp.style.backgroundImage = pBanner ? `url(${pBanner})` : "";
    bp.style.backgroundPosition = pBanner ? `${pBannerPos.x}% ${pBannerPos.y}%` : "";
}

function openProfiles(editId) {
    renderProfileList();
    if (editId) beginEdit(editId);
    else { renderPreviews(); $("#Profile-Add").textContent = tr("profile.create"); }
    $("#ProfileModal").classList.add("On");
}

function beginEdit(id) {
    const p = DB.profiles.find(x => x.id === id);
    pEdit = id;
    pImg = p.img || null;
    pBanner = p.banner || null;
    pBannerPos = { ...(p.bannerPos || { x: 50, y: 50 }) };
    loadBannerDims();
    $("#Profile-Name").value = p.name;
    $("#Profile-Add").textContent = tr("profile.save");
    renderPreviews();
}

function profileClose() {
    $("#ProfileModal").classList.remove("On");
    pEdit = null;
    pImg = null;
    pBanner = null;
    pBannerPos = { x: 50, y: 50 };
    pBannerDims = null;
    $("#Profile-Name").value = "";
    $("#Profile-Add").textContent = tr("profile.create");
    renderPreviews();
}

function switchProfile(id) {
    DB.active = id;
    S = DB.profiles.find(p => p.id === id);
    cal.sel = today();
    cal.month = new Date();
    save();
    animate = true;
    render();
    profileClose();
}

function readImage(file, w, h, quality, done) {
    const r = new FileReader();
    r.onload = () => {
        const im = new Image();
        im.onload = () => {
            const c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k;
            c.getContext("2d").drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, 0, 0, w, h);
            done(c.toDataURL("image/jpeg", quality));
        };
        im.onerror = () => toast(tr("profile.imageError"));
        im.src = r.result;
    };
    r.readAsDataURL(file);
}

/* Settings & Custom Color Picker */
function readBanner(file, done) {
    const r = new FileReader();
    r.onload = () => {
        const im = new Image();
        im.onload = () => {
            const k = Math.min(1, 1200 / Math.max(im.width, im.height)), w = Math.round(im.width * k), h = Math.round(im.height * k);
            const c = document.createElement("canvas");
            c.width = w;
            c.height = h;
            const ctx = c.getContext("2d");
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, w, h);
            ctx.drawImage(im, 0, 0, w, h);
            done({ url: c.toDataURL("image/jpeg", .74), w, h });
        };
        im.onerror = () => toast(tr("profile.imageError"));
        im.src = r.result;
    };
    r.readAsDataURL(file);
}

function loadBannerDims() {
    pBannerDims = null;
    if (!pBanner) return;
    const im = new Image();
    im.onload = () => { pBannerDims = { w: im.width, h: im.height }; };
    im.src = pBanner;
}

let bannerDrag = null;
const bprev = $("#Photo-BannerPreview");
bprev.addEventListener("pointerdown", e => {
    if (!pBanner || !pBannerDims) return;
    bannerDrag = { x: e.clientX, y: e.clientY, px: pBannerPos.x, py: pBannerPos.y };
    bprev.setPointerCapture(e.pointerId);
    bprev.classList.add("Grabbing");
});
bprev.addEventListener("pointermove", e => {
    if (!bannerDrag) return;
    const box = bprev.getBoundingClientRect(), k = Math.max(box.width / pBannerDims.w, box.height / pBannerDims.h);
    const rangeX = pBannerDims.w * k - box.width, rangeY = pBannerDims.h * k - box.height;
    const clamp = v => Math.max(0, Math.min(100, v));
    if (rangeX > 1) pBannerPos.x = clamp(bannerDrag.px - (e.clientX - bannerDrag.x) / rangeX * 100);
    if (rangeY > 1) pBannerPos.y = clamp(bannerDrag.py - (e.clientY - bannerDrag.y) / rangeY * 100);
    renderPreviews();
});
["pointerup", "pointercancel"].forEach(ev => bprev.addEventListener(ev, () => { bannerDrag = null; bprev.classList.remove("Grabbing"); }));

const samePalette = (a, b) => ["accent", "accent2", "bg1", "bg2"].every(k => a[k].toLowerCase() === b[k].toLowerCase());

function syncSettingsUI() {
    const cur = currentPalette();
    $("#Settings-Language").innerHTML = Object.keys(i18n.texts.meta).map(c => `<button type="button" data-lang="${c}" class="${c === i18n.code ? "On" : ""}">${i18n.texts.meta[c].name}</button>`).join("");
    $$("#Settings-Theme button").forEach(b => b.classList.toggle("On", b.dataset.theme === document.documentElement.dataset.theme));
    $("#Settings-Palettes").innerHTML = Object.keys(PRESETS).map(id => {
        const p = presetPalette(id) || (document.documentElement.dataset.theme === "dark" ? DEFAULT_DARK_PALETTE : DEFAULT_PALETTE);
        return `<button type="button" class="Palette ${samePalette(p, cur) ? "On" : ""}" data-pal="${id}"><span class="Dots"><i style="background:${p.bg2}"></i><i style="background:${p.accent2}"></i><i style="background:${p.accent}"></i></span>${tr("pal." + id)}</button>`;
    }).join("");
    renderPicker();
    $$("#Settings-Week button").forEach(b => b.classList.toggle("On", +b.dataset.week === WEEK_START));
    $$("#Settings-Level button").forEach(b => b.classList.toggle("On", b.dataset.level === S.academic.level));
    $$("#SettingsModal [data-k]").forEach(el => { el.value = S.academic[el.dataset.k] || ""; });
    $("#MajorBox").style.display = isUniversity(S.academic.level) ? "" : "none";
    $("#Settings-Who").textContent = S.name;
}

function openSettings() {
    syncSettingsUI();
    $("#SettingsModal").classList.add("On");
}

function closeSettings() {
    if ($("#SettingsModal").classList.contains("On")) {
        $("#SettingsModal").classList.remove("On");
        render();
    }
}

function setPalette(p) {
    const key = document.documentElement.dataset.theme === "dark" ? "darkPalette" : "palette";
    DB.settings[key] = p;
    save();
    applyPalette();
    syncSettingsUI();
}

const ROLES = [["accent", "settings.accent"], ["accent2", "settings.accent2"], ["bg1", "settings.bg"], ["bg2", "settings.glow"]];
const SHADES = [
    "#e9e7e2", "#cdc8bf", "#a8a49a", "#6d6a63", "#ebe3d4", "#d9c5a3", "#c9a56b", "#b99063", "#8f6240",
    "#dcb59c", "#c98d6c", "#a05a3a", "#8d7260", "#5b4636", "#e5e8e3", "#93a199", "#5d6b64"
];
const cp = { role: "accent", h: 0, s: 0, v: 0 };
const roleColor = role => currentPalette()[role];

function hsvToHex(h, s, v) {
    const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

function hexToHsv(hex) {
    const [r, g, b] = rgb(hex).map(x => x / 255), max = Math.max(r, g, b), d = max - Math.min(r, g, b);
    let h = 0;
    if (d) h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: max ? d / max : 0, v: max };
}

function paintPicker() {
    const hex = hsvToHex(cp.h, cp.s, cp.v);
    $("#CP-SV").style.background = `linear-gradient(to top,#000,transparent),linear-gradient(to right,#fff,hsl(${cp.h},100%,50%))`;
    $("#CP-SVT").style.left = cp.s * 100 + "%";
    $("#CP-SVT").style.top = (1 - cp.v) * 100 + "%";
    $("#CP-SVT").style.background = hex;
    $("#CP-HUT").style.left = cp.h / 360 * 100 + "%";
    $("#CP-HUT").style.background = `hsl(${cp.h},100%,50%)`;
    $("#CP-Dot").style.background = hex;
    if (document.activeElement !== $("#CP-Hex")) $("#CP-Hex").value = hex;
}

function renderPicker() {
    Object.assign(cp, hexToHsv(roleColor(cp.role)));
    $("#Settings-Roles").innerHTML = ROLES.map(([k, label]) => `<button type="button" class="Role ${k === cp.role ? "On" : ""}" data-role="${k}"><i style="background:${roleColor(k)}"></i><span>${tr(label)}</span></button>`).join("");
    $("#CP-Shades").innerHTML = SHADES.map(c => `<button type="button" data-shade="${c}" title="${c}" style="background:${c}"></button>`).join("");
    paintPicker();
}

function setColor(hex, persist) {
    const key = document.documentElement.dataset.theme === "dark" ? "darkPalette" : "palette";
    DB.settings[key] = { ...currentPalette(), [cp.role]: hex };
    applyPalette();
    $$("#Settings-Palettes .Palette").forEach(b => b.classList.remove("On"));
    const dot = $(`#Settings-Roles [data-role="${cp.role}"] i`);
    if (dot) dot.style.background = hex;
    if (persist) save();
}

function dragOn(el, onMove) {
    const move = e => {
        const r = el.getBoundingClientRect();
        onMove(Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)));
    };
    el.addEventListener("pointerdown", e => { el.setPointerCapture(e.pointerId); move(e); el.onpointermove = move; });
    ["pointerup", "pointercancel"].forEach(ev => el.addEventListener(ev, () => { el.onpointermove = null; save(); }));
}

/* Export, Import & Report */
function exportAll() {
    const everything = {
        app: "StudyDeck",
        version: 5,
        exportedAt: new Date().toISOString(),
        theme: document.documentElement.dataset.theme,
        settings: DB.settings,
        activeProfile: DB.active,
        profiles: DB.profiles
    };
    const blob = new Blob([JSON.stringify(everything, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `studydeck-backup-${ymd(new Date())}.json`;
    a.click();
}

function buildReport() {
    const a = S.academic, done = S.tasks.filter(x => x.done).sort(byDateAsc), lines = [];
    const info = [a.school, isUniversity(a.level) ? a.major : "", a.level ? tr("level." + a.level) : "", a.year, a.term].filter(Boolean).join(" · ");
    lines.push(`${tr("report.title")} · ${S.name}`);
    if (info) lines.push(info);
    lines.push(tr("report.generated", { date: ymd(new Date()) }));
    lines.push(tr("report.summary", { done: done.length, total: S.tasks.length, pct: pct(done.length, S.tasks.length) }), "-".repeat(34));
    if (!done.length) { lines.push(tr("report.none")); return lines.join("\n"); }
    const groups = {};
    done.forEach(x => { const k = x.subject || tr("dash.noSubject"); (groups[k] = groups[k] || []).push(x); });
    Object.keys(groups).forEach(k => {
        lines.push("", `## ${k} (${groups[k].length})`);
        groups[k].forEach(x => {
            const ch = x.chapterId && findTask(x.chapterId);
            lines.push(`- ${x.date} | ${tr("type." + x.type)} | ${x.title}${x.teacher ? " | " + x.teacher : ""}${ch ? " | " + tr("report.chapter", { title: ch.title }) : ""}`);
            if (x.note && x.note.trim()) x.note.trim().split("\n").forEach(n => lines.push("    " + n));
        });
    });
    return lines.join("\n");
}

function openReport() {
    $("#Report-Text").value = buildReport();
    $("#ReportModal").classList.add("On");
}

function closeReport() {
    $("#ReportModal").classList.remove("On");
}

async function copyReport() {
    const box = $("#Report-Text");
    try { await navigator.clipboard.writeText(box.value); }
    catch (e) { box.focus(); box.select(); document.execCommand("copy"); }
    toast(tr("report.copied"));
}

function importBackup(json) {
    if (!Array.isArray(json.profiles)) return importProfile(json);
    json.profiles.forEach(src => {
        const p = {
            id: src.id || uid(),
            name: src.name || "Imported",
            img: src.img || null,
            banner: src.banner || null,
            bannerPos: src.bannerPos || { x: 50, y: 50 },
            tasks: src.tasks || [],
            colors: src.colors || {},
            boards: src.boards || {},
            academic: src.academic || {}
        };
        const i = DB.profiles.findIndex(x => x.id === p.id);
        if (i >= 0) DB.profiles[i] = p; else DB.profiles.push(p);
    });
    if (json.settings) {
        Object.assign(DB.settings, json.settings);
        if (DB.settings.weekStart != null) WEEK_START = DB.settings.weekStart;
        applyPalette();
    }
    if (json.theme) applyTheme(json.theme, true);
    const active = DB.profiles.some(p => p.id === json.activeProfile) ? json.activeProfile : DB.profiles[0].id;
    switchProfile(active);
    setLanguage(DB.settings.lang && i18n.texts[DB.settings.lang] ? DB.settings.lang : i18n.code, false);
    if ($("#SettingsModal").classList.contains("On")) syncSettingsUI();
    toast(tr("settings.restored", { n: json.profiles.length }));
}

function importProfile(json) {
    const src = json.profile || json;
    if (!Array.isArray(src.tasks)) throw new Error("bad file");
    const p = {
        id: src.id || uid(),
        name: src.name || "Imported",
        img: src.img || null,
        banner: src.banner || null,
        tasks: src.tasks,
        colors: src.colors || {},
            boards: src.boards || {},
        academic: src.academic || {}
    };
    const i = DB.profiles.findIndex(x => x.id === p.id);
    if (i >= 0) DB.profiles[i] = p; else DB.profiles.push(p);
    switchProfile(p.id);
    toast(tr("settings.imported", { name: p.name }));
}

/* Event Listeners */
function bindEvents() {
    const main = $("#Main");

    main.addEventListener("click", e => {
        const chk = e.target.closest("[data-chk]");
        if (chk) {
            const task = findTask(chk.dataset.chk);
            task.done = !task.done;
            task.doneAt = task.done ? task.date || today() : null;
            save();
            render();
            if (task.done) { const el = $(`[data-chk="${task.id}"]`); if (el) el.classList.add("Pop"); }
            return;
        }
        const sj = e.target.closest("[data-subj]"); if (sj) { dash.subject = dash.subject === sj.dataset.subj ? null : sj.dataset.subj; dash.fresh = true; return render(); }
        const opn = e.target.closest("[data-open]"); if (opn) return openTask(opn.dataset.open);
        const rn = e.target.closest("[data-rn]"); if (rn) return startRename(rn.dataset.rn, rn.closest("[data-id]").querySelector(".Lname, .Cname"));
        const mv = e.target.closest("[data-mv]"); if (mv) return moveItem(mv.dataset.mv, +mv.dataset.dir);
        const al = e.target.closest("[data-addlec]"); if (al) { const ch = findTask(al.dataset.addlec); return openTask(null, null, { type: "lecture", subject: ch.subject, chapterId: ch.id }); }
        const ac = e.target.closest("[data-addchap]"); if (ac) return openTask(null, null, { type: "chapter", subject: dash.subject });
        const bc = e.target.closest("[data-boardclose]"); if (bc) { dash.subject = null; return render(); }
        const item = e.target.closest(".Pill, .Task"); if (item) return openTask(item.dataset.id);
        const nav = e.target.closest("[data-nav]"); if (nav) { cal.month = new Date(cal.month.getFullYear(), cal.month.getMonth() + +nav.dataset.nav, 1); return render(); }
        const add = e.target.closest("[data-add]"); if (add) return openTask(null, add.dataset.add);
        const day = e.target.closest(".Day"); if (day) { cal.sel = day.dataset.d; const d = parse(cal.sel); cal.month = new Date(d.getFullYear(), d.getMonth(), 1); return render(); }
        const per = e.target.closest("[data-per]"); if (per) { dash.p = per.dataset.per; dash.off = 0; animate = true; return render(); }
        const off = e.target.closest("[data-doff]"); if (off) { dash.off += +off.dataset.doff; animate = true; return render(); }
        const me = e.target.closest("[data-me]");
        if (me) {
            if (me.dataset.me === "edit") openProfiles(S.id);
            else { openSettings(); $("#Settings-Academic").scrollIntoView({ block: "start" }); }
        }
    });

    main.addEventListener("dragstart", e => {
        const el = e.target.closest("[data-id]");
        if (!el) return;
        dragId = el.dataset.id;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", dragId);
        el.classList.add("Dragging");
    });

    main.addEventListener("dragover", e => {
        const day = e.target.closest(".Day");
        if (!day || !dragId) return;
        e.preventDefault();
        $$(".Day.Drop").forEach(x => x !== day && x.classList.remove("Drop"));
        day.classList.add("Drop");
    });

    main.addEventListener("drop", e => {
        const day = e.target.closest(".Day");
        if (!day || !dragId) return;
        e.preventDefault();
        const task = findTask(dragId);
        task.date = day.dataset.d;
        save();
        render();
        toast(tr("task.moved", { date: fmt(parse(task.date), { day: "numeric", month: "short" }) }));
    });

    main.addEventListener("dragend", () => {
        dragId = null;
        $$(".Dragging, .Drop").forEach(x => x.classList.remove("Dragging", "Drop"));
    });

    $("#Navigation").onclick = e => {
        const v = e.target.dataset.view;
        if (v && v !== view) { view = v; animate = true; render(); }
    };
    $("#FAB").onclick = () => openTask(null, view === "calendar" ? cal.sel : null);

    function closeMenu() {
        $("#Tools").classList.remove("Open");
        $("#Burger").classList.remove("Open");
        $("#Burger").setAttribute("aria-expanded", "false");
    }
    function closeChat() { $("#ChatPop").classList.remove("On"); }

    $("#Burger").onclick = () => {
        const open = !$("#Tools").classList.contains("Open");
        closeChat();
        $("#Tools").classList.toggle("Open", open);
        $("#Burger").classList.toggle("Open", open);
        $("#Burger").setAttribute("aria-expanded", String(open));
    };
    $("#Chat").onclick = () => { closeMenu(); $("#ChatPop").classList.toggle("On"); };
    document.addEventListener("click", e => { if (!e.target.closest(".Header-End")) { closeMenu(); closeChat(); } });
    $("#Profile").onclick = () => { closeMenu(); openProfiles(); };
    $("#Language").onclick = () => { closeMenu(); setLanguage(i18n.other()); };
    $("#Settings").onclick = () => { closeMenu(); openSettings(); };

    $("#F-Type").onclick = e => {
        const b = e.target.closest("button");
        if (b) { setType(b.dataset.type); renderSeries(); renderChapters(); renderTeacherChips(); }
    };
    $("#F-Subject").oninput = () => syncSubject(false);
    $("#Subjects").onclick = e => { const b = e.target.closest("[data-s]"); if (b) { $("#F-Subject").value = b.dataset.s; syncSubject(true); } };
    $("#Swatches").onclick = e => { const b = e.target.closest("[data-sw]"); if (b) { form.swatch = +b.dataset.sw; renderSwatches(); } };
    $("#Series").onclick = e => { const b = e.target.closest("[data-title]"); if (b) { $("#F-Title").value = b.dataset.title; $("#F-Title").focus(); } };
    $("#Teachers").onclick = e => { const b = e.target.closest("[data-teacher]"); if (b) { $("#F-Teacher").value = b.dataset.teacher; $("#F-Teacher").focus(); } };
    $("#F-Date").onclick = () => { const box = $("#DP"); if (!box.classList.contains("On")) renderDP(); box.classList.toggle("On"); };
    $("#DP").onclick = e => {
        const m = e.target.closest("[data-dm]"); if (m) { dp.month = new Date(dp.month.getFullYear(), dp.month.getMonth() + +m.dataset.dm, 1); return renderDP(); }
        const d = e.target.closest("[data-ds]"); if (d) { setDate(d.dataset.ds); $("#DP").classList.remove("On"); }
    };
    $("#F-Save").onclick = saveTask;
    $("#F-Draw").onclick = () => { const id = saveTask(); if (id) openBoard(id); };
    $("#Groups").onclick = e => { const b = e.target.closest("[data-g]"); if (b) $("#F-Group").value = b.dataset.g; };
    $("#F-Cancel").onclick = closeModals;
    $("#F-Delete").onclick = e => twoClick(e.currentTarget, tr("task.delete"), () => {
        S.tasks = S.tasks.filter(x => x.id !== form.id);
        delete (S.boards || {})[form.id];
        save();
        closeModals();
        render();
    });
    $("#Modal").onclick = e => { if (e.target.id === "Modal") closeModals(); };
    $("#Chapters").onclick = e => { const b = e.target.closest("[data-chap]"); if (b) { form.chapterId = b.dataset.chap || null; renderChapters(); } };

    $("#Settings-Close").onclick = closeSettings;
    $("#SettingsModal").onclick = e => { if (e.target.id === "SettingsModal") closeSettings(); };
    $("#Settings-Language").onclick = e => { const b = e.target.closest("[data-lang]"); if (b && b.dataset.lang !== i18n.code) setLanguage(b.dataset.lang); };
    $("#Settings-Theme").onclick = e => { const b = e.target.closest("[data-theme]"); if (b) { applyTheme(b.dataset.theme, true); syncSettingsUI(); } };
    $("#Settings-Palettes").onclick = e => { const b = e.target.closest("[data-pal]"); if (b) setPalette(b.dataset.pal === "dunes" ? null : { ...presetPalette(b.dataset.pal) }); };
    $("#Settings-Reset").onclick = () => setPalette(null);

    dragOn($("#CP-SV"), (x, y) => { cp.s = x; cp.v = 1 - y; paintPicker(); setColor(hsvToHex(cp.h, cp.s, cp.v)); });
    dragOn($("#CP-Hue"), x => { cp.h = x * 360; paintPicker(); setColor(hsvToHex(cp.h, cp.s, cp.v)); });
    $("#Settings-Roles").onclick = e => { const b = e.target.closest("[data-role]"); if (b) { cp.role = b.dataset.role; renderPicker(); } };
    $("#CP-Shades").onclick = e => { const b = e.target.closest("[data-shade]"); if (b) { setColor(b.dataset.shade, true); renderPicker(); } };
    $("#CP-Hex").oninput = e => {
        let v = e.target.value.trim();
        if (!v.startsWith("#")) v = "#" + v;
        if (/^#[0-9a-f]{6}$/i.test(v)) { v = v.toLowerCase(); setColor(v, true); Object.assign(cp, hexToHsv(v)); paintPicker(); }
    };

    $("#Settings-Week").onclick = e => { const b = e.target.closest("[data-week]"); if (b) { WEEK_START = +b.dataset.week; DB.settings.weekStart = WEEK_START; save(); syncSettingsUI(); } };
    $("#Settings-Level").onclick = e => { const b = e.target.closest("[data-level]"); if (b) { S.academic.level = S.academic.level === b.dataset.level ? "" : b.dataset.level; save(); syncSettingsUI(); } };
    $("#SettingsModal").addEventListener("input", e => { const k = e.target.dataset.k; if (k) { S.academic[k] = e.target.value; save(); } });
    $("#Export").onclick = exportAll;
    $("#Report").onclick = openReport;
    $("#Report-Close").onclick = closeReport;
    $("#Report-Copy").onclick = copyReport;
    $("#ReportModal").onclick = e => { if (e.target.id === "ReportModal") closeReport(); };
    $("#Import").onclick = () => $("#File").click();
    $("#File").onchange = e => {
        const f = e.target.files[0];
        e.target.value = "";
        if (!f) return;
        const r = new FileReader();
        r.onload = () => { try { importBackup(JSON.parse(r.result)); } catch (x) { toast(tr("settings.invalid")); } };
        r.readAsText(f);
    };

    $("#Profile-Close").onclick = profileClose;
    $("#ProfileModal").onclick = e => { if (e.target.id === "ProfileModal") profileClose(); };
    $("#Profile-Name").oninput = renderPreviews;
    $("#Photo-Pick").onclick = () => $("#Photo-File").click();
    $("#Photo-Clear").onclick = () => { pImg = null; renderPreviews(); };
    $("#Photo-File").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) readImage(f, 160, 160, .82, d => { pImg = d; renderPreviews(); }); };
    $("#Banner-Pick").onclick = () => $("#Banner-File").click();
    $("#Banner-Clear").onclick = () => { pBanner = null; renderPreviews(); };
    $("#Banner-File").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) readBanner(f, d => { pBanner = d.url; pBannerDims = { w: d.w, h: d.h }; pBannerPos = { x: 50, y: 50 }; renderPreviews(); }); };
    $("#Profile-Add").onclick = () => {
        const name = $("#Profile-Name").value.trim();
        if (!name) return $("#Profile-Name").focus();
        if (pEdit) {
            const p = DB.profiles.find(x => x.id === pEdit);
            p.name = name;
            p.img = pImg;
            p.banner = pBanner;
            p.bannerPos = { ...pBannerPos };
            save();
            profileClose();
            render();
            return;
        }
        const p = { id: uid(), name, img: pImg, banner: pBanner, bannerPos: { ...pBannerPos }, tasks: [], colors: {}, academic: {} };
        DB.profiles.push(p);
        switchProfile(p.id);
    };
    $("#ProfileList").onclick = e => {
        const ren = e.target.closest("[data-ren]"); if (ren) { beginEdit(ren.dataset.ren); $("#Profile-Name").focus(); return; }
        const del = e.target.closest("[data-del]");
        if (del) {
            twoClick(del, tr("profile.remove"), () => {
                DB.profiles = DB.profiles.filter(x => x.id !== del.dataset.del);
                if (DB.active === del.dataset.del) switchProfile(DB.profiles[0].id);
                else { save(); renderProfileList(); }
            });
            return;
        }
        const row = e.target.closest("[data-p]");
        if (row && row.dataset.p !== DB.active) switchProfile(row.dataset.p);
    };

    document.addEventListener("keydown", e => { if (e.key === "Escape") { closeModals(); closeMenu(); closeChat(); } });

    const tip = document.createElement("div");
    tip.id = "Tip";
    document.body.appendChild(tip);
    let tipTimer = null, tipEl = null;
    function hideTip() { clearTimeout(tipTimer); tipEl = null; tip.classList.remove("On"); }
    document.addEventListener("mouseover", e => {
        const el = e.target.closest("[title],[data-tip]");
        if (!el || el === tipEl) return;
        hideTip();
        if (el.hasAttribute("title")) { el.dataset.tip = el.getAttribute("title"); el.removeAttribute("title"); }
        const text = el.dataset.tip;
        if (!text) return;
        tipEl = el;
        tipTimer = setTimeout(() => {
            tip.textContent = text;
            tip.classList.add("On");
            const r = el.getBoundingClientRect(), box = tip.getBoundingClientRect();
            let x = r.left + r.width / 2 - box.width / 2, y = r.top - box.height - 10;
            if (y < 8) y = r.bottom + 10;
            tip.style.left = Math.max(8, Math.min(innerWidth - box.width - 8, x)) + "px";
            tip.style.top = y + "px";
        }, 350);
    });
    document.addEventListener("mouseout", e => { if (tipEl && !tipEl.contains(e.relatedTarget)) hideTip(); });
    ["scroll", "mousedown", "keydown"].forEach(ev => document.addEventListener(ev, hideTip, true));
}

/* Initialization */
async function init() {
    const res = await fetch("Scripts/Language.json");
    const texts = await res.json();
    i18n = new Translator(texts);
    load();
    let savedTheme = null;
    try { savedTheme = localStorage.getItem(KEYS.theme); } catch (e) {}
    applyTheme(savedTheme || (matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light"));
    applyPalette();
    applyIcon();
    applyStaticTexts();
    cal.sel = today();
    bindEvents();
    render();
}

init();