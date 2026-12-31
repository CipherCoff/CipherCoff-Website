// Cipher Coff — easter eggs: the raven, the coffee break and the black hole
const Eggs = (() => {
    const make = (tag, className = "", text = "") => Object.assign(document.createElement(tag), { className, textContent: text });
    const button = (text, run) => Object.assign(make("button", "Button Ghost", text), { type: "button", onclick: run });
    const NEEDED = 5;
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
        "Slow work still arrives.", "Four marks seen. The fifth opens a door."
    ];
    let seen = 0;
    try { seen = Number(localStorage.getItem("cipher-ravens")) || 0; } catch {}

    function rookery() {
        panel("rookery", "The Rookery", [
            make("h3", "", "The Rookery"),
            make("p", "", "You noticed what most visitors scroll past. Attention is the first tool of an engineer."),
            make("p", "", "“Seek knowledge” is an old instruction. This page is a small reminder to keep following it.")
        ]);
    }

    // Movement: one bird, one frame loop, one timer
    // States: idle → spawning → flying ⇄ turning → despawning → idle
    const Still = matchMedia("(prefers-reduced-motion: reduce)");
    // Same outline as the section crows (HV-Crow), legs tucked for flight
    const CROW = "M1 10.5C3.5 8 6 7 9 7C10.5 4 15.5 3.5 17.5 6.5C18.5 8.5 19.5 10 22 12C25.5 15 27 19 28 22L31.5 29.5L25 25.5C20 27 15 26 12.5 23C10 21 9.5 17 10.5 13C10.5 12 10 11.5 9 11C6 10.5 3.5 10.5 1 10.5Z";
    const WING = "M13 16C15 7 21 2 31 0C28 3 28 4 30 5C26 5 26 7 28 8C24 8 24 10 25 11C22 12 22 15 22 18Z";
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
    function plan(y) {
        const leftward = Math.random() < .5;
        const side = (f) => (leftward ? 1 - f : f);
        const near = () => Math.min(.92, Math.max(.08, y + between(-.12, .12)));
        if (Math.random() < .25) { // short visit: arrive, hover, turn back
            const spot = { x: side(between(.3, .65)), y: near() };
            return [{ from: { x: side(0), y }, to: spot, bend: between(-.1, .1) },
                { from: spot, to: spot, bend: 0, hover: between(.8, 2) },
                { from: spot, to: { x: side(0), y: near() }, bend: between(-.1, .1) }];
        }
        const curved = Math.random() < .4;
        return [{ from: { x: side(0), y }, to: { x: side(1), y: near() }, bend: between(curved ? .12 : .02, curved ? .25 : .06) * (Math.random() < .5 ? -1 : 1) }];
    }

    function leave() {
        cancelAnimationFrame(frame);
        bird?.remove();
        bird = null;
        clearTimeout(timer);
        timer = setTimeout(raven, between(45, 140) * 1000);
    }

    function caught() {
        const box = bird.getBoundingClientRect();
        for (let i = 0; i < 9; i++) {
            const feather = make("i", "Feather");
            Object.assign(feather.style, { left: `${box.x + box.width / 2}px`, top: `${box.y + box.height / 2}px` });
            document.body.append(feather);
            const dx = between(-90, 90);
            feather.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${dx}px, ${between(90, 180)}px) rotate(${dx * 4}deg)`, opacity: 0 }],
                { duration: between(1100, 1800), easing: "ease-out" }).onfinish = () => feather.remove();
        }
        leave();
        seen++;
        try { localStorage.setItem("cipher-ravens", seen); } catch {}
        const content = [make("p", "", MESSAGES[(seen - 1) % MESSAGES.length]), make("p", "", `Ravens found: ${Math.min(seen, NEEDED)}/${NEEDED}`)];
        if (seen >= NEEDED) content.push(button("Enter the Rookery", rookery));
        panel("raven", "A message", content);
    }

    function raven(wanted) {
        if (bird) return;
        if (document.hidden || document.documentElement.hasAttribute("data-singularity")) return leave();
        clearTimeout(timer);
        const place = pickPlace(wanted);
        const Host = host(place);
        const start = bounds(Host);
        const size = Math.min(innerWidth < 700 ? 44 : 60, Math.max(34, start.height * .8));
        const legs = plan(lane(start, size));
        const speed = between(120, 240); // px per second
        const flapRate = between(2.2, 3);

        bird = make("button", "Egg-Raven");
        bird.type = "button";
        bird.dataset.place = place;
        bird.style.width = `${size}px`;
        bird.setAttribute("aria-label", "A raven");
        // The drawing faces left, so it is mirrored to face the direction of travel
        bird.innerHTML = `<svg viewBox="-2 -2 36 34" aria-hidden="true"><g transform="translate(32 0) scale(-1 1)">
            <g transform="translate(-3 -1)"><path class="Wing Far Soft" d="${WING}"/></g>
            <path class="Soft" d="${CROW}"/>
            <path d="M14 19c3 1 6 2 9 4"/>
            <circle class="Eye" cx="13" cy="7.8" r="1.1"/>
            <path class="Wing Soft" d="${WING}"/></g></svg>`;
        const [far, near] = bird.querySelectorAll(".Wing");
        let slow = 1, index = 0, t = 0, phase = 0, tilt = 0, age = 0, last = performance.now(), previous = null;
        let face = legs[0].to.x > legs[0].from.x ? 1 : -1;
        bird.onpointerenter = () => (slow = .3); // easier to catch
        bird.onpointerleave = () => (slow = 1);
        bird.onclick = caught;
        document.body.append(bird);

        const step = (now) => {
            const dt = Math.min((now - last) / 1000, .05) * slow;
            last = now;
            age += dt;
            const gone = Host !== document.documentElement && (Host.hidden || Host.dataset.open === "false");
            const box = bounds(Host);
            const leg = legs[index];
            const length = Math.hypot((leg.to.x - leg.from.x) * box.width, (leg.to.y - leg.from.y) * box.height);
            const duration = leg.hover || Math.max(1.6, length / speed);
            t = Math.min(1, t + dt / duration);
            if (gone) return leave();

            const e = leg.hover ? t : t * .45 + smooth(t) * .55; // eases out of and into each leg
            const arc = 4 * e * (1 - e) * leg.bend;
            const x = box.x + (leg.from.x + (leg.to.x - leg.from.x) * e) * (box.width - size) + size / 2;
            const y = box.y + (leg.from.y + (leg.to.y - leg.from.y) * e + arc) * box.height;

            // Turning: the body swings round gradually instead of flipping
            const next = leg.hover ? legs[index + 1] : leg;
            const heading = next.to.x > next.from.x ? 1 : -1;
            face += (heading - face) * Math.min(1, dt * 6);
            const climb = previous ? Math.atan2(y - previous.y, Math.abs(x - previous.x) + .5) : 0;
            tilt += (Math.max(-.32, Math.min(.32, climb)) * (leg.hover ? 0 : 1) - tilt) * Math.min(1, dt * 4);
            previous = { x, y };

            // Wing beat: harder when climbing or hovering, short glides now and then
            const glide = !leg.hover && climb >= -.02 && Math.sin(age * 1.3 + flapRate * 7) > .75;
            phase += dt * Math.PI * 2 * flapRate * (leg.hover ? 1.3 : climb < -.1 ? 1.2 : 1);
            const beat = glide ? .75 : .3 + .7 * Math.cos(phase); // shallow downstroke keeps the body readable
            near.style.transform = `rotate(${4 - 12 * (1 - beat) / 2}deg) scaleY(${beat})`;
            far.style.transform = `rotate(${4 - 12 * (1 - beat) / 2}deg) scaleY(${glide ? .7 : .3 + .7 * Math.cos(phase - .5)})`;

            // Fades in and out at the ends, never partly outside the screen
            const entering = index === 0 ? Math.min(1, age / .7) : 1;
            const exiting = index === legs.length - 1 ? Math.min(1, (1 - t) * duration / .7) : 1;
            const px = Math.max(0, Math.min(innerWidth - size, x - size / 2));
            const py = Math.max(0, Math.min(innerHeight - size * .95, y - size * .47 + Math.sin(phase) * 2.5));
            bird.style.opacity = Math.min(entering, exiting);
            bird.style.transform = `translate(${px}px, ${py}px) rotate(${tilt * face}rad) scaleX(${face})`;
            bird.dataset.state = entering < 1 ? "spawning" : exiting < 1 ? "despawning" : leg.hover ? "turning" : "flying";

            if (t === 1) {
                if (++index === legs.length) return leave();
                t = 0;
                previous = null;
            }
            frame = requestAnimationFrame(step);
        };

        if (Still.matches) { // no flight: it sits, then leaves
            const at = legs[0].from;
            bird.style.transform = `translate(${start.x + at.x * (start.width - size)}px, ${start.y + at.y * start.height - size / 3}px)`;
            timer = setTimeout(leave, 7000);
        } else step(last);
    }
    timer = setTimeout(raven, between(20, 40) * 1000);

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
