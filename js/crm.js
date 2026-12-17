function triggerCrmCsvUpload() {
    if (!isCurrentUserAdmin()) { showToast('Diperlukan akses admin.', 'warning'); return; }
    const input = document.getElementById('crm-csv-file-input');
    if (input) input.click();
}

function parseCrmCoord(raw, isLat) {
    if (raw === null || raw === undefined) return '';
    const s = String(raw).trim();
    if (!s) return '';
    const upper = s.toUpperCase();
    const numMatch = s.replace(',', '.').match(/-?\d+(?:\.\d+)?/);
    if (!numMatch) return '';
    let val = parseFloat(numMatch[0]);
    if (Number.isNaN(val)) return '';
    if (upper.includes('S') || upper.includes('W')) val = -Math.abs(val);
    else if (upper.includes('N') || upper.includes('E')) val = Math.abs(val);
    return val.toFixed(6);
}

function parseCsvText(text) {
    const cleanText = String(text || '').replace(/^\uFEFF/, '');
    const firstLine = cleanText.split(/\r?\n/)[0] || '';
    const commaCount = (firstLine.match(/,/g) || []).length;
    const semiCount = (firstLine.match(/;/g) || []).length;
    const delimiter = semiCount > commaCount ? ';' : ',';

    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;

    for (let i = 0; i < cleanText.length; i++) {
        const ch = cleanText[i];
        const next = cleanText[i + 1];
        if (ch === '"') {
            if (inQuotes && next === '"') {
                cell += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === delimiter && !inQuotes) {
            row.push(cell.trim());
            cell = '';
        } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
            if (ch === '\r' && next === '\n') i++;
            row.push(cell.trim());
            if (row.some(c => c !== '')) rows.push(row);
            row = [];
            cell = '';
        } else {
            cell += ch;
        }
    }
    if (cell !== '' || row.length > 0) {
        row.push(cell.trim());
        if (row.some(c => c !== '')) rows.push(row);
    }
    if (rows.length < 2) return [];
    const headers = rows[0];
    return rows.slice(1).map(r => {
        const obj = {};
        headers.forEach((h, idx) => { obj[h] = r[idx] !== undefined ? r[idx] : ''; });
        return obj;
    });
}

function normalizeCrmRow(raw) {
    const norm = Object.create(null);
    Object.keys(raw || {}).forEach(k => {
        norm[String(k).trim().toLowerCase()] = raw[k];
    });
    const pick = (...keys) => {
        for (const k of keys) {
            const v = norm[k];
            if (v !== undefined && v !== null && String(v).trim() !== '') return String(v).trim();
        }
        return '';
    };
    const id = pick('id pelanggan', 'id_pelanggan', 'customer_id', 'id');
    const nama = pick('nama pelanggan', 'nama_pelanggan', 'nama', 'customer_name');
    if (!id && !nama) return null;
    return {
        id: id,
        nama: nama,
        status: pick('status pelanggan', 'status_pelanggan', 'status'),
        telp: pick('no telp pelanggan', 'no_telp', 'no telp', 'telepon', 'wa', 'phone'),
        lat: parseCrmCoord(pick('latitude', 'lat'), true),
        lng: parseCrmCoord(pick('longitude', 'lng', 'long'), false),
        cpeSn: pick('cpe sn', 'cpe_sn', 'sn modem', 'sn'),
        bts: pick('bts', 'id bts'),
        paket: pick('paket saat ini', 'paket'),
        cluster: pick('cluster'),
        provinsi: toTitleCase(pick('provinsi')),
        kota: toTitleCase(pick('kab/kota', 'kota', 'kabupaten')),
        kecamatan: toTitleCase(pick('kecamatan')),
        kelurahan: toTitleCase(pick('kelurahan', 'desa')),
        statusBilling: pick('status billing', 'status_billing')
    };
}

async function handleCrmFileImport(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!isCurrentUserAdmin()) return;
    if (file.size > 5 * 1024 * 1024) {
        showToast('Batas ukuran file impor adalah 5 MB.', 'error');
        event.target.value = '';
        return;
    }
    const ext = file.name.split('.').pop().toLowerCase();

    showToast(`Memproses file ${file.name}...`, 'info');
    try {
        let rawObjects = [];
        if (ext === 'csv') {
            const text = await file.text();
            rawObjects = parseCsvText(text);
        } else if ((ext === 'xlsx' || ext === 'xls') && typeof XLSX !== 'undefined') {
            const buf = await file.arrayBuffer();
            const wb = XLSX.read(buf, { type: 'array', sheets: 0, sheetRows: 5002 });
            const ws = wb.Sheets[wb.SheetNames[0]];
            rawObjects = XLSX.utils.sheet_to_json(ws, { defval: '' });
        } else {
            showToast('Format file harus .csv atau .xlsx/.xls!', 'error');
            event.target.value = '';
            return;
        }

        const normalized = rawObjects.map(normalizeCrmRow).filter(Boolean);
        if (normalized.length === 0) {
            showToast('Tidak ada data pelanggan yang terbaca dari file tersebut.', 'warning');
            event.target.value = '';
            return;
        }

        if (normalized.some(row => !row.id || !row.nama)) {
            showToast('Setiap pelanggan memerlukan ID dan nama.', 'error');
            return;
        }
        if (!confirm('Impor ' + normalized.length + ' pelanggan? ID yang sama akan diperbarui.')) return;
        try {
            await portalApi('/customers/import-rows', { method: 'POST', data: normalized.map(customerApiInput) });
            await reloadCustomers();
            showToast('Data pelanggan berhasil diimpor.', 'success');
        } catch {}
    } catch {
        showToast('Gagal membaca file CSV/Excel. Pastikan format file valid.', 'error');
    } finally {
        event.target.value = '';
    }
    event.target.value = '';
}

async function clearCrmDatabase() {
    if (!isCurrentUserAdmin() || !confirm('Sembunyikan seluruh direktori CRM dari aplikasi?')) return;
    try {
        await portalApi('/customers', { method: 'DELETE' });
        crmCustomers = [];
        matchedComplainCustomer = null;
        document.getElementById('dash-crm-search-input').value = '';
        refreshCrmViewsAfterChange();
        showToast('Direktori CRM dikosongkan.', 'success');
    } catch {}
}

function updateCrmDatabaseUI() {
    const count = crmCustomers.length;
    const badge = document.getElementById('crm-db-count-badge');
    const clearBtn = document.getElementById('btn-clear-crm-db');
    const compHint = document.getElementById('comp-csv-hint');

    if (badge) {
        badge.textContent = `${count.toLocaleString('id-ID')} Data Pelanggan`;
        badge.className = count > 0 ? 'badge badge-emerald' : 'badge badge-slate';
    }
    if (clearBtn) clearBtn.classList.toggle('hidden', count === 0 || !isCurrentUserAdmin());
    if (compHint) compHint.classList.toggle('hidden', count === 0);
}

function openCrmSidebar() {
    if (!isCurrentUserAdmin()) return;
    navigateCsSection('csv-db');
    const inp = document.getElementById('dash-crm-search-input');
    if (inp) setTimeout(() => inp.focus(), 180);
}

function closeCrmSidebar() {
    closeCsNavSidebar();
}

function toggleRefundOtherReason() {
    const sel = document.getElementById('refund_alasan');
    const wrap = document.getElementById('refund-other-wrap');
    const inp = document.getElementById('refund_alasan_lainnya');
    if (!sel || !wrap || !inp) return;
    const isOther = (selectedComplainCat === 'Refund' && sel.value === 'Alasan Lainnya');
    wrap.classList.toggle('hidden', !isOther);
    inp.required = isOther;
}

function toggleDismantleOtherReason() {
    const sel = document.getElementById('dismantle_alasan');
    const wrap = document.getElementById('dismantle-other-wrap');
    const inp = document.getElementById('dismantle_alasan_lainnya');
    if (!sel || !wrap || !inp) return;
    const isOther = (selectedComplainCat === 'Dismantle' && sel.value === 'Alasan Lainnya');
    wrap.classList.toggle('hidden', !isOther);
    inp.required = isOther;
}

// Touch swipe support untuk geser sidebar CSV dari pojok kiri
(function initCrmSidebarSwipe() {
    let startX = 0;
    document.addEventListener('touchstart', (e) => {
        if (e.touches && e.touches.length === 1) startX = e.touches[0].clientX;
    }, { passive: true });
    document.addEventListener('touchend', (e) => {
        if (!e.changedTouches || e.changedTouches.length !== 1) return;
        const endX = e.changedTouches[0].clientX;
        const diff = endX - startX;
        const inDash = !document.getElementById('view-cs').classList.contains('hidden') && !!currentCsUser;
        if (!inDash) return;
        if (startX < 36 && diff > 55) openCsNavSidebar();
        else if (diff < -60 && document.getElementById('cs-nav-sidebar').classList.contains('open')) closeCsNavSidebar();
    }, { passive: true });
})();

function findCustomerInCrm(query) {
    const q = String(query || '').trim().toLowerCase();
    if (!q || crmCustomers.length === 0) return null;
    // Prioritaskan kecocokan persis pada ID Pelanggan atau No Telp
    let exact = crmCustomers.find(c =>
        (c.id && c.id.toLowerCase() === q) ||
        (c.telp && c.telp.toLowerCase() === q)
    );
    if (exact) return exact;
    if (q.length < 3) return null;
    return crmCustomers.find(c =>
        (c.id && c.id.toLowerCase().includes(q)) ||
        (c.nama && c.nama.toLowerCase().includes(q)) ||
        (c.telp && c.telp.toLowerCase().includes(q)) ||
        (c.cpeSn && c.cpeSn.toLowerCase().includes(q))
    ) || null;
}

function handleDashboardCrmSearch() {
    const input = document.getElementById('dash-crm-search-input');
    const area = document.getElementById('dash-crm-result-area');
    if (!input || !area) return;

    const q = input.value.trim().toLowerCase();
    if (!q) {
        area.innerHTML = '';
        return;
    }
    if (crmCustomers.length === 0) {
        area.innerHTML = `
            <div style="font-size:12.5px; color:#92400e; background:#fffbeb; border:1px solid #fde68a; border-radius:10px; padding:10px 12px;">
                Belum ada data pelanggan. Silakan klik <strong>Upload CSV / Excel</strong> terlebih dahulu.
            </div>
        `;
        return;
    }

    const matches = crmCustomers.filter(c =>
        (c.id && c.id.toLowerCase().includes(q)) ||
        (c.nama && c.nama.toLowerCase().includes(q)) ||
        (c.telp && c.telp.toLowerCase().includes(q)) ||
        (c.cpeSn && c.cpeSn.toLowerCase().includes(q))
    ).slice(0, 5);

    if (matches.length === 0) {
        area.innerHTML = `
            <div style="font-size:12.5px; color:#991b1b; background:#fef2f2; border:1px solid #fecaca; border-radius:10px; padding:10px 12px;">
                ID Pelanggan / data "<strong>${escapeHtml(input.value.trim())}</strong>" tidak ditemukan di CSV.
            </div>
        `;
        return;
    }

    area.innerHTML = matches.map(c => {
        const statusBadge = String(c.status).toUpperCase() === 'AKTIF' ? 'badge-emerald' : 'badge-amber';
        const wilayah = [c.kelurahan, c.kecamatan, c.kota, c.provinsi].filter(Boolean).join(', ') || '-';
        const coord = (c.lat && c.lng) ? `${c.lat}, ${c.lng}` : '-';
        return `
            <div class="crm-match-card" style="margin-top:6px;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                    <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
                        <span class="mono badge badge-indigo">${escapeHtml(c.id || '-')}</span>
                        <strong style="font-size:14.5px; color:#0f172a;">${escapeHtml(c.nama || '-')}</strong>
                        ${c.status ? `<span class="badge ${statusBadge}">${escapeHtml(c.status)}</span>` : ''}
                    </div>
                    <div style="display:flex; gap:6px; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-click="auto-fill-complain-from-dashboard-jaringan" data-record-id="${escapeHtml(c.id)}">
                            Isi Otomatis Complain
                        </button>
                        <button type="button" class="btn btn-dark btn-sm" data-click="auto-fill-complain-from-dashboard-dismantle" data-record-id="${escapeHtml(c.id)}">
                            Isi Otomatis Dismantle
                        </button>
                    </div>
                </div>
                <div class="crm-match-grid">
                    <div><span style="color:var(--text-muted); font-size:11px;">No Telp / WA</span><div class="mono" style="font-weight:700;">${escapeHtml(c.telp || '-')}</div></div>
                    <div><span style="color:var(--text-muted); font-size:11px;">SN Modem (CPE)</span><div class="mono" style="font-weight:700;">${escapeHtml(c.cpeSn || '-')}</div></div>
                    <div><span style="color:var(--text-muted); font-size:11px;">Paket / BTS</span><div style="font-weight:700;">${escapeHtml(c.paket || '-')}</div></div>
                    <div><span style="color:var(--text-muted); font-size:11px;">Koordinat</span><div class="mono" style="font-weight:700;">${escapeHtml(coord)}</div></div>
                </div>
                <div style="font-size:12px; color:var(--text-secondary);">
                    <strong>Wilayah:</strong> ${escapeHtml(wilayah)}
                </div>
            </div>
        `;
    }).join('');
}

function autoFillComplainFromDashboard(custId, targetCategory) {
    if (!canOperateCs()) return;
    const cust = crmCustomers.find(c => c.id === custId);
    if (!cust) return;
    switchAppMode('customer');
    switchCustomerTab('complain');
    selectComplainCategory(targetCategory || 'Jaringan');

    document.getElementById('comp_id_telp').value = cust.id || cust.telp || '';
    applyMatchedCustomerToComplainFields(cust);
    showToast(`Data ${cust.nama} (${cust.id}) berhasil diisi otomatis!`, 'success');
}

function updateDismantleReadonlyCard(cust) {
    const sharedCard = document.getElementById('comp-customer-readonly');
    if (!cust) {
        if (sharedCard) sharedCard.classList.add('hidden');
        return;
    }
    const lokasi = [cust.kelurahan, cust.kecamatan, cust.kota, cust.provinsi].filter(Boolean).join(', ') || '-';
    if (sharedCard) {
        document.getElementById('comp-ro-nama').textContent = cust.nama || '-';
        document.getElementById('comp-ro-lokasi').textContent = lokasi;
        document.getElementById('comp-ro-wa').textContent = cust.telp || '-';
        const snBts = [cust.cpeSn, cust.bts].filter(Boolean).join(' • ') || '-';
        document.getElementById('comp-ro-sn-bts').textContent = snBts;
        const stEl = document.getElementById('comp-ro-status');
        if (stEl) {
            const st = cust.status || 'CSV';
            stEl.textContent = st;
            stEl.className = 'badge ' + (String(st).toUpperCase() === 'AKTIF' ? 'badge-emerald' : 'badge-amber');
        }
        sharedCard.classList.remove('hidden');
    }
}

function findExactComplainCustomer(value) {
    const query = String(value || '').trim().toLowerCase();
    if (!query) return null;
    return crmCustomers.find(c => c.id?.toLowerCase() === query || c.telp?.toLowerCase() === query) || null;
}

function syncComplainLocationFromCrm(customer) {
    const fields = {
        pindah_kota: customer?.kota,
        pindah_kecamatan: customer?.kecamatan,
        pindah_kelurahan: customer?.kelurahan,
        comp_longlat: customer?.lat && customer?.lng &&
            !document.getElementById('comp_location_link').value.trim() ? `${customer.lat}, ${customer.lng}` : ''
    };
    for (const [id, value] of Object.entries(fields)) {
        const input = document.getElementById(id);
        if (value) input.value = value;
        else if (input.value === input.dataset.crmValue) input.value = '';
        if (value) input.dataset.crmValue = value;
        else delete input.dataset.crmValue;
    }
}

function handleComplainIdAutoLookup(val) {
    const customer = findExactComplainCustomer(val);
    if (customer) {
        applyMatchedCustomerToComplainFields(customer);
        return;
    }
    const name = document.getElementById('comp_customer_name');
    if (name.readOnly) name.value = '';
    name.readOnly = false;
    syncComplainLocationFromCrm(null);
    matchedComplainCustomer = null;
    document.getElementById('comp-autofill-banner').classList.add('hidden');
    updateDismantleReadonlyCard(null);
}

function applyMatchedCustomerToComplainFields(cust) {
    matchedComplainCustomer = cust;
    const name = document.getElementById('comp_customer_name');
    name.readOnly = Boolean(cust.nama?.trim());
    if (name.readOnly) name.value = cust.nama.trim();
    const banner = document.getElementById('comp-autofill-banner');
    const wilayah = [cust.kelurahan, cust.kecamatan, cust.kota].filter(Boolean).join(', ');
    if (banner) {
        banner.innerHTML = `
            <span><strong>Ditemukan:</strong> ${escapeHtml(cust.nama)} (<span class="mono">${escapeHtml(cust.id)}</span>) • ${escapeHtml(cust.telp || '-')} ${wilayah ? '• ' + escapeHtml(wilayah) : ''}</span>
            <span class="badge badge-emerald">Isi Otomatis ✓</span>
        `;
        banner.classList.remove('hidden');
    }

    syncComplainLocationFromCrm(cust);
    updateDismantleReadonlyCard(cust);
}

function autoFillModalFromCrm() {
    if (!activeTicketEditMode || !isCurrentUserAdmin()) return;
    const nameVal = document.getElementById('edit-t-name').value.trim();
    const phoneVal = document.getElementById('edit-t-phone').value.trim();
    const match = findCustomerInCrm(nameVal) || findCustomerInCrm(phoneVal);
    if (!match) {
        showToast('ID Pelanggan tidak ditemukan di database CSV.', 'warning');
        return;
    }
    document.getElementById('edit-t-name').value = `${match.nama} (${match.id})`;
    if (match.telp) document.getElementById('edit-t-phone').value = match.telp;
    const wilayah = [match.kelurahan, match.kecamatan, match.kota, match.provinsi].filter(Boolean).join(', ');
    if (wilayah && !document.getElementById('edit-t-address').value.trim()) {
        document.getElementById('edit-t-address').value = wilayah;
    }
    if (match.lat && match.lng) {
        document.getElementById('edit-t-longlat').value = `${match.lat}, ${match.lng}`;
    }
    showToast(`Data ${match.nama} (${match.id}) berhasil diisi otomatis dari CSV!`, 'success');
}

// =================================================================
// UTILITIES
// =================================================================
