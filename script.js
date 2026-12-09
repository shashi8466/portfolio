(() => {
    const root = document.documentElement;
    const nav = document.getElementById('nav');
    const toggle = document.getElementById('nav-toggle');
    const menu = document.getElementById('mobile-menu');
    const toTop = document.getElementById('to-top');

    /* ---------- Footer year ---------- */
    const year = document.getElementById('year');
    if (year) year.textContent = new Date().getFullYear();

    /* ---------- Nav (after 100px) + back-to-top (after 20% of the page) ---------- */
    const onScroll = () => {
        const y = window.scrollY;
        const max = root.scrollHeight - window.innerHeight;
        const progress = max > 0 ? Math.min(y / max, 1) : 0;
        nav.classList.toggle('is-visible', y > 100 || !menu.hidden);
        toTop.classList.toggle('is-visible', progress > 0.2);
        if (window.innerHeight + y >= root.scrollHeight - 100) setActive('contact');
    };

    /* ---------- Active section ---------- */
    const links = document.querySelectorAll('[data-nav]');
    const setActive = (id) => {
        links.forEach((l) => {
            const active = l.dataset.nav === id;
            l.classList.toggle('is-active', active);
            if (active) l.setAttribute('aria-current', 'true');
            else l.removeAttribute('aria-current');
        });
    };
    const navIds = [...new Set([...links].map((l) => l.dataset.nav))];
    if ('IntersectionObserver' in window) {
        const spy = new IntersectionObserver((entries) => {
            entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
        }, { rootMargin: '-20% 0px -20% 0px' });
        navIds.forEach((id) => {
            const el = document.getElementById(id);
            if (el) spy.observe(el);
        });
    }

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    /* ---------- Mobile menu ---------- */
    const setMenu = (open) => {
        menu.hidden = !open;
        document.body.classList.toggle('menu-open', open);
        toggle.setAttribute('aria-expanded', String(open));
        toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        toggle.querySelector('use').setAttribute('href', open ? '#i-x' : '#i-menu');
        onScroll();
    };
    toggle.addEventListener('click', () => setMenu(menu.hidden));
    menu.addEventListener('click', (e) => {
        if (e.target.closest('a')) setMenu(false);
    });
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) {
            setMenu(false);
            toggle.focus();
        }
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
        if (e.matches && !menu.hidden) setMenu(false);
    });

    /* ---------- Scroll to top ---------- */
    const scrollToTop = (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    document.querySelector('[data-scroll="top"]').addEventListener('click', scrollToTop);
    toTop.addEventListener('click', scrollToTop);

    /* ---------- Theme dock: accent colour + light/dark ---------- */
    const store = (key, value) => { try { localStorage.setItem(key, value); } catch (e) { /* private mode */ } };
    const swatches = document.querySelectorAll('[data-accent-btn]');
    const themeBtn = document.getElementById('theme-toggle');
    const themeMeta = document.querySelector('meta[name="theme-color"]');

    const syncDock = () => {
        const accent = root.getAttribute('data-accent') || 'indigo';
        swatches.forEach((s) => s.setAttribute('aria-pressed', String(s.dataset.accentBtn === accent)));
        const dark = root.classList.contains('dark');
        themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
        if (themeMeta) themeMeta.setAttribute('content', dark ? '#090909' : '#FFFFFF');
    };
    swatches.forEach((s) => s.addEventListener('click', () => {
        const accent = s.dataset.accentBtn;
        if (accent === 'indigo') root.removeAttribute('data-accent');
        else root.setAttribute('data-accent', accent);
        store('accent', accent);
        syncDock();
    }));
    themeBtn.addEventListener('click', () => {
        const dark = root.classList.toggle('dark');
        store('theme', dark ? 'dark' : 'light');
        syncDock();
    });
    syncDock();

    /* ---------- Scroll reveal ---------- */
    const reveals = document.querySelectorAll('.reveal');
    if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-in');
                    io.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -80px 0px' });
        reveals.forEach((el) => io.observe(el));
    } else {
        reveals.forEach((el) => el.classList.add('is-in'));
    }
})();
