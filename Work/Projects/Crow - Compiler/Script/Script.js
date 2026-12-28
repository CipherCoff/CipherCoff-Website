// Constants & Strings
const TIME_LIMIT_MS = 8000;

const STRINGS = {
    en: {
        "app.title": "Crow Compiler",
        "app.subtitle": "Write. Run. Read the result.",
        "app.theme": "Theme",
        "footer.developer": "Developed by",
        "editor.title": "01 — Developer",
        "editor.run": "Run",
        "editor.stop": "Stop",
        "editor.hint": "Ctrl/⌘ + Enter runs. Esc, then Tab, leaves the editor.",
        "output.title": "02 — Output",
        "output.terminal": "Terminal",
        "output.preview": "Preview",
        "output.clear": "Clear",
        "run.done": "Finished.",
        "run.stopped": "Stopped.",
        "run.noPython": "Python engine did not load. Check the connection and reload.",
        "developer": "Cipher Coff",
    },
    ar: {
        "app.title": "مترجم الغراب",
        "app.subtitle": "اكتب. شغِّل. اقرأ النتيجة.",
        "app.theme": "المظهر",
        "footer.developer": "تطوير",
        "editor.title": "01 — المحرِّر",
        "editor.run": "تشغيل",
        "editor.stop": "إيقاف",
        "editor.hint": "للتشغيل: Ctrl/⌘ + Enter. للخروج من المحرِّر: Esc ثم Tab.",
        "output.title": "02 — النتيجة",
        "output.terminal": "الطرفية",
        "output.preview": "المعاينة",
        "output.clear": "مسح",
        "run.done": "انتهى التنفيذ.",
        "run.stopped": "أُوقف التنفيذ.",
        "run.noPython": "تعذَّر تحميل محرك Python. تحقق من الاتصال ثم أعد التحميل.",
        "developer": "سايفر كوف",
    }
};

const Code = {
    python: 'name = input("Your name: ")\nprint(f"Hello, {name}")\n\nfor n in range(1, 6):\n    print(n, n ** 2)\n',
    html: '<h1>Hello</h1>\n<button id="Go">Count</button>\n',
    css: 'body { font-family: system-ui; padding: 2rem; }\nh1 { color: #6b4a32; }\n',
    js: 'let count = 0;\ndocument.getElementById("Go").onclick = () => console.log(++count);\nconsole.log("Ready");\n'
};

// Helpers
const get = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const set = (key, value) => { try { localStorage.setItem(key, value); } catch {} };
const $ = (id) => document.getElementById(id);

// DOM Elements
const Editor = $("Code-Editor");
const Terminal = $("Terminal-Output");
const Frame = $("Preview-Frame");
const Tabs = document.querySelectorAll("[data-tab]");

// State
let activeTab = "python";
let uiLang = get("lang") === "ar" ? "ar" : "en";
let cancelInput = null;
let escaped = false;

for (const key in Code) Code[key] = get("code." + key) ?? Code[key];

// Motion
const Indicator = document.querySelector(".Tab-Indicator");

function moveIndicator() {
    const Active = document.querySelector('[data-tab][aria-selected="true"]');
    if (!Active || !Indicator) return;
    Indicator.style.width = Active.offsetWidth + "px";
    Indicator.style.height = Active.offsetHeight + "px";
    Indicator.style.transform = `translate(${Active.offsetLeft}px, ${Active.offsetTop}px)`;
}

function withTransition(update) {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!document.startViewTransition || reduced) return update();
    document.startViewTransition(update);
}

// Theme Transition
const THEME_MS = 750;
let themeTransition = null;

// Spreads the new theme as a growing circle that starts at the theme button
function switchTheme(theme) {
    const Root = document.documentElement;
    const apply = () => { Root.dataset.theme = theme; set("theme", theme); };
    if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();

    const rect = $("Theme-Button").getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    Root.classList.add("Is-Theming");
    const transition = document.startViewTransition(apply);
    themeTransition = transition;
    transition.ready.then(() => {
        Root.animate(
            { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: THEME_MS, easing: "cubic-bezier(.7, 0, .2, 1)", pseudoElement: "::view-transition-new(root)" }
        );
    }).catch(() => {}); // A skipped transition still applies the theme
    transition.finished.finally(() => {
        if (themeTransition === transition) Root.classList.remove("Is-Theming");
    });
}

// Output & Views
function print(text, className = "") {
    const Line = document.createElement("span");
    Line.className = className;
    Line.textContent = text;
    Terminal.append(Line);
    Terminal.scrollTop = Terminal.scrollHeight;
}

function showOutput(view) {
    const isPreview = view === "preview";
    Terminal.hidden = isPreview;
    Frame.hidden = !isPreview;
    $("Terminal-Tab").setAttribute("aria-selected", !isPreview);
    $("Preview-Tab").setAttribute("aria-selected", isPreview);
}

function showTab(tab) {
    activeTab = tab;
    Editor.value = Code[tab];
    Editor.classList.remove("Is-Entering");
    void Editor.offsetWidth;
    Editor.classList.add("Is-Entering");
    Editor.setAttribute("aria-label", tab);
    Tabs.forEach((Tab) => Tab.setAttribute("aria-selected", Tab.dataset.tab === tab));
    moveIndicator();
}

function applyLanguage() {
    document.documentElement.lang = uiLang;
    document.documentElement.dir = uiLang === "ar" ? "rtl" : "ltr";
    document.querySelectorAll("[data-i18n]").forEach((El) => El.textContent = STRINGS[uiLang][El.dataset.i18n]);
    $("Lang-Button").textContent = uiLang === "ar" ? "English" : "العربية";
    moveIndicator();
}

// Runners
function askInput(promptText) {
    print(promptText);
    return new Promise((resolve, reject) => {
        const Field = document.createElement("input");
        Field.setAttribute("aria-label", promptText || "input");
        Terminal.append(Field);
        Field.focus();
        cancelInput = () => { Field.disabled = true; cancelInput = null; reject(new Error("stopped")); };
        Field.addEventListener("keydown", (event) => {
            if (event.key !== "Enter") return;
            const value = Field.value;
            Field.remove();
            print(value + "\n");
            cancelInput = null;
            Sk.execStart = new Date();
            resolve(value);
        });
    });
}

async function runPython() {
    showOutput("terminal");
    Terminal.textContent = "";
    if (!window.Sk) return print(STRINGS[uiLang]["run.noPython"], "Is-Error");
    Sk.configure({
        __future__: Sk.python3,
        output: (text) => print(text),
        inputfun: askInput,
        inputfunTakesPrompt: true,
        read: (file) => {
            const source = Sk.builtinFiles?.files[file];
            if (source === undefined) throw new Error("Module not available: " + file);
            return source;
        }
    });
    Sk.execLimit = TIME_LIMIT_MS;
    $("Run-Button").disabled = true;
    $("Stop-Button").disabled = false;
    try {
        await Sk.misceval.asyncToPromise(() => Sk.importMainWithBody("<stdin>", false, Code.python, true));
        print("\n" + STRINGS[uiLang]["run.done"], "Is-Note");
    } catch (error) {
        const message = String(error);
        print("\n" + (message.includes("stopped") ? STRINGS[uiLang]["run.stopped"] : message), "Is-Error");
    } finally {
        $("Run-Button").disabled = false;
        $("Stop-Button").disabled = true;
        cancelInput = null;
    }
}

function runWeb() {
    Terminal.textContent = "";
    const bridge = `const send=(t,e)=>parent.postMessage({t,e},"*");
["log","info","warn","error"].forEach(k=>console[k]=(...a)=>send(a.map(v=>{try{return typeof v==="object"?JSON.stringify(v):String(v)}catch{return String(v)}}).join(" "),k==="error"));
onerror=(m,s,line)=>send(m+" (line "+line+")",true);`;
    const script = Code.js.replace(/<\/script/gi, "<\\/script");
    const style = Code.css.replace(/<\/?style[^>]*>/gi, "");
    Frame.srcdoc = `<!doctype html><meta charset="utf-8"><script>${bridge}<\/script><body>${Code.html}<style>${style}</style><script>\n${script}\n<\/script>`;
    showOutput(activeTab === "js" ? "terminal" : "preview");
}

function run() {
    if ($("Run-Button").disabled) return;
    activeTab === "python" ? runPython() : runWeb();
}

// Events
addEventListener("message", (event) => {
    if (event.source === Frame.contentWindow && event.data) print(event.data.t + "\n", event.data.e ? "Is-Error" : "");
});

Tabs.forEach((Tab) => Tab.onclick = () => showTab(Tab.dataset.tab));

let previewTimer;
Editor.oninput = () => {
    Code[activeTab] = Editor.value;
    set("code." + activeTab, Editor.value);
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => {
        if ((activeTab === "html" || activeTab === "css") && !$("Run-Button").disabled) runWeb();
    }, 500);
};

Editor.onkeydown = (event) => {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        run();
    } else if (event.key === "Tab" && !event.shiftKey && !escaped) {
        event.preventDefault();
        Editor.setRangeText("    ", Editor.selectionStart, Editor.selectionEnd, "end");
        Editor.oninput();
    }
    escaped = event.key === "Escape";
};

$("Run-Button").onclick = run;
$("Stop-Button").onclick = () => cancelInput?.();
$("Clear-Button").onclick = () => { cancelInput?.(); Terminal.textContent = ""; Frame.srcdoc = ""; };
$("Terminal-Tab").onclick = () => showOutput("terminal");
$("Preview-Tab").onclick = () => showOutput("preview");
$("Lang-Button").onclick = () => { uiLang = uiLang === "en" ? "ar" : "en"; set("lang", uiLang);
    withTransition(applyLanguage);
    const Cup = $("Coffee-Cup");
    Cup.classList.remove("Is-Flipping");
    void Cup.getBoundingClientRect();
    Cup.classList.add("Is-Flipping");
};
$("Theme-Button").onclick = () => {
    const theme = document.documentElement.dataset.theme === "cold" ? "warm" : "cold";
    switchTheme(theme);
};

// Init
document.documentElement.dataset.theme = get("theme") || "warm";
applyLanguage();
showTab("python");
showOutput("terminal");

// Keeps the indicator aligned after font loading, wrapping and resizing
const TabObserver = new ResizeObserver(moveIndicator);
[$("Language-Tabs"), ...Tabs].forEach((El) => TabObserver.observe(El));