// Draggable theme props. Each one stays inside its own section.
(() => {
    // -1- Shared Helpers

    const clamp = (value, max) => Math.min(Math.max(value, 0), Math.max(max, 0));

    // 1.1 - Place Prop
    // Moves a prop to x and y, clamped inside its layer.

    function place(Prop, x, y) {
        const View = Prop.parentElement;
        Object.assign(Prop.style, {
            insetInlineStart: "", insetInlineEnd: "",
            right: "auto",
            left: `${clamp(x, View.clientWidth - Prop.offsetWidth)}px`,
            top: `${clamp(y, View.clientHeight - Prop.offsetHeight)}px`
        });
    }

    // -2- Physics Settings

    const Still = matchMedia("(prefers-reduced-motion: reduce)");

    // Physics while held: the prop hangs from the point you grabbed and has weight.
    // Sideways, vertical and diagonal movement all act on it.
    const GRAVITY = 2200;     // px/s²
    const LENGTH = 55;        // pendulum length in px: longer swings slower
    const DAMPING = 2.6;      // higher settles sooner
    const MAX_ACCEL = 3000;
    const MAX_ANGLE = 1.1;     // radians, so a hard flick never loops it over
    const MAX_LAG = 26;       // px the body can trail behind the pointer
    const MAX_TILT = 40;      // degrees of tilt in depth
    const MAX_THROW = 1500;   // px/s
    const BOUNCE = .55;       // share of speed kept after hitting an edge
    const FRICTION = 2.2;     // higher stops sooner

    const limit = (value, max) => Math.min(Math.max(value, -max), max);

    // -3- Physics

    // 3.1 - Make Physics
    // Returns hold, drag and release controls for one prop.

    function makePhysics(Prop) {
        let held = false;
        let frame = 0;
        let last = 0;
        let time = 0;
        let pointer, previous, velocity, offset, drift, tilt, turn, angle, spin;

        // 3.2 - Spring
        // Returns the next value and speed of a damped spring.

        function spring(value, speed, target, stiffness, damping, step) {
            speed += (stiffness * (target - value) - damping * speed) * step;
            return [value + speed * step, speed];
        }

        // 3.3 - Physics Frame
        // Updates the prop transform until its motion settles.

        function tick(now) {
            const step = Math.min((now - last) / 1000, 0.032);
            if (step <= 0) { frame = requestAnimationFrame(tick); return; }
            last = now;
            time += step;

            // Speed and acceleration of the hand, lightly smoothed
            const next = {
                x: velocity.x + ((pointer.x - previous.x) / step - velocity.x) * 0.35,
                y: velocity.y + ((pointer.y - previous.y) / step - velocity.y) * 0.35
            };
            const ax = held ? limit((next.x - velocity.x) / step, MAX_ACCEL) : 0;
            const ay = held ? limit((next.y - velocity.y) / step, MAX_ACCEL) : 0;
            velocity = next;
            previous = { ...pointer };

            // Pendulum with a moving pivot
            spin += (-((GRAVITY + ay) * Math.sin(angle) + ax * Math.cos(angle)) / LENGTH - DAMPING * spin) * step;
            angle = limit(angle + spin * step, MAX_ANGLE);
            if (Math.abs(angle) === MAX_ANGLE) spin = 0;

            // While held still it keeps floating in a slow loop, never a flat left-right line
            const floatX = held ? 4 * Math.sin(time * 2.3) : 0;
            const floatY = held ? 4 * Math.sin(time * 3.1 + 1) : 0;

            // The body trails the hand, and tips towards the direction of travel
            ["x", "y"].forEach(axis => {
                const speed = held ? velocity[axis] : 0;
                const float = axis === "x" ? floatX : floatY;
                [offset[axis], drift[axis]] = spring(offset[axis], drift[axis],
                    limit(-speed * 0.03, MAX_LAG) + float, 140, 11, step);
                [tilt[axis], turn[axis]] = spring(tilt[axis], turn[axis],
                    limit(speed * 0.05, MAX_TILT) + float * 2.5, 90, 7, step);
            });

            Prop.style.transform =
                `translate(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px) perspective(320px) ` +
                `rotateX(${(-tilt.y).toFixed(2)}deg) rotateY(${tilt.x.toFixed(2)}deg) rotateZ(${angle.toFixed(4)}rad)`;

            const energy = Math.abs(angle) + Math.abs(spin) * 0.1 +
                (Math.hypot(offset.x, offset.y) + Math.hypot(tilt.x, tilt.y)) * 0.02 +
                (Math.hypot(drift.x, drift.y) + Math.hypot(turn.x, turn.y)) * 0.002;

            if (held || energy > 0.02) {
                frame = requestAnimationFrame(tick);
            } else {
                frame = 0;
                Prop.style.transform = "";
                Prop.style.transformOrigin = "";
            }
        }

        return {
            hold(event) {
                if (Still.matches) return;
                const box = Prop.getBoundingClientRect();
                held = true;
                pointer = { x: event.clientX, y: event.clientY };
                previous = { ...pointer };
                velocity = { x: 0, y: 0 };
                if (!frame) {
                    offset = { x: 0, y: 0 };
                    drift = { x: 0, y: 0 };
                    tilt = { x: 0, y: 0 };
                    turn = { x: 0, y: 0 };
                    angle = 0;
                    spin = 1.2; // a small jolt as it is picked up
                    time = 0;
                    Prop.style.transformOrigin = `${(event.clientX - box.left) / (Prop.currentCSSZoom || 1)}px ${(event.clientY - box.top) / (Prop.currentCSSZoom || 1)}px`;
                    last = performance.now();
                    frame = requestAnimationFrame(tick);
                }
            },
            drag(event) {
                if (held) pointer = { x: event.clientX, y: event.clientY };
            },
            release() {
                held = false;
            }
        };
    }

    // -4- Prop Layers

    document.querySelectorAll(".Window-Body > .View").forEach(View => {
        const props = View.querySelectorAll(":scope > .Prop");
        if (!props.length) return;
        const Layer = document.createElement("div");
        Layer.className = "Prop-Layer";
        Layer.append(...props);
        View.after(Layer);

        // A smaller window pulls moved props back inside
        new ResizeObserver(() => {
            if (!Layer.clientWidth) return;
            props.forEach(Prop => {
                if (Prop.style.left) place(Prop, parseFloat(Prop.style.left), parseFloat(Prop.style.top));
            });
        }).observe(Layer);
    });

    // -5- Dragging

    document.querySelectorAll(".Prop").forEach(Prop => {
        let grab = null;
        const body = makePhysics(Prop);
        let speed = { x: 0, y: 0 };
        let stamp = 0;
        let flight = 0;

        // Glides on after a throw, loses speed and bounces softly off the edges
        function fly(before) {
            flight = requestAnimationFrame((now) => {
                const step = Math.min((now - before) / 1000, .032);
                const View = Prop.parentElement;
                let x = Prop.offsetLeft + speed.x * step;
                let y = Prop.offsetTop + speed.y * step;
                if (x < 0 || x > View.clientWidth - Prop.offsetWidth) speed.x *= -BOUNCE;
                if (y < 0 || y > View.clientHeight - Prop.offsetHeight) speed.y *= -BOUNCE;
                place(Prop, x, y);
                speed.x *= Math.exp(-FRICTION * step);
                speed.y *= Math.exp(-FRICTION * step);
                if (Math.hypot(speed.x, speed.y) > 25) fly(now);
            });
        }

        Prop.addEventListener("pointerdown", event => {
            if (event.button !== 0) return;
            event.preventDefault();
            cancelAnimationFrame(flight);
            speed = { x: 0, y: 0 };
            stamp = event.timeStamp;
            const zoom = Prop.currentCSSZoom || 1;
            grab = { x: event.clientX / zoom - Prop.offsetLeft, y: event.clientY / zoom - Prop.offsetTop };
            Prop.setPointerCapture(event.pointerId);
            Prop.classList.add("Is-Dragging");
            body.hold(event);
        });

        Prop.addEventListener("pointermove", event => {
            if (!grab) return;
            const zoom = Prop.currentCSSZoom || 1;
            const from = { x: Prop.offsetLeft, y: Prop.offsetTop };
            place(Prop, event.clientX / zoom - grab.x, event.clientY / zoom - grab.y);
            const seconds = Math.max(event.timeStamp - stamp, 8) / 1000;
            stamp = event.timeStamp;
            speed = { x: limit((Prop.offsetLeft - from.x) / seconds, MAX_THROW), y: limit((Prop.offsetTop - from.y) / seconds, MAX_THROW) };
            body.drag(event);
        });

        const release = (event) => {
            // A pointer that rested before release is a drop, not a throw
            const thrown = grab && event.type === "pointerup" && event.timeStamp - stamp < 80;
            if (thrown && !Still.matches) fly(performance.now());
            grab = null;
            Prop.classList.remove("Is-Dragging");
            body.release();
        };
        Prop.addEventListener("pointerup", release);
        Prop.addEventListener("pointercancel", release);
    });

    // -6- Reset

    // 6.1 - Reset Props
    // Returns every prop to its default position.

    const reset = () => document.querySelectorAll(".Prop").forEach(Prop => Prop.removeAttribute("style"));
    window.addEventListener("resize", reset);
    new MutationObserver(reset).observe(document.documentElement, { attributeFilter: ["dir"] });
})();