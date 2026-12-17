function renderCrmDirectoryList() {
    const container = document.getElementById('crm-directory-cards');
    const titleEl = document.getElementById('crm-list-section-title');
    const q = (document.getElementById('crm-list-search')?.value || '').toLowerCase().trim();
    if (!container) return;

    if (titleEl) {
        titleEl.textContent = `Daftar Pelanggan CSV — Status: ${activeCrmListStatus}`;
    }

    if (crmCustomers.length === 0) {
        container.innerHTML = `
            <div class="ticket-empty-state">
                <strong>Belum ada data CSV pelanggan yang diunggah.</strong><br>
                ${isCurrentUserAdmin() ? `<div style="margin-top:10px;"><button type="button" class="btn btn-primary btn-sm" data-click="open-crm-sidebar">Upload CSV / Excel</button></div>` : ''}
            </div>
        `;
        return;
    }

    const filtered = crmCustomers.filter(c => {
        if (String(c.status).toUpperCase() !== activeCrmListStatus) return false;
        if (q) {
            const hay = `${c.id} ${c.nama} ${c.telp} ${c.kelurahan} ${c.kecamatan} ${c.kota} ${c.cpeSn}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    }).slice(0, 40);

    if (filtered.length === 0) {
        container.innerHTML = `<div class="ticket-empty-state">Tidak ada pelanggan berstatus <strong>${escapeHtml(activeCrmListStatus)}</strong> yang cocok dengan pencarian.</div>`;
        return;
    }

    container.innerHTML = filtered.map((c, idx) => {
        const wilayah = [c.kelurahan, c.kecamatan, c.kota].filter(Boolean).join(', ') || '-';
        const isAktif = String(c.status).toUpperCase() === 'AKTIF';
        return `
            <article class="ticket-id-card status-${status.toLowerCase()}" style="--card-index:${Math.min(idx, 10)}">
                <div class="idcard-header ${isAktif ? 'cat-new' : 'cat-complain'}">
                    <div class="idcard-lanyard-slot"></div>
                    <div class="idcard-header-top">
                        <div class="idcard-chip-group">
                            <div class="idcard-chip" aria-hidden="true"></div>
                            <div>
                                <div class="idcard-micro-title">Kartu Pelanggan CRM</div>
                                <div class="idcard-number">${escapeHtml(c.id)}</div>
                            </div>
                        </div>
                        <span class="idcard-status-pill">
                            <span class="idcard-status-dot ${isAktif ? 'dot-selesai' : 'dot-proses'}"></span>
                            <span>${escapeHtml(c.status)}</span>
                        </span>
                    </div>
                </div>
                <div class="idcard-body">
                    <div class="idcard-identity">
                        <div class="idcard-photo">${escapeHtml(getCustomerInitials(c.nama))}</div>
                        <div class="idcard-identity-info">
                            <div class="idcard-field-label">Nama Pelanggan</div>
                            <div class="idcard-holder-name">${escapeHtml(c.nama)}</div>
                            <span class="idcard-phone-pill">${escapeHtml(c.telp || '-')}</span>
                        </div>
                    </div>
                    <div class="idcard-meta-box">
                        <div class="idcard-meta-val"><strong>Wilayah:</strong> ${escapeHtml(wilayah)}</div>
                        <div class="idcard-meta-row">
                            <div><div class="idcard-field-label">SN Modem</div><div class="idcard-meta-val-sm mono">${escapeHtml(c.cpeSn || '-')}</div></div>
                            <div><div class="idcard-field-label">Paket</div><div class="idcard-meta-val-sm">${escapeHtml(c.paket || '-')}</div></div>
                        </div>
                    </div>
                </div>
                <div class="idcard-footer">
                    <div class="idcard-actions" style="width:100%; flex-wrap:wrap;">
                        ${canOperateCs() ? `<button type="button" class="btn btn-outline btn-sm" data-click="auto-fill-complain-from-dashboard-jaringan" data-record-id="${escapeHtml(c.id)}">Complain</button>
                        <button type="button" class="btn btn-dark btn-sm" data-click="auto-fill-complain-from-dashboard-dismantle" data-record-id="${escapeHtml(c.id)}">Dismantle</button>` : ''}
                        <button type="button" class="btn btn-primary btn-sm" data-click="open-crm-detail-modal" data-record-id="${escapeHtml(c.id)}">Detail</button>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

function renderCsTicketsList() {
    const container = document.getElementById('cs-tickets-list');
    const filterBar = document.getElementById('cs-active-filter-bar');
    const q = (document.getElementById('cs-search-input').value || '').toLowerCase().trim();
    const editable = canOperateCs();

    const subCategory = dedicatedTicketTypes.get(activeCsSection);
    const dedicatedSection = subCategory ? activeCsSection : null;
    const ticketTypeLabel = subCategory ? ` ${subCategory}` : '';
    const tickets = allTickets.filter(ticket => getDedicatedTicketSection(ticket) === dedicatedSection);
    const totals = {
        ALL: tickets.length,
        Open: tickets.filter(ticket => (ticket.status || 'Open') === 'Open').length,
        Proses: tickets.filter(ticket => ticket.status === 'Proses').length,
        Selesai: tickets.filter(ticket => ticket.status === 'Selesai').length
    };
    const kpiIds = { ALL: 'total', Open: 'open', Proses: 'proses', Selesai: 'selesai' };
    for (const [status, total] of Object.entries(totals)) {
        document.getElementById('sf-count-' + status).textContent = total;
        document.getElementById('kpi-' + kpiIds[status]).textContent = total;
    }

    const filtered = tickets.filter(t => {
        const status = t.status || 'Open';
        if (currentCsStatusFilter !== 'ALL' && status !== currentCsStatusFilter) return false;
        if (!subCategory && currentCsCategoryFilter !== 'ALL' && t.category !== currentCsCategoryFilter) return false;
        if (q) {
            const hay = `${t.id} ${t.customerName} ${t.phone} ${t.category} ${t.subCategory} ${t.address} ${t.notes}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    const sortMode = document.getElementById('cs-sort-select')?.value || 'oldest_unsolved';
    filtered.sort((a, b) => {
        const aDone = (a.status || 'Open') === 'Selesai' ? 1 : 0;
        const bDone = (b.status || 'Open') === 'Selesai' ? 1 : 0;
        const ta = parseTicketTimestamp(a);
        const tb = parseTicketTimestamp(b);
        if (sortMode === 'oldest_unsolved') {
            if (aDone !== bDone) return aDone - bDone;
            return ta - tb;
        }
        if (sortMode === 'oldest') return ta - tb;
        return tb - ta;
    });

    const hasFilter = currentCsStatusFilter !== 'ALL' || (!subCategory && currentCsCategoryFilter !== 'ALL') || !!q;
    const activeLabels = [];
    if (currentCsStatusFilter !== 'ALL') activeLabels.push(`Status: <strong>${escapeHtml(currentCsStatusFilter === 'Proses' ? 'Proses Penanganan' : currentCsStatusFilter)}</strong>`);
    if (!subCategory && currentCsCategoryFilter !== 'ALL') activeLabels.push(`Kategori: <strong>${escapeHtml(currentCsCategoryFilter)}</strong>`);
    if (q) activeLabels.push(`Cari: <strong>"${escapeHtml(q)}"</strong>`);

    if (filterBar) {
        filterBar.innerHTML = `
            <div>
                Menampilkan <strong>${filtered.length}</strong> dari <strong>${tickets.length}</strong> tiket${ticketTypeLabel}
                ${activeLabels.length ? ' • ' + activeLabels.join(' • ') : ''}
            </div>
            ${hasFilter ? `<button type="button" class="link-btn" data-click="reset-cs-filters">Reset Filter</button>` : ''}
        `;
    }

    if (filtered.length === 0) {
        if (tickets.length === 0) {
            container.innerHTML = `
                <div class="ticket-empty-state">
                    <strong>Belum ada tiket${ticketTypeLabel || ' masuk'}.</strong><br>
                    Setiap pengajuan dari Portal Pelanggan akan otomatis tampil di sini dalam bentuk ID Card secara real-time.
                </div>
            `;
        } else {
            const statusLabel = currentCsStatusFilter === 'Proses' ? 'Proses Penanganan' : currentCsStatusFilter;
            container.innerHTML = `
                <div class="ticket-empty-state">
                    <strong>Tidak ada tiket yang cocok dengan filter${currentCsStatusFilter !== 'ALL' ? ' status "' + escapeHtml(statusLabel) + '"' : ''}.</strong><br>
                    <div style="margin-top:12px;">
                        <button type="button" class="btn btn-outline btn-sm" data-click="reset-cs-filters">Tampilkan Semua Tiket${ticketTypeLabel}</button>
                    </div>
                </div>
            `;
        }
        return;
    }

    container.innerHTML = filtered.map((t, idx) => {
        const status = t.status || 'Open';
        const dotClass = status === 'Selesai' ? 'dot-selesai' : (status === 'Proses' ? 'dot-proses' : 'dot-open');
        const isNew = t.category === 'Pelanggan Baru';
        const headerClass = isNew ? 'cat-new' : 'cat-complain';
        const photoClass = isNew ? '' : 'photo-complain';
        const catBadge = isNew ? 'badge-indigo' : 'badge-blue';
        const initials = getCustomerInitials(t.customerName);
        const hasReply = !!(t.csReply || t.csNote);
        const catIconSvg = isNew
            ? `<svg class="icon" style="width:12px;height:12px;" viewBox="0 0 24 24"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>`
            : `<svg class="icon" style="width:12px;height:12px;" viewBox="0 0 24 24"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>`;

        return `
            <article class="ticket-id-card ticket-card-clickable" data-click="open-ticket-card-detail" data-record-id="${escapeHtml(t.id)}" style="--card-index:${Math.min(idx, 10)}">
                <div class="idcard-header ${headerClass}">
                    <div class="idcard-lanyard-slot"></div>
                    <div class="idcard-header-top">
                        <div class="idcard-chip-group">
                            <div class="idcard-chip" aria-hidden="true"></div>
                            <div>
                                <div class="idcard-micro-title">Kartu Tiket Layanan</div>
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
                            <span class="idcard-photo-badge">${catIconSvg}</span>
                        </div>
                        <div class="idcard-identity-info">
                            <div class="idcard-field-label">Nama / ID Pelanggan</div>
                            <div class="idcard-holder-name">${escapeHtml(t.customerName)}</div>
                            <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:4px;">
                                <span class="idcard-phone-pill">
                                    <svg class="icon" style="width:12px;height:12px;" viewBox="0 0 24 24"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                                    <span>${escapeHtml(t.phone)}</span>
                                </span>
                                <span class="badge ${catBadge}">${escapeHtml(t.category)} • ${escapeHtml(t.subCategory || '')}</span>
                            </div>
                        </div>
                    </div>

                    <div class="idcard-meta-box">
                        <div class="idcard-meta-val-sm"><strong>Dibuat oleh:</strong> ${escapeHtml(ticketSubmitterLabel(t))}</div>
                        <div>
                            <div class="idcard-field-label">Keterangan & Lokasi</div>
                            <div class="idcard-meta-val">${escapeHtml(t.category === 'Complain' ? t.notes || t.summary : t.summary)}</div>
                        </div>
                        <div class="idcard-meta-row">
                            <div>
                                <div class="idcard-field-label">Waktu Masuk</div>
                                <div class="idcard-meta-val-sm">${escapeHtml(t.createdAt)}</div>
                                <div style="margin-top:4px;"><span class="sla-age-pill ${getTicketAgingInfo(t).cls}">${escapeHtml(getTicketAgingInfo(t).label)}</span></div>
                            </div>
                            <div>
                                <div class="idcard-field-label">Status Respon</div>
                                <div class="idcard-meta-val-sm" style="color:${hasReply ? '#0284c7' : '#64748b'};">
                                    ${hasReply ? 'Sudah dibalas CS ✓' : 'Menunggu respon'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="idcard-footer">
                    <div class="idcard-barcode-wrap" aria-hidden="true">
                        <svg width="58" height="22" viewBox="0 0 58 22" fill="currentColor" opacity="0.55">
                            <rect x="0" y="2" width="2" height="18"/><rect x="4" y="2" width="1" height="18"/>
                            <rect x="7" y="2" width="3" height="18"/><rect x="12" y="2" width="1" height="18"/>
                            <rect x="15" y="2" width="2" height="18"/><rect x="19" y="2" width="4" height="18"/>
                            <rect x="25" y="2" width="1" height="18"/><rect x="28" y="2" width="2" height="18"/>
                            <rect x="32" y="2" width="3" height="18"/><rect x="37" y="2" width="1" height="18"/>
                            <rect x="40" y="2" width="2" height="18"/><rect x="44" y="2" width="1" height="18"/>
                            <rect x="47" y="2" width="3" height="18"/><rect x="52" y="2" width="2" height="18"/>
                            <rect x="56" y="2" width="2" height="18"/>
                        </svg>
                    </div>
                    <div class="idcard-actions">
                        <button type="button" class="btn btn-outline btn-sm" data-click="copy-ticket-wa-by-id" data-record-id="${escapeHtml(t.id)}">
                            Salin WA
                        </button>
                        <button type="button" class="btn btn-outline btn-sm" data-click="open-ticket-detail-modal" data-record-id="${escapeHtml(t.id)}">
                            Lihat Detail
                        </button>
                        ${editable ? `<button type="button" class="btn btn-primary btn-sm" data-click="open-ticket-editor" data-record-id="${escapeHtml(t.id)}">Edit Tiket</button>` : ''}
                    </div>
                </div>
            </article>
        `;
    }).join('');
}

// =================================================================
// MODAL DETAIL & EDIT TIKET (RBAC ENFORCEMENT)
// =================================================================
