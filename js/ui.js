const THEME_KEY = 'cs_unified_dark_theme_v1';

const THEME_ICON_MOON = "assets/theme-56d543b50302.png";
const THEME_ICON_SUN = "assets/theme-8c514388fdff.png";

function applyDarkTheme(isDark) {
    document.body.classList.toggle('dark-theme', !!isDark);
    const lbl = document.getElementById('profile-theme-label');
    const ico = document.getElementById('profile-theme-icon');
    if (lbl) lbl.textContent = isDark ? 'Light Theme' : 'Dark Theme';
    if (ico) ico.src = isDark ? THEME_ICON_SUN : THEME_ICON_MOON;
}

function initDarkThemeState() {
    let saved = false;
    try { saved = localStorage.getItem(THEME_KEY) === '1'; } catch (e) {}
    applyDarkTheme(saved);
}

function toggleDarkTheme() {
    const next = !document.body.classList.contains('dark-theme');
    try { localStorage.setItem(THEME_KEY, next ? '1' : '0'); } catch (e) {}
    applyDarkTheme(next);
}

function toggleProfileDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('profile-dropdown-menu');
    if (!menu) return;
    const pUser = document.getElementById('profile-menu-user');
    if (pUser && currentCsUser) pUser.textContent = `${currentCsUser.id} • ${currentCsUser.name}`;
    menu.classList.toggle('hidden');
}
function closeProfileDropdown() {
    document.getElementById('profile-dropdown-menu')?.classList.add('hidden');
}
document.addEventListener('click', event => {
    if (!event.target.closest('.profile-menu-wrap')) closeProfileDropdown();
});

const SOUND_KEY = 'cs_unified_sound_muted_v1';
let notifSoundMuted = false;
try { notifSoundMuted = localStorage.getItem(SOUND_KEY) === '1'; } catch (e) {}

function syncNotifSoundUI() {
    const lbl = document.getElementById('profile-sound-label');
    if (lbl) lbl.textContent = notifSoundMuted ? 'Suara Notif: Mute' : 'Suara Notif: Aktif';
    const ic = document.getElementById('tb-sound-icon');
    const btn = document.getElementById('tb-sound-btn');
    if (ic) ic.innerHTML = notifSoundMuted
        ? '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>'
        : '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>';
    if (btn) {
        btn.classList.toggle('is-muted', !!notifSoundMuted);
        btn.title = notifSoundMuted ? 'Suara notifikasi tiket masuk: mati (klik untuk aktifkan)' : 'Suara notifikasi tiket masuk: aktif (klik untuk matikan)';
    }
}
syncNotifSoundUI();

// ===== Topbar: jam, status, lonceng, WhatsApp, nama & peran =====
function ringTopbarBell() {
    const b = document.getElementById('tb-bell-btn');
    if (!b) return;
    b.classList.remove('ringing'); void b.offsetWidth; b.classList.add('ringing');
    setTimeout(() => b.classList.remove('ringing'), 1000);
}

function openTopbarBell() {
    switchAppMode('cs');
    if (currentCsUser) navigateCsSection('tickets', 'Open', 'ALL');
}

function openTopbarWhatsApp() {
    const cleanWa = (integrations.waCsNumber || '').replace(/[^0-9]/g, '');
    const text = 'Halo Admin CS PT. Boskam Artha Tama, saya ingin bertanya mengenai layanan.';
    if (!cleanWa) showToast('Nomor WhatsApp CS belum diatur (Dashboard CS > Integrasi & Cloud).', 'info');
    window.open(cleanWa ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

function tickTopbar() {
    const now = new Date();
    const tEl = document.getElementById('tb-time');
    if (tEl) tEl.textContent = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Jakarta' }).replace(':', '.') + ' WIB';
    const dEl = document.getElementById('tb-date');
    if (dEl) dEl.textContent = now.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Jakarta' });

    const openCount = (typeof allTickets !== 'undefined' ? allTickets : []).filter(t => t.status === 'Open').length;
    const badge = document.getElementById('tb-bell-badge');
    if (badge) {
        badge.textContent = openCount > 99 ? '99+' : openCount;
        badge.classList.toggle('is-zero', openCount === 0);
    }
    const bell = document.getElementById('tb-bell-btn');
    if (bell) bell.title = openCount + ' tiket Open menunggu respon';

    const nameEl = document.getElementById('tb-user-name');
    const roleEl = document.getElementById('tb-user-role');
    const csVisible = !document.getElementById('view-cs').classList.contains('hidden');
    if (nameEl && roleEl) {
        if (currentCsUser && csVisible) {
            nameEl.textContent = currentCsUser.name;
            roleEl.textContent = staffRoleLabel(currentCsUser.role);
        } else {
            nameEl.textContent = currentCsUser ? currentCsUser.name : 'Tamu';
            roleEl.textContent = currentCsUser ? (staffRoleLabel(currentCsUser.role)) : 'Portal Pelanggan';
        }
    }
    const cText = document.getElementById('conn-indicator-text');
    const dot = document.getElementById('tb-conn-dot');
    if (cText && dot) dot.title = cText.textContent;
}
tickTopbar();
setInterval(tickTopbar, 1000);

function toggleNotifSound() {
    notifSoundMuted = !notifSoundMuted;
    try { localStorage.setItem(SOUND_KEY, notifSoundMuted ? '1' : '0'); } catch (e) {}
    syncNotifSoundUI();
    showToast(notifSoundMuted ? 'Suara notifikasi dimatikan.' : 'Suara notifikasi diaktifkan.', 'info');
}

function playNotifChime() {
    if (notifSoundMuted) return;
    try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(740, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(988, ctx.currentTime + 0.14);
        gain.gain.setValueAtTime(0.06, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
    } catch (e) {}
}

(function initCardTiltEffect() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.addEventListener('pointermove', (e) => {
        const card = e.target.closest('.ticket-id-card, .cs-login-card');
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const px = (e.clientX - rect.left) / Math.max(1, rect.width);
        const py = (e.clientY - rect.top) / Math.max(1, rect.height);
        const rx = (0.5 - py) * 5;
        const ry = (px - 0.5) * 6;
        card.style.setProperty('--mx', `${Math.round(px * 100)}%`);
        card.style.setProperty('--my', `${Math.round(py * 100)}%`);
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
        const card = e.target.closest('.ticket-id-card, .cs-login-card');
        if (card && !card.contains(e.relatedTarget)) {
            card.style.transform = '';
        }
    }, { passive: true });
})();

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 250);
    }, 3400);
}

function triggerSmoothEnter(el) {
    if (!el) return;
    el.classList.remove('panel-enter');
    void el.offsetWidth;
    el.classList.add('panel-enter');
}

const ID_MONTHS = {
    'jan': 0, 'feb': 1, 'mar': 2, 'apr': 3, 'mei': 4, 'jun': 5,
    'jul': 6, 'agu': 7, 'sep': 8, 'okt': 9, 'nov': 10, 'des': 11
};

function parseTicketTimestamp(t) {
    if (!t) return 0;
    if (t.createdAtIso) {
        const ms = Date.parse(t.createdAtIso);
        if (!Number.isNaN(ms)) return ms;
    }
    const raw = String(t.createdAt || '');
    const m = raw.match(/(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),\s*(\d{1,2})[.:](\d{2})/);
    if (m) {
        const mo = ID_MONTHS[m[2].toLowerCase()];
        if (mo !== undefined) {
            return new Date(Number(m[3]), mo, Number(m[1]), Number(m[4]), Number(m[5])).getTime();
        }
    }
    const fallback = Date.parse(raw);
    return Number.isNaN(fallback) ? 0 : fallback;
}

function getTicketAgingInfo(t) {
    const status = t.status || 'Open';
    if (status === 'Selesai') {
        return { hours: 0, label: 'Selesai', cls: 'sla-ok' };
    }
    const ts = parseTicketTimestamp(t);
    if (!ts) return { hours: 0, label: 'Baru masuk', cls: 'sla-ok' };
    const diffMs = Math.max(0, Date.now() - ts);
    const mins = Math.floor(diffMs / 60000);
    const hours = diffMs / 3600000;
    let text = '';
    if (mins < 60) text = `${Math.max(1, mins)} mnt`;
    else if (hours < 24) text = `${Math.floor(hours)} jam`;
    else {
        const days = Math.floor(hours / 24);
        const remH = Math.floor(hours % 24);
        text = remH > 0 ? `${days}h ${remH}j` : `${days} hari`;
    }
    if (hours >= 24) return { hours, label: `Terlama • ${text}`, cls: 'sla-crit' };
    if (hours >= 6) return { hours, label: `Menunggu ${text}`, cls: 'sla-warn' };
    return { hours, label: `Umur ${text}`, cls: 'sla-ok' };
}

function getCustomerInitials(name) {
    const clean = String(name || '').trim();
    if (!clean) return 'ID';
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
        return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return clean.slice(0, 2).toUpperCase();
}

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
