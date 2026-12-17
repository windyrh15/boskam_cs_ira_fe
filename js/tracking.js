let currentStatusComplainFilter = 'ALL';

function setStatusComplainFilter(cat) {
    currentStatusComplainFilter = cat;
    ['ALL', 'Jaringan', 'CPE Rusak', 'Pindah Lokasi Baru', 'Dismantle', 'Refund', 'Pelanggan Baru'].forEach(k => {
        document.getElementById(`stf-${k}`)?.classList.toggle('active', k === cat);
    });
    const q = document.getElementById('track-search-input').value.trim();
    if (q || cat !== 'ALL') renderSearchResults(q);
    else document.getElementById('track-results-area').innerHTML = '';
    renderMyHistory();
}

function handleStatusLiveSearch() {
    const q = document.getElementById('track-search-input').value.trim();
    if (!q && currentStatusComplainFilter === 'ALL') {
        document.getElementById('track-results-area').innerHTML = '';
    } else {
        renderSearchResults(q);
    }
    renderMyHistory();
}

function resetStatusSearchFilter() {
    document.getElementById('track-search-input').value = '';
    currentStatusComplainFilter = 'ALL';
    ['ALL', 'Jaringan', 'CPE Rusak', 'Pindah Lokasi Baru', 'Dismantle', 'Refund', 'Pelanggan Baru'].forEach(k => {
        document.getElementById(`stf-${k}`)?.classList.toggle('active', k === 'ALL');
    });
    document.getElementById('track-results-area').innerHTML = '';
    renderMyHistory();
}

async function handleSearchTicketStatus(e) {
    e.preventDefault();
    const query = document.getElementById('track-search-input').value.trim();
    await refreshTicketLists();
    renderSearchResults(query);
    renderMyHistory();
}


function renderSearchResults(rawQuery) {
    const q = rawQuery.toLowerCase().trim();
    const area = document.getElementById('track-results-area');

    const matches = myTickets.filter(t => {
        if (currentStatusComplainFilter !== 'ALL') {
            if (currentStatusComplainFilter === 'Pelanggan Baru') {
                if (t.category !== 'Pelanggan Baru') return false;
            } else if (t.subCategory !== currentStatusComplainFilter) {
                return false;
            }
        }
        if (!q) return true;
        return (t.id && t.id.toLowerCase().includes(q)) ||
            (t.customerIdOrPhone && t.customerIdOrPhone.toLowerCase().includes(q)) ||
            (t.phone && t.phone.toLowerCase().includes(q)) ||
            (t.customerName && t.customerName.toLowerCase().includes(q)) ||
            (t.subCategory && t.subCategory.toLowerCase().includes(q));
    });

    if (matches.length === 0) {
        area.innerHTML = `
            <div style="text-align:center; padding:22px; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:14px; font-size:13.5px;">
                Data tiket untuk pencarian "<strong>${escapeHtml(rawQuery)}</strong>" tidak ditemukan.
            </div>
        `;
        return;
    }

    area.innerHTML = matches.map((t, idx) => {
        const status = t.status || 'Open';
        const dotClass = status === 'Selesai' ? 'dot-selesai' : (status === 'Proses' ? 'dot-proses' : 'dot-open');
        const isNew = t.category === 'Pelanggan Baru';
        const headerClass = isNew ? 'cat-new' : 'cat-complain';
        const photoClass = isNew ? '' : 'photo-complain';
        const catBadge = isNew ? 'badge-indigo' : 'badge-blue';
        const initials = getCustomerInitials(t.customerName);
        const step1Class = status === 'Open' ? 'current' : 'done';
        const step2Class = status === 'Proses' ? 'current' : (status === 'Selesai' ? 'done' : '');
        const step3Class = status === 'Selesai' ? 'done current' : '';
        const replyText = t.csReply || t.csNote || '';

        return `
            <article class="ticket-id-card history-id-card status-${status.toLowerCase()}" style="--card-index:${Math.min(idx, 8)}" data-click="open-customer-status-modal" data-record-id="${escapeHtml(t.id)}">
                <div class="idcard-header ${headerClass}">
                    <div class="idcard-lanyard-slot"></div>
                    <div class="idcard-header-top">
                        <div class="idcard-chip-group">
                            <div class="idcard-chip" aria-hidden="true"></div>
                            <div>
                                <div class="idcard-micro-title">Kartu Status Tiket</div>
                                <div class="idcard-number">${escapeHtml(t.id)}</div>
                            </div>
                        </div>
                        <span class="idcard-status-pill">
                            <span class="idcard-status-dot ${dotClass}"></span>
                            <span>${escapeHtml(status)}</span>
                        </span>
                    </div>
                </div>

                <div class="idcard-body">
                    <div class="idcard-identity">
                        <div class="idcard-photo ${photoClass}" aria-hidden="true">
                            <span>${escapeHtml(initials)}</span>
                        </div>
                        <div class="idcard-identity-info">
                            <div class="idcard-field-label">Nama / ID Pelanggan</div>
                            <div class="idcard-holder-name">${escapeHtml(t.customerName)}</div>
                            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:4px;">
                                <span class="idcard-phone-pill">${escapeHtml(t.phone || '-')}</span>
                                <span class="badge ${catBadge}">${escapeHtml(t.category)} • ${escapeHtml(t.subCategory || '')}</span>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="idcard-footer">
                    <span style="font-size:11.5px; font-weight:700; color:${replyText ? '#0284c7' : 'var(--text-muted)'};">${replyText ? 'Ada Balasan CS ✓' : 'Ketuk untuk detail'}</span>
                    <button type="button" class="btn btn-primary btn-sm" data-click="open-customer-status-modal-button" data-record-id="${escapeHtml(t.id)}">Detail</button>
                </div>
            </article>
        `;
    }).join('');
}

function renderMyHistory() {
    const baseList = myTickets;
    const badge = document.getElementById('my-tickets-badge');
    if (badge) badge.textContent = baseList.length;
}

function inspectHistoryTicket(ticketId) {
    openCustomerStatusModal(ticketId);
}

function openCustomerStatusModal(ticketId) {
    const t = myTickets.find(item => item.id === ticketId);
    if (!t) return;
    const status = t.status || 'Open';
    const step1Class = status === 'Open' ? 'current' : 'done';
    const step2Class = status === 'Proses' ? 'current' : (status === 'Selesai' ? 'done' : '');
    const step3Class = status === 'Selesai' ? 'done current' : '';
    const replyText = t.csReply || t.csNote || '';
    const statusBadge = status === 'Selesai' ? 'badge-emerald' : (status === 'Proses' ? 'badge-amber' : 'badge-blue');

    document.getElementById('csm-ticket-id').textContent = t.id;
    const badge = document.getElementById('csm-status-badge');
    badge.textContent = `Status: ${status}`;
    badge.className = `badge ${statusBadge}`;
    document.getElementById('csm-created-at').textContent = `Masuk: ${t.createdAt}`;

    document.getElementById('csm-body').innerHTML = `
        <div class="idcard-meta-box">
            <div class="idcard-meta-row" style="border-top:none; padding-top:0;">
                <div><div class="idcard-field-label">Nama / ID Pelanggan</div><div class="idcard-meta-val-sm">${escapeHtml(t.customerName)}</div></div>
                <div><div class="idcard-field-label">No Telp / WA</div><div class="idcard-meta-val-sm mono">${escapeHtml(t.phone || '-')}</div></div>
            </div>
            <div style="border-top:1px dashed var(--border-color); padding-top:8px;">
                <div class="idcard-field-label">Kategori &amp; Layanan</div>
                <div class="idcard-meta-val-sm">${escapeHtml(t.category)} — ${escapeHtml(t.subCategory || '-')}</div>
            </div>
            <div style="border-top:1px dashed var(--border-color); padding-top:8px;">
                <div class="idcard-field-label">Ringkasan / Catatan</div>
                <div class="idcard-meta-val">${escapeHtml(t.summary || '-')}</div>
            </div>
        </div>

        <div class="stepper-wrap">
            <div class="step-item ${step1Class}">
                <div class="step-circle">${step1Class === 'done' ? '✓' : '1'}</div>
                <div class="step-label">Open / Diterima</div>
            </div>
            <div class="step-item ${step2Class}">
                <div class="step-circle">${step2Class === 'done' ? '✓' : '2'}</div>
                <div class="step-label">Proses Penanganan</div>
            </div>
            <div class="step-item ${step3Class}">
                <div class="step-circle">${status === 'Selesai' ? '✓' : '3'}</div>
                <div class="step-label">Selesai</div>
            </div>
        </div>

        ${replyText ? `
            <div class="cs-reply-box">
                <div style="font-weight:800; font-size:12.5px; margin-bottom:4px; color:#0369a1;">Balasan Resmi Petugas CS:</div>
                <div>${escapeHtml(replyText)}</div>
            </div>
        ` : `
            <div style="font-size:12.5px; color:var(--text-muted); background:var(--bg-subtle); padding:10px 12px; border-radius:10px; border:1px solid var(--border-color);">
                Laporan Anda sudah masuk ke Dashboard CS dan sedang menunggu tanggapan petugas.
            </div>
        `}
    `;

    const copyBtn = document.getElementById('csm-btn-copy');
    if (copyBtn) copyBtn.onclick = () => copyTextFallback(buildTicketWaSummary(t), 'Informasi tiket disalin.');

    document.getElementById('customer-status-modal').classList.remove('hidden');
}

function closeCustomerStatusModal() {
    const modal = document.getElementById('customer-status-modal');
    if (modal) modal.classList.add('hidden');
}

// =================================================================
// MODE 2: DASHBOARD CS AUTHENTICATION & STRICT RBAC
// =================================================================
