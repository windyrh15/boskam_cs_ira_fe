function selectComplainCategory(cat) {
    selectedComplainCat = cat;
    document.getElementById('card-comp-jaringan').classList.toggle('selected', cat === 'Jaringan');
    document.getElementById('card-comp-cpe').classList.toggle('selected', cat === 'CPE Rusak');
    document.getElementById('card-comp-pindah').classList.toggle('selected', cat === 'Pindah Lokasi Baru');
    document.getElementById('card-comp-dismantle').classList.toggle('selected', cat === 'Dismantle');
    document.getElementById('card-comp-refund').classList.toggle('selected', cat === 'Refund');

    const subJar = document.getElementById('subform-jaringan');
    const subCpe = document.getElementById('subform-cpe');
    const subPin = document.getElementById('subform-pindah');
    const subDis = document.getElementById('subform-dismantle');
    const subRef = document.getElementById('subform-refund');

    subJar.classList.toggle('hidden', cat !== 'Jaringan');
    subCpe.classList.toggle('hidden', cat !== 'CPE Rusak');
    subPin.classList.toggle('hidden', cat !== 'Pindah Lokasi Baru');
    subDis.classList.toggle('hidden', cat !== 'Dismantle');
    subRef.classList.toggle('hidden', cat !== 'Refund');

    const activeSub = cat === 'Jaringan' ? subJar
        : (cat === 'CPE Rusak' ? subCpe
        : (cat === 'Pindah Lokasi Baru' ? subPin
        : (cat === 'Dismantle' ? subDis : subRef)));
    triggerSmoothEnter(activeSub);

    document.getElementById('comp_catatan_jaringan').required = (cat === 'Jaringan');
    document.getElementById('comp_catatan_cpe').required = (cat === 'CPE Rusak');
    document.getElementById('comp_jadwal_cpe_date').required = (cat === 'CPE Rusak');

    const isPindah = (cat === 'Pindah Lokasi Baru');
    document.getElementById('pindah_kota').required = isPindah;
    document.getElementById('pindah_kecamatan').required = isPindah;
    document.getElementById('pindah_kelurahan').required = isPindah;
    document.getElementById('pindah_rt').required = isPindah;
    document.getElementById('pindah_rw').required = isPindah;
    updateComplainLocationRequirement();
    document.getElementById('pindah_catatan').required = isPindah;
    document.getElementById('comp_jadwal_pindah_date').required = isPindah;

    const isDismantle = (cat === 'Dismantle');
    document.getElementById('dismantle_alasan').required = isDismantle;
    toggleDismantleOtherReason();

    const isRefund = (cat === 'Refund');
    document.getElementById('refund_alasan').required = isRefund;
    document.getElementById('refund_bank').required = isRefund;
    document.getElementById('refund_rek_nama').required = isRefund;
    document.getElementById('refund_rek_no').required = isRefund;
    toggleRefundOtherReason();

    if (matchedComplainCustomer) {
        applyMatchedCustomerToComplainFields(matchedComplainCustomer);
    }
}

function selectTimeSlot(groupKey, slotText, btnEl) {
    selectedTimeSlots[groupKey] = slotText;
    const parent = document.getElementById(`slots-${groupKey}`);
    if (parent) parent.querySelectorAll('.slot-btn').forEach(b => b.classList.remove('active'));
    btnEl.classList.add('active');
}

function fetchGpsCoordinate(targetInputId) {
    const input = document.getElementById(targetInputId);
    if (!navigator.geolocation) {
        showToast('Perangkat ini tidak mendukung GPS otomatis.', 'error');
        return;
    }
    showToast('Mendeteksi titik koordinat GPS Anda...', 'info');
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            input.value = `${pos.coords.latitude.toFixed(6)}, ${pos.coords.longitude.toFixed(6)}`;
            showToast('Koordinat GPS berhasil diambil!', 'success');
        },
        () => {
            showToast('Gagal mengambil lokasi GPS. Pastikan izin lokasi diaktifkan.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

function openCoordinateInMaps(inputId) {
    const val = document.getElementById(inputId).value.trim();
    if (!val) {
        showToast('Isi koordinat Long Lat terlebih dahulu atau klik Pindah ke lokasi saya.', 'warning');
        return false;
    }
    window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(val.replace(/\s+/g, ''))}`, '_blank', 'noopener,noreferrer');
    return false;
}

function updateComplainLocationRequirement() {
    const coords = document.getElementById('comp_longlat');
    const link = document.getElementById('comp_location_link');
    coords.required = selectedComplainCat === 'Pindah Lokasi Baru' && !link.value.trim();
}

function syncComplainLocationLink() {
    const coords = document.getElementById('comp_longlat');
    const link = document.getElementById('comp_location_link');
    if (coords.value === coords.dataset.linkCoords ||
        (selectedComplainCat === 'Pindah Lokasi Baru' && link.value.trim() && coords.value === coords.dataset.crmValue)) {
        coords.value = '';
    }
    delete coords.dataset.linkCoords;
    updateComplainLocationRequirement();
    document.getElementById('comp-location-feedback').textContent = 'Kamu juga bisa mengirim link lokasi saja.';
}

async function resolveComplainLocation() {
    if (!canOperateCs()) return;
    const link = document.getElementById('comp_location_link');
    const coords = document.getElementById('comp_longlat');
    const button = document.getElementById('comp-location-resolve');
    const feedback = document.getElementById('comp-location-feedback');
    const value = link.value.trim();
    if (!value) {
        feedback.textContent = 'Tempel link Google Maps terlebih dahulu.';
        link.focus();
        return;
    }
    if (!link.reportValidity()) return;
    const previousCoords = coords.value;
    const generation = sessionGeneration;
    const stillCurrent = () => link.value.trim() === value && generation === sessionGeneration;
    button.disabled = true;
    feedback.textContent = 'Mengecek link lokasi…';
    try {
        const { longLat } = await portalApi('/tickets/resolve-location', {
            method: 'POST', data: { link: value }, quiet: true,
        });
        if (!stillCurrent()) return;
        if (coords.value !== previousCoords) {
            feedback.textContent = 'Koordinat sudah diubah saat pengecekan.';
            return;
        }
        if (!longLat) {
            feedback.textContent = 'Titik tidak ditemukan di link. Isi koordinat manual atau kirim link saja.';
            return;
        }
        coords.value = longLat;
        coords.dataset.linkCoords = longLat;
        delete coords.dataset.crmValue;
        feedback.textContent = 'Koordinat berhasil diisi dari link.';
    } catch (error) {
        if (stillCurrent()) {
            feedback.textContent = (error instanceof TypeError ? 'Server tidak dapat dijangkau.' : error.message) +
                ' Kamu masih bisa mengirim link saja.';
        }
    } finally {
        button.disabled = false;
    }
}

async function submitComplainForm(e) {
    e.preventDefault();
    const btn = document.getElementById('btn-submit-complain');

    const nameField = document.getElementById('comp_customer_name');
    const customerName = nameField.value.trim();
    if (!customerName) {
        showToast('Nama pelanggan wajib diisi.', 'warning');
        nameField.focus();
        return;
    }

    let refundInfo = null;
    if (selectedComplainCat === 'Refund') {
        refundInfo = validateRefundForm();
        if (!refundInfo) return;
    }
    btn.disabled = true;

    const idOrPhone = document.getElementById('comp_id_telp').value.trim();
    let notes = '';
    let longLat = document.getElementById('comp_longlat').value.trim();
    const locationLink = document.getElementById('comp_location_link').value.trim();
    let schedule = '';
    let address = '';
    let summary = '';

    const crmMatch = findExactComplainCustomer(idOrPhone);

    if (selectedComplainCat === 'Jaringan') {
        notes = document.getElementById('comp_catatan_jaringan').value.trim();
        summary = notes;
    } else if (selectedComplainCat === 'CPE Rusak') {
        notes = document.getElementById('comp_catatan_cpe').value.trim();
        const dateVal = document.getElementById('comp_jadwal_cpe_date').value;
        schedule = `${dateVal} (${selectedTimeSlots.cpe})`;
        summary = `${notes} • Jadwal: ${schedule}`;
    } else if (selectedComplainCat === 'Dismantle') {
        const alasanSel = document.getElementById('dismantle_alasan').value;
        const alasanLain = document.getElementById('dismantle_alasan_lainnya').value.trim();
        const alasan = (alasanSel === 'Alasan Lainnya' && alasanLain) ? alasanLain : alasanSel;
        const sn = crmMatch ? crmMatch.cpeSn : '';
        if (crmMatch) {
            address = [crmMatch.kelurahan, crmMatch.kecamatan, crmMatch.kota, crmMatch.provinsi].filter(Boolean).join(', ');
        }
        notes = `Alasan Dismantle: ${alasan}${sn ? ' | SN Modem: ' + sn : ''}`;
        summary = `Pengambilan Modem (Dismantle) • Alasan: ${alasan}${sn ? ' • SN: ' + sn : ''}${address ? ' • Wilayah: ' + address : ''}`;
    } else if (selectedComplainCat === 'Refund') {
        const alasanSel = document.getElementById('refund_alasan').value;
        const alasanLain = document.getElementById('refund_alasan_lainnya').value.trim();
        const alasan = (alasanSel === 'Alasan Lainnya' && alasanLain) ? alasanLain : alasanSel;
        if (crmMatch) {
            address = [crmMatch.kelurahan, crmMatch.kecamatan, crmMatch.kota, crmMatch.provinsi].filter(Boolean).join(', ');
        }
        notes = `Alasan Refund: ${alasan}`;
        summary = `Pengajuan Refund • Alasan: ${alasan}${address ? ' • Wilayah: ' + address : ''}`;
    } else {
        const kota = document.getElementById('pindah_kota').value.trim();
        const kec = document.getElementById('pindah_kecamatan').value.trim();
        const kel = document.getElementById('pindah_kelurahan').value.trim();
        const rt = document.getElementById('pindah_rt').value.trim().padStart(3, '0');
        const rw = document.getElementById('pindah_rw').value.trim().padStart(3, '0');
        const patokan = document.getElementById('pindah_catatan').value.trim();
        const dateVal = document.getElementById('comp_jadwal_pindah_date').value;
        schedule = `${dateVal} (${selectedTimeSlots.pindah})`;

        address = `${patokan} — Kel. ${kel}, Kec. ${kec}, ${kota} (RT ${rt}/RW ${rw})`;
        notes = patokan;
        summary = `Pindah ke Kel. ${kel}, Kec. ${kec}, ${kota} (RT ${rt}/RW ${rw}) • Patokan: ${patokan} • Jadwal: ${schedule}`;
    }

    if (!address && crmMatch) {
        address = [crmMatch.kelurahan, crmMatch.kecamatan, crmMatch.kota, crmMatch.provinsi].filter(Boolean).join(', ');
    }
    if (!longLat && !locationLink && selectedComplainCat !== 'Pindah Lokasi Baru' && crmMatch && crmMatch.lat && crmMatch.lng) {
        longLat = `${crmMatch.lat}, ${crmMatch.lng}`;
    }

    const ticket = {
        source: 'Pelanggan',
        category: 'Complain',
        subCategory: selectedComplainCat,
        status: 'Open',
        customerName: crmMatch ? `${customerName} (${crmMatch.id})`.slice(0, 240) : customerName,
        customerIdOrPhone: crmMatch ? crmMatch.id : idOrPhone,
        phone: crmMatch ? (crmMatch.telp || idOrPhone) : idOrPhone,
        address: address,
        longLat,
        locationLink: locationLink || undefined,
        nik: '',
        email: '',
        covered: 'Ya',
        notes: notes,
        schedule: schedule,
        summary: summary,
        csNote: '',
        csReply: ''
    };

    if (refundInfo) {
        ticket.refundBank = refundInfo.bank;
        ticket.refundAccountName = refundInfo.name;
        ticket.refundAccountNumber = refundInfo.number;
        ticket.refundProof = refundInfo.proof;
        ticket.refundProofName = refundInfo.proofName;
    }

    const saved = await finalizeTicketSubmission(ticket);
    btn.disabled = false;
    if (!saved) return;
    e.target.reset();
    syncComplainLocationLink();
    clearRefundProof();
    handleComplainIdAutoLookup('');
    setDefaultDates();
    selectComplainCategory(selectedComplainCat);
    btn.disabled = false;
}

// =================================================================
// TICKET SUBMISSION & RECEIPT
// =================================================================
