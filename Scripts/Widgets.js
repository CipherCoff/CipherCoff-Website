// Cipher Coff — Desktop Widgets and offline registration
const Widgets = (() => {
    // -1- Constants and Elements

    const Root = document.documentElement;
    const WEATHER_KEY = "cipher-weather";
    const SHOWN_KEY = "cipher-widgets";
    const WORDS = {
        en: { label: "Widgets", ask: "Show local weather", wait: "Loading…", fail: "Weather unavailable", old: "Saved", sky: ["Clear", "Cloudy", "Fog", "Rain", "Snow", "Storm"] },
        ar: { label: "الأدوات", ask: "اعرض طقس موقعي", wait: "جارٍ التحميل…", fail: "تعذّر جلب الطقس", old: "محفوظ", sky: ["صافٍ", "غائم", "ضباب", "مطر", "ثلج", "عاصفة"] }
    };
    const SHORTCUTS = [
        ["Terminal", "الطرفية", () => Desktop.open("terminal")],
        ["Work", "الأعمال", () => Desktop.open("work")],
        ["Contact", "تواصل", () => Desktop.open("contact")],
        ["Event Horizon", "أفق الحدث", () => Horizon.open()]
    ];
    const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });

    const Panel = make("aside", "Widgets");
    const Time = make("b", "Widget-Time");
    const Day = make("span");
    const Weather = make("button", "Widget Widget-Weather");
    Weather.type = "button";
    const Links = make("div", "Widget Widget-Links");
    const Clock = make("div", "Widget");
    Clock.append(Time, Day);
    Panel.append(Clock, Weather, Links);
    Panel.hidden = true; // off until "coff widget"
    try { Panel.hidden = localStorage.getItem(SHOWN_KEY) !== "1"; } catch {}
    document.getElementById("Main").prepend(Panel);

    let saved = null;
    let status = "";
    try { saved = JSON.parse(localStorage.getItem(WEATHER_KEY)); } catch {}

    // -2- Rendering

    const words = () => WORDS[Root.lang] || WORDS.en;
    const locale = () => (Root.lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB");

    // WMO weather codes grouped into the six sky words
    const sky = (code) => (code <= 1 ? 0 : code <= 3 ? 1 : code <= 48 ? 2 : code >= 95 ? 5 : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 4 : 3);

    function tick() {
        const now = new Date();
        Time.textContent = now.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit", hour12: true });
        Day.textContent = now.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "long" });
    }

    function render() {
        const text = words();
        Panel.setAttribute("aria-label", text.label);
        if (status || !saved) Weather.textContent = text[status || "ask"];
        else {
            const time = new Date(saved.at).toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" });
            Weather.replaceChildren(make("b", "", `${Math.round(saved.temp)}°C`), make("span", "", text.sky[sky(saved.code)]),
                make("small", "", `${text.old} ${time}`));
        }
        Links.replaceChildren(...SHORTCUTS.map(([en, ar, run]) => {
            const link = make("button", "", Root.lang === "ar" ? ar : en);
            link.type = "button";
            link.onclick = run;
            return link;
        }));
        tick();
    }

    // -3- Weather

    async function load({ coords }) {
        try {
            // Two decimals is about a kilometre, enough for weather
            const query = new URLSearchParams({ latitude: coords.latitude.toFixed(2), longitude: coords.longitude.toFixed(2), current: "temperature_2m,weather_code" });
            const response = await fetch(`https://api.open-meteo.com/v1/forecast?${query}`);
            if (!response.ok) throw new Error(response.status);
            const { current } = await response.json();
            saved = { temp: current.temperature_2m, code: current.weather_code, at: Date.now() };
            try { localStorage.setItem(WEATHER_KEY, JSON.stringify(saved)); } catch {}
            status = "";
        } catch {
            status = saved ? "" : "fail";
        }
        render();
    }

    // Location is requested only on click, never on page load
    Weather.addEventListener("click", () => {
        if (!navigator.geolocation) { status = "fail"; return render(); }
        status = "wait";
        render();
        navigator.geolocation.getCurrentPosition(load, () => { status = saved ? "" : "fail"; render(); }, { timeout: 10000 });
    });

    new MutationObserver(render).observe(Root, { attributeFilter: ["lang"] });
    setInterval(tick, 5000);
    render();

    // -4- Offline Support (needs https or localhost)

    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
        navigator.serviceWorker.register("sw.js").catch((error) => console.error("Offline support:", error));
    }

    // -5- Public Interface

    // Shows or hides the panel, remembers the choice and reports the new state
    function toggle() {
        Panel.hidden = !Panel.hidden;
        try { localStorage.setItem(SHOWN_KEY, Panel.hidden ? "0" : "1"); } catch {}
        return !Panel.hidden;
    }

    return { toggle };
})();
