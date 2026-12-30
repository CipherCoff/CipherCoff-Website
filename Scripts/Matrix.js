// Cipher Coff — Matrix Rain (terminal easter egg)
const Matrix = (() => {
    // -1- Constants

    const GLYPHS = "アイウエオカキクケコサシスセソ0123456789COFF";
    const SIZE = 14;
    const FRAME_MS = 55;
    let stop = null;

    // -2- Functions

    // 2.1 - Start
    // Covers the terminal with falling glyphs until a click, Esc, Enter or close.

    function start(Term, Win) {
        stop?.();
        const Canvas = document.createElement("canvas");
        Canvas.className = "Matrix";
        Canvas.setAttribute("aria-hidden", "true");
        Term.classList.add("Is-Matrix");
        Term.scrollTop = 0;
        Term.append(Canvas);
        const context = Canvas.getContext("2d");
        let drops = [];

        const draw = () => {
            if (Win.hidden) return; // minimized
            const { clientWidth: width, clientHeight: height } = Canvas;
            if (Canvas.width !== width || Canvas.height !== height) {
                Canvas.width = width;
                Canvas.height = height;
                drops = Array.from({ length: Math.ceil(width / SIZE) }, () => Math.floor(Math.random() * -30));
            }
            // Fades old glyphs to transparent, so the window glass shows through in every theme
            context.globalCompositeOperation = "destination-out";
            context.fillStyle = "rgba(0, 0, 0, .12)";
            context.fillRect(0, 0, width, height);
            context.globalCompositeOperation = "source-over";
            // Read each frame, so a theme switch recolours the rain at once
            context.fillStyle = getComputedStyle(Canvas).color;
            context.font = `${SIZE}px "JetBrains Mono", monospace`;
            drops.forEach((row, column) => {
                context.fillText(GLYPHS[Math.floor(Math.random() * GLYPHS.length)], column * SIZE, row * SIZE);
                drops[column] = row * SIZE > height && Math.random() > .975 ? 0 : row + 1;
            });
        };

        const timer = setInterval(draw, FRAME_MS);
        const onKey = (event) => {
            if (event.key !== "Escape" && event.key !== "Enter") return;
            event.preventDefault();
            event.stopImmediatePropagation();
            stop();
        };
        const closing = new MutationObserver(() => Win.dataset.open === "false" && stop());

        stop = () => {
            clearInterval(timer);
            closing.disconnect();
            Term.removeEventListener("keydown", onKey, true);
            Canvas.remove();
            Term.classList.remove("Is-Matrix");
            stop = null;
        };
        Term.addEventListener("keydown", onKey, true);
        Canvas.addEventListener("click", () => stop());
        closing.observe(Win, { attributeFilter: ["data-open"] });
    }

    return { start };
})();
