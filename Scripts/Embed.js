// Projects shown as sections follow the portfolio's theme and language
(() => {
    const query = new URLSearchParams(location.search);
    if (!query.has("embed")) return;
    const Root = document.documentElement;
    let state = Object.fromEntries(query);
    let timers = [];
    Root.dataset.embed = "";

    // Each project switches through its own control, so its own translations and redraws run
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

    // The projects share storage with the portfolio, so its own choices are put back
    function restore() {
        Object.entries({ theme: state.storedTheme, lang: state.storedLang }).forEach(([key, value]) => {
            try { if (value) localStorage.setItem(key, value); } catch {}
        });
    }

    function sync() {
        timers.forEach(clearTimeout);
        apply();
        timers = [setTimeout(apply, 900), setTimeout(apply, 2000), setTimeout(restore, 2200)];
    }

    window.addEventListener("message", (event) => {
        if (event.source !== window.parent || !event.data?.theme) return;
        state = event.data;
        sync();
    });
    window.addEventListener("load", sync);
})();
