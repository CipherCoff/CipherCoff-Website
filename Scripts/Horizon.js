// Cipher Coff — Event Horizon (offline game) and connection notices
const Horizon = (() => {
    // -1- Constants

    const { DT, LEVELS, bodies, launch, step } = HorizonPhysics;
    const Root = document.documentElement;
    const MAX_SPEED = 320;
    const PULL = 1.6;      // drag distance to speed
    const THRUST = 70;
    const FUEL_S = 3;
    const WORDS = {
        en: { level: "Level", fuel: "Fuel", retry: "Retry", next: "Next level", orbit: "Complete one orbit of the black hole.", beacons: "Pass through every beacon.",
            help: "Drag to aim, release to launch. In flight, arrow keys or press-and-hold thrust. R retries. Keyboard: arrows aim, Enter launches.", win: "Objective complete.", crash: "Collision.", lost: "Signal lost.",
            off: "You are offline. Event Horizon is ready.", on: "Back online." },
        ar: { level: "المرحلة", fuel: "الوقود", retry: "إعادة", next: "المرحلة التالية", orbit: "أكمل دورة كاملة حول الثقب الأسود.", beacons: "مرّ عبر كل المنارات.",
            help: "اسحب للتصويب واترك للإطلاق. أثناء الطيران استخدم الأسهم أو اضغط مطولًا للدفع، وR للإعادة. لوحة المفاتيح: الأسهم للتصويب ثم Enter.", win: "تم الهدف.", crash: "اصطدام.", lost: "انقطعت الإشارة.",
            off: "انقطع الاتصال. لعبة أفق الحدث جاهزة.", on: "عاد الاتصال." }
    };
    const word = () => WORDS[Root.lang] || WORDS.en;

    // -2- Elements and State

    const Body = document.createElement("div");
    Body.className = "Horizon";
    Body.innerHTML = `<p role="status"></p><canvas width="800" height="500" tabindex="0" aria-label="Event Horizon"></canvas>
        <p></p><nav class="Horizon-Levels"></nav><div><button type="button" class="Button Ghost"></button><button type="button" class="Button" hidden></button></div>`;
    const [Status, Canvas, Help, Levels, Actions] = Body.children;
    const [Retry, Next] = Actions.children;
    const context = Canvas.getContext("2d");
    const keys = new Set();
    let Win = null;
    let frame = 0;
    let index = 0;
    let probe = null;
    let aim = { x: 150, y: 0 };
    let dragging = false;
    let trail = [];
    let fuel = FUEL_S;
    let clock = 0;
    let last = 0;
    let attempts = 0;
    let burned = false;
    let finger = null;    // pointer held during flight: thrust towards it
    let sparks = [];
    let ended = 0;        // seconds since the result, drives the ripple
    let best = [];
    try {
        const saved = JSON.parse(localStorage.getItem("cipher-horizon"));
        if (Array.isArray(saved)) best = saved;
    } catch {}
    const stars = Array.from({ length: 90 }, () => [Math.random() * 800, Math.random() * 500, Math.random() * 6]);

    // Three stars: first try without thrust. Two: within three tries
    function score() {
        const earned = attempts === 1 && !burned ? 3 : attempts <= 3 ? 2 : 1;
        best[index] = Math.max(best[index] || 0, earned);
        try { localStorage.setItem("cipher-horizon", JSON.stringify(best)); } catch {}
    }

    function burst(x, y, count) {
        for (let i = 0; i < count; i++) {
            const angle = Math.random() * Math.PI * 2, speed = 30 + Math.random() * 130;
            sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 1 });
        }
    }

    // -3- Game

    function hud() {
        const w = word(), level = LEVELS[index];
        const state = probe?.result ? w[probe.result] : w[level.goal];
        Status.textContent = `${w.level} ${index + 1}/${LEVELS.length} · ${state}`;
        Help.textContent = w.help;
        Retry.textContent = w.retry;
        Next.textContent = w.next;
        Next.hidden = probe?.result !== "win";
        Levels.replaceChildren(...LEVELS.map((_, i) => {
            const button = Object.assign(document.createElement("button"), { type: "button", textContent: `${i + 1} ${"★".repeat(best[i] || 0)}` });
            button.setAttribute("aria-pressed", i === index);
            button.onclick = () => select(i);
            return button;
        }));
    }

    function select(i) {
        index = i;
        attempts = 0;
        reset();
    }

    function reset() {
        probe = null;
        trail = [];
        fuel = FUEL_S;
        clock = 0;
        sparks = [];
        finger = null;
        burned = false;
        ended = 0;
        hud();
    }

    function fire() {
        if (probe) return;
        probe = launch(LEVELS[index], aim.x, aim.y);
        attempts++;
        burst(probe.x, probe.y, 10);
        clock = 0;
        hud();
    }

    function setAim(x, y) {
        const scale = Math.min(1, MAX_SPEED / (Math.hypot(x, y) || 1));
        aim = { x: x * scale, y: y * scale };
    }

    // -4- Drawing

    const circle = (x, y, r, color, fill = true) => {
        context.beginPath();
        context.arc(x, y, r, 0, Math.PI * 2);
        context[fill ? "fillStyle" : "strokeStyle"] = color;
        context[fill ? "fill" : "stroke"]();
    };

    function draw() {
        const style = getComputedStyle(Body);
        const accent = style.getPropertyValue(Root.dataset.theme === "gothic" ? "--Secondary-Accent" : "--Primary-Accent");
        const text = style.color;
        const level = LEVELS[index];
        const now = performance.now() / 1000;
        const time = probe ? probe.time : 0;
        context.clearRect(0, 0, 800, 500);
        context.lineWidth = 2;
        stars.forEach(([x, y, p]) => {
            context.globalAlpha = .2 + .2 * Math.sin(now * 1.5 + p);
            circle(x, y, 1.2, text);
        });
        context.globalAlpha = 1;
        const all = bodies(level, time);
        const hole = all[0];
        // Accretion disk: broken rings turning at different speeds
        [[40, 1.6], [52, -1.1], [66, .7]].forEach(([r, w], i) => {
            context.globalAlpha = .85 - i * .25;
            context.strokeStyle = accent;
            context.beginPath();
            context.arc(hole.x, hole.y, r, now * w, now * w + 4.4);
            context.stroke();
        });
        context.globalAlpha = 1;
        circle(hole.x, hole.y, hole.r, "#000");
        all.slice(1).forEach((body) => {
            if (body.gm > 0) return circle(body.x, body.y, body.r, text);
            circle(body.x, body.y, body.r, accent, false);
            // Outward ripples mark a white hole
            const phase = (now % 1.5) / 1.5;
            context.globalAlpha = 1 - phase;
            circle(body.x, body.y, body.r + phase * 30, accent, false);
            context.globalAlpha = 1;
        });
        (level.rocks || []).forEach(([x, y, r]) => {
            context.fillStyle = text;
            context.beginPath();
            for (let i = 0; i < 9; i++) {
                const angle = (i / 9) * Math.PI * 2 + now * .3, size = r * (i % 2 ? .8 : 1.05);
                context.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
            }
            context.fill();
        });
        level.beacons.forEach(([x, y], i) => {
            const got = probe?.got.has(i);
            circle(x, y, got ? 9 : 13 + Math.sin(now * 3 + i) * 2, accent, got);
        });
        trail.forEach(([x, y], i) => {
            context.globalAlpha = i / trail.length;
            circle(x, y, 2, accent);
        });
        sparks.forEach((p) => {
            context.globalAlpha = p.life;
            circle(p.x, p.y, 2, accent);
        });
        context.globalAlpha = 1;
        if (probe?.result === "win" && ended < 1) {
            context.globalAlpha = 1 - ended;
            circle(probe.x, probe.y, 10 + ended * 90, accent, false);
            context.globalAlpha = 1;
        }

        const at = probe || { x: level.start[0], y: level.start[1] };
        if (!probe) {
            // Short forecast of the path for the current aim
            const ghost = launch(level, aim.x, aim.y);
            for (let i = 1; i <= 150 && !ghost.result; i++) {
                step(level, ghost);
                if (i % 8 === 0) circle(ghost.x, ghost.y, 2, text);
            }
        }
        if (probe?.result !== "crash") circle(at.x, at.y, 6, accent);
        context.fillStyle = text;
        context.font = "14px 'JetBrains Mono', monospace";
        context.textAlign = "left"; // the canvas inherits RTL, the readout stays anchored
        context.fillText(`${word().fuel} ${Math.round((fuel / FUEL_S) * 100)}%`, 16, 24);
    }

    function loop(now) {
        frame = 0;
        if (Win.dataset.open === "false") return;
        const elapsed = Math.min((now - last) / 1000, .05);
        clock += elapsed;
        sparks = sparks.filter((p) => (p.life -= elapsed * 1.4) > 0);
        sparks.forEach((p) => { p.x += p.vx * elapsed; p.y += p.vy * elapsed; });
        if (probe?.result) ended += elapsed;
        last = now;
        while (probe && !probe.result && clock >= DT) {
            let tx = 0, ty = 0;
            if (fuel > 0 && (keys.size || finger)) {
                let dx = (keys.has("ArrowRight") - keys.has("ArrowLeft")), dy = (keys.has("ArrowDown") - keys.has("ArrowUp"));
                if (finger) {
                    const far = Math.hypot(finger.x - probe.x, finger.y - probe.y) || 1;
                    dx = (finger.x - probe.x) / far;
                    dy = (finger.y - probe.y) / far;
                }
                tx = dx * THRUST;
                ty = dy * THRUST;
                fuel = Math.max(0, fuel - DT);
                burned = true;
                if (Math.random() < .25) sparks.push({ x: probe.x, y: probe.y, vx: -dx * 90, vy: -dy * 90, life: .7 });
            }
            step(LEVELS[index], probe, tx, ty);
            clock -= DT;
            trail.push([probe.x, probe.y]);
            if (trail.length > 240) trail.shift();
            if (probe.result) {
                if (probe.result === "win") score();
                burst(probe.x, probe.y, probe.result === "crash" ? 40 : 18);
                hud();
            }
        }
        if (!Win.hidden) draw();
        frame = requestAnimationFrame(loop);
    }

    function open() {
        if (!Win) {
            const title = document.createElement("span");
            title.textContent = "Event Horizon";
            Win = Desktop.panel("horizon", title, Body);
            new MutationObserver(() => {
                if (Win.dataset.open !== "false" && !frame) {
                    last = performance.now();
                    frame = requestAnimationFrame(loop);
                }
            }).observe(Win, { attributeFilter: ["data-open"] });
        }
        Desktop.show(Win);
        hud();
        if (!frame) {
            last = performance.now();
            frame = requestAnimationFrame(loop);
        }
        Canvas.focus({ preventScroll: true });
    }

    // -5- Input

    const point = (event) => {
        const box = Canvas.getBoundingClientRect();
        return { x: (event.clientX - box.left) * (800 / box.width), y: (event.clientY - box.top) * (500 / box.height) };
    };

    const pull = (event) => {
        const box = Canvas.getBoundingClientRect();
        const [x, y] = LEVELS[index].start;
        setAim((x - (event.clientX - box.left) * (800 / box.width)) * PULL, (y - (event.clientY - box.top) * (500 / box.height)) * PULL);
    };
    Canvas.addEventListener("pointerdown", (event) => {
        Canvas.focus({ preventScroll: true });
        if (probe) {
            finger = point(event);
            Canvas.setPointerCapture(event.pointerId);
            return;
        }
        dragging = true;
        Canvas.setPointerCapture(event.pointerId);
    });
    Canvas.addEventListener("pointermove", (event) => {
        if (dragging) pull(event);
        else if (finger) finger = point(event);
    });
    Canvas.addEventListener("pointerup", (event) => {
        finger = null;
        if (!dragging) return;
        dragging = false;
        pull(event);
        fire();
    });
    Canvas.addEventListener("pointercancel", () => { dragging = false; finger = null; });
    Canvas.addEventListener("keydown", (event) => {
        if (event.key === "Enter") return fire();
        if (event.code === "KeyR") return reset();
        if (!event.key.startsWith("Arrow")) return;
        event.preventDefault();
        keys.add(event.key);
        if (!probe) setAim(aim.x + ({ ArrowLeft: -10, ArrowRight: 10 }[event.key] || 0), aim.y + ({ ArrowUp: -10, ArrowDown: 10 }[event.key] || 0));
    });
    Canvas.addEventListener("keyup", (event) => keys.delete(event.key));
    Canvas.addEventListener("blur", () => keys.clear());
    Retry.addEventListener("click", reset);
    Next.addEventListener("click", () => select((index + 1) % LEVELS.length));
    new MutationObserver(() => Win && hud()).observe(Root, { attributeFilter: ["lang"] });

    // -6- Connection Notices

    const Toast = document.createElement("div");
    Toast.className = "Toast";
    Toast.setAttribute("role", "status");
    document.body.append(Toast);
    let timer = 0;

    function notify(online) {
        Toast.textContent = word()[online ? "on" : "off"];
        Toast.classList.toggle("Is-Offline", !online);
        Toast.classList.add("Is-Shown");
        clearTimeout(timer);
        timer = setTimeout(() => Toast.classList.remove("Is-Shown"), 5000);
    }

    const lost = () => {
        notify(false);
        open();
    };
    window.addEventListener("offline", lost);
    window.addEventListener("online", () => notify(true));
    // Already offline at load: wait for the loading screen to lift
    if (!navigator.onLine) window.BootDone?.then(() => setTimeout(lost, 1200));

    return { open };
})();
