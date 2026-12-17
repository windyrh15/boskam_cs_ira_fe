const ticketEditFields = {
    name: 'customerName', phone: 'phone', subcat: 'subCategory', nik: 'nik',
    longlat: 'longLat', 'location-link': 'locationLink', schedule: 'schedule',
    address: 'address', notes: 'notes', status: 'status', reply: 'csReply'
};
let activeTicketEditMode = false;

function ticketUsesCrmCustomer(ticket) {
    return ticket.category === 'Complain' && Boolean(findExactComplainCustomer(ticket.customerIdOrPhone));
}

function editableTicketProperties(ticket) {
    if (isCurrentUserAdmin()) return Object.values(ticketEditFields);
    if (!canOperateCs()) return [];
    const fields = ['notes', 'status', 'csReply', 'schedule', 'subCategory'];
    if (!ticketUsesCrmCustomer(ticket)) fields.push('longLat', 'locationLink');
    if (ticket.category === 'Pelanggan Baru') {
        fields.push('customerName', 'phone', 'nik', 'address');
    }
    return fields;
}

function splitTicketSchedule(schedule) {
    const raw = (schedule || '').trim();
    const match = /^(\d{4}-\d{2}-\d{2})(?=\s|T|$)(.*)$/.exec(raw);
    return { raw, date: match?.[1] || '', suffix: match?.[2] || '' };
}

function formatTicketScheduleEdit(schedule, date) {
    const previous = splitTicketSchedule(schedule);
    if (date === previous.date) return previous.raw;
    return date ? date + previous.suffix : '';
}

function lockTicketField(input, locked) {
    if (input.tagName === 'SELECT') input.disabled = locked;
    else input.readOnly = locked;
}

function renderTicketReadFields(ticket) {
    const rows = [
        ['Nama / ID Pelanggan', ticket.customerName], ['No. HP / WhatsApp', ticket.phone],
        ['Subkategori', ticket.subCategory], ['NIK Pelanggan', ticket.nik],
        ['Koordinat GPS', ticket.longLat], ['Link Lokasi', ticket.locationLink],
        ['Jadwal Kunjungan', ticket.schedule], ['Status Tiket', ticket.status],
        ['Alamat', ticket.address], ['Keterangan Keluhan', ticket.notes],
        ['Balasan CS', ticket.csReply || ticket.csNote],
    ];
    document.getElementById('ticket-read-fields').innerHTML = rows
        .filter(([, value]) => value)
        .map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`)
        .join('');
}

function populateTicketSubcategories(ticket) {
    const select = document.getElementById('edit-t-subcat');
    const current = ticket.subCategory || '';
    const choices = ticket.category === 'Pelanggan Baru'
        ? Object.values(registrationCoverageLabels)
        : Array.from(document.querySelectorAll('#panel-complain .visual-card .vc-title'), element => element.textContent.trim());
    select.replaceChildren();
    if (!choices.includes(current)) {
        select.add(new Option(current || 'Pilih subkategori', current));
    }
    for (const value of choices) {
        const refundRequiresForm = value === 'Refund' && current !== 'Refund' && !isCurrentUserAdmin();
        const option = new Option(refundRequiresForm ? 'Refund (lewat formulir Refund)' : value, value);
        option.disabled = refundRequiresForm;
        select.add(option);
    }
    select.value = current;
}

function openTicketDetailModal(ticketId, edit = false) {
    const ticket = allTickets.find(t => t.id === ticketId);
    if (!ticket) return;

    activeModalTicketId = ticket.id;
    activeTicketVersion = ticket.version;
    activeTicketEditMode = edit && canOperateCs();
    const editable = activeTicketEditMode ? editableTicketProperties(ticket) : [];
    document.getElementById('modal-ticket-mode').textContent = activeTicketEditMode ? 'Edit Tiket' : 'Detail Tiket';
    document.getElementById('ticket-read-fields').classList.toggle('hidden', activeTicketEditMode);
    document.getElementById('ticket-edit-fields').classList.toggle('hidden', !activeTicketEditMode);
    renderTicketReadFields(ticket);
    const hint = document.getElementById('ticket-edit-hint');
    hint.classList.toggle('hidden', !activeTicketEditMode || isCurrentUserAdmin());
    hint.textContent = ticket.category === 'Pelanggan Baru'
        ? 'CS dapat memperbarui data pendaftaran dan penanganan yang terbuka pada form.'
        : ticketUsesCrmCustomer(ticket)
            ? 'Koordinat dan Link Lokasi pelanggan CRM hanya dapat diubah Admin.'
            : 'CS dapat mengubah keluhan, lokasi, status, balasan petugas, jadwal kunjungan, dan subkategori.';

    document.getElementById('modal-ticket-id').textContent = ticket.id;
    document.getElementById('modal-ticket-cat-badge').textContent = `${ticket.category} • ${ticket.subCategory || ''}`;
    document.getElementById('modal-ticket-time').textContent = `Dibuat: ${ticket.createdAt} • Diperbarui: ${ticket.updatedAt || ticket.createdAt}`;
    document.getElementById('modal-ticket-submitter').textContent = `Dibuat oleh: ${ticketSubmitterLabel(ticket)}`;

    populateTicketSubcategories(ticket);
    for (const [field, property] of Object.entries(ticketEditFields)) {
        const input = document.getElementById('edit-t-' + field);
        input.value = property === 'csReply' ? ticket.csReply || ticket.csNote || '' :
            property === 'status' ? ticket.status || 'Open' : ticket[property] || '';
        lockTicketField(input, !editable.includes(property));
    }
    const schedule = splitTicketSchedule(ticket.schedule);
    document.getElementById('edit-t-schedule').value = schedule.date;
    const originalSchedule = document.getElementById('edit-t-schedule-original');
    const showOriginal = Boolean(schedule.raw && (!schedule.date || schedule.suffix));
    originalSchedule.textContent = showOriginal ? `Jadwal tersimpan: ${schedule.raw}` : '';
    originalSchedule.classList.toggle('hidden', !showOriginal);
    populateRefundSection(ticket, activeTicketEditMode && isCurrentUserAdmin());

    const savedLink = document.getElementById('modal-location-link');
    if (/^https?:\/\//i.test(ticket.locationLink || '')) {
        savedLink.href = ticket.locationLink;
        savedLink.classList.remove('hidden');
    } else {
        savedLink.removeAttribute('href');
        savedLink.classList.add('hidden');
    }
    const mapsBtn = document.getElementById('modal-btn-maps');
    if (ticket.longLat) {
        mapsBtn.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ticket.longLat.replace(/\s+/g, ''))}`;
        mapsBtn.classList.remove('hidden');
    } else {
        mapsBtn.classList.add('hidden');
    }

    document.getElementById('modal-ticket-cancel').textContent = activeTicketEditMode ? 'Batal' : 'Tutup';
    document.getElementById('modal-btn-save').classList.toggle('hidden', !activeTicketEditMode);
    document.getElementById('modal-btn-delete').classList.toggle('hidden', !activeTicketEditMode || !isCurrentUserAdmin());
    document.getElementById('modal-btn-autofill-csv').classList.toggle('hidden', !activeTicketEditMode || !isCurrentUserAdmin() || crmCustomers.length === 0);

    document.getElementById('ticket-detail-modal').classList.remove('hidden');
}

function closeTicketDetailModal() {
    activeModalTicketId = null;
    activeTicketEditMode = false;
    document.getElementById('ticket-detail-modal').classList.add('hidden');
}

async function saveActiveTicketChanges() {
    if (!activeTicketEditMode || !canOperateCs()) return;
    const ticket = allTickets.find(item => item.id === activeModalTicketId);
    if (!ticket) return;
    const editable = editableTicketProperties(ticket);
    const data = { version: activeTicketVersion };
    for (const [field, property] of Object.entries(ticketEditFields)) {
        if (!editable.includes(property)) continue;
        const input = document.getElementById('edit-t-' + field);
        if (!input.reportValidity()) return;
        const value = input.value.trim();
        if (property === 'schedule') data.schedule = formatTicketScheduleEdit(ticket.schedule, value);
        else data[property] = property === 'locationLink' ? value || null : value;
    }
    if (isCurrentUserAdmin() && ticket.subCategory === 'Refund') {
        data.refundBank = document.getElementById('edit-t-refund-bank').value.trim();
        data.refundAccountName = document.getElementById('edit-t-refund-name').value.trim();
        data.refundAccountNumber = document.getElementById('edit-t-refund-number').value.replace(/[\s.-]/g, '');
    }
    if (isCurrentUserAdmin()) data.summary = [data.subCategory, data.address, data.notes].filter(Boolean).join(' • ');
    try {
        const saved = await portalApi('/tickets/' + encodeURIComponent(ticket.id), { method: 'PATCH', data });
        if (refreshingTickets) await refreshingTickets;
        if (!currentCsUser) return;
        updateLists(displayTicket(saved));
        closeTicketDetailModal();
        showToast('Perubahan tiket berhasil disimpan.', 'success');
    } catch {}
}

async function deleteActiveTicket() {
    if (!activeTicketEditMode || !isCurrentUserAdmin() || !activeModalTicketId || !confirm('Hapus tiket ini dari dashboard?')) return;
    const id = activeModalTicketId;
    try {
        await portalApi('/tickets/' + encodeURIComponent(id), { method: 'DELETE' });
        if (refreshingTickets) await refreshingTickets;
        if (!currentCsUser) return;
        updateLists({ id }, true);
        closeTicketDetailModal();
        showToast('Tiket berhasil dihapus.', 'success');
    } catch {}
}

// =================================================================
// MODAL DETAIL PELANGGAN CRM (RBAC: ADMIN = EDIT, CS01/CS02 = VIEW ONLY)
// =================================================================
