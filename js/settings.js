function openConnectionModal() {
    if (!isCurrentUserAdmin()) return;
    document.getElementById('m-wa-cs').value = integrations.waCsNumber;
    document.getElementById('conn-modal').classList.remove('hidden');
}

function closeConnectionModal() {
    document.getElementById('conn-modal').classList.add('hidden');
}

async function saveManualConnectionSettings() {
    if (!isCurrentUserAdmin()) return;
    try {
        Object.assign(integrations, await portalApi('/settings', { method: 'PUT', data: {
            waCsNumber: document.getElementById('m-wa-cs').value
        }}));
        closeConnectionModal();
        showToast('Pengaturan WhatsApp berhasil disimpan.', 'success');
    } catch {}
}

// =================================================================
// IMPORT CSV / EXCEL & AUTO-FILL PELANGGAN (DASHBOARD CS & COMPLAIN)
// =================================================================
