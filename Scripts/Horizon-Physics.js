// Cipher Coff — Event Horizon physics (no DOM, so it can be tested alone)
const HorizonPhysics = (() => {
    const DT = 1 / 120;
    const LIMIT_S = 30;
    const HOLE = { x: 400, y: 250, r: 26, gm: 4e6 };
    // moon: circles the hole at distance d, angular speed w, start angle a
    const LEVELS = [
        { start: [400, 100], goal: "orbit", beacons: [], moons: [] },
        { start: [150, 250], goal: "beacons", beacons: [[400, 110], [560, 250]], moons: [] },
        { start: [120, 420], goal: "beacons", beacons: [[660, 120]], moons: [{ d: 130, w: .7, a: 0, r: 14, gm: 6e5 }] },
        { start: [100, 250], goal: "beacons", beacons: [[400, 390], [650, 250], [400, 110]], moons: [{ d: 215, w: -.45, a: 2, r: 12, gm: 4e5 }] },
        // rocks: [x, y, radius], solid but weightless. push: white holes that repel
        { start: [400, 420], goal: "beacons", beacons: [[220, 250], [580, 250]], moons: [], rocks: [[400, 90, 30], [290, 140, 16]] },
        { start: [90, 90], goal: "beacons", beacons: [[700, 400]], moons: [], push: [{ x: 600, y: 140, r: 18, gm: -2e6 }] },
        { start: [400, 80], goal: "orbit", beacons: [], moons: [{ d: 260, w: .9, a: 1, r: 18, gm: 9e5 }], rocks: [[400, 400, 18]] },
        { start: [720, 430], goal: "beacons", beacons: [[150, 130], [400, 380]], moons: [{ d: 120, w: 1, a: 3, r: 10, gm: 3e5 }], push: [{ x: 160, y: 390, r: 16, gm: -1.5e6 }] }
    ];

    const bodies = (level, time) => [HOLE, ...(level.push || []), ...level.moons.map((m) => ({
        ...m, x: HOLE.x + m.d * Math.cos(m.a + m.w * time), y: HOLE.y + m.d * Math.sin(m.a + m.w * time)
    }))];

    const launch = (level, vx, vy) => ({ x: level.start[0], y: level.start[1], vx, vy, time: 0, swept: 0, got: new Set(), result: "" });

    // Semi-implicit Euler keeps orbits stable
    function step(level, probe, tx = 0, ty = 0) {
        let ax = tx, ay = ty;
        const all = bodies(level, probe.time);
        for (const body of all) {
            const dx = body.x - probe.x, dy = body.y - probe.y;
            const distance = Math.hypot(dx, dy);
            if (distance < body.r + 5) probe.result = "crash";
            const pull = body.gm / Math.max(distance, body.r) ** 3;
            ax += dx * pull;
            ay += dy * pull;
        }
        for (const [x, y, r] of level.rocks || []) if (Math.hypot(x - probe.x, y - probe.y) < r + 5) probe.result = "crash";
        const before = Math.atan2(probe.y - HOLE.y, probe.x - HOLE.x);
        probe.vx += ax * DT;
        probe.vy += ay * DT;
        probe.x += probe.vx * DT;
        probe.y += probe.vy * DT;
        probe.time += DT;
        const turn = Math.atan2(probe.y - HOLE.y, probe.x - HOLE.x) - before;
        probe.swept += Math.atan2(Math.sin(turn), Math.cos(turn));
        level.beacons.forEach(([x, y], i) => Math.hypot(x - probe.x, y - probe.y) < 22 && probe.got.add(i));
        if (probe.result) return;
        if (probe.x < -150 || probe.x > 950 || probe.y < -150 || probe.y > 650) probe.result = "lost";
        else if (level.goal === "orbit" ? Math.abs(probe.swept) >= Math.PI * 2 : probe.got.size === level.beacons.length) probe.result = "win";
        else if (probe.time > LIMIT_S) probe.result = "lost";
    }

    return { DT, HOLE, LEVELS, bodies, launch, step };
})();
