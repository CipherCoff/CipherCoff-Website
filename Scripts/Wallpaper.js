// Cipher Coff — living wallpaper: drifting blobs, theme details and a hidden black hole
const Wallpaper = (() => {
    const Root = document.documentElement;
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    const Canvas = document.createElement("canvas");
    Canvas.className = "Wallpaper";
    Canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(Canvas);
    const context = Canvas.getContext("2d");
    const specks = Array.from({ length: 160 }, () => ({ a: Math.random() * 7, r: Math.random(), x: Math.random(), y: Math.random(), s: .4 + Math.random() }));
    let paused = false;
    let hole = false;
    let pull = 0; // 0 to 1, how far the black hole has formed
    try { paused = localStorage.getItem("cipher-wallpaper") === "paused"; } catch {}

    function draw(now = performance.now()) {
        const { innerWidth: w, innerHeight: h } = window;
        if (Canvas.width !== w || Canvas.height !== h) Object.assign(Canvas, { width: w, height: h });
        const style = getComputedStyle(Root);
        const gothic = Root.dataset.theme === "gothic";
        const colors = ["--Primary-Accent", "--Secondary-Accent"].map((name) => style.getPropertyValue(name).trim());
        const t = now / 1000, cx = w / 2, cy = h / 2, size = Math.max(w, h);
        context.clearRect(0, 0, w, h);

        // Blobs: soft radial light on slow, unrelated paths
        for (let i = 0; i < 5; i++) {
            const x = w * (.5 + .42 * Math.sin(t * (.05 + i * .011) + i * 2.1));
            const y = h * (.5 + .4 * Math.cos(t * (.04 + i * .009) + i * 1.3));
            const r = size * (.2 + .05 * Math.sin(t * .2 + i)) * (1 - pull * .5);
            const glow = context.createRadialGradient(x + (cx - x) * pull, y + (cy - y) * pull, 0, x + (cx - x) * pull, y + (cy - y) * pull, r);
            glow.addColorStop(0, colors[i % 2]);
            glow.addColorStop(1, "transparent");
            context.globalAlpha = gothic ? .2 : .14;
            context.fillStyle = glow;
            context.fillRect(0, 0, w, h);
        }

        const ink = colors[gothic ? 1 : 0];
        context.fillStyle = context.strokeStyle = ink;
        // Particles: stars in Gothic, dust in Dark Academia. Near the hole they orbit and fall in
        specks.forEach((p) => {
            const radius = 50 + ((p.r - t * .02 * p.s) % 1 + 1) % 1 * size * .55;
            const angle = p.a + t * p.s * 60 / radius;
            const freeX = p.x * w + Math.sin(t * .2 * p.s + p.a) * 18;
            const freeY = (((p.y - (gothic ? 0 : t * .006 * p.s)) % 1) + 1) % 1 * h;
            const x = freeX + (cx + Math.cos(angle) * radius - freeX) * pull;
            const y = freeY + (cy + Math.sin(angle) * radius * .55 - freeY) * pull;
            context.globalAlpha = .2 + .25 * Math.abs(Math.sin(t * p.s + p.a)) + pull * .2;
            context.beginPath();
            context.arc(x, y, p.s * 1.3, 0, 7);
            context.fill();
        });

        if (pull > 0) {
            // Light bent into arcs around the event horizon
            for (let i = 0; i < 9; i++) {
                context.globalAlpha = pull * (.45 - i * .045);
                context.lineWidth = 2;
                context.beginPath();
                context.ellipse(cx, cy, 70 + i * 24, (70 + i * 24) * .42, -.2, t * (1.4 - i * .12), t * (1.4 - i * .12) + 4.6);
                context.stroke();
            }
            context.globalAlpha = pull;
            context.fillStyle = "#000";
            context.beginPath();
            context.arc(cx, cy, 52 * pull, 0, 7);
            context.fill();
        }
        context.globalAlpha = 1;
    }

    let last = 0;
    function loop(now) {
        requestAnimationFrame(loop);
        if (document.hidden || now - last < (hole || pull ? 15 : 33)) return;
        if ((paused || Still.matches) && pull === Number(hole)) return;
        const seconds = Math.min((now - last) / 1000, .5); // same speed on slow devices
        last = now;
        pull = Still.matches ? Number(hole) : Math.min(1, Math.max(0, pull + (hole ? .25 : -.8) * seconds));
        draw(now);
    }

    function toggle() {
        paused = !paused;
        try { localStorage.setItem("cipher-wallpaper", paused ? "paused" : "moving"); } catch {}
    }
    // Page pieces spiral into the centre, one after another, and fly back on exit
    const PREY = ".Desk-Icon, .Brand, .Tab, .Clock, .Hdr-Btn, .Window[data-open='true']";
    let swallowed = [];
    function blackHole(on = !hole) {
        if (on === hole) return;
        hole = on;
        Root.toggleAttribute("data-singularity", hole);
        if (!hole) {
            Root.setAttribute("data-returning", "");
            Promise.allSettled(swallowed.map((animation) => {
                animation.updatePlaybackRate(-2.5);
                animation.play();
                return animation.finished.then(() => animation.cancel()); // closing a window cancels its animation first
            })).then(() => hole || Root.removeAttribute("data-returning"));
            swallowed = [];
            return;
        }
        if (Still.matches) return;
        swallowed = [...document.querySelectorAll(PREY)].map((element, i) => {
            const box = element.getBoundingClientRect();
            const x = innerWidth / 2 - box.x - box.width / 2, y = innerHeight / 2 - box.y - box.height / 2;
            // A true spiral, sampled finely: the radius shrinks while the angle speeds up
            const radius = Math.hypot(x, y), angle = Math.atan2(-y, -x);
            const frames = Array.from({ length: 41 }, (_, n) => {
                const p = n / 40, fall = p * p * (3 - 2 * p) * p + p * p * (1 - p);
                const r = radius * (1 - fall), a = angle + fall * fall * 5;
                return {
                    translate: `${x + Math.cos(a) * r}px ${y + Math.sin(a) * r}px`,
                    scale: `${Math.max(0, 1 - fall ** 1.5)}`,
                    rotate: `${fall * fall * 200}deg`,
                    opacity: Math.min(1, (1 - fall) * 3)
                };
            });
            // Nearer pieces are caught first
            return element.animate(frames, { duration: 4200, delay: 500 + radius * 1.6 + i * 60, easing: "linear", fill: "forwards" });
        });
    }

    // Right-click ends the black hole and closes every window
    window.addEventListener("contextmenu", (event) => {
        if (!hole) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        blackHole(false);
        Desktop.closeAll();
    }, true);

    window.addEventListener("resize", () => draw());
    new MutationObserver(() => draw()).observe(Root, { attributeFilter: ["data-theme"] });
    draw();
    requestAnimationFrame(loop);
    return { toggle, blackHole };
})();
