// Text reveal when a section loads.
// Dark Academia writes the text letter by letter, Gothic lifts it out of fog.
// The writing effect only repaints ranges, so the DOM (and Arabic letter joining) stays intact.
(() => {
    // -1- Settings and State

    const TARGETS = ".Kicker, h1, h2, h3, p, li, .Fact > span, .Fact > b, .When > b, .When > span, .Ring-Item > b, .Bar-Top, .CMeta";

    // Timing (ms). Long paragraphs are capped so reading is never held up for long.
    const PER_CHAR_MS = 18;
    const MIN_MS = 350;
    const MAX_MS = 1400;
    const STAGGER_MS = 110;
    const MAX_DELAY_MS = 1500;

    const Root = document.documentElement;
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    const canWrite = "highlights" in CSS && "Highlight" in window;

    const Hidden = canWrite ? new Highlight() : null;
    if (Hidden) CSS.highlights.set("Ink-Hidden", Hidden);

    const Pen = document.createElement("span");
    Pen.className = "Ink-Pen";
    Pen.setAttribute("aria-hidden", "true");

    const jobs = new Map(); // element -> state
    let observer = null;
    let frame = 0;

    const isGothic = () => Root.getAttribute("data-theme") === "gothic";

    // -2- Functions

    // 2.1 - Collect Parts
    // Hides each text node of an element and returns their ranges.

    function collectParts(el) {
        const Walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const parts = [];
        while (Walker.nextNode()) {
            const node = Walker.currentNode;
            if (!node.data.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(node);
            parts.push({ node, range });
            Hidden.add(range);
        }
        return parts;
    }

    // 2.2 - Finish Element
    // Shows an element fully and drops its job.

    function finish(el) {
        const job = jobs.get(el);
        if (!job) return;
        job.parts?.forEach(({ range }) => Hidden.delete(range));
        el.classList.remove("Fog-Wait", "Fog-In");
        el.style.removeProperty("--Fog-Delay");
        jobs.delete(el);
    }

    // 2.3 - Stop Reveal
    // Ends all reveal jobs at once.

    function stop() {
        observer?.disconnect();
        cancelAnimationFrame(frame);
        frame = 0;
        [...jobs.keys()].forEach(finish);
        Pen.classList.remove("On");
    }

    // 2.4 - Move Pen
    // Places the pen after the last written letter.

    function movePen(node, offset) {
        const range = document.createRange();
        range.setStart(node, Math.max(0, offset - 1));
        range.setEnd(node, offset);
        const box = range.getBoundingClientRect();
        if (!box.height) return;
        const rtl = getComputedStyle(node.parentElement).direction === "rtl";
        // The pen lives inside its window, so it is clipped and stacked with it
        const host = node.parentElement.closest(".Window-Body") || document.body;
        if (Pen.parentElement !== host) host.append(Pen);
        const frameBox = host.getBoundingClientRect();
        Pen.style.transform = `translate(${(rtl ? box.left - 2 : box.right) - frameBox.left}px, ${box.top - frameBox.top}px)`;
        Pen.style.height = `${box.height}px`;
        Pen.classList.add("On");
    }

    // 2.5 - Write Frame
    // Advances every active writing job.

    function tick(now) {
        frame = 0;
        let writing = false;
        let penPlaced = false;

        jobs.forEach((job, el) => {
            if (!job.parts || job.start === null) return;
            writing = true;

            const progress = Math.min(1, Math.max(0, (now - job.start) / job.duration));
            let left = Math.floor(progress * job.length);

            for (const { node, range } of job.parts) {
                const shown = Math.min(left, node.length);
                range.setStart(node, shown);
                if (!penPlaced && progress > 0 && shown < node.length) {
                    movePen(node, shown);
                    penPlaced = true;
                }
                left -= shown;
            }
            if (progress === 1) finish(el);
        });

        if (!penPlaced) Pen.classList.remove("On");
        if (writing) frame = requestAnimationFrame(tick);
    }

    // 2.6 - Start Element
    // Begins writing or fog for one element.

    function start(el, delay) {
        const job = jobs.get(el);
        if (!job) return;

        if (job.parts) {
            job.start = performance.now() + delay;
            if (!frame) frame = requestAnimationFrame(tick);
        } else {
            el.style.setProperty("--Fog-Delay", `${delay}ms`);
            el.classList.replace("Fog-Wait", "Fog-In");
        }
    }

    // 2.7 - Play Reveal
    // Prepares the active view and reveals text as it scrolls into sight.

    function play() {
        stop();
        if (Still.matches) return;

        const View = document.querySelector(".View.Active");
        if (!View) return;

        // Starts each element when it first scrolls into sight
        observer = new IntersectionObserver(entries => {
            entries.filter(entry => entry.isIntersecting).forEach((entry, index) => {
                observer.unobserve(entry.target);
                start(entry.target, Math.min(index * STAGGER_MS, MAX_DELAY_MS));
            });
        });

        View.querySelectorAll(TARGETS).forEach(el => {
            if (el.parentElement.closest(TARGETS)) return; // the parent already covers it

            if (!isGothic() && canWrite) {
                const parts = collectParts(el);
                const length = parts.reduce((sum, part) => sum + part.node.length, 0);
                if (!length) return;
                const duration = Math.min(MAX_MS, Math.max(MIN_MS, length * PER_CHAR_MS));
                jobs.set(el, { parts, length, duration, start: null });
            } else {
                el.classList.add("Fog-Wait");
                jobs.set(el, { parts: null });
            }
            observer.observe(el);
        });
    }

    // -3- Event Listeners

    document.addEventListener("animationend", event => {
        if (event.animationName === "fog-lift") finish(event.target);
    });

    // A click inside a section shows everything at once
    document.addEventListener("pointerdown", event => {
        if (event.target.closest(".View")) stop();
    });

    // Replay on section change and language change. A theme switch just shows the text.
    const watcher = new MutationObserver(records => {
        const themeOnly = records.every(record => record.attributeName === "data-theme");
        if (themeOnly) stop();
        else play();
    });

    // 3.1 - Init
    // Watches view, language and theme changes, then plays.

    function init() {
        document.querySelectorAll(".View").forEach(View =>
            watcher.observe(View, { attributeFilter: ["class"] }));
        watcher.observe(Root, { attributeFilter: ["dir", "data-theme"] });
        play();
    }

    // Wait for the loading screen, otherwise the first reveal happens behind it
    const Loader = document.getElementById("Loader");
    if (!Loader || Loader.classList.contains("Done")) {
        init();
    } else {
        document.querySelector(".View.Active")?.classList.add("Is-Veiled");
        new MutationObserver((_, self) => {
            if (!Loader.classList.contains("Done")) return;
            self.disconnect();
            document.querySelectorAll(".Is-Veiled").forEach(View => View.classList.remove("Is-Veiled"));
            init();
        }).observe(Loader, { attributeFilter: ["class"] });
    }
})();
