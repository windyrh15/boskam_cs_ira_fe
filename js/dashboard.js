function setCsStatusFilter(statusVal) {
    currentCsStatusFilter = statusVal;
    syncCsFilterUI();
    renderCsTicketsList();
}

function setCsCategoryFilter(catVal) {
    if (dedicatedTicketTypes.has(activeCsSection)) return;
    currentCsCategoryFilter = catVal;
    syncCsFilterUI();
    renderCsTicketsList();
}

function resetCsFilters() {
    currentCsStatusFilter = 'ALL';
    currentCsCategoryFilter = 'ALL';
    const searchEl = document.getElementById('cs-search-input');
    if (searchEl) searchEl.value = '';
    syncCsFilterUI();
    renderCsTicketsList();
}

function syncCsFilterUI() {
    // Sync 4 KPI cards
    const kpiMap = {
        'ALL': 'active-all',
        'Open': 'active-open',
        'Proses': 'active-proses',
        'Selesai': 'active-selesai'
    };
    Object.keys(kpiMap).forEach(key => {
        const card = document.getElementById(`kpi-card-${key}`);
        if (!card) return;
        card.classList.remove('active-all', 'active-open', 'active-proses', 'active-selesai');
        if (currentCsStatusFilter === key) card.classList.add(kpiMap[key]);
    });

    // Sync Status Pills
    const pillMap = {
        'ALL': 'active',
        'Open': 'active-open',
        'Proses': 'active-proses',
        'Selesai': 'active-selesai'
    };
    Object.keys(pillMap).forEach(key => {
        const pill = document.getElementById(`sf-${key}`);
        if (!pill) return;
        pill.classList.remove('active', 'active-open', 'active-proses', 'active-selesai');
        if (currentCsStatusFilter === key) pill.classList.add(pillMap[key]);
    });

    // Sync Category Pills
    ['ALL', 'Pelanggan Baru', 'Complain'].forEach(cat => {
        const pill = document.getElementById(`cf-${cat}`);
        if (pill) pill.classList.toggle('active', currentCsCategoryFilter === cat);
    });
}

const dedicatedTicketTypes = new Map([
    ['dismantle', 'Dismantle'],
    ['refund', 'Refund']
]);

function getDedicatedTicketSection(ticket) {
    if (ticket.category === 'Complain') {
        for (const [section, subCategory] of dedicatedTicketTypes) {
            if (ticket.subCategory === subCategory) return section;
        }
    }
    return null;
}

let activeCsSection = 'overview';
let activeCrmListStatus = 'AKTIF';
let activeFlowchartType = 'tickets';
let trendChartInstance = null;
let categoryChartInstance = null;
let regionChartInstance = null;

function openCsNavSidebar() {
    const nav = document.getElementById('cs-nav-sidebar');
    const bd = document.getElementById('cs-nav-backdrop');
    if (nav) nav.classList.add('open');
    if (bd) bd.classList.add('open');
}

function closeCsNavSidebar() {
    const nav = document.getElementById('cs-nav-sidebar');
    const bd = document.getElementById('cs-nav-backdrop');
    if (nav) nav.classList.remove('open');
    if (bd) bd.classList.remove('open');
}

function toggleNavSubmenu(id, btnEl) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.toggle('hidden');
}

function navigateCsSection(sectionName, statusFilter, catFilter) {
    if (['accounts', 'csv-db'].includes(sectionName) && !isCurrentUserAdmin()) return;
    activeCsSection = sectionName;
    closeCsNavSidebar();

    const secOverview = document.getElementById('cs-section-overview');
    const secTickets = document.getElementById('cs-section-tickets');
    const secCrm = document.getElementById('cs-section-crm-list');
    const secFlow = document.getElementById('cs-section-flowchart');
    const secCsv = document.getElementById('cs-section-csv-db');
    const secAccounts = document.getElementById('cs-section-accounts');
    secAccounts.classList.toggle('hidden', sectionName !== 'accounts');
    const secStatus = document.getElementById('cs-section-status');

    secOverview.classList.toggle('hidden', sectionName !== 'overview');
    const subCategory = dedicatedTicketTypes.get(sectionName);
    const isTicketList = sectionName === 'tickets' || Boolean(subCategory);
    secTickets.classList.toggle('hidden', !isTicketList);
    const ticketHeading = document.getElementById('cs-special-ticket-heading');
    ticketHeading.textContent = subCategory ? `Daftar Tiket ${subCategory}` : '';
    ticketHeading.classList.toggle('hidden', !subCategory);
    document.getElementById('category-filter-pills').classList.toggle('hidden', Boolean(subCategory));
    secCrm.classList.toggle('hidden', sectionName !== 'crm-list');
    secFlow.classList.toggle('hidden', sectionName !== 'flowchart');
    secCsv.classList.toggle('hidden', sectionName !== 'csv-db');
    secStatus.classList.toggle('hidden', sectionName !== 'status');

    const targetEl = sectionName === 'accounts' ? secAccounts
        : sectionName === 'overview' ? secOverview
        : (isTicketList ? secTickets
        : (sectionName === 'crm-list' ? secCrm
        : (sectionName === 'flowchart' ? secFlow
        : (sectionName === 'csv-db' ? secCsv : secStatus))));
    triggerSmoothEnter(targetEl);

    // Update sidebar active highlight
    document.querySelectorAll('.cs-nav-item, .cs-nav-subitem').forEach(el => el.classList.remove('active'));
    if (sectionName === 'accounts') {
        document.getElementById('nav-item-accounts').classList.add('active');
    } else if (sectionName === 'overview') {
        document.getElementById('nav-item-overview')?.classList.add('active');
        renderCsOverviewCharts();
    } else if (isTicketList) {
        if (subCategory) {
            document.getElementById(`nav-item-${sectionName}`)?.classList.add('active');
        } else if (catFilter === 'Pelanggan Baru') {
            document.getElementById('nav-sub-baru')?.classList.add('active');
        } else {
            document.getElementById('nav-item-tickets')?.classList.add('active');
        }
        if (statusFilter !== undefined) currentCsStatusFilter = statusFilter;
        if (catFilter !== undefined) currentCsCategoryFilter = catFilter;
        const sInput = document.getElementById('cs-search-input');
        if (sInput) sInput.value = '';
        syncCsFilterUI();
        renderCsTicketsList();
    } else if (sectionName === 'crm-list') {
        activeCrmListStatus = statusFilter || 'AKTIF';
        if (activeCrmListStatus === 'AKTIF') document.getElementById('nav-sub-aktif')?.classList.add('active');
        else document.getElementById('nav-sub-isolir')?.classList.add('active');
        renderCrmDirectoryList();
    } else if (sectionName === 'flowchart') {
        activeFlowchartType = statusFilter || 'tickets';
        document.getElementById('nav-item-flowchart')?.classList.add('active');
        if (activeFlowchartType === 'tickets') document.getElementById('nav-sub-flow-tickets')?.classList.add('active');
        else if (activeFlowchartType === 'onboarding') document.getElementById('nav-sub-flow-baru')?.classList.add('active');
        else document.getElementById('nav-sub-flow-dismantle')?.classList.add('active');
        renderFlowchartView();
    } else if (sectionName === 'csv-db') {
        document.getElementById('nav-item-csv')?.classList.add('active');
        handleDashboardCrmSearch();
    } else if (sectionName === 'status') {
        document.getElementById('nav-item-status')?.classList.add('active');
        refreshTicketLists().then(() => renderMyHistory());
    }
}
