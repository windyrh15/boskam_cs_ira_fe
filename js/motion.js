// ===== Animasi scroll: reveal saat scroll turun/naik, progress bar, tombol atas/bawah =====
(function initScrollEffects() {
    const SEL = '.ticket-id-card, .kpi-card, .dash-panel-card, .visual-card, .form-box, .receipt-card, .main-card';
    const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let lastY = window.scrollY, dirDown = true;

    if (!reduce && 'IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
            let n = 0;
            entries.forEach(en => {
                const el = en.target;
                if (en.isIntersecting) {
                    if (!el.classList.contains('sr-pre')) return;
                    el.style.animationDelay = Math.min(n++, 6) * 70 + 'ms';
                    el.classList.remove('sr-pre', 'sr-up', 'sr-down');
                    void el.offsetWidth;
                    el.classList.add(dirDown ? 'sr-up' : 'sr-down');
                } else {
                    el.classList.remove('sr-up', 'sr-down');
                    el.style.animationDelay = '';
                    el.classList.add('sr-pre');
                }
            });
        }, { threshold: 0, rootMargin: '0px 0px -6% 0px' });

        const seen = new WeakSet();
        const watch = (root) => {
            if (root.nodeType !== 1) return;
            const list = root.matches && root.matches(SEL) ? [root] : [];
            root.querySelectorAll && root.querySelectorAll(SEL).forEach(e => list.push(e));
            list.forEach(el => {
                if (seen.has(el)) return;
                seen.add(el);
                el.classList.add('sr-pre');
                io.observe(el);
            });
        };
        // Elemen yang sudah terlihat saat halaman dibuka langsung muncul dengan animasi masuk
        watch(document.body);
        new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(watch)))
            .observe(document.body, { childList: true, subtree: true });
    }

    const bar = document.getElementById('scroll-progress');
    const upBtn = document.getElementById('scroll-up-btn');
    const downBtn = document.getElementById('scroll-down-btn');
    let ticking = false;
    function onScroll() {
        const y = window.scrollY;
        if (Math.abs(y - lastY) > 2) { dirDown = y > lastY; lastY = y; }
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        if (bar) bar.style.width = Math.min(100, (y / max) * 100) + '%';
        if (upBtn) upBtn.classList.toggle('show', y > 280);
        if (downBtn) downBtn.classList.toggle('show', max > 360 && (max - y) > 280);
        ticking = false;
    }
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener('resize', onScroll);
    setInterval(onScroll, 1000);
    upBtn && upBtn.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
    downBtn && downBtn.addEventListener('click', () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' }));
    onScroll();
})();
