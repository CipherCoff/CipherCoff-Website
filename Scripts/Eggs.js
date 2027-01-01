// Cipher Coff — easter eggs: the raven, the coffee break and the black hole
const Eggs = (() => {
    const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
    const button = (text, run) => Object.assign(make("button", "Button Ghost", text), { type: "button", onclick: run });
    const STEP = 5; // each task asks for five more ravens
    const wins = {};

    function panel(name, title, content) {
        if (!wins[name]) wins[name] = Desktop.panel(name, make("span", "", title), make("div", "Egg"));
        const Body = wins[name].querySelector(".Egg");
        Body.replaceChildren(...content);
        Desktop.show(wins[name]);
    }

    // -1- The Raven

    const MESSAGES = [
        "The raven keeps what you overlook.", "Read the manual. Then question it.", "A proof is a story that cannot lie.",
        "Slow work still arrives.", "Some doors open only to those who count."
    ];
    let seen = 0;
    try { seen = Number(localStorage.getItem("cipher-ravens")) || 0; } catch {}

    // Task messages, in order; the last one repeats
    const TASKS = [
        "First task done. The Rookery is open to you.",
        "Ten ravens. Patience is becoming a habit.",
        "Fifteen. You look where others only glance.",
        "Twenty. The flock knows your name now."
    ];
    const goal = () => Math.max(STEP, Math.ceil(seen / STEP) * STEP);

    // A gothic window over a bare branch; one raven lands for every finished task
    const PERCHES = [[70, 151], [140, 157], [210, 143], [116, 92], [192, 86], [152, 58]];
    function scene() {
        const holder = make("div");
        const birds = PERCHES.slice(0, Math.floor(seen / STEP)).map(([x, y], i) =>
            `<g transform="translate(${x} ${y}) scale(${i % 2 ? -1 : 1} 1) translate(-16 -28)"><path class="Bird" d="${CROW}"/><path d="M16 23v6M21 24v5"/></g>`).join("");
        holder.innerHTML = `<svg class="Rookery" viewBox="0 0 280 200" role="img" aria-label="Ravens resting on a branch: ${Math.floor(seen / STEP)}">
            <path class="Sky" d="M30 192V90C30 45 90 14 140 6c50 8 110 39 110 84v102z"/>
            <circle class="Moon" cx="200" cy="56" r="22"/>
            <path d="M30 152c60-4 90 12 140 4s50-18 80-20M92 152c-4-24 4-42 24-60m52 62c-2-32 6-54 24-68M116 92c8-16 20-28 36-34M22 192h236"/>
            ${birds}</svg>`;
        return holder.firstElementChild;
    }

    function rookery() {
        panel("rookery", "The Rookery", [
            make("h3", "", "The Rookery"),
            scene(),
            make("p", "", `Ravens found: ${seen}/${goal()}`),
            Object.assign(make("progress"), { max: STEP, value: seen - (goal() - STEP) }),
            make("p", "", "You noticed what most visitors scroll past. Attention is the first tool of an engineer."),
            make("p", "", "“Seek knowledge” is an old instruction. This page is a small reminder to keep following it.")
        ]);
    }

    // Movement: one bird, one frame loop, one timer
    // States: idle → spawning → flying ⇄ turning → despawning → idle
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    // Same outline as the section crows (HV-Crow), legs tucked for flight
    const CROW = "M1 10.5C3.5 8 6 7 9 7C10.5 4 15.5 3.5 17.5 6.5C18.5 8.5 19.5 10 22 12C25.5 15 27 19 28 22L31.5 29.5L25 25.5C20 27 15 26 12.5 23C10 21 9.5 17 10.5 13C10.5 12 10 11.5 9 11C6 10.5 3.5 10.5 1 10.5Z";
    // Wing poses share one layout (a move and four curves), so any two can be blended
    const POSES = {
        up: [13,16, 15,7,21,2,31,0, 28,3,28,4,30,5, 26,5,26,7,28,8, 22,11,22,15,22,18],
        mid: [13,16, 18,12,25,11,35,13, 32,14,32,15,33,17, 29,16,29,17,30,19, 27,18,24,19,22,18],
        down: [13,16, 16,22,21,28,30,32, 27,31,27,32,28,33, 25,31,24,31,23,32, 22,27,22,23,22,18],
        folded: [13,16, 17,15,22,17,29,25, 27,24,27,25,28,27, 25,25,24,25,24,26, 21,24,19,22,17,20]
    };
    const BUSY = "button, a, input, textarea, p, h1, h2, h3, li, label, img, pre";
    const PLACES = [["viewport", 5], ["window", 4], ["terminal", 3], ["header", 2]];
    let bird = null;
    let frame = 0;
    let timer = 0;

    const between = (min, max) => min + Math.random() * (max - min);
    const smooth = (t) => t * t * (3 - 2 * t);

    function host(place) {
        if (place === "viewport") return document.documentElement;
        if (place === "header") return document.querySelector(".Topbar");
        const open = [...document.querySelectorAll(".Window[data-open='true']")].filter((win) => !win.hidden);
        const top = open.sort((a, b) => (Number(b.style.zIndex) || 0) - (Number(a.style.zIndex) || 0))[0];
        if (place === "terminal") return top?.querySelector(".Terminal") ? top : null;
        return top;
    }

    const bounds = (element) => element === document.documentElement
        ? { x: 0, y: 0, width: innerWidth, height: innerHeight }
        : element.getBoundingClientRect();

    function pickPlace(wanted) {
        const usable = PLACES.filter(([name]) => host(name) && (!wanted || name === wanted));
        let roll = Math.random() * usable.reduce((sum, [, weight]) => sum + weight, 0);
        return usable.find(([, weight]) => (roll -= weight) < 0)?.[0] || "viewport";
    }

    // Tries several heights and keeps the one covering the least text and controls
    function lane(box, size) {
        const lanes = Array.from({ length: 6 }, () => between(size * .5, Math.max(size * .5, box.height - size * .5)));
        const cost = (y) => [.1, .25, .4, .55, .7, .85].filter((f) => document.elementFromPoint(box.x + box.width * f, box.y + y)?.closest(BUSY)).length;
        return lanes.map((y) => [cost(y) + Math.random(), y]).sort((a, b) => a[0] - b[0])[0][1] / box.height;
    }

    // A flight is a list of legs. Positions are fractions of the container, so it follows a moved window
    function plan(y, Host) {
        const leftward = Math.random() < .5;
        const side = (f) => (leftward ? 1 - f : f);
        const near = () => Math.min(.92, Math.max(.08, y + between(-.12, .12)));
        const ledges = [...document.querySelectorAll(".Card, .Window-Bar, .Topbar, .Button")].filter((ledge) => {
            const box = ledge.getBoundingClientRect();
            return (Host === document.documentElement || Host.contains(ledge) || Host === ledge) && box.width > 60 && box.top > 50 && box.top < innerHeight - 40;
        });
        if (ledges.length && Math.random() < .45) { // fly in, perch on an edge, look around, leave
            const ledge = ledges[Math.floor(Math.random() * ledges.length)];
            const spot = { ledge, at: between(.2, .8), x: side(.5), y };
            return [{ from: { x: side(0), y: near() }, to: spot, bend: between(-.12, -.04) },
                { from: spot, to: spot, bend: 0, hover: between(2.5, 5) },
                { from: spot, to: { x: side(Math.random() < .5 ? 0 : 1), y: near() }, bend: between(-.14, -.06) }];
        }
        const curved = Math.random() < .5;
        return [{ from: { x: side(0), y }, to: { x: side(1), y: near() }, bend: between(curved ? .12 : .02, curved ? .25 : .06) * (Math.random() < .5 ? -1 : 1) }];
    }

    // Blends the poses: value 0 is wings up, 1 is wings down, fold tucks them away
    function wingShape(value, fold) {
        const [a, b, t] = value < .5 ? [POSES.up, POSES.mid, value * 2] : [POSES.mid, POSES.down, value * 2 - 1];
        const n = a.map((from, i) => {
            const open = from + (b[i] - from) * t;
            return (open + (POSES.folded[i] - open) * fold).toFixed(1);
        });
        return `M${n.slice(0, 2)}C${n.slice(2, 8)} ${n.slice(8, 14)} ${n.slice(14, 20)} ${n.slice(20)}Z`;
    }

    // Quick downstroke, slower recovery, as a real bird beats
    const stroke = (cycle) => (cycle < .4 ? smooth(cycle / .4) : 1 - smooth((cycle - .4) / .6));

    // The drawing faces left, so it is mirrored to face the direction of travel
    const drawing = (fold) => `<svg viewBox="-2 -2 36 34" aria-hidden="true"><g transform="translate(32 0) scale(-1 1)">
            <g transform="translate(-3 -1)"><path class="Wing Far Soft" d="${wingShape(.5, fold)}"/></g>
            <path class="Soft" d="${CROW}"/>
            <path d="M14 19c3 1 6 2 9 4"/><path class="Legs" d="M16 25v4.5h3M21 25.5v4h3"/>
            <circle class="Eye" cx="13" cy="7.8" r="1.1"/>
            <path class="Wing Soft" d="${wingShape(.5, fold)}"/></g></svg>`;

    function leave() {
        cancelAnimationFrame(frame);
        bird?.remove();
        bird = null;
        clearTimeout(timer);
        timer = setTimeout(raven, between(45, 140) * 1000);
    }

    function caught(target) {
        const box = target.getBoundingClientRect();
        for (let i = 0; i < 9; i++) {
            const feather = make("i", "Feather");
            Object.assign(feather.style, { left: `${box.x + box.width / 2}px`, top: `${box.y + box.height / 2}px` });
            document.body.append(feather);
            const dx = between(-90, 90);
            feather.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${between(90, 180)}px) rotate(${dx * 4}deg)`, opacity: 0 }],
                { duration: between(1100, 1800), easing: "ease-out" }).onfinish = () => feather.remove();
        }
        if (target === bird) leave();
        else {
            target.remove();
            setTimeout(sit, between(30, 90) * 1000);
        }
        seen++;
        try { localStorage.setItem("cipher-ravens", seen); } catch {}
        const done = seen % STEP === 0;
        const message = done ? TASKS[Math.min(seen / STEP, TASKS.length) - 1] : MESSAGES[(seen - 1) % MESSAGES.length];
        const content = [make("p", "", message), make("p", "", `Ravens found: ${seen}/${goal()}`)];
        if (done) content.push(make("p", "", `Next task: ${seen + STEP} ravens.`));
        if (seen >= STEP) content.push(button("Enter the Rookery", rookery));
        panel("raven", done ? "Task complete" : "A message", content);
    }

    // A still raven waits in one random section or the terminal, a new one each time it is found
    let lastSpot = null;
    function sit() {
        const spots = [...document.querySelectorAll(".View, .Terminal")].filter((spot) => spot !== lastSpot);
        if (!spots.length || document.querySelector(".Egg-Sitter")) return;
        lastSpot = spots[Math.floor(Math.random() * spots.length)];
        const sitter = make("button", "Egg-Raven Egg-Sitter");
        sitter.type = "button";
        sitter.setAttribute("aria-label", "A raven");
        sitter.innerHTML = drawing(1);
        sitter.onclick = () => caught(sitter);
        lastSpot.append(sitter);
    }

    function raven(wanted) {
        if (bird) return;
        if (document.hidden || document.documentElement.hasAttribute("data-singularity")) return leave();
        clearTimeout(timer);
        const place = pickPlace(wanted);
        const Host = host(place);
        const start = bounds(Host);
        const size = Math.min(innerWidth < 700 ? 44 : 60, Math.max(34, start.height * .8));
        const legs = plan(lane(start, size), Host);
        const speed = between(120, 240); // px per second
        const flapRate = between(2.2, 3);

        bird = make("button", "Egg-Raven");
        bird.type = "button";
        bird.dataset.place = place;
        bird.style.width = `${size}px`;
        bird.setAttribute("aria-label", "A raven");
        bird.innerHTML = drawing(0);
        const [far, near] = bird.querySelectorAll(".Wing");
        const legsArt = bird.querySelector(".Legs"), eye = bird.querySelector(".Eye");
        let fold = 0, slow = 1, index = 0, t = 0, phase = 0, tilt = 0, age = 0, last = performance.now(), previous = null;
        let face = legs[0].from.x < .5 ? 1 : -1;
        bird.onpointerenter = () => (slow = .3); // easier to catch
        bird.onpointerleave = () => (slow = 1);
        bird.onclick = () => caught(bird);
        document.body.append(bird);

        const step = (now) => {
            const dt = Math.min((now - last) / 1000, .05) * slow;
            last = now;
            age += dt;
            const gone = Host !== document.documentElement && (Host.hidden || Host.dataset.open === "false");
            const box = bounds(Host);
            const leg = legs[index];
            const length = Math.hypot((leg.to.x - leg.from.x) * box.width, (leg.to.y - leg.from.y) * box.height);
            // Where a point is on screen: a ledge is measured live, others are fractions of the box
            const where = (point) => {
                if (point.ledge) {
                    const edge = point.ledge.getBoundingClientRect();
                    return { x: edge.left + edge.width * point.at, y: edge.top - size * .4 };
                }
                return { x: box.x + point.x * (box.width - size) + size / 2, y: box.y + point.y * box.height };
            };
            const from = where(leg.from), to = where(leg.to);
            const duration = leg.hover || Math.max(1.8, Math.hypot(to.x - from.x, to.y - from.y) / speed);
            t = Math.min(1, t + dt / duration);
            if (gone || leg.from.ledge && !leg.from.ledge.getClientRects().length) return leave();

            // Landing decelerates, take-off accelerates
            const e = leg.to.ledge ? 1 - (1 - t) ** 2 : leg.from.ledge ? t ** 1.8 : t * .45 + smooth(t) * .55;
            const perched = Boolean(leg.hover);
            const hop = perched && Math.sin(age * 2.3) > .93 ? -3 : 0;
            const x = from.x + (to.x - from.x) * e;
            const y = from.y + (to.y - from.y) * e + 4 * e * (1 - e) * leg.bend * box.height + hop;

            // Turning: the body swings round. While perched it glances the other way now and then
            const next = perched ? legs[index + 1] : leg;
            let heading = where(next.to).x > where(next.from).x ? 1 : -1;
            if (perched && t > .3 && t < .65) heading *= -1;
            face += (heading - face) * Math.min(1, dt * 9);
            const climb = previous && !perched ? Math.atan2(y - previous.y, Math.abs(x - previous.x) + .5) : 0;
            const flare = leg.to.ledge && t > .8 ? -.45 : 0; // rears back to brake
            tilt += (Math.max(-.4, Math.min(.4, climb + flare)) - tilt) * Math.min(1, dt * 6);
            previous = { x, y };

            fold += ((perched ? 1 : 0) - fold) * Math.min(1, dt * 7);
            const glide = !perched && !flare && climb >= -.02 && Math.sin(age * 1.3 + flapRate * 7) > .7;
            phase = (phase + dt * flapRate * (flare || leg.from.ledge && t < .4 ? 1.7 : 1)) % 1;
            const beat = glide ? .42 : stroke(phase);
            near.setAttribute("d", wingShape(beat, fold));
            far.setAttribute("d", wingShape(glide ? .36 : stroke((phase + .94) % 1), fold));
            legsArt.style.opacity = perched || flare ? 1 : 0;
            eye.style.opacity = perched && Math.sin(age * 3.7) > .96 ? 0 : 1; // blink

            // The body rises as the wings push down
            const lift = perched || glide ? 0 : (.5 - beat) * size * .07;
            const entering = index === 0 ? Math.min(1, age / .7) : 1;
            const exiting = index === legs.length - 1 ? Math.min(1, (1 - t) * duration / .7) : 1;
            const px = Math.max(0, Math.min(innerWidth - size, x - size / 2));
            const py = Math.max(0, Math.min(innerHeight - size * .95, y - size * .47 + lift));
            bird.style.opacity = Math.min(entering, exiting);
            bird.style.transform = `translate(${px}px, ${py}px) rotate(${tilt * face}rad) scaleX(${face})`;
            bird.dataset.state = entering < 1 ? "spawning" : exiting < 1 ? "despawning" : perched ? "idle" : "flying";

            if (t === 1) {
                if (++index === legs.length) return leave();
                t = 0;
                previous = null;
            }
            frame = requestAnimationFrame(step);
        };

        if (Still.matches) { // no flight: it sits, then leaves
            const at = { x: .8, y: legs[0].from.y };
            bird.style.transform = `translate(${start.x + at.x * (start.width - size)}px, ${start.y + at.y * start.height - size / 3}px)`;
            timer = setTimeout(leave, 7000);
        } else step(last);
    }
    timer = setTimeout(raven, between(20, 40) * 1000);
    sit();

    // -2- Coffee Break

    // [English, Arabic]. The first five are Arabic sources
    const QUOTES = [
        ["“Resolve comes in the measure of the resolute.” — Al-Mutanabbi", "«على قدر أهل العزم تأتي العزائم» — المتنبي"],
        ["“The best companion in any age is a book.” — Al-Mutanabbi", "«وخير جليس في الزمان كتاب» — المتنبي"],
        ["“If you venture for a noble aim, settle for nothing below the stars.” — Al-Mutanabbi", "«إذا غامرت في شرف مروم فلا تقنع بما دون النجوم» — المتنبي"],
        ["“We should not be ashamed to welcome truth, wherever it comes from.” — Al-Kindi", "«ينبغي لنا ألا نستحيي من استحسان الحق واقتناء الحق من أين أتى» — الكندي"],
        ["“Injustice heralds the ruin of civilisation.” — Ibn Khaldun", "«الظلم مؤذن بخراب العمران» — ابن خلدون"],
        ["“The unexamined life is not worth living.” — Socrates, in Plato’s Apology", "«حياة بلا تمحيص لا تستحق أن تُعاش» — سقراط، في «الدفاع» لأفلاطون"],
        ["“I think, therefore I am.” — Descartes", "«أنا أفكر، إذن أنا موجود» — ديكارت"],
        ["“If I have seen further it is by standing on the shoulders of Giants.” — Newton, 1675", "«إن كنت قد رأيت أبعد من غيري فلأني وقفت على أكتاف العمالقة» — نيوتن، 1675"],
        ["“The first principle is that you must not fool yourself — and you are the easiest person to fool.” — Feynman, 1974", "«المبدأ الأول ألا تخدع نفسك، وأنت أسهل من يمكنك خداعه» — فاينمان، 1974"],
        ["“Sapere aude: dare to know.” — Horace, taken up by Kant", "«تجرأ على المعرفة» — هوراس، وتبناها كانط"]
    ];
    let quote = -1;
    const language = () => (document.documentElement.lang === "ar" ? 1 : 0);
    new MutationObserver(() => {
        const line = document.querySelector(".Egg .Quote");
        if (line && quote >= 0) line.textContent = QUOTES[quote][language()];
    }).observe(document.documentElement, { attributeFilter: ["lang"] });

    function coffee() {
        const scene = make("div", "Brew");
        scene.innerHTML = `<svg viewBox="0 0 200 200" aria-hidden="true">
            <defs><clipPath id="Brew-Clip"><path d="M52 112h96v34a38 38 0 0 1-38 38H90a38 38 0 0 1-38-38z"/></clipPath></defs>
            <path class="Line" d="M58 14h84l-24 46H82zM50 14h100M88 60h24v10H88z"/>
            <rect class="Stream" x="97" y="70" width="6" height="108" rx="3"/>
            <g clip-path="url(#Brew-Clip)"><g class="Liquid"><rect x="50" y="120" width="100" height="80"/><ellipse class="Crema" cx="100" cy="120" rx="50" ry="5"/></g></g>
            <path class="Line" d="M52 112h96v34a38 38 0 0 1-38 38H90a38 38 0 0 1-38-38zM148 122h8a18 18 0 0 1 0 36h-10M36 194h128"/>
            <g class="Steam"><path d="M80 104c-10-12 10-16 0-30"/><path d="M100 104c-10-12 10-16 0-30"/><path d="M120 104c-10-12 10-16 0-30"/></g></svg>`;
        quote = -1;
        const status = make("p", "Quote", "Choose your coffee.");
        status.setAttribute("role", "status");
        const menu = make("div", "Egg-Row");
        let timer = 0;
        const DRINKS = [["Espresso", "#3b2314", "Short and intense"], ["Turkish", "#4a2c1a", "Unfiltered, slow"], ["Latte", "#b98a5e", "Soft with milk"], ["Black", "#1d100a", "Plain and honest"]];
        menu.append(...DRINKS.map(([name, color, note]) => {
            const choice = button(name, () => {
                clearTimeout(timer);
                quote = -1;
                scene.classList.remove("Is-Brewing", "Is-Ready");
                void scene.offsetWidth; // restarts the animations
                scene.style.setProperty("--Brew", color);
                scene.classList.add("Is-Brewing");
                [...menu.children].forEach((other) => other.setAttribute("aria-pressed", other === choice));
                status.textContent = `Brewing ${name}…`;
                timer = setTimeout(() => {
                    scene.classList.add("Is-Ready");
                    quote = Math.floor(Math.random() * QUOTES.length);
                    status.textContent = QUOTES[quote][language()];
                }, 3600);
            });
            choice.append(make("small", "", note));
            return choice;
        }));
        panel("coffee", "Coffee Break", [scene, menu, status]);
    }

    // Runs `run` after `times` quick clicks
    function onClicks(element, times, run) {
        let count = 0, timer = 0;
        element?.addEventListener("click", () => {
            clearTimeout(timer);
            timer = setTimeout(() => (count = 0), 900);
            if (++count < times) return;
            count = 0;
            setTimeout(run, 80); // after any link under the click has acted
        });
    }
    onClicks(document.getElementById("Logo"), 5, coffee);

    // -3- Black Hole: three quick clicks on the clock, Escape to leave

    onClicks(document.querySelector(".Clock"), 3, () => Wallpaper.blackHole());
    document.addEventListener("keydown", (event) => event.key === "Escape" && Wallpaper.blackHole(false));

    return { raven, coffee };
})();
