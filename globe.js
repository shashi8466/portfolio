/* ==========================================================================
   Hero globe — interactive "site map" sphere rendered on a 2D canvas.
   Nodes sit on a wireframe sphere; arcs connect them, particles travel the
   arcs. Drag horizontally to rotate, click a node to jump to that section.
   No dependencies: a tiny perspective projection replaces a 3D engine.
   ========================================================================== */
(() => {
    const canvas = document.getElementById('globe');
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const hero = canvas.closest('.hero');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    /* ---------- Scene constants ---------- */
    const RADIUS = 2.2;
    const CAMERA_Z = 5.5;
    const TAN_HALF_FOV = Math.tan((50 / 2) * Math.PI / 180);

    const NODES = [
        { id: 'about', label: 'About', lat: 42, lon: 0, conn: ['now', 'skills', 'resume'], featured: true },
        { id: 'now', label: 'Now', lat: 12, lon: -40, conn: ['projects'] },
        { id: 'projects', label: 'Projects', lat: -18, lon: 50, conn: ['github', 'skills'], featured: true },
        { id: 'experience', label: 'Experience', lat: -18, lon: -60, conn: ['skills', 'linkedin'] },
        { id: 'skills', label: 'Skills', lat: 12, lon: 40, conn: ['email'] },
        { id: 'education', label: 'Education', lat: -5, lon: 120, conn: [] },
        { id: 'contact', label: 'Contact', lat: -35, lon: 35, conn: ['github', 'linkedin', 'email'] },
        { id: 'email', label: 'Email', lat: 38, lon: -85, conn: [], url: 'mailto:shashiedula@gmail.com', featured: true },
        { id: 'github', label: 'GitHub', lat: -35, lon: -25, conn: [], url: 'https://github.com/shashi8466', featured: true },
        { id: 'linkedin', label: 'LinkedIn', lat: -10, lon: -5, conn: [], url: 'https://www.linkedin.com/in/edula-shashikumar-365307282/' },
        { id: 'resume', label: 'Resume', lat: 38, lon: 75, conn: [], url: 'resume.html' },
    ];

    /* ---------- Vector helpers ---------- */
    const hash = (n) => { const t = 43758.5453 * Math.sin(127.1 * n + 311.7); return t - Math.floor(t); };
    const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
    const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
    const len = (a) => Math.hypot(a[0], a[1], a[2]);
    const norm = (a) => { const l = len(a) || 1; return mul(a, 1 / l); };
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const fromLatLon = (lat, lon, r = RADIUS) => {
        const phi = (90 - lat) * Math.PI / 180;
        const theta = lon * Math.PI / 180;
        return [r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta)];
    };
    const randomInShell = (seed, min, span) => {
        const r = min + span * hash(seed);
        const a = hash(seed + 1) * Math.PI * 2;
        const b = Math.acos(2 * hash(seed + 2) - 1);
        return [r, a, b];
    };

    /* ---------- Build scene ---------- */
    const nodes = NODES.map((n) => {
        const pos = fromLatLon(n.lat, n.lon);
        return { ...n, pos, labelPos: mul(norm(pos), 2.7) };
    });
    const byId = new Map(nodes.map((n) => [n.id, n]));

    // Quadratic arcs bowing outward from the sphere surface
    const curves = [];
    const seen = new Set();
    for (const a of nodes) {
        for (const targetId of a.conn) {
            const id = [a.id, targetId].sort().join('-');
            if (seen.has(id)) continue;
            seen.add(id);
            const b = byId.get(targetId);
            if (!b) continue;
            const mid = mul(add(a.pos, b.pos), 0.5);
            const out = norm(mid);
            const chord = sub(b.pos, a.pos);
            const lift = Math.max(0.6, 0.35 * len(chord));
            const side = norm(cross(out, chord));
            const ctrl = add(mul(out, RADIUS + lift), mul(side, 0.25));
            const p0 = a.pos, p2 = b.pos;
            const at = (t) => {
                const u = 1 - t;
                return [
                    u * u * p0[0] + 2 * u * t * ctrl[0] + t * t * p2[0],
                    u * u * p0[1] + 2 * u * t * ctrl[1] + t * t * p2[1],
                    u * u * p0[2] + 2 * u * t * ctrl[2] + t * t * p2[2],
                ];
            };
            const line = Array.from({ length: 17 }, (_, i) => at(i / 16));
            const dots = Array.from({ length: 25 }, (_, i) => at(i / 24));
            const k = curves.length;
            curves.push({ id, ends: [a.id, targetId], at, line, dots, speed: 0.15 + 0.25 * hash(k), offset: hash(k + 100) });
        }
    }

    // Distant star field
    const stars = Array.from({ length: 600 }, (_, i) => {
        const [r, a, b] = randomInShell(3 * i, 8, 28);
        return [r * Math.sin(b) * Math.cos(a), r * Math.sin(b) * Math.sin(a), r * Math.cos(b)];
    });

    // Slowly drifting motes around the globe
    const motes = Array.from({ length: 50 }, (_, i) => {
        const [r, a, b] = randomInShell(4 * i, 3, 4);
        return {
            pos: [r * Math.sin(b) * Math.cos(a), r * Math.cos(b), r * Math.sin(b) * Math.sin(a)],
            vel: [(hash(4 * i + 3) - 0.5) * 0.003, (hash(4 * i + 4) - 0.5) * 0.003, (hash(4 * i + 5) - 0.5) * 0.003],
        };
    });

    // Wireframe sphere (22 x 22 segments, quads split into triangles)
    const SEG = 22;
    const wireVerts = [];
    for (let iy = 0; iy <= SEG; iy++) {
        const v = iy / SEG;
        for (let ix = 0; ix <= SEG; ix++) {
            const u = ix / SEG;
            wireVerts.push([
                -RADIUS * Math.cos(u * Math.PI * 2) * Math.sin(v * Math.PI),
                RADIUS * Math.cos(v * Math.PI),
                RADIUS * Math.sin(u * Math.PI * 2) * Math.sin(v * Math.PI),
            ]);
        }
    }
    const vi = (iy, ix) => iy * (SEG + 1) + ix;
    const wireEdges = [];
    for (let iy = 0; iy < SEG; iy++) {
        for (let ix = 0; ix < SEG; ix++) {
            if (iy !== 0) wireEdges.push(vi(iy, ix), vi(iy, ix + 1));
            wireEdges.push(vi(iy, ix), vi(iy + 1, ix));
            wireEdges.push(vi(iy, ix), vi(iy + 1, ix + 1));
        }
    }

    /* ---------- Theme colours ---------- */
    let colors = {};
    const hexToRgb = (hex) => {
        const h = hex.trim().replace('#', '');
        const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6);
        const n = parseInt(full, 16);
        return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const rgba = (rgb, a) => `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Math.max(0, Math.min(1, a))})`;
    const readColors = () => {
        const cs = getComputedStyle(document.documentElement);
        const dark = document.documentElement.classList.contains('dark');
        colors = {
            dark,
            base: hexToRgb(dark ? '#A1A1AA' : '#6B6B68'),
            star: hexToRgb(dark ? '#A1A1AA' : cs.getPropertyValue('--text') || '#171717'),
            linked: hexToRgb(dark ? '#D4D4D8' : '#A3A3A3'),
            highlight: hexToRgb(cs.getPropertyValue('--primary') || '#6366F1'),
        };
    };
    readColors();
    new MutationObserver(readColors).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-accent'] });

    /* ---------- Viewport ---------- */
    let W = 0, H = 0, focal = 0, pointScale = 0, dpr = 1;
    const resize = () => {
        const rect = canvas.getBoundingClientRect();
        W = rect.width; H = rect.height;
        dpr = Math.min(window.devicePixelRatio || 1, 1.5);
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(H * dpr);
        focal = (H / 2) / TAN_HALF_FOV;
        pointScale = H / 2;
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    /* ---------- Rotation + projection ---------- */
    const rot = { x: 0, y: 0 };
    const target = { x: 0.15, y: 0 };
    let cx = 1, sx = 0, cy = 1, sy = 0;
    const project = (p) => {
        // Euler XYZ: rotate around Y, then X
        const x1 = p[0] * cy + p[2] * sy;
        const z1 = -p[0] * sy + p[2] * cy;
        const y2 = p[1] * cx - z1 * sx;
        const z2 = p[1] * sx + z1 * cx;
        const depth = CAMERA_Z - z2;
        if (depth <= 0.1) return null;
        const s = focal / depth;
        return { x: W / 2 + x1 * s, y: H / 2 - y2 * s, depth, s };
    };

    /* ---------- Interaction state ---------- */
    let hovered = null;
    let selected = null;
    const connectedTo = (id) => new Set(byId.get(id)?.conn || []);
    let connected = new Set();
    let projectedNodes = [];

    const scrollToSection = (id) => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    const openNode = (node) => {
        if (node.url) {
            if (node.url.startsWith('mailto:')) window.location.href = node.url;
            else window.open(node.url, '_blank', 'noopener,noreferrer');
            selected = null;
            connected = new Set();
            return;
        }
        selected = selected === node.id ? null : node.id;
        connected = selected ? connectedTo(selected) : new Set();
        scrollToSection(node.id);
    };

    const hitTest = (mx, my) => {
        let best = null, bestDist = Infinity;
        for (const pn of projectedNodes) {
            const d = Math.hypot(mx - pn.x, my - pn.y);
            const reach = Math.max(pn.r + 6, 12);
            if (d < reach && pn.depth < bestDist) { best = pn.node; bestDist = pn.depth; }
        }
        return best;
    };

    let down = false, dragging = false, axis = null, lastX = 0, lastY = 0, moved = 0;
    canvas.style.touchAction = 'pan-y';
    canvas.addEventListener('pointerdown', (e) => {
        down = true; dragging = false; axis = null; moved = 0;
        lastX = e.clientX; lastY = e.clientY;
    });
    canvas.addEventListener('pointermove', (e) => {
        const rect = canvas.getBoundingClientRect();
        if (!down) {
            hovered = hitTest(e.clientX - rect.left, e.clientY - rect.top)?.id || null;
            canvas.style.cursor = hovered ? 'pointer' : 'grab';
            return;
        }
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        moved += Math.abs(dx) + Math.abs(dy);
        if (axis === null && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) {
            axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
            if (axis === 'y') { down = false; return; } // let the page scroll
            dragging = true;
            canvas.style.cursor = 'grabbing';
        }
        if (dragging) {
            target.x += 0.005 * dy;
            target.y += 0.005 * dx;
            lastX = e.clientX; lastY = e.clientY;
        }
    });
    const release = () => {
        down = false; dragging = false;
        canvas.style.cursor = hovered ? 'pointer' : 'grab';
    };
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('pointerleave', () => { hovered = null; release(); });
    canvas.addEventListener('click', (e) => {
        if (moved > 6) return;
        const rect = canvas.getBoundingClientRect();
        const node = hitTest(e.clientX - rect.left, e.clientY - rect.top);
        if (node) { hovered = null; openNode(node); }
        else { selected = null; connected = new Set(); target.x = 0.15; target.y = 0; }
    });

    /* ---------- Render ---------- */
    let elapsed = 0;
    const drawSegments = (points, segments, style) => {
        ctx.beginPath();
        for (let i = 0; i < segments.length; i += 2) {
            const a = points[segments[i]], b = points[segments[i + 1]];
            if (!a || !b) continue;
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
        }
        ctx.strokeStyle = style;
        ctx.stroke();
    };
    const drawPolyline = (pts, style) => {
        ctx.beginPath();
        let started = false;
        for (const p of pts) {
            const q = project(p);
            if (!q) { started = false; continue; }
            if (!started) { ctx.moveTo(q.x, q.y); started = true; } else ctx.lineTo(q.x, q.y);
        }
        ctx.strokeStyle = style;
        ctx.stroke();
    };
    const radialSprite = (x, y, r, rgb, stops) => {
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        stops.forEach(([o, a]) => g.addColorStop(o, rgba(rgb, a)));
        ctx.fillStyle = g;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    const render = (dt) => {
        elapsed += dt;
        if (!reduceMotion) target.y += 0.04 * dt;
        const k = 1 - Math.pow(0.002, dt);
        rot.x += (target.x - rot.x) * k;
        rot.y += (target.y - rot.y) * k;
        cx = Math.cos(rot.x); sx = Math.sin(rot.x);
        cy = Math.cos(rot.y); sy = Math.sin(rot.y);

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, W, H);
        ctx.lineWidth = 1;
        const { base, star, linked, highlight, dark } = colors;

        // Stars
        ctx.fillStyle = rgba(star, 0.5);
        for (const p of stars) {
            const q = project(p);
            if (!q) continue;
            const size = Math.max(0.6, 0.035 * pointScale / q.depth);
            ctx.fillRect(q.x - size / 2, q.y - size / 2, size, size);
        }

        // Soft central glow
        const centre = project([0, 0, 0]);
        radialSprite(centre.x, centre.y, 3.85 * centre.s, base, [[0, 0.094 * 0.5], [0.3, 0.04 * 0.5], [1, 0]]);

        // Wireframe sphere
        // Canvas strokes render softer than WebGL lines, so alphas are scaled up to match.
        const wireAlpha = (dark ? 0.09 : 0.15) + 0.025 * Math.sin(0.35 * elapsed);
        drawSegments(wireVerts.map(project), wireEdges, rgba(base, wireAlpha));

        // Dotted arc trails
        ctx.fillStyle = rgba(base, 0.08);
        for (const c of curves) {
            for (const p of c.dots) {
                const q = project(p);
                if (!q) continue;
                const size = 0.045 * pointScale / q.depth;
                ctx.fillRect(q.x - size / 2, q.y - size / 2, size, size);
            }
        }

        // Arcs
        for (const c of curves) {
            const touchesSelected = selected && c.ends.includes(selected);
            const style = touchesSelected ? rgba(highlight, 0.55) : rgba(base, selected ? 0.04 : 0.12);
            drawPolyline(c.line, style);
        }

        // Travelling particles
        ctx.fillStyle = rgba(base, 0.7);
        for (const c of curves) {
            const q = project(c.at((elapsed * c.speed + c.offset) % 1));
            if (!q) continue;
            ctx.beginPath();
            ctx.arc(q.x, q.y, Math.max(1, 0.025 * q.s), 0, Math.PI * 2);
            ctx.fill();
        }

        // Drifting motes
        ctx.fillStyle = rgba(base, 0.2);
        for (const m of motes) {
            if (!reduceMotion) {
                m.pos = add(m.pos, m.vel);
                if (len(m.pos) > 7) m.vel = mul(m.vel, -0.5);
            }
            const q = project(m.pos);
            if (!q) continue;
            ctx.beginPath();
            ctx.arc(q.x, q.y, Math.max(0.8, 0.015 * q.s), 0, Math.PI * 2);
            ctx.fill();
        }

        // Nodes (back to front)
        projectedNodes = nodes
            .map((node) => ({ node, q: project(node.pos), lq: project(node.labelPos) }))
            .filter((n) => n.q)
            .sort((a, b) => b.q.depth - a.q.depth)
            .map(({ node, q, lq }) => {
                const isSel = selected === node.id;
                const isLinked = selected && connected.has(node.id);
                const isDim = selected !== null && !isSel && !isLinked;
                const isHover = hovered === node.id;
                const rgb = isSel ? highlight : isLinked ? linked : base;
                const baseR = node.featured ? 0.112 : 0.07;
                const r = (isSel ? 2 * baseR : isHover ? 1.5 * baseR : baseR) * q.s;

                if (node.featured) {
                    const pulse = isSel ? 0 : 0.12 * Math.sin(0.8 * elapsed);
                    const a = (isSel ? 0.9 : isDim ? 0.05 : 0.35) + pulse;
                    radialSprite(q.x, q.y, 0.175 * q.s, isSel ? highlight : base, [[0, a], [0.5, a * 0.4], [1, 0]]);
                }
                ctx.beginPath();
                ctx.arc(q.x, q.y, r, 0, Math.PI * 2);
                ctx.fillStyle = rgba(rgb, isDim ? 0.08 : isHover ? 1 : 0.45);
                ctx.fill();

                return { node, x: q.x, y: q.y, r, depth: q.depth, lq, rgb, isDim, isHover, isSel, isLinked };
            });

        // Labels always on top
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const pn of projectedNodes) {
            if (!pn.lq) continue;
            const scale = pn.isHover ? 0.15 : 0.125;
            const fontPx = (24 / 64) * scale * pn.lq.s;
            const labelRgb = pn.isSel ? highlight : pn.isLinked ? linked : base;
            ctx.font = `${fontPx.toFixed(2)}px "DM Sans", system-ui, sans-serif`;
            ctx.fillStyle = rgba(labelRgb, pn.isDim ? 0.08 : pn.isHover ? 1 : 0.6);
            ctx.fillText(pn.node.label, pn.lq.x, pn.lq.y);
        }
    };

    /* ---------- Loop (paused while the hero is off-screen) ---------- */
    let running = false, last = 0, raf = 0;
    const frame = (t) => {
        const dt = Math.min(0.05, (t - last) / 1000 || 0);
        last = t;
        render(dt);
        raf = requestAnimationFrame(frame);
    };
    const start = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    let heroVisible = true;
    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            heroVisible = entry.isIntersecting;
            heroVisible && !document.hidden ? start() : stop();
        }).observe(hero);
    } else {
        start();
    }
    document.addEventListener('visibilitychange', () => (document.hidden || !heroVisible ? stop() : start()));

    canvas.classList.add('is-ready');
})();
