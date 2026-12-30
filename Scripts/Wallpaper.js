// Cipher Coff — living wallpaper: a library by day (Dark Academia), a cathedral by night (Gothic)
const Wallpaper = (() => {
    // -1- Constants and State

    const Root = document.documentElement;
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    const Canvas = document.createElement("canvas");
    Canvas.className = "Wallpaper";
    Canvas.setAttribute("aria-hidden", "true");
    document.body.prepend(Canvas);
    const context = Canvas.getContext("2d");
    const specks = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), s: .4 + Math.random() }));
    let paused = false;
    try { paused = localStorage.getItem("cipher-wallpaper") === "paused"; } catch {}

    // -2- Drawing

    const shape = (color, alpha, path) => {
        context.globalAlpha = alpha;
        context.fillStyle = context.strokeStyle = color;
        context.beginPath();
        path();
    };
    // Repeatable "random" heights, so the skyline does not jump between frames
    const noise = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;

    function library(w, h, time, color, hour) {
        // Sunlight leans with the hour of the day
        const lean = ((hour - 12) / 12) * w * .5;
        for (let i = 0; i < 3; i++) {
            const x = w * (.2 + i * .28);
            shape(color, .05 + .015 * Math.sin(time / 4 + i), () => {
                context.moveTo(x, 0); context.lineTo(x + 90, 0);
                context.lineTo(x + 250 - lean, h); context.lineTo(x - 40 - lean, h);
            });
            context.fill();
        }
        // Books along the bottom shelf
        for (let x = 0, i = 0; x < w; i++) {
            const width = 12 + noise(i) * 18, height = 40 + noise(i + 7) * 70;
            shape(color, .1 + noise(i + 3) * .12, () => context.rect(x, h - height, width - 3, height));
            context.fill();
            x += width;
        }
        // Dust motes rising through the light
        specks.forEach((p, i) => {
            const y = ((p.y - time * .008 * p.s) % 1 + 1) % 1;
            shape(color, .25, () => context.arc(p.x * w + Math.sin(time * p.s + i) * 14, y * h, p.s * 1.8, 0, 7));
            context.fill();
        });
    }

    function cathedral(w, h, time, color, hour) {
        // The moon crosses the sky from dusk to dawn
        const night = ((hour + 6) % 24) / 24;
        const mx = w * (.1 + night * .8), my = h * (.3 - Math.sin(night * Math.PI) * .16);
        [70, 46, 30].forEach((r, i) => { shape(color, [.05, .1, .55][i], () => context.arc(mx, my, r, 0, 7)); context.fill(); });
        specks.forEach((p, i) => {
            shape(color, .25 + .25 * Math.sin(time * p.s + i), () => context.arc(p.x * w, p.y * h * .65, p.s, 0, 7));
            context.fill();
        });
        // Pointed spires with a lancet window in each tower
        for (let x = 0, i = 0; x < w; i++) {
            const width = 34 + noise(i) * 56, height = 50 + noise(i + 5) * 150;
            shape(color, .13, () => {
                context.moveTo(x, h); context.lineTo(x, h - height);
                context.lineTo(x + width / 2, h - height - width * 1.1);
                context.lineTo(x + width, h - height); context.lineTo(x + width, h);
            });
            context.fill();
            shape(color, .2 + .08 * Math.sin(time + i), () => context.ellipse(x + width / 2, h - height + 22, 4, 13, 0, 0, 7));
            context.fill();
            x += width;
        }
        // Thin slanted rain
        context.lineWidth = 1;
        specks.slice(0, 70).forEach((p) => {
            const y = ((p.y + time * .45 * p.s) % 1) * h, x = p.x * w;
            shape(color, .18, () => { context.moveTo(x, y); context.lineTo(x - 3, y + 14 * p.s); });
            context.stroke();
        });
    }

    function draw(now = performance.now()) {
        const { innerWidth: w, innerHeight: h } = window;
        if (Canvas.width !== w || Canvas.height !== h) Object.assign(Canvas, { width: w, height: h });
        context.clearRect(0, 0, w, h);
        const gothic = Root.dataset.theme === "gothic";
        const color = getComputedStyle(Root).getPropertyValue(gothic ? "--Secondary-Accent" : "--Primary-Accent").trim();
        const date = new Date();
        (gothic ? cathedral : library)(w, h, now / 1000, color, date.getHours() + date.getMinutes() / 60);
        context.globalAlpha = 1;
    }

    // -3- Loop

    let last = 0;
    function loop(now) {
        requestAnimationFrame(loop);
        if (paused || Still.matches || document.hidden || now - last < 33) return; // about 30 fps
        last = now;
        draw(now);
    }

    function toggle() {
        paused = !paused;
        try { localStorage.setItem("cipher-wallpaper", paused ? "paused" : "moving"); } catch {}
    }

    window.addEventListener("resize", () => draw());
    new MutationObserver(() => draw()).observe(Root, { attributeFilter: ["data-theme"] });
    draw();
    requestAnimationFrame(loop);
    return { toggle };
})();
