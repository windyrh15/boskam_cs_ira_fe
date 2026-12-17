const EMSIFA_BASE = 'https://www.emsifa.com/api-wilayah-indonesia/api';

// Built-in fallback wilayah Indonesia
const FALLBACK_WILAYAH = {
    provinces: [
        { id: '32', name: 'JAWA BARAT' },
        { id: '31', name: 'DKI JAKARTA' },
        { id: '36', name: 'BANTEN' },
        { id: '33', name: 'JAWA TENGAH' },
        { id: '35', name: 'JAWA TIMUR' },
        { id: '34', name: 'DI YOGYAKARTA' },
        { id: '51', name: 'BALI' }
    ],
    regencies: {
        '32': [
            { id: '3271', name: 'KOTA BOGOR' },
            { id: '3201', name: 'KABUPATEN BOGOR' },
            { id: '3276', name: 'KOTA DEPOK' },
            { id: '3275', name: 'KOTA BEKASI' },
            { id: '3216', name: 'KABUPATEN BEKASI' },
            { id: '3273', name: 'KOTA BANDUNG' }
        ],
        '31': [
            { id: '3174', name: 'KOTA JAKARTA SELATAN' },
            { id: '3175', name: 'KOTA JAKARTA TIMUR' },
            { id: '3173', name: 'KOTA JAKARTA BARAT' },
            { id: '3171', name: 'KOTA JAKARTA PUSAT' },
            { id: '3172', name: 'KOTA JAKARTA UTARA' }
        ],
        '36': [
            { id: '3674', name: 'KOTA TANGERANG SELATAN' },
            { id: '3671', name: 'KOTA TANGERANG' },
            { id: '3603', name: 'KABUPATEN TANGERANG' }
        ]
    },
    districts: {
        '3271': [
            { id: '3271060', name: 'TANAH SAREAL' },
            { id: '3271040', name: 'BOGOR BARAT' },
            { id: '3271030', name: 'BOGOR TENGAH' },
            { id: '3271050', name: 'BOGOR UTARA' },
            { id: '3271010', name: 'BOGOR SELATAN' },
            { id: '3271020', name: 'BOGOR TIMUR' }
        ],
        '3201': [
            { id: '3201210', name: 'CIBINONG' },
            { id: '3201220', name: 'BOJONG GEDE' },
            { id: '3201230', name: 'TAJUR HALANG' },
            { id: '3201240', name: 'KEMANG' },
            { id: '3201250', name: 'PARUNG' },
            { id: '3201190', name: 'SUKARAJA' }
        ]
    },
    villages: {
        '3271060': [
            { id: '3271060001', name: 'KENCANA' },
            { id: '3271060002', name: 'MEKARWANGI' },
            { id: '3271060003', name: 'KAYUMANIS' },
            { id: '3271060004', name: 'SUKADAMAI' },
            { id: '3271060005', name: 'SUKARESMI' },
            { id: '3271060006', name: 'KEBONPEDES' },
            { id: '3271060007', name: 'TANAH SAREAL' },
            { id: '3271060008', name: 'KEDUNGBADAK' },
            { id: '3271060009', name: 'KEDUNGWARINGIN' },
            { id: '3271060010', name: 'KEDUNGJAYA' },
            { id: '3271060011', name: 'CIBADAK' }
        ]
    }
};

let currentCsStatusFilter = 'ALL';
let currentCsCategoryFilter = 'ALL';
let activeModalTicketId = null;
let activeTicketVersion = null;

let selectedComplainCat = 'Jaringan';
let matchedComplainCustomer = null;

let selectedTimeSlots = {
    cpe: 'Pagi (09.00 - 12.00)',
    pindah: 'Pagi (09.00 - 12.00)',
    dismantle: 'Pagi (09.00 - 12.00)'
};
let lastSubmittedTicket = null;

// Saleskit Wizard & Leaflet State
let manualRegionMode = false;
let saleskitInCoverage = true;
let currentMapLat = -6.551800;
let currentMapLng = 106.774500;
let leafletMap = null;
let leafletMarker = null;
let leafletCircle = null;

// =================================================================
// INITIALIZATION
// =================================================================
window.addEventListener('DOMContentLoaded', async () => {
    setDefaultDates();
    selectComplainCategory('Jaringan');
    updateConnectionBadge();
    initDarkThemeState();
    syncNotifSoundUI();
    initProvincesDropdown();
    try {
        const account = await portalApi('/users/session', { quiet: true });
        await startStaffSession(account);
    } catch (error) {
        const connectionError = error instanceof TypeError;
        if (connectionError) showToast('Server tidak dapat dijangkau.', 'error');
    }
});
setInterval(() => {
    if (currentCsUser && !document.hidden) void refreshTicketLists({ silent: true });
}, 30_000);
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && currentCsUser) void refreshTicketLists({ silent: true });
});

function refreshAllViews() {
    document.getElementById('global-ticket-badge').textContent = allTickets.length;
    updateCrmDatabaseUI();
    renderMyHistory();
    const currentQuery = document.getElementById('track-search-input').value.trim();
    if (currentQuery || currentStatusComplainFilter !== 'ALL') renderSearchResults(currentQuery);
    if (currentCsUser) {
        renderCsDashboard();
    }
}

function updateConnectionBadge() {
    document.getElementById('conn-indicator-text').textContent = portalConnected
        ? 'Terhubung: Dashboard CS' : 'Dashboard CS belum tersinkron';
}

function setDefaultDates() {
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', dateStyle: 'short' }).format(new Date());
    const dCpe = document.getElementById('comp_jadwal_cpe_date');
    const dPin = document.getElementById('comp_jadwal_pindah_date');
    if (dCpe) dCpe.value = today;
    if (dPin) dPin.value = today;
}

// =================================================================
// GLOBAL APP MODE SWITCHER (PORTAL PELANGGAN VS DASHBOARD CS)
// =================================================================
function syncHeaderModeButtons() {
    const csVisible = !document.getElementById('view-customer') || document.getElementById('view-customer').classList.contains('hidden');
    const onComplain = !document.getElementById('panel-complain').classList.contains('hidden');
    document.getElementById('mode-btn-customer').classList.toggle('active', !csVisible && !onComplain);
    document.getElementById('mode-btn-complain').classList.toggle('active', !csVisible && onComplain);
    document.getElementById('mode-btn-cs').classList.toggle('active', csVisible);
}

function switchAppMode(mode) {
    const isCustomer = mode === 'customer' && (!currentCsUser || canOperateCs());

    const viewCust = document.getElementById('view-customer');
    const viewCs = document.getElementById('view-cs');
    viewCust.classList.toggle('hidden', !isCustomer);
    viewCs.classList.toggle('hidden', isCustomer);
    triggerSmoothEnter(isCustomer ? viewCust : viewCs);
    document.body.classList.toggle('mode-customer-bg', isCustomer);
    syncHeaderModeButtons();

    if (isCustomer) {
        closeCrmSidebar();
        if (!document.getElementById('saleskit-step-2').classList.contains('hidden')) {
            setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 150);
        }
    } else {
        updateCsAuthView();
    }
}

// =================================================================
// PORTAL PELANGGAN: TABS & SALESKIT 2-STEP WIZARD
// =================================================================
