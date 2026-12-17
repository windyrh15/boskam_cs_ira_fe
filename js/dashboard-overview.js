function renderFlowchartView() {
    const area = document.getElementById('flowchart-render-area');
    const titleEl = document.getElementById('flowchart-section-title');
    if (!area) return;

    ['tickets', 'onboarding', 'dismantle'].forEach(k => {
        document.getElementById(`fc-tab-${k}`)?.classList.toggle('active', activeFlowchartType === k);
    });

    const total = allTickets.length;
    const openCount = allTickets.filter(t => (t.status || 'Open') === 'Open').length;
    const prosesCount = allTickets.filter(t => t.status === 'Proses').length;
    const selesaiCount = allTickets.filter(t => t.status === 'Selesai').length;

    const baruAll = allTickets.filter(t => t.category === 'Pelanggan Baru');
    const baruCovered = baruAll.filter(t => t.covered === 'Ya').length;
    const baruUncovered = baruAll.filter(t => t.covered !== 'Ya').length;
    const baruDone = baruAll.filter(t => t.status === 'Selesai').length;

    const compAll = allTickets.filter(t => t.category === 'Complain' && !getDedicatedTicketSection(t));
    const compDis = allTickets.filter(t => getDedicatedTicketSection(t) === 'dismantle').length;
    const compDone = compAll.filter(t => t.status === 'Selesai').length;

    if (activeFlowchartType === 'onboarding') {
        titleEl.textContent = 'Flowchart Alur Pendaftaran Pelanggan Baru';
        area.innerHTML = `
            <div class="flowchart-track">
                <button type="button" class="flow-node" data-click="navigate-cs-section-tickets-all-pelanggan-baru">
                    <div class="flow-node-step">Tahap 1 • Form</div>
                    <div class="flow-node-title">Input Data &amp; Peta</div>
                    <div class="flow-node-count" style="color:#0f172a;">${baruAll.length}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#a7f3d0; background:#ecfdf5;" data-click="navigate-cs-section-tickets-all-pelanggan-baru">
                    <div class="flow-node-step" style="color:#065f46;">Tahap 2 • Cek Area</div>
                    <div class="flow-node-title">Dalam Coverage</div>
                    <div class="flow-node-count" style="color:#059669;">${baruCovered}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#fde68a; background:#fffbeb;" data-click="navigate-cs-section-tickets-all-pelanggan-baru">
                    <div class="flow-node-step" style="color:#92400e;">Tahap 3 • Perluasan</div>
                    <div class="flow-node-title">Belum Tercover</div>
                    <div class="flow-node-count" style="color:#d97706;">${baruUncovered}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#bae6fd; background:#f0f9ff;" data-click="navigate-cs-section-tickets-selesai-pelanggan-baru">
                    <div class="flow-node-step" style="color:#0369a1;">Tahap 4 • Aktif</div>
                    <div class="flow-node-title">Terpasang / Selesai</div>
                    <div class="flow-node-count" style="color:#0284c7;">${baruDone}</div>
                </button>
            </div>
        `;
    } else if (activeFlowchartType === 'dismantle') {
        titleEl.textContent = 'Flowchart Alur Complain & Dismantle Modem';
        area.innerHTML = `
            <div class="flowchart-track">
                <button type="button" class="flow-node" data-click="navigate-cs-section-tickets-all-complain">
                    <div class="flow-node-step">Tahap 1 • Laporan</div>
                    <div class="flow-node-title">ID Pelanggan + CSV</div>
                    <div class="flow-node-count" style="color:#0f172a;">${compAll.length}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#bae6fd; background:#f0f9ff;" data-click="navigate-cs-section-tickets-all-complain">
                    <div class="flow-node-step" style="color:#0369a1;">Tahap 2 • Gangguan</div>
                    <div class="flow-node-title">Jaringan / CPE / Pindah</div>
                    <div class="flow-node-count" style="color:#0284c7;">${compAll.length}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#fecaca; background:#fef2f2;" data-click="navigate-cs-section-dismantle">
                    <div class="flow-node-step" style="color:#991b1b;">Tahap 3 • Pencopotan</div>
                    <div class="flow-node-title">Dismantle Modem</div>
                    <div class="flow-node-count" style="color:#dc2626;">${compDis}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#a7f3d0; background:#ecfdf5;" data-click="navigate-cs-section-tickets-selesai-complain">
                    <div class="flow-node-step" style="color:#065f46;">Tahap 4 • Tuntas</div>
                    <div class="flow-node-title">Selesai Ditangani</div>
                    <div class="flow-node-count" style="color:#059669;">${compDone}</div>
                </button>
            </div>
        `;
    } else {
        titleEl.textContent = 'Flowchart Alur Penanganan Tiket CS';
        area.innerHTML = `
            <div class="flowchart-track">
                <button type="button" class="flow-node" data-click="navigate-cs-section-tickets-all-all">
                    <div class="flow-node-step">Tahap 1 • Masuk</div>
                    <div class="flow-node-title">Pengajuan Pelanggan</div>
                    <div class="flow-node-count" style="color:#0f172a;">${total}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#bae6fd; background:#f0f9ff;" data-click="navigate-cs-section-tickets-open-all">
                    <div class="flow-node-step" style="color:#0369a1;">Tahap 2 • Antrean</div>
                    <div class="flow-node-title">Open (Menunggu CS)</div>
                    <div class="flow-node-count" style="color:#0284c7;">${openCount}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#fde68a; background:#fffbeb;" data-click="navigate-cs-section-tickets-proses-all">
                    <div class="flow-node-step" style="color:#92400e;">Tahap 3 • Teknisi</div>
                    <div class="flow-node-title">Proses Penanganan</div>
                    <div class="flow-node-count" style="color:#d97706;">${prosesCount}</div>
                </button>
                <div class="flow-arrow">→</div>
                <button type="button" class="flow-node" style="border-color:#a7f3d0; background:#ecfdf5;" data-click="navigate-cs-section-tickets-selesai-all">
                    <div class="flow-node-step" style="color:#065f46;">Tahap 4 • Selesai</div>
                    <div class="flow-node-title">Tiket Selesai</div>
                    <div class="flow-node-count" style="color:#059669;">${selesaiCount}</div>
                </button>
            </div>
        `;
    }
}

function renderCsDashboard() {
    const total = allTickets.length;
    const openCount = allTickets.filter(t => (t.status || 'Open') === 'Open').length;
    const prosesCount = allTickets.filter(t => t.status === 'Proses').length;
    const selesaiCount = allTickets.filter(t => t.status === 'Selesai').length;
    const dismantleCount = allTickets.filter(t => t.subCategory === 'Dismantle').length;

    const crmTotal = crmCustomers.length;
    const crmAktif = crmCustomers.filter(c => String(c.status).toUpperCase() === 'AKTIF').length;
    const crmIsolir = crmCustomers.filter(c => String(c.status).toUpperCase() === 'ISOLIR').length;
    const crmLain = Math.max(0, crmTotal - crmAktif - crmIsolir);


    document.getElementById('ov-kpi-total').textContent = total;
    document.getElementById('ov-kpi-open').textContent = openCount;
    document.getElementById('ov-kpi-proses').textContent = prosesCount;
    document.getElementById('ov-kpi-selesai').textContent = selesaiCount;
    document.getElementById('ov-kpi-dismantle').textContent = dismantleCount;
    document.getElementById('ov-crm-total').textContent = crmTotal.toLocaleString('id-ID');
    document.getElementById('ov-crm-aktif').textContent = crmAktif.toLocaleString('id-ID');
    document.getElementById('ov-crm-isolir').textContent = crmIsolir.toLocaleString('id-ID');

    if (activeCsSection === 'flowchart') renderFlowchartView();

    // Overview Status Tables
    const tBody = document.getElementById('ov-table-ticket-status');
    if (tBody) {
        tBody.innerHTML = `
            <tr><td><span class="badge badge-blue">Open</span></td><td style="text-align:right;">${openCount}</td></tr>
            <tr><td><span class="badge badge-amber">Proses Penanganan</span></td><td style="text-align:right;">${prosesCount}</td></tr>
            <tr><td><span class="badge badge-emerald">Selesai</span></td><td style="text-align:right;">${selesaiCount}</td></tr>
        `;
    }
    const cBody = document.getElementById('ov-table-crm-status');
    if (cBody) {
        cBody.innerHTML = `
            <tr><td><span class="badge badge-emerald">Aktif</span></td><td style="text-align:right;">${crmAktif.toLocaleString('id-ID')}</td></tr>
            <tr><td><span class="badge badge-amber">Isolir</span></td><td style="text-align:right;">${crmIsolir.toLocaleString('id-ID')}</td></tr>
            <tr><td><span class="badge badge-slate">Lainnya / Non-Aktif</span></td><td style="text-align:right;">${crmLain.toLocaleString('id-ID')}</td></tr>
        `;
    }


    syncCsFilterUI();
    renderCsTicketsList();
    if (activeCsSection === 'overview') renderCsOverviewCharts();
    if (activeCsSection === 'crm-list') renderCrmDirectoryList();
}

function renderCsOverviewCharts() {
    if (typeof Chart === 'undefined') return;

    // 1. Line Chart: Tren Tiket (by date label or fallback)
    const ctxTrend = document.getElementById('chart-tickets-trend');
    if (ctxTrend) {
        const dateMap = {};
        allTickets.forEach(t => {
            const day = String(t.createdAt || '').split(',')[0] || 'Hari Ini';
            if (!dateMap[day]) dateMap[day] = { masuk: 0, selesai: 0 };
            dateMap[day].masuk++;
            if (t.status === 'Selesai') dateMap[day].selesai++;
        });
        const labels = Object.keys(dateMap).reverse();
        const finalLabels = labels.length ? labels : ['Hari Ini'];
        const masukData = labels.length ? finalLabels.map(l => dateMap[l].masuk) : [0];
        const selesaiData = labels.length ? finalLabels.map(l => dateMap[l].selesai) : [0];

        if (trendChartInstance) trendChartInstance.destroy();
        trendChartInstance = new Chart(ctxTrend, {
            type: 'line',
            data: {
                labels: finalLabels,
                datasets: [
                    { label: 'Tiket Masuk', data: masukData, borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,0.12)', tension: 0.35, fill: true, borderWidth: 2.5 },
                    { label: 'Selesai', data: selesaiData, borderColor: '#059669', backgroundColor: 'rgba(5,150,105,0.08)', tension: 0.35, fill: true, borderWidth: 2.5 }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { position: 'bottom' } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }

    // 2. Bar Chart: Distribusi Tiket per Layanan
    const ctxCat = document.getElementById('chart-tickets-category');
    if (ctxCat) {
        const counts = [
            allTickets.filter(t => t.category === 'Pelanggan Baru').length,
            allTickets.filter(t => t.subCategory === 'Jaringan').length,
            allTickets.filter(t => t.subCategory === 'CPE Rusak').length,
            allTickets.filter(t => t.subCategory === 'Pindah Lokasi Baru').length,
            allTickets.filter(t => t.subCategory === 'Dismantle').length,
            allTickets.filter(t => t.subCategory === 'Refund').length
        ];
        if (categoryChartInstance) categoryChartInstance.destroy();
        categoryChartInstance = new Chart(ctxCat, {
            type: 'bar',
            data: {
                labels: ['Baru', 'Jaringan', 'CPE Rusak', 'Pindah', 'Dismantle', 'Refund'],
                datasets: [{
                    label: 'Jumlah Tiket',
                    data: counts,
                    backgroundColor: ['#4f46e5', '#0284c7', '#d97706', '#0ea5e9', '#dc2626', '#059669'],
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }

    // 3. Bar Chart: Total Customer Per Cluster (Hanya Kab Bogor 1, Kab Bogor 2, Kota Bogor)
    const ctxReg = document.getElementById('chart-crm-region');
    if (ctxReg) {
        let kb1 = 0, kb2 = 0, ktb = 0;
        crmCustomers.forEach(c => {
            const cl = String(c.cluster || '').toUpperCase().replace(/\s+/g, ' ');
            const kt = String(c.kota || '').toUpperCase().replace(/\s+/g, ' ');
            if (cl.includes('KAB BOGOR 1') || cl.includes('KAB. BOGOR 1')) kb1++;
            else if (cl.includes('KAB BOGOR 2') || cl.includes('KAB. BOGOR 2')) kb2++;
            else if (cl.includes('KOTA BOGOR') || (!cl && kt.includes('KOTA BOGOR'))) ktb++;
        });
        const regLabels = ['KAB BOGOR 1', 'KAB BOGOR 2', 'KOTA BOGOR'];
        const regVals = [kb1, kb2, ktb];

        if (regionChartInstance) regionChartInstance.destroy();
        regionChartInstance = new Chart(ctxReg, {
            type: 'bar',
            data: {
                labels: regLabels,
                datasets: [{
                    label: 'Total Pelanggan',
                    data: regVals,
                    backgroundColor: '#c084fc',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
            }
        });
    }
}
