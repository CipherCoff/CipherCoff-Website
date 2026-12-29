// Projects shown as sections follow the portfolio's theme and language
(() => {
    // -1- Initialization

    const query = new URLSearchParams(location.search);
    if (!query.has("embed")) return;
    const Root = document.documentElement;
    let state = Object.fromEntries(query);
    let timers = [];
    Root.dataset.embed = "";

    // -2- Functions

    // 2.1 - Apply Appearance
    // Matches the project theme and language to the portfolio.

    function apply() {
        const dark = ["dark", "gothic", "cold"].includes(Root.dataset.theme);
        const themeControl = document.querySelector("#Theme-Toggle, #Theme-Button");
        const langControl = document.querySelector("#Lang-Toggle, #Lang-Button, #Language");
        if (dark !== (state.theme === "dark") || !Root.dataset.theme) {
            if (typeof applyTheme === "function") applyTheme(state.theme);
            else if (themeControl) themeControl.click();
            else Root.dataset.theme = state.theme;
        }
        if (Root.lang !== state.lang) {
            if (langControl) langControl.click();
            else Object.assign(Root, { lang: state.lang, dir: state.lang === "ar" ? "rtl" : "ltr" });
        }
    }

    // 2.2 - Restore Storage
    // Puts back the portfolio's saved choices.

    function restore() {
        Object.entries({ theme: state.storedTheme, lang: state.storedLang }).forEach(([key, value]) => {
            try { if (value) localStorage.setItem(key, value); } catch {}
        });
    }

    // 2.3 - Sync
    // Applies the appearance and retries while the project loads.

    function sync() {
        timers.forEach(clearTimeout);
        apply();
        timers = [setTimeout(apply, 900), setTimeout(apply, 2000), setTimeout(restore, 2200)];
    }

    // -3- Event Listeners

    window.addEventListener("message", (event) => {
        if (event.source !== window.parent || !event.data?.theme) return;
        state = event.data;
        sync();
    });
    window.addEventListener("load", sync);
})();
