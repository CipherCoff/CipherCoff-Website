"use strict";

/* Board: drawing sheets and task graph */
const BOARD_INKS = ["", "#b0603c", "#5f8a6e", "#5b7fa8"];
const BOARD_TOOLS = ["move", "pan", "pen", "line", "arrow", "rect", "ellipse", "text", "note", "erase"];
const board = { tab: "draw", sheet: "main", tool: "pen", ink: "", pan: { x: 0, y: 0 } };

const sheetItems = () => ((S.boards = S.boards || {})[board.sheet] = S.boards[board.sheet] || []);

function openBoard(taskId) {
    Object.assign(board, { tab: "draw", sheet: taskId, pan: { x: 0, y: 0 } });
    view = "board";
    render();
}

function renderBoard() {
    if (board.sheet !== "main" && !findTask(board.sheet)) board.sheet = "main";
    const btn = (attr, val, on, label) => `<button type="button" data-${attr}="${val}" class="${on ? "On" : ""}">${label}</button>`;
    const tabs = `<div class="SEG">${["draw", "graph"].map(k => btn("tab", k, board.tab === k, tr("board2." + k))).join("")}</div>`;
    if (board.tab === "graph") return `<div class="Card Glass Board-Card"><div class="Board-Bar">${tabs}<button type="button" class="Button Ghost SM" id="Png">${tr("board2.png")}</button></div><div class="Sub">${tr("board2.graphHint")}</div><svg class="Graph-View" id="Graph"></svg></div>`;

    const linked = S.tasks.filter(x => x.id === board.sheet || (S.boards || {})[x.id]?.length);
    return `<div class="Card Glass Board-Card">
        <div class="Board-Bar">${tabs}
            <div class="Sheet-Menu">
                <button type="button" class="Pick" id="Sheet-Pick" aria-expanded="false">${esc(findTask(board.sheet)?.title ?? tr("board2.general"))}</button>
                <div class="Pop Glass" id="Sheet-List">${[{ id: "main", title: tr("board2.general") }, ...linked].map(x => btn("sheet", x.id, x.id === board.sheet, esc(x.title))).join("")}</div>
            </div>
            ${board.sheet !== "main" ? `<button type="button" class="Button Ghost SM" data-act="task">${tr("board2.openTask")}</button>` : ""}
        </div>
        <div class="Board-Bar">
            ${BOARD_TOOLS.map(t => `<button type="button" class="SC ${board.tool === t ? "On" : ""}" data-tool="${t}">${tr("tool." + t)}</button>`).join("")}
            ${BOARD_INKS.map(c => `<button type="button" data-ink="${c}" aria-label="${c || "ink"}" class="Ink ${board.ink === c ? "On" : ""}" style="background:${c || "var(--Text)"}"></button>`).join("")}
            <button type="button" class="Button Ghost SM" data-act="undo">${tr("board2.undo")}</button>
            <button type="button" class="Button Ghost SM" data-act="clear">${tr("board2.clear")}</button>
            <button type="button" class="Button Ghost SM" id="Png">${tr("board2.png")}</button>
        </div>
        <div class="Canvas-Wrap"><canvas id="Canvas"></canvas></div>
    </div>`;
}

function mountBoard() {
    $("#Main").querySelectorAll("[data-tab]").forEach(b => b.onclick = () => { board.tab = b.dataset.tab; animate = true; render(); });
    if (board.tab === "graph") return mountGraph();

    const canvas = $("#Canvas"), ctx = canvas.getContext("2d"), wrap = canvas.parentElement;
    const items = sheetItems();
    let ratio = devicePixelRatio || 1;
    let live = null, last = null, frame = 0;
    const born = new WeakMap(), ghosts = [];
    const fade = list => { if (!calm()) list.forEach(it => ghosts.push({ it, at: performance.now() })); tick(); };
    const tick = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); };

    const bounds = it => {
        const xs = it.p.map(q => q[0]), ys = it.p.map(q => q[1]);
        let x = Math.min(...xs), y = Math.min(...ys), x2 = Math.max(...xs), y2 = Math.max(...ys);
        if (it.s != null) {
            ctx.font = "18px Inter, 'Noto Sans Arabic', sans-serif";
            x2 = x + ctx.measureText(it.s).width + 20;
            y2 = y + 38;
        }
        return { x, y, x2, y2 };
    };

    function paint() {
        const text = getComputedStyle(wrap).color;
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.translate(board.pan.x, board.pan.y);
        ctx.lineWidth = 2;
        ctx.lineCap = ctx.lineJoin = "round";
        const now = performance.now();
        while (ghosts.length && now - ghosts[0].at > 260) ghosts.shift();
        let moving = ghosts.length > 0;
        const shapes = [...ghosts.map(g => [g.it, 1 - (now - g.at) / 260, 0]), ...(live ? [...items, live] : items).map(it => {
            const t = born.has(it) ? Math.min(1, (now - born.get(it)) / 260) : 1;
            if (t < 1) moving = true;
            return [it, t, (1 - t) * 8];
        })];
        shapes.forEach(([it, alpha, rise]) => {
            ctx.save();
            ctx.globalAlpha = Math.max(0, alpha);
            ctx.translate(0, rise);
            const [a, b = a] = [it.p[0], it.p[it.p.length - 1]];
            ctx.strokeStyle = ctx.fillStyle = it.c || text;
            if (it.s != null) {
                const r = bounds(it);
                if (it.t === "note") {
                    ctx.globalAlpha *= .18;
                    ctx.fillRect(r.x, r.y, r.x2 - r.x, r.y2 - r.y);
                    ctx.globalAlpha = Math.max(0, alpha);
                    ctx.strokeRect(r.x, r.y, r.x2 - r.x, r.y2 - r.y);
                    ctx.fillStyle = text;
                }
                ctx.textBaseline = "middle";
                ctx.direction = /[\u0600-\u06FF]/.test(it.s) ? "rtl" : "ltr";
                ctx.textAlign = "left";
                ctx.fillText(it.s, r.x + 10, r.y + 19);
                return ctx.restore();
            }
            ctx.beginPath();
            if (it.t === "rect") ctx.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
            else if (it.t === "ellipse") ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, Math.PI * 2);
            else it.p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
            if (it.t === "arrow") {
                const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
                [-.5, .5].forEach(d => { ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - 12 * Math.cos(angle + d), b[1] - 12 * Math.sin(angle + d)); });
            }
            ctx.stroke();
            ctx.restore();
        });
        if (moving) tick();
    }

    const fit = () => {
        canvas.width = wrap.clientWidth * ratio;
        canvas.height = wrap.clientHeight * ratio;
        paint();
    };
    const point = e => {
        const r = canvas.getBoundingClientRect();
        return [Math.round(e.clientX - r.left - board.pan.x), Math.round(e.clientY - r.top - board.pan.y)];
    };
    const hit = ([x, y]) => [...items].reverse().find(it => {
        const r = bounds(it);
        return x >= r.x - 8 && x <= r.x2 + 8 && y >= r.y - 8 && y <= r.y2 + 8;
    });
    const erase = q => { const it = hit(q); if (it) { items.splice(items.indexOf(it), 1); fade([it]); } };

    function addText(q) {
        const input = document.createElement("input"), type = board.tool;
        input.className = "Canvas-Input";
        input.dir = "auto";
        input.style.left = q[0] + board.pan.x + "px";
        input.style.top = q[1] + board.pan.y + "px";
        wrap.appendChild(input);
        input.focus();
        input.onblur = () => {
            const s = input.value.trim();
            input.remove();
            if (s) { const it = { t: type, c: board.ink, p: [q], s }; items.push(it); if (!calm()) born.set(it, performance.now()); save(); paint(); }
        };
        input.onkeydown = e => {
            e.stopPropagation();
            if (e.key === "Escape") input.value = "";
            if (e.key === "Enter" || e.key === "Escape") input.blur();
        };
    }

    canvas.onpointerdown = e => {
        e.preventDefault();
        if (document.activeElement?.className === "Canvas-Input") return document.activeElement.blur();
        const q = point(e), tool = board.tool;
        if (tool === "text" || tool === "note") return addText(q);
        canvas.setPointerCapture(e.pointerId);
        last = tool === "pan" ? [e.clientX, e.clientY] : q;
        if (tool === "erase") return erase(q);
        if (tool === "move") live = null, last.item = hit(q);
        else if (tool !== "pan") live = { t: tool, c: board.ink, p: [q, q] };
        if (tool === "pen") live.p = [q];
    };
    canvas.onpointermove = e => {
        if (!last) return;
        const q = point(e);
        if (board.tool === "pan") {
            board.pan.x += e.clientX - last[0];
            board.pan.y += e.clientY - last[1];
            last = [e.clientX, e.clientY];
        } else if (board.tool === "erase") return erase(q);
        else if (board.tool === "move") {
            const it = last.item;
            if (it) it.p = it.p.map(([x, y]) => [x + q[0] - last[0], y + q[1] - last[1]]);
            last = Object.assign(q, { item: it });
        } else if (board.tool === "pen") live.p.push(q);
        else if (live) live.p[1] = q;
        paint();
    };
    canvas.onpointerup = canvas.onpointercancel = () => {
        if (live) items.push(live);
        live = last = null;
        save();
        paint();
    };

    /* Export the whole sheet, including what is panned out of view */
    $("#Png").onclick = () => {
        if (!items.length) return toast(tr("board2.pngEmpty"));
        const all = items.map(bounds), pad = 24;
        const x = Math.min(...all.map(r => r.x)) - pad, y = Math.min(...all.map(r => r.y)) - pad;
        const w = Math.max(...all.map(r => r.x2)) + pad - x, h = Math.max(...all.map(r => r.y2)) + pad - y;
        const saved = { pan: board.pan, ratio };
        ratio = Math.min(2, 4096 / Math.max(w, h));
        board.pan = { x: -x, y: -y };
        canvas.width = w * ratio;
        canvas.height = h * ratio;
        ghosts.length = 0;
        items.forEach(it => born.delete(it));
        paint();
        savePNG(canvas, $("#Sheet-Pick").textContent);
        board.pan = saved.pan;
        ratio = saved.ratio;
        fit();
    };

    const main = $("#Main");
    main.querySelectorAll("[data-tool],[data-ink]").forEach(b => b.onclick = () => {
        if (b.dataset.tool) board.tool = b.dataset.tool;
        else board.ink = b.dataset.ink;
        main.querySelectorAll("[data-tool],[data-ink]").forEach(x => x.classList.toggle("On", x.dataset.tool === board.tool || x.dataset.ink === board.ink));
    });
    const pick = $("#Sheet-Pick"), list = $("#Sheet-List");
    pick.onclick = () => pick.setAttribute("aria-expanded", String(list.classList.toggle("On")));
    list.onclick = e => {
        const b = e.target.closest("[data-sheet]");
        if (!b) return;
        Object.assign(board, { sheet: b.dataset.sheet, pan: { x: 0, y: 0 } });
        animate = true;
        render();
    };
    main.querySelectorAll("[data-act]").forEach(b => b.onclick = () => {
        if (b.dataset.act === "task") return openTask(board.sheet);
        if (b.dataset.act === "undo") { const it = items.pop(); save(); return it && fade([it]); }
        twoClick(b, tr("board2.clear"), () => { fade(items.splice(0)); save(); b.textContent = tr("board2.clear"); delete b.dataset.arm; });
    });

    new ResizeObserver(fit).observe(wrap);
    fit();
}

const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

document.addEventListener("click", e => { if (!e.target.closest(".Sheet-Menu")) $("#Sheet-List")?.classList.remove("On"); });
document.addEventListener("keydown", e => { if (e.key === "Escape") $("#Sheet-List")?.classList.remove("On"); });

/* PNG export */
function savePNG(source, name) {
    const out = document.createElement("canvas"), ctx = out.getContext("2d");
    out.width = source.width;
    out.height = source.height;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue("--Primary-Background").trim();
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.drawImage(source, 0, 0);
    out.toBlob(blob => {
        if (!blob) return toast(tr("board2.pngFail"));
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `studydeck-${name.trim().replace(/[\\/:*?"<>|]+/g, "-")}-${today()}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
}

/* An SVG image cannot see the page stylesheet, so copy the computed styles onto a clone */
function graphPNG(svg) {
    const box = svg.getBBox(), pad = 24, w = box.width + pad * 2, h = box.height + pad * 2;
    const scale = Math.min(2, 4096 / Math.max(w, h));
    const copy = svg.cloneNode(true), source = $$("*", svg);
    $$("*", copy).forEach((el, i) => {
        const css = getComputedStyle(source[i]);
        ["fill", "stroke", "stroke-width", "opacity", "font-family", "font-size", "text-anchor"].forEach(p => el.style.setProperty(p, css.getPropertyValue(p)));
        el.style.animation = "none";
        if (el.tagName === "g") el.style.opacity = el.classList.contains("Is-Done") ? .45 : 1;
        if (el.tagName === "circle") el.style.opacity = 1;
        if (el.tagName === "line") el.style.opacity = .25;
    });
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("viewBox", `${box.x - pad} ${box.y - pad} ${w} ${h}`);
    copy.setAttribute("width", w * scale);
    copy.setAttribute("height", h * scale);
    const image = new Image();
    image.onload = () => savePNG(image, "graph");
    image.onerror = () => toast(tr("board2.pngFail"));
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
}

/* Graph: chapter link first; otherwise subject and/or group */
function graphData() {
    const nodes = new Map(), links = [];
    const add = (id, label, kind, extra) => { if (!nodes.has(id)) nodes.set(id, { id, label, kind, ...extra }); return nodes.get(id); };
    const link = (a, b) => links.push([a, b]);
    const taskNode = x => add(x.id, x.title, x.type === "chapter" ? "chapter" : "task", { task: x.id, done: x.done });
    const subjectNode = name => add("s:" + name.toLowerCase(), name, "subject", { color: subjColor(name).bg });

    S.tasks.forEach(x => {
        const node = taskNode(x), chapter = x.type !== "chapter" && x.chapterId && findTask(x.chapterId);
        if (chapter) return link(node, taskNode(chapter));
        if (x.subject) link(node, subjectNode(x.subject));
        if (x.group) link(node, add("g:" + x.group.toLowerCase(), x.group, "group"));
    });
    return { nodes: [...nodes.values()], links };
}

function layout(nodes, links) {
    nodes.forEach((n, i) => { const a = i * 2.4, r = 20 * Math.sqrt(i + 1); n.x = r * Math.cos(a); n.y = r * Math.sin(a); });
    for (let step = 0, heat = 1; step < 250; step++, heat *= .985) {
        nodes.forEach((a, i) => nodes.slice(i + 1).forEach(b => {
            const dx = a.x - b.x || 1, dy = a.y - b.y || 1, d2 = dx * dx + dy * dy, f = 2600 * heat / d2;
            a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f;
        }));
        links.forEach(([a, b]) => {
            const dx = b.x - a.x, dy = b.y - a.y, f = (Math.hypot(dx, dy) - 90) / (Math.hypot(dx, dy) || 1) * .1 * heat;
            a.x += dx * f; a.y += dy * f; b.x -= dx * f; b.y -= dy * f;
        });
        nodes.forEach(n => { n.x *= .995; n.y *= .995; });
    }
}

function mountGraph() {
    const svg = $("#Graph"), { nodes, links } = graphData();
    if (!nodes.length) { svg.outerHTML = `<div class="Empty">${tr("board2.graphEmpty")}</div>`; return; }
    layout(nodes, links);
    const xs = nodes.map(n => n.x), ys = nodes.map(n => n.y);
    const box = { x: Math.min(...xs) - 80, y: Math.min(...ys) - 60 };
    box.w = Math.max(400, Math.max(...xs) - box.x + 80);
    box.h = Math.max(300, Math.max(...ys) - box.y + 60);
    const size = { subject: 14, group: 12, chapter: 9, task: 6 };

    svg.innerHTML = links.map(() => "<line/>").join("") + nodes.map((n, i) =>
        `<g data-n="${i}" style="--i:${i}" class="Node--${n.kind} ${n.done ? "Is-Done" : ""}"><circle r="${size[n.kind]}" ${n.color ? `style="fill:${n.color}"` : ""}/><text y="${size[n.kind] + 14}">${esc(n.label.slice(0, 28))}</text></g>`).join("");
    const lines = $$("line", svg), groups = $$("g", svg);
    const draw = () => {
        svg.setAttribute("viewBox", `${box.x} ${box.y} ${box.w} ${box.h}`);
        groups.forEach((g, i) => g.setAttribute("transform", `translate(${nodes[i].x},${nodes[i].y})`));
        links.forEach(([a, b], i) => Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }).forEach(([k, v]) => lines[i].setAttribute(k, v)));
    };

    let drag = null;
    const at = e => new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    svg.onpointerdown = e => {
        const g = e.target.closest("g"), p = at(e);
        drag = { node: g && nodes[g.dataset.n], x: p.x, y: p.y, cx: e.clientX, cy: e.clientY, moved: false };
        svg.setPointerCapture(e.pointerId);
    };
    svg.onpointermove = e => {
        if (!drag) return;
        const p = at(e);
        if (Math.hypot(e.clientX - drag.cx, e.clientY - drag.cy) > 4) drag.moved = true;
        if (drag.node) { drag.node.x = p.x; drag.node.y = p.y; }
        else { box.x += drag.x - p.x; box.y += drag.y - p.y; }
        draw();
    };
    svg.onpointerup = svg.onpointercancel = () => {
        if (drag?.node?.task && !drag.moved) openTask(drag.node.task);
        drag = null;
    };
    svg.onwheel = e => {
        e.preventDefault();
        const p = at(e), k = e.deltaY > 0 ? 1.1 : .9;
        box.x = p.x - (p.x - box.x) * k; box.y = p.y - (p.y - box.y) * k;
        box.w *= k; box.h *= k;
        draw();
    };
    const near = n => new Set([n, ...links.filter(l => l.includes(n)).flat()]);
    const focus = n => {
        const set = n && near(n);
        svg.classList.toggle("Is-Focus", !!n);
        groups.forEach((g, i) => g.classList.toggle("Is-Near", !!set && set.has(nodes[i])));
        links.forEach((l, i) => lines[i].classList.toggle("Is-Near", l.includes(n)));
    };
    svg.onpointerover = e => { const g = e.target.closest("g"); if (!drag) focus(g && nodes[g.dataset.n]); };
    svg.onpointerleave = () => { if (!drag) focus(null); };

    $("#Png").onclick = () => graphPNG(svg);

    if (calm()) return draw();
    const home = nodes.map(n => [n.x, n.y]), start = performance.now();
    const spread = now => {
        const t = Math.min(1, Math.max(0, (now - start) / 900)), k = 1 - (1 - t) ** 3;
        if (!drag) nodes.forEach((n, i) => { n.x = home[i][0] * k; n.y = home[i][1] * k; });
        draw();
        if (t < 1 && svg.isConnected && !drag) requestAnimationFrame(spread);
    };
    spread(start);
}