// Shows a project inside the page. The button below the view opens the real site.
(() => {
    const Words = {
        en: { close: "Close", open: "Open website ↗" },
        ar: { close: "إغلاق", open: "فتح الموقع ↗" }
    };

    const Preview = document.createElement("dialog");
    Preview.className = "Preview";
    Preview.setAttribute("aria-labelledby", "Preview-Title");
    Preview.innerHTML = `
        <div class="Preview-Box">
            <div class="Preview-Bar">
                <strong id="Preview-Title"></strong>
                <button class="Preview-Btn" type="button"></button>
            </div>
            <div class="Preview-Frame"></div>
        </div>
        <a class="Preview-Btn"></a>`;
    document.body.append(Preview);

    const Title = Preview.querySelector("#Preview-Title");
    const Close = Preview.querySelector("button");
    const Visit = Preview.querySelector("a");
    const Holder = Preview.querySelector(".Preview-Frame");

    // Play the exit animation, then close
    let closing = 0;
    function dismiss() {
        if (closing || !Preview.open) return;
        const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
        Preview.classList.add("Is-Closing");
        closing = setTimeout(() => {
            closing = 0;
            Preview.classList.remove("Is-Closing");
            Preview.close();
        }, still ? 0 : 220);
    }

    document.addEventListener("click", event => {
        const link = event.target.closest(".Project-Link");
        // Ctrl / Cmd / Shift clicks still open the link the normal way
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const href = link.getAttribute("href");
        if (!href || href.startsWith("#")) return;
        event.preventDefault();

        const words = Words[document.documentElement.lang] || Words.en;
        const name = link.closest(".Project").querySelector(".Project-Monogram").textContent.trim();
        const Frame = document.createElement("iframe");
        Frame.title = name;
        Frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-forms allow-popups allow-modals allow-downloads");
        Frame.src = href;

        Title.textContent = name;
        Close.textContent = words.close;
        Visit.textContent = words.open;
        Visit.href = href;
        Holder.replaceChildren(Frame);
        Preview.showModal();
    });

    Close.addEventListener("click", dismiss);
    Preview.addEventListener("cancel", event => { // Esc
        event.preventDefault();
        dismiss();
    });
    // A click on the blurred area closes the preview
    Preview.addEventListener("click", event => {
        if (event.target === Preview) dismiss();
    });
    Preview.addEventListener("close", () => Holder.replaceChildren());
})();
