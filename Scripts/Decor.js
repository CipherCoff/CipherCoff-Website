// Draggable theme props. Each one stays inside its own section.
(() => {
    const clamp = (value, max) => Math.min(Math.max(value, 0), Math.max(max, 0));

    function place(Prop, x, y) {
        const View = Prop.parentElement;
        Object.assign(Prop.style, {
            insetInlineStart: "", insetInlineEnd: "",
            right: "auto",
            left: `${clamp(x, View.clientWidth - Prop.offsetWidth)}px`,
            top: `${clamp(y, View.scrollHeight - Prop.offsetHeight)}px`
        });
    }

    document.querySelectorAll(".Prop").forEach(Prop => {
        let grab = null;

        Prop.addEventListener("pointerdown", event => {
            if (event.button !== 0) return;
            event.preventDefault();
            grab = { x: event.clientX - Prop.offsetLeft, y: event.clientY - Prop.offsetTop };
            Prop.setPointerCapture(event.pointerId);
            Prop.classList.add("Is-Dragging");
        });

        Prop.addEventListener("pointermove", event => {
            if (grab) place(Prop, event.clientX - grab.x, event.clientY - grab.y);
        });

        const release = () => {
            grab = null;
            Prop.classList.remove("Is-Dragging");
        };
        Prop.addEventListener("pointerup", release);
        Prop.addEventListener("pointercancel", release);
    });

    // Back to the default spot after a resize or a language change
    const reset = () => document.querySelectorAll(".Prop").forEach(Prop => Prop.removeAttribute("style"));
    window.addEventListener("resize", reset);
    new MutationObserver(reset).observe(document.documentElement, { attributeFilter: ["dir"] });
})();
