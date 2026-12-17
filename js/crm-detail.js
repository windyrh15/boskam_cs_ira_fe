let activeCrmDetailId = null;
let activeCrmVersion = null;

const CRM_DETAIL_TEXT_FIELDS = [
    ['crm-d-nama', 'nama'], ['crm-d-telp', 'telp'], ['crm-d-paket', 'paket'],
    ['crm-d-sn', 'cpeSn'], ['crm-d-bts', 'bts'], ['crm-d-cluster', 'cluster'],
    ['crm-d-billing', 'statusBilling'], ['crm-d-provinsi', 'provinsi'],
    ['crm-d-kota', 'kota'], ['crm-d-kecamatan', 'kecamatan'], ['crm-d-kelurahan', 'kelurahan']
];


function refreshCrmViewsAfterChange() {
    updateCrmDatabaseUI();
    renderCrmDirectoryList();
    if (typeof handleDashboardCrmSearch === 'function') handleDashboardCrmSearch();
    if (currentCsUser) renderCsDashboard();
}

function openCrmDetailModal(custId) {
    const cust = crmCustomers.find(c => c.id === custId);
    if (!cust) {
        showToast('Data pelanggan tidak ditemukan.', 'error');
        return;
    }
    activeCrmDetailId = cust.id;
    activeCrmVersion = cust.version;
    const editable = isCurrentUserAdmin();

    document.getElementById('crm-detail-id').textContent = cust.id;
    const isAktif = String(cust.status).toUpperCase() === 'AKTIF';
    const badge = document.getElementById('crm-detail-status-badge');
    badge.textContent = cust.status || '-';
    badge.className = 'badge ' + (isAktif ? 'badge-emerald' : 'badge-amber');
    document.getElementById('crm-detail-time').textContent =
        'Sumber: Data CSV CRM' + (cust.updatedAt ? ` • Diperbarui: ${cust.updatedAt}` : '');

    document.getElementById('crm-d-id').value = cust.id || '';
    CRM_DETAIL_TEXT_FIELDS.forEach(([elId, key]) => {
        document.getElementById(elId).value = cust[key] || '';
    });
    document.getElementById('crm-d-lat').value = cust.lat || '';
    document.getElementById('crm-d-lng').value = cust.lng || '';

    // Pilihan status: AKTIF, ISOLIR, plus status lain yang ada di data
    const statusSel = document.getElementById('crm-d-status');
    const statuses = new Set(['AKTIF', 'ISOLIR']);
    crmCustomers.forEach(c => { if (c.status) statuses.add(String(c.status).trim()); });
    if (cust.status) statuses.add(String(cust.status).trim());
    statusSel.innerHTML = Array.from(statuses)
        .map(st => `<option value="${escapeHtml(st)}">${escapeHtml(st)}</option>`).join('');
    statusSel.value = String(cust.status || '').trim() || 'AKTIF';

    updateCrmDetailMapsLink(cust.lat, cust.lng);

    const ids = ['crm-d-status', ...CRM_DETAIL_TEXT_FIELDS.map(f => f[0]), 'crm-d-lat', 'crm-d-lng'];
    ids.forEach(id => { document.getElementById(id).disabled = !editable; });
    document.getElementById('crm-detail-lock-badge').classList.toggle('hidden', editable);
    document.getElementById('crm-detail-readonly-alert').classList.toggle('hidden', editable);
    document.getElementById('crm-detail-btn-save').classList.toggle('hidden', !editable);
    document.getElementById('crm-detail-btn-delete').classList.toggle('hidden', !isCurrentUserAdmin());

    document.getElementById('crm-detail-modal').classList.remove('hidden');
}

function updateCrmDetailMapsLink(lat, lng) {
    const mapsBtn = document.getElementById('crm-detail-btn-maps');
    if (lat && lng) {
        mapsBtn.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lat + ',' + lng)}`;
        mapsBtn.classList.remove('hidden');
    } else {
        mapsBtn.href = '#';
        mapsBtn.classList.add('hidden');
    }
}

function closeCrmDetailModal() {
    activeCrmDetailId = null;
    document.getElementById('crm-detail-modal').classList.add('hidden');
}

async function saveCrmDetailChanges() {
    if (!isCurrentUserAdmin()) return;
    const customer = crmCustomers.find(item => item.id === activeCrmDetailId);
    if (!customer) return;
    const data = { version: activeCrmVersion };
    for (const [field, property] of CRM_DETAIL_TEXT_FIELDS) {
        data[property] = document.getElementById(field).value.trim();
    }
    data.status = document.getElementById('crm-d-status').value;
    data.lat = document.getElementById('crm-d-lat').value.trim().replace(',', '.');
    data.lng = document.getElementById('crm-d-lng').value.trim().replace(',', '.');
    try {
        const saved = displayCustomer(await portalApi('/customers/' + encodeURIComponent(customer.id), { method: 'PATCH', data: customerApiInput(data) }));
        if (!currentCsUser) return;
        crmCustomers = crmCustomers.map(item => item.id === saved.id ? saved : item);
        refreshCrmViewsAfterChange();
        closeCrmDetailModal();
        showToast('Data pelanggan berhasil diperbarui.', 'success');
    } catch {}
}

async function deleteCrmDetailCustomer() {
    if (!isCurrentUserAdmin() || !activeCrmDetailId || !confirm('Hapus pelanggan ini dari direktori?')) return;
    const id = activeCrmDetailId;
    try {
        await portalApi('/customers/' + encodeURIComponent(id), { method: 'DELETE' });
        crmCustomers = crmCustomers.filter(item => item.id !== id);
        if (matchedComplainCustomer?.id === id) matchedComplainCustomer = null;
        refreshCrmViewsAfterChange();
        closeCrmDetailModal();
        showToast('Data pelanggan berhasil dihapus.', 'success');
    } catch {}
}

function openCrmDetailInWhatsApp() {
    const cust = crmCustomers.find(c => c.id === activeCrmDetailId);
    if (!cust) return;
    let rawPhone = (cust.telp || '').replace(/[^0-9]/g, '');
    if (rawPhone.startsWith('0')) rawPhone = '62' + rawPhone.slice(1);
    if (!rawPhone) {
        showToast('Nomor telepon pelanggan belum tersedia.', 'warning');
        return;
    }
    const text = `Halo ${cust.nama}, kami dari tim CS menghubungi terkait layanan internet Anda (ID Pelanggan: ${cust.id}).`;
    window.open(`https://wa.me/${rawPhone}?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
}

function copyCrmDetailInfo() {
    const cust = crmCustomers.find(c => c.id === activeCrmDetailId);
    if (!cust) return;
    const wilayah = [cust.kelurahan, cust.kecamatan, cust.kota, cust.provinsi].filter(Boolean).join(', ') || '-';
    const lines = [
        `ID Pelanggan: ${cust.id}`,
        `Nama: ${cust.nama}`,
        `Status: ${cust.status || '-'}`,
        `No Telp/WA: ${cust.telp || '-'}`,
        `Paket: ${cust.paket || '-'}`,
        `SN Modem: ${cust.cpeSn || '-'}`,
        `BTS: ${cust.bts || '-'}`,
        `Wilayah: ${wilayah}`,
        `Koordinat: ${cust.lat && cust.lng ? cust.lat + ',' + cust.lng : '-'}`
    ];
    copyTextFallback(lines.join('\n'), `Data pelanggan ${cust.id} berhasil disalin!`);
}

// =================================================================
// REFUND: DATA REKENING & BUKTI TRANSFER (UPLOAD GAMBAR)
// =================================================================
