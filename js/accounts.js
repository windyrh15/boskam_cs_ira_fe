let editingCsAccount = null;
let deletingCsAccount = null;

function cancelCsAccountDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog.hasAttribute('aria-busy')) dialog.close();
}

for (const id of ['cs-account-editor', 'cs-account-delete']) {
    document.getElementById(id).addEventListener('cancel', event => {
        if (event.currentTarget.hasAttribute('aria-busy')) event.preventDefault();
    });
}

async function openAdminAccounts() {
    if (!isCurrentUserAdmin()) return;
    navigateCsSection('accounts');
    resetCsAccountForm();
    await reloadCsAccounts();
}

async function reloadCsAccounts() {
    const generation = sessionGeneration;
    const status = document.getElementById('cs-accounts-status');
    status.textContent = 'Memuat akun…';
    try {
        const accounts = await portalApi('/users');
        if (generation !== sessionGeneration) return;
        csAccounts = accounts.map(displayAccount);
        renderCsAccountsList();
        status.textContent = csAccounts.length ? '' : 'Belum ada akun petugas.';
    } catch {
        if (generation === sessionGeneration) status.textContent = 'Daftar gagal dimuat. Buka kembali Kelola Akun untuk mencoba lagi.';
    }
}

function renderCsAccountsList() {
    document.getElementById('cs-accounts-list').innerHTML = csAccounts.map((account, index) => {
        const id = Number(account.userId);
        const ownAccount = id === currentCsUser?.userId;
        return `
            <article class="ticket-id-card" style="--card-index:${Math.min(index, 10)}">
                <div class="idcard-header ${account.role === 'admin' ? 'cat-new' : 'cat-complain'}">
                    <div class="idcard-lanyard-slot"></div>
                    <div class="idcard-header-top">
                        <div class="idcard-chip-group">
                            <div class="idcard-chip" aria-hidden="true"></div>
                            <div style="min-width:0; overflow-wrap:anywhere;">
                                <div class="idcard-micro-title">Kartu Petugas CS</div>
                                <div class="idcard-number">${escapeHtml(account.id)}</div>
                            </div>
                        </div>
                        <span class="idcard-status-pill">
                            <span class="idcard-status-dot ${account.role === 'admin' ? 'dot-selesai' : 'dot-proses'}"></span>
                            <span>${staffRoleLabel(account.role)}</span>
                        </span>
                    </div>
                </div>
                <div class="idcard-body">
                    <div class="idcard-identity">
                        <div class="idcard-photo" aria-hidden="true">${escapeHtml(getCustomerInitials(account.name))}</div>
                        <div class="idcard-identity-info">
                            <div class="idcard-field-label">Nama Petugas</div>
                            <div class="idcard-holder-name">${escapeHtml(account.name)}</div>
                            ${ownAccount ? '<span class="idcard-phone-pill">Akun Anda</span>' : ''}
                        </div>
                    </div>
                    <div class="idcard-meta-box" style="overflow-wrap:anywhere;">
                        <div class="idcard-meta-row">
                            <div><div class="idcard-field-label">Nomor HP</div><div class="idcard-meta-val-sm">${escapeHtml(account.phone || '—')}</div></div>
                            <div><div class="idcard-field-label">Email</div><div class="idcard-meta-val-sm">${escapeHtml(account.email || '—')}</div></div>
                        </div>
                    </div>
                </div>
                <div class="idcard-footer">
                    <div class="idcard-actions" style="width:100%; flex-wrap:wrap;">
                        <button type="button" class="btn btn-primary btn-sm" data-click="edit-cs-account" data-record-id="${id}">Edit</button>
                        ${ownAccount ? '' : `<button type="button" class="btn btn-outline btn-sm" data-click="delete-cs-account" data-record-id="${id}">Hapus</button>`}
                    </div>
                </div>
            </article>`;
    }).join('');
}

function resetCsAccountForm() {
    const form = document.getElementById('cs-account-form');
    form.reset();
    document.getElementById('cs-account-editor').close();
    document.getElementById('cs-account-edit-error').textContent = '';
    document.getElementById('new_acc_role').disabled = false;
    editingCsAccount = null;
}

function openCsAccountForm(id) {
    if (!isCurrentUserAdmin()) return;
    resetCsAccountForm();
    editingCsAccount = csAccounts.find(account => account.userId === id) ?? null;
    const account = editingCsAccount;
    document.getElementById('cs-account-form-title').textContent = account ? 'Edit Akun Petugas' : 'Tambah Akun Petugas';
    const username = document.getElementById('new_acc_id');
    username.value = account?.id ?? '';
    document.getElementById('new_acc_name').value = account?.name ?? '';
    document.getElementById('new_acc_phone').value = account?.phone ?? '';
    document.getElementById('new_acc_email').value = account?.email ?? '';
    const role = document.getElementById('new_acc_role');
    role.value = account?.role ?? 'viewer';
    role.disabled = Boolean(account && account.userId === currentCsUser.userId);
    document.getElementById('new_acc_pass').required = !account;
    document.getElementById('cs-password-help').textContent = account ? 'Kosongkan untuk mempertahankan kata sandi saat ini.' : 'Minimal 8 karakter.';
    document.getElementById('cs-account-editor').showModal();
    username.focus();
}

async function saveCsAccount(event) {
    event.preventDefault();
    if (!isCurrentUserAdmin()) return;
    const account = editingCsAccount;
    const password = document.getElementById('new_acc_pass').value;
    const data = {
        username: document.getElementById('new_acc_id').value.trim(),
        name: document.getElementById('new_acc_name').value.trim(),
        phone: document.getElementById('new_acc_phone').value.trim() || null,
        email: document.getElementById('new_acc_email').value.trim() || null,
    };
    const role = document.getElementById('new_acc_role').value;
    if (!account || account.role !== role) data.role = role;
    if (password) data.password = password;
    const dialog = document.getElementById('cs-account-editor');
    const errorField = document.getElementById('cs-account-edit-error');
    if (dialog.hasAttribute('aria-busy')) return;
    errorField.textContent = '';
    dialog.setAttribute('aria-busy', 'true');
    const button = event.target.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
        const saved = await portalApi(account ? '/users/' + account.userId : '/users', {
            method: account ? 'PATCH' : 'POST', data, quiet: true,
        });
        if (!currentCsUser) return;
        if (saved.id === currentCsUser.userId && password) {
            await portalApi('/users/logout', { method: 'POST', quiet: true }).catch(() => {});
            clearPortalSession();
            showToast('Kata sandi diperbarui. Silakan login kembali.', 'success');
            return;
        }
        if (saved.id === currentCsUser.userId) {
            currentCsUser = displayAccount(saved);
            updateCsAuthView();
        }
        if (editingCsAccount === account) resetCsAccountForm();
        await reloadCsAccounts();
        showToast('Akun petugas berhasil disimpan.', 'success');
    } catch (error) {
        errorField.textContent = error instanceof TypeError ? 'Server tidak dapat dijangkau.' : error.message;
    } finally {
        dialog.removeAttribute('aria-busy');
        button.disabled = false;
    }
}

function openDeleteCsAccount(id) {
    if (!isCurrentUserAdmin() || id === currentCsUser.userId) return;
    const account = csAccounts.find(item => item.userId === id);
    if (!account) return;
    deletingCsAccount = account;
    document.getElementById('cs-account-delete-identity').textContent = `${account.name} (${account.id})`;
    document.getElementById('cs-account-delete-error').textContent = '';
    document.getElementById('cs-account-delete').showModal();
}

async function deleteCsAccount() {
    const dialog = document.getElementById('cs-account-delete');
    const account = deletingCsAccount;
    if (!isCurrentUserAdmin() || !dialog.open || !account ||
        account.userId === currentCsUser.userId || dialog.hasAttribute('aria-busy')) return;
    const errorField = document.getElementById('cs-account-delete-error');
    const button = document.getElementById('cs-account-delete-confirm');
    errorField.textContent = '';
    dialog.setAttribute('aria-busy', 'true');
    button.disabled = true;
    try {
        await portalApi('/users/' + account.userId, { method: 'DELETE', quiet: true });
        dialog.close();
        deletingCsAccount = null;
        await reloadCsAccounts();
        showToast('Akun petugas berhasil dihapus.', 'success');
    } catch (error) {
        errorField.textContent = error instanceof TypeError ? 'Server tidak dapat dijangkau.' : error.message;
    } finally {
        dialog.removeAttribute('aria-busy');
        button.disabled = false;
    }
}
