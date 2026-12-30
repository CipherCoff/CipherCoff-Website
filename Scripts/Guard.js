// Cipher Coff — hides developer tool shortcuts on the live site. A deterrent, not security.
(() => {
    if (["localhost", "127.0.0.1", ""].includes(location.hostname)) return; // stays open while developing

    document.addEventListener("keydown", (event) => {
        const mod = event.ctrlKey || event.metaKey;
        const inspect = mod && (event.shiftKey || event.altKey) && ["KeyI", "KeyJ", "KeyC"].includes(event.code);
        if (event.code === "F12" || inspect || (mod && event.code === "KeyU")) event.preventDefault();
    }, true);
    // Shift + right-click would otherwise open the browser menu
    document.addEventListener("contextmenu", (event) => event.shiftKey && event.preventDefault(), true);
})();
