function isCurrentUserAdmin() {
    return !!(currentCsUser && currentCsUser.role === 'admin');
}

function canOperateCs() {
    return isCurrentUserAdmin() || currentCsUser?.role === 'cs';
}

function staffRoleLabel(role) {
    if (role === 'admin') return 'Admin';
    if (role === 'cs') return 'CS';
    return 'Viewer';
}

function handleCsLogin(event) {
    return loginFromForm(event, 'login_cs_id', 'login_cs_pass');
}

function syncUnifiedAuthGate() {
    const authed = !!currentCsUser;
    const gate = document.getElementById('unified-login-screen');
    const shell = document.getElementById('app-authenticated-shell');
    if (gate) gate.classList.toggle('hidden', authed);
    if (shell) shell.classList.toggle('hidden', !authed);
    document.body.classList.toggle('mode-customer-bg', authed && !document.getElementById('view-customer').classList.contains('hidden'));
}

function handleUnifiedLogin(event) {
    return loginFromForm(event, 'unified_login_id', 'unified_login_pass');
}

async function loginFromForm(event, idField, passwordField) {
    event.preventDefault();
    const form = event.target;
    const button = form.querySelector('button[type="submit"]');
    const password = document.getElementById(passwordField);
    button.disabled = true;
    try {
        const { user: account } = await portalApi('/users/login', { method: 'POST', data: {
            username: document.getElementById(idField).value, password: password.value
        }});
        form.reset();
        const starting = startStaffSession(account);
        if (idField === 'unified_login_id') switchAppMode('customer');
        await starting;
        showToast('Login berhasil: ' + account.name, 'success');
    } catch {
        password.value = '';
    } finally {
        button.disabled = false;
    }
}

async function handleCsLogout() {
    try {
        await portalApi('/users/logout', { method: 'POST' });
        clearPortalSession();
        location.replace(location.pathname);
    } catch {}
}

function updateCsAuthView() {
    const loggedIn = !!currentCsUser;
    document.getElementById('cs-login-screen').classList.toggle('hidden', loggedIn);
    document.getElementById('cs-workspace-screen').classList.toggle('hidden', !loggedIn);
    if (!loggedIn) closeCrmSidebar();

    if (!loggedIn) return;

    const isAdmin = isCurrentUserAdmin();
    document.getElementById('cs-session-name').textContent = currentCsUser.name;
    document.getElementById('cs-session-id').textContent = currentCsUser.id;

    const roleBadge = document.getElementById('cs-session-role-badge');
    roleBadge.textContent = staffRoleLabel(currentCsUser.role);
    roleBadge.className = 'badge ' + (isAdmin ? 'badge-indigo' : canOperateCs() ? 'badge-blue' : 'badge-amber');

    document.querySelectorAll('[data-admin-only]').forEach(element => element.classList.toggle('hidden', !isAdmin));
    document.querySelectorAll('[data-cs-operator-only]').forEach(element => element.classList.toggle('hidden', !canOperateCs()));
    if (!isAdmin && ['accounts', 'csv-db'].includes(activeCsSection)) navigateCsSection('overview');
    document.getElementById('cs-readonly-banner').classList.toggle('hidden', canOperateCs());
    document.getElementById('ro-id-label').textContent = currentCsUser.id;
    const pUser = document.getElementById('profile-menu-user');
    if (pUser) pUser.textContent = `${currentCsUser.id} • ${currentCsUser.name}`;

    renderCsDashboard();
}
