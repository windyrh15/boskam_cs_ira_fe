const integrations = { waCsNumber: '' };
let allTickets = [];
let myTickets = [];
let csAccounts = [];
let currentCsUser = null;
let crmCustomers = [];
let portalConnected = false;
let refreshingTickets;
let sessionGeneration = 0;
const displayedTicketDate = new Intl.DateTimeFormat('id-ID', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta'
});

async function portalApi(path, options = {}) {
    const { method = 'GET', data, quiet = false } = options;
    try {
        const response = await fetch(path, {
            method, credentials: 'same-origin',
            headers: { 'X-Boskam-Request': '1', ...(data === undefined ? {} : { 'Content-Type': 'application/json' }) },
            body: data === undefined ? undefined : JSON.stringify(data)
        });
        if (response.status === 401 && currentCsUser && path !== '/users/login') {
            clearPortalSession();
            location.replace(location.pathname);
        }
        if (!response.ok) {
            const problem = await response.json().catch(() => ({}));
            const message = Array.isArray(problem.message) ? problem.message.join(' ') : problem.message;
            throw new Error(message || 'Permintaan gagal. Silakan coba lagi.');
        }
        return response.status === 204 ? null : await response.json();
    } catch (error) {
        if (!quiet) showToast(error instanceof TypeError ? 'Server tidak dapat dijangkau.' : error.message, 'error');
        throw error;
    }
}

async function allPages(path) {
    const items = [];
    const separator = path.includes('?') ? '&' : '?';
    let page = 1;
    let totalPages;
    do {
        const result = await portalApi(path + separator + 'page=' + page + '&limit=200', { quiet: true });
        items.push(...result.data);
        totalPages = result.meta.totalPages;
        page++;
    } while (page <= totalPages);
    return [...new Map(items.map(item => [item.id, item])).values()];
}

function displayAccount(account) {
    return { ...account, userId: account.id, id: account.username };
}

function displayCustomer(customer) {
    const { name, phone, latitude, longitude, ...other } = customer;
    return { ...other, nama: name, telp: phone ?? '', lat: latitude ?? '', lng: longitude ?? '' };
}

function customerApiInput(input) {
    const { nama, telp, lat, lng, ...other } = input;
    return { ...other, name: nama, phone: telp, latitude: lat, longitude: lng };
}

function ticketSubmitterLabel(ticket) {
    const submitter = ticket.submittedBy;
    if (!submitter) return 'Tidak tercatat';
    return submitter.name ? `${submitter.name} (${submitter.username})` : submitter.username;
}

function displayTicket(ticket) {
    return {
        ...ticket,
        createdAtIso: ticket.createdAt,
        hasRefundProof: Boolean(ticket.refundProofName),
        createdAt: displayedTicketDate.format(new Date(ticket.createdAt)),
        updatedAt: displayedTicketDate.format(new Date(ticket.updatedAt))
    };
}

function updateLists(ticket, remove = false, own = false) {
    function withTicket(list) {
        const index = list.findIndex(item => item.id === ticket.id);
        if (remove || index !== -1) return list.flatMap(item => item.id === ticket.id ? (remove ? [] : [ticket]) : [item]);
        return [ticket, ...list];
    }
    allTickets = withTicket(allTickets);
    if (own || myTickets.some(item => item.id === ticket.id)) myTickets = withTicket(myTickets);
    refreshAllViews();
}

async function refreshTicketLists({ silent = false, initial = false } = {}) {
    if (!currentCsUser) return;
    if (refreshingTickets) return refreshingTickets;
    const generation = sessionGeneration;
    refreshingTickets = (async () => {
        try {
            const [tickets, own] = await Promise.all([allPages('/tickets'), allPages('/tickets?mine=true')]);
            if (generation !== sessionGeneration) return;
            const currentIds = new Set(allTickets.map(item => item.id));
            const notification = !initial && portalConnected && tickets.some(ticket =>
                !currentIds.has(ticket.id) && Date.now() - Date.parse(ticket.createdAtIso) < 60_000);
            allTickets = tickets.map(displayTicket);
            myTickets = own.map(displayTicket);
            portalConnected = true;
            refreshAllViews();
            if (notification) playTicketSound();
        } catch (error) {
            if (generation !== sessionGeneration) return;
            const wasConnected = portalConnected;
            portalConnected = false;
            if (!silent || wasConnected) showToast('Data tiket gagal dimuat. Coba kembali.', 'error');
        } finally {
            if (generation === sessionGeneration) {
                refreshingTickets = null;
                updateConnectionBadge();
            }
        }
    })();
    return refreshingTickets;
}

async function reloadCustomers(generation = sessionGeneration) {
    try {
        const customers = await allPages('/customers');
        if (generation !== sessionGeneration) return;
        crmCustomers = customers.map(displayCustomer);
        handleComplainIdAutoLookup(document.getElementById('comp_id_telp').value);
        refreshCrmViewsAfterChange();
    } catch (error) {
        if (generation === sessionGeneration) showToast('Direktori CRM gagal dimuat. Coba kembali.', 'error');
    }
}

async function startStaffSession(account) {
    sessionGeneration += 1;
    currentCsUser = displayAccount(account);
    syncUnifiedAuthGate();
    updateCsAuthView();
    if (!canOperateCs()) switchAppMode('cs');
    const generation = sessionGeneration;
    const settings = portalApi('/settings/contact', { quiet: true }).then(value => {
        if (generation === sessionGeneration) Object.assign(integrations, value);
    }).catch(() => {
        if (generation === sessionGeneration) showToast('Pengaturan WhatsApp gagal dimuat.', 'warning');
    });
    await Promise.all([refreshTicketLists({ initial: true }), reloadCustomers(generation), settings]);
}

function clearPortalSession() {
    sessionGeneration += 1;
    refreshingTickets = null;
    currentCsUser = null;
    allTickets = [];
    myTickets = [];
    crmCustomers = [];
    csAccounts = [];
    matchedComplainCustomer = null;
    lastSubmittedTicket = null;
    pendingSubmission = null;
    integrations.waCsNumber = '';
    portalConnected = false;
    for (const form of document.querySelectorAll('#app-authenticated-shell form')) form.reset();
    handleComplainIdAutoLookup('');
    syncComplainLocationLink();
    clearRefundProof();
    closeTicketDetailModal();
    closeCrmDetailModal();
    closeCustomerStatusModal();
    resetCsAccountForm();
    document.getElementById('cs-account-delete').close();
    deletingCsAccount = null;
    if (['accounts', 'csv-db'].includes(activeCsSection)) navigateCsSection('overview');
    closeConnectionModal();
    closeExportFormatModal();
    document.getElementById('receipt-card').classList.add('hidden');
    document.getElementById('track-results-area').replaceChildren();
    document.getElementById('csm-body').replaceChildren();
    document.getElementById('modal-refund-proof-img').removeAttribute('src');
    for (const id of ['cs-tickets-list', 'crm-list-cards', 'dash-crm-result-area', 'flowchart-render-area',
        'cs-accounts-list', 'crm-db-count-badge', 'crm-detail-title', 'comp-autofill-banner']) {
        document.getElementById(id)?.replaceChildren();
    }
    syncUnifiedAuthGate();
    updateCsAuthView();
    refreshAllViews();
    updateConnectionBadge();
}
