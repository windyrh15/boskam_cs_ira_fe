const registrationCoverageLabels = {
    covered: 'Dalam Coverage',
    uncovered: 'Belum Tercover (Pengajuan Perluasan)'
};

function switchCustomerTab(tabKey) {
    const activeTab = tabKey === 'complain' ? 'complain' : 'new';
    ['new', 'complain'].forEach(k => {
        document.getElementById(`tab-btn-${k}`).classList.toggle('active', k === activeTab);
        const panel = document.getElementById(`panel-${k}`);
        panel.classList.toggle('hidden', k !== activeTab);
        if (k === activeTab) triggerSmoothEnter(panel);
    });
    syncHeaderModeButtons();

    if (activeTab === 'new' && !document.getElementById('saleskit-step-2').classList.contains('hidden')) {
        setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 150);
    }
}

function toTitleCase(str) {
    return String(str || '').toLowerCase().replace(/\b\w/g, ch => ch.toUpperCase());
}

async function initProvincesDropdown() {
    const selProv = document.getElementById('sk_provinsi');
    selProv.innerHTML = '<option value="">Memuat Provinsi...</option>';
    try {
        const res = await fetch(`${EMSIFA_BASE}/provinces.json`);
        if (!res.ok) throw new Error();
        const list = await res.json();
        populateSelectOptions(selProv, list, 'Pilih Provinsi');
    } catch (e) {
        populateSelectOptions(selProv, FALLBACK_WILAYAH.provinces, 'Pilih Provinsi');
    }
}

function populateSelectOptions(selectEl, items, placeholder) {
    selectEl.innerHTML = `<option value="">${placeholder}</option>`;
    items.forEach(item => {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = toTitleCase(item.name);
        opt.dataset.name = toTitleCase(item.name);
        selectEl.appendChild(opt);
    });
    selectEl.disabled = false;
}

async function onProvinceChange() {
    const provId = document.getElementById('sk_provinsi').value;
    const selKota = document.getElementById('sk_kota');
    const selKec = document.getElementById('sk_kecamatan');
    const selKel = document.getElementById('sk_kelurahan');

    selKec.innerHTML = '<option value="">Pilih Kecamatan</option>';
    selKec.disabled = true;
    selKel.innerHTML = '<option value="">Pilih Kelurahan/Desa</option>';
    selKel.disabled = true;

    if (!provId) {
        selKota.innerHTML = '<option value="">Pilih Kota/Kabupaten</option>';
        selKota.disabled = true;
        return;
    }

    selKota.innerHTML = '<option value="">Memuat Kota/Kabupaten...</option>';
    selKota.disabled = true;

    try {
        const res = await fetch(`${EMSIFA_BASE}/regencies/${provId}.json`);
        if (!res.ok) throw new Error();
        const list = await res.json();
        populateSelectOptions(selKota, list, 'Pilih Kota/Kabupaten');
    } catch (e) {
        const fb = FALLBACK_WILAYAH.regencies[provId] || [{ id: provId + '01', name: 'KOTA / KABUPATEN UTAMA' }];
        populateSelectOptions(selKota, fb, 'Pilih Kota/Kabupaten');
    }
}

async function onRegencyChange() {
    const kotaId = document.getElementById('sk_kota').value;
    const selKec = document.getElementById('sk_kecamatan');
    const selKel = document.getElementById('sk_kelurahan');

    selKel.innerHTML = '<option value="">Pilih Kelurahan/Desa</option>';
    selKel.disabled = true;

    if (!kotaId) {
        selKec.innerHTML = '<option value="">Pilih Kecamatan</option>';
        selKec.disabled = true;
        return;
    }

    selKec.innerHTML = '<option value="">Memuat Kecamatan...</option>';
    selKec.disabled = true;

    try {
        const res = await fetch(`${EMSIFA_BASE}/districts/${kotaId}.json`);
        if (!res.ok) throw new Error();
        const list = await res.json();
        populateSelectOptions(selKec, list, 'Pilih Kecamatan');
    } catch (e) {
        const fb = FALLBACK_WILAYAH.districts[kotaId] || [{ id: kotaId + '010', name: 'KECAMATAN UTAMA' }];
        populateSelectOptions(selKec, fb, 'Pilih Kecamatan');
    }
}

async function onDistrictChange() {
    const kecId = document.getElementById('sk_kecamatan').value;
    const selKel = document.getElementById('sk_kelurahan');

    if (!kecId) {
        selKel.innerHTML = '<option value="">Pilih Kelurahan/Desa</option>';
        selKel.disabled = true;
        return;
    }

    selKel.innerHTML = '<option value="">Memuat Kelurahan/Desa...</option>';
    selKel.disabled = true;

    try {
        const res = await fetch(`${EMSIFA_BASE}/villages/${kecId}.json`);
        if (!res.ok) throw new Error();
        const list = await res.json();
        populateSelectOptions(selKel, list, 'Pilih Kelurahan/Desa');
    } catch (e) {
        const fb = FALLBACK_WILAYAH.villages[kecId] || [{ id: kecId + '001', name: 'KELURAHAN UTAMA' }];
        populateSelectOptions(selKel, fb, 'Pilih Kelurahan/Desa');
    }
}

function toggleManualRegionMode() {
    manualRegionMode = !manualRegionMode;
    document.getElementById('region-dropdown-fields').classList.toggle('hidden', manualRegionMode);
    document.getElementById('region-manual-fields').classList.toggle('hidden', !manualRegionMode);
    document.getElementById('btn-toggle-manual-region').textContent = manualRegionMode
        ? 'Gunakan Dropdown Wilayah'
        : 'Ketik Wilayah Manual';
}

function padRtRwInput(input) {
    const v = input.value.trim();
    if (v && v.length < 3) {
        input.value = v.padStart(3, '0');
    }
}

function getSelectedRegionValues() {
    if (manualRegionMode) {
        return {
            provinsi: document.getElementById('sk_provinsi_manual').value.trim(),
            kota: document.getElementById('sk_kota_manual').value.trim(),
            kecamatan: document.getElementById('sk_kecamatan_manual').value.trim(),
            kelurahan: document.getElementById('sk_kelurahan_manual').value.trim()
        };
    }
    const getOptText = (id) => {
        const el = document.getElementById(id);
        if (!el || !el.value) return '';
        return el.options[el.selectedIndex]?.dataset?.name || el.options[el.selectedIndex]?.textContent || '';
    };
    return {
        provinsi: getOptText('sk_provinsi'),
        kota: getOptText('sk_kota'),
        kecamatan: getOptText('sk_kecamatan'),
        kelurahan: getOptText('sk_kelurahan')
    };
}

function handlePhoneLiveInput(input) {
    input.value = input.value.replace(/[^0-9]/g, '');
    const val = input.value;
    const badge = document.getElementById('wa-valid-badge');
    if ((val.startsWith('08') || val.startsWith('62')) && val.length >= 10) {
        badge.textContent = 'Nomor WA Valid ✓';
        badge.className = 'status-pill-inline pill-valid';
    } else {
        badge.textContent = 'Format 08 / 62';
        badge.className = 'status-pill-inline pill-warn';
    }
}

function handleNikLiveInput(input) {
    input.value = input.value.replace(/[^0-9]/g, '');
    const len = input.value.length;
    const badge = document.getElementById('nik-counter-badge');
    if (len === 16) {
        badge.textContent = '16/16 digit ✓ Valid';
        badge.className = 'mono status-pill-inline pill-valid';
    } else {
        badge.textContent = `${len}/16 digit`;
        badge.className = 'mono status-pill-inline pill-warn';
    }
}

function validateAndProceedStep2() {
    const nama = document.getElementById('sk_nama').value.trim();
    const telp = document.getElementById('sk_telp').value.trim();
    const nik = document.getElementById('sk_nik').value.trim();
    const region = getSelectedRegionValues();
    const rt = document.getElementById('sk_rt').value.trim();
    const rw = document.getElementById('sk_rw').value.trim();
    const kodePos = document.getElementById('sk_kodepos').value.trim();

    if (!nama) {
        showToast('Nama Lengkap wajib diisi!', 'error');
        document.getElementById('sk_nama').focus();
        return;
    }
    if (!telp || telp.length < 10) {
        showToast('Masukkan Nomor Telepon / WA yang valid (minimal 10 digit)!', 'error');
        document.getElementById('sk_telp').focus();
        return;
    }
    if (nik.length !== 16) {
        showToast('NIK harus terdiri dari tepat 16 digit angka!', 'error');
        document.getElementById('sk_nik').focus();
        return;
    }
    if (!region.provinsi || !region.kota || !region.kecamatan || !region.kelurahan) {
        showToast('Lengkapi Provinsi, Kota/Kabupaten, Kecamatan, dan Kelurahan/Desa!', 'error');
        return;
    }
    if (!rt || !rw) {
        showToast('Nomor RT dan RW wajib diisi!', 'error');
        document.getElementById('sk_rt').focus();
        return;
    }
    if (!kodePos || kodePos.length !== 5) {
        showToast('Kode Pos wajib diisi (5 digit angka)!', 'error');
        document.getElementById('sk_kodepos').focus();
        return;
    }

    const rtPad = rt.padStart(3, '0');
    const rwPad = rw.padStart(3, '0');
    document.getElementById('sk-region-summary').textContent =
        `Kelurahan ${region.kelurahan}, Kec. ${region.kecamatan}, ${region.kota}, ${region.provinsi} ${kodePos} — RT ${rtPad} / RW ${rwPad}`;

    goToSaleskitStep(2);
    geocodeRegionForMap(`${region.kelurahan}, ${region.kecamatan}, ${region.kota}, ${region.provinsi}`);
}

function goToSaleskitStep(stepNum) {
    const isStep2 = (stepNum === 2);
    const s1 = document.getElementById('saleskit-step-1');
    const s2 = document.getElementById('saleskit-step-2');
    s1.classList.toggle('hidden', isStep2);
    s2.classList.toggle('hidden', !isStep2);
    triggerSmoothEnter(isStep2 ? s2 : s1);
    document.getElementById('btn-wizard-back-top').classList.toggle('hidden', !isStep2);

    document.getElementById('w-pill-1').className = isStep2 ? 'w-step done' : 'w-step active';
    document.getElementById('w-pill-2').className = isStep2 ? 'w-step active' : 'w-step';

    document.getElementById('wizard-step-title').textContent = isStep2
        ? 'Titik Lokasi & Catatan Patokan'
        : 'Tambah Pelanggan Baru';
    document.getElementById('wizard-step-subtitle').textContent = isStep2
        ? 'Tentukan titik koordinat rumah pada peta dan tuliskan patokan alamat di Catatan'
        : 'Lengkapi identitas dan wilayah administratif pemasangan';

    if (isStep2) initOrRefreshLeafletMap();
}

function setSaleskitCoverage(inCov) {
    saleskitInCoverage = inCov;
    const banner = document.getElementById('sk-coverage-banner');
    const label = document.getElementById('sk-coverage-label');
    const btnYa = document.getElementById('cov-btn-ya');
    const btnTidak = document.getElementById('cov-btn-tidak');
    const submitLabel = document.getElementById('btn-submit-saleskit-label');

    if (inCov) {
        banner.className = 'coverage-banner in-coverage';
        label.textContent = 'Pelanggan di dalam Coverage';
        btnYa.classList.add('active');
        btnTidak.classList.remove('active');
        submitLabel.textContent = 'Kirim Pendaftaran';
    } else {
        banner.className = 'coverage-banner out-coverage';
        label.textContent = 'Area Belum Tercover (Pengajuan Perluasan)';
        btnYa.classList.remove('active');
        btnTidak.classList.add('active');
        submitLabel.textContent = 'Kirim Pengajuan Perluasan';
    }
}

function initOrRefreshLeafletMap() {
    if (typeof L === 'undefined') return;
    if (!leafletMap) {
        leafletMap = L.map('saleskit-map').setView([currentMapLat, currentMapLng], 15);
        L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', {
            maxZoom: 19,
            attribution: '&copy; OpenStreetMap'
        }).addTo(leafletMap);

        leafletMarker = L.marker([currentMapLat, currentMapLng], { draggable: true }).addTo(leafletMap);
        leafletCircle = L.circle([currentMapLat, currentMapLng], {
            color: '#059669',
            fillColor: '#10b981',
            fillOpacity: 0.14,
            radius: 150
        }).addTo(leafletMap);

        leafletMarker.on('dragend', () => {
            const pos = leafletMarker.getLatLng();
            updateMapPinCoordinates(pos.lat, pos.lng, false);
        });

        leafletMap.on('click', (e) => {
            updateMapPinCoordinates(e.latlng.lat, e.latlng.lng, false);
        });
    }
    setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 150);
}

function updateMapPinCoordinates(lat, lng, panMap = true) {
    currentMapLat = Number(lat);
    currentMapLng = Number(lng);
    const coordStr = `${currentMapLat.toFixed(6)}, ${currentMapLng.toFixed(6)}`;
    document.getElementById('sk-coord-display').textContent = coordStr;
    document.getElementById('sk-gmaps-link').href = `https://www.google.com/maps/search/?api=1&query=${currentMapLat.toFixed(6)},${currentMapLng.toFixed(6)}`;

    if (leafletMap && leafletMarker) {
        leafletMarker.setLatLng([currentMapLat, currentMapLng]);
        if (leafletCircle) leafletCircle.setLatLng([currentMapLat, currentMapLng]);
        if (panMap) leafletMap.setView([currentMapLat, currentMapLng], 17);
    }
}

async function geocodeRegionForMap(queryText) {
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(queryText)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
            updateMapPinCoordinates(parseFloat(data[0].lat), parseFloat(data[0].lon), true);
        }
    } catch (e) {}
}

async function searchLocationOnMap() {
    const q = document.getElementById('map-search-query').value.trim();
    if (!q) {
        showToast('Ketik lokasi yang ingin dicari di peta.', 'warning');
        return;
    }
    showToast('Mencari lokasi di peta...', 'info');
    try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q + ', Indonesia')}`);
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
            updateMapPinCoordinates(parseFloat(data[0].lat), parseFloat(data[0].lon), true);
            showToast('Lokasi ditemukan dan pin dipindahkan!', 'success');
        } else {
            showToast('Lokasi tidak ditemukan. Geser pin secara manual.', 'warning');
        }
    } catch (e) {
        showToast('Pencarian peta offline. Silakan geser pin atau gunakan GPS.', 'warning');
    }
}

function moveMapToCurrentGps() {
    if (!navigator.geolocation) {
        showToast('Perangkat ini tidak mendukung GPS otomatis.', 'error');
        return;
    }
    showToast('Memindahkan pin peta ke lokasi GPS Anda...', 'info');
    navigator.geolocation.getCurrentPosition(
        (pos) => {
            updateMapPinCoordinates(pos.coords.latitude, pos.coords.longitude, true);
            showToast('Pin peta berhasil dipindahkan ke lokasi Anda!', 'success');
        },
        () => {
            showToast('Gagal mengakses GPS. Pastikan izin lokasi diaktifkan.', 'warning');
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

async function submitSaleskitRegistration() {
    const catatan = document.getElementById('sk_catatan').value.trim();
    if (!catatan) {
        showToast('Catatan (Nama Jalan, No. Rumah & Patokan) wajib diisi!', 'error');
        document.getElementById('sk_catatan').focus();
        return;
    }

    const btn = document.getElementById('btn-submit-saleskit');
    btn.disabled = true;

    const nama = document.getElementById('sk_nama').value.trim();
    const telp = document.getElementById('sk_telp').value.trim();
    const nik = document.getElementById('sk_nik').value.trim();
    const email = document.getElementById('sk_email').value.trim() || '-';
    const region = getSelectedRegionValues();
    const rt = document.getElementById('sk_rt').value.trim().padStart(3, '0');
    const rw = document.getElementById('sk_rw').value.trim().padStart(3, '0');
    const kodePos = document.getElementById('sk_kodepos').value.trim();
    const coordStr = `${currentMapLat.toFixed(6)}, ${currentMapLng.toFixed(6)}`;
    const coverageLabel = saleskitInCoverage ? registrationCoverageLabels.covered : registrationCoverageLabels.uncovered;

    const fullAddressSummary = `${catatan} — Kel. ${region.kelurahan}, Kec. ${region.kecamatan}, ${region.kota}, ${region.provinsi} ${kodePos} (RT ${rt}/RW ${rw})`;

    const ticket = {
        source: 'Pelanggan',
        category: 'Pelanggan Baru',
        subCategory: coverageLabel,
        status: 'Open',
        customerName: nama,
        customerIdOrPhone: telp,
        phone: telp,
        address: fullAddressSummary,
        longLat: coordStr,
        nik: nik,
        email: email,
        covered: saleskitInCoverage ? 'Ya' : 'Tidak',
        notes: catatan,
        schedule: '',
        summary: `${coverageLabel} • Kel. ${region.kelurahan}, Kec. ${region.kecamatan}, ${region.kota} (RT ${rt}/RW ${rw}) • Patokan: ${catatan}`,
        csNote: '',
        csReply: ''
    };

    const saved = await finalizeTicketSubmission(ticket);
    btn.disabled = false;
    if (!saved) return;

    document.getElementById('sk_nama').value = '';
    document.getElementById('sk_telp').value = '';
    document.getElementById('sk_nik').value = '';
    document.getElementById('sk_email').value = '';
    document.getElementById('sk_rt').value = '';
    document.getElementById('sk_rw').value = '';
    document.getElementById('sk_kodepos').value = '';
    document.getElementById('sk_catatan').value = '';
    handleNikLiveInput(document.getElementById('sk_nik'));
    handlePhoneLiveInput(document.getElementById('sk_telp'));
    goToSaleskitStep(1);
    btn.disabled = false;
}

// =================================================================
// PORTAL PELANGGAN: COMPLAIN
// =================================================================
