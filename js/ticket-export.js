function copyTicketWaById(ticketId) {
    const ticket = allTickets.find(t => t.id === ticketId);
    if (!ticket) return;
    copyTextFallback(buildTicketWaSummary(ticket), `Format WA tiket ${ticket.id} berhasil disalin!`);
}

function copyActiveTicketWaFormat() {
    if (!activeModalTicketId) return;
    copyTicketWaById(activeModalTicketId);
}

function openActiveTicketInWhatsApp() {
    const ticket = allTickets.find(t => t.id === activeModalTicketId);
    if (!ticket) return;
    let rawPhone = (ticket.phone || '').replace(/[^0-9]/g, '');
    if (rawPhone.startsWith('0')) rawPhone = '62' + rawPhone.slice(1);
    const text = buildTicketWaSummary(ticket);
    const url = rawPhone
        ? `https://wa.me/${rawPhone}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
}

async function loadExportTickets() {
    const generation = sessionGeneration;
    try {
        const tickets = await allPages('/tickets/export');
        if (generation !== sessionGeneration || !isCurrentUserAdmin()) return null;
        if (!tickets.length) {
            showToast('Belum ada data tiket untuk diekspor.', 'warning');
            return null;
        }
        return tickets.map(displayTicket);
    } catch {
        if (generation === sessionGeneration) showToast('Gagal memuat data ekspor tiket.', 'error');
        return null;
    }
}

async function exportTicketsCsv() {
    if (!isCurrentUserAdmin()) return;
    const tickets = await loadExportTickets();
    if (!tickets) return;
    const headers = ['ID Tiket', 'Waktu', 'Kategori', 'Sub Kategori', 'Status', 'Nama', 'No Telp/WA', 'NIK', 'Alamat', 'Koordinat GPS', 'Catatan', 'Balasan CS'];
    const rows = tickets.map(t => [
        t.id, t.createdAt, t.category, t.subCategory, t.status, t.customerName,
        t.phone, t.nik, t.address, t.longLat, t.notes, t.csReply || t.csNote || ''
    ].map(value => {
        const cell = String(value ?? '');
        const safe = /^[\s\u0000-\u001f]*[=+@-]|^[\t\r\n]/.test(cell) ? "'" + cell : cell;
        return '"' + safe.replace(/"/g, '""') + '"';
    }).join(','));

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `tiket_cs_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    showToast('File CSV berhasil diunduh!', 'success');
}

function openExportFormatModal() {
    if (!isCurrentUserAdmin()) return;
    if (allTickets.length === 0) {
        showToast('Belum ada data tiket untuk diekspor.', 'warning');
        return;
    }
    document.getElementById('export-format-modal')?.classList.remove('hidden');
}

function closeExportFormatModal() {
    document.getElementById('export-format-modal')?.classList.add('hidden');
}

async function exportTicketsPdf() {
    if (!isCurrentUserAdmin()) return;
    const printWin = window.open('', '_blank', 'width=980,height=720');
    if (!printWin) {
        showToast('Izinkan pop-up browser untuk membuka tampilan PDF.', 'warning');
        return;
    }
    printWin.opener = null;
    const tickets = await loadExportTickets();
    if (!tickets || printWin.closed) {
        printWin.close();
        return;
    }
    const rowsHtml = tickets.map((t, i) => `
        <tr>
            <td>${i + 1}</td>
            <td style="font-family:monospace;">${escapeHtml(t.id)}</td>
            <td>${escapeHtml(t.createdAt || '-')}</td>
            <td>${escapeHtml(t.category)} (${escapeHtml(t.subCategory || '-')})</td>
            <td><strong>${escapeHtml(t.status || 'Open')}</strong></td>
            <td>${escapeHtml(t.customerName || '-')}</td>
            <td>${escapeHtml(t.phone || '-')}</td>
            <td>${escapeHtml(t.notes || t.summary || '-')}</td>
            <td>${escapeHtml(t.csReply || t.csNote || '-')}</td>
        </tr>
    `).join('');

    printWin.document.write(`<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8">
<title>Laporan Tiket CS - PT. BOSKAM ARTHA TAMA</title>
<style>
  body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; font-size: 11.5px; }
  h1 { font-size: 17px; margin-bottom: 4px; }
  p { color: #475569; margin: 0 0 14px; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #0f172a; color: #fff; font-size: 11px; }
  @media print { body { margin: 10px; } }
</style>
</head>
<body>
  <h1>Laporan Riwayat Tiket CS — PT. BOSKAM ARTHA TAMA</h1>
  <p>Total Tiket: ${tickets.length} • Dicetak: ${escapeHtml(displayedTicketDate.format(new Date()))}</p>
  <table>
    <thead>
      <tr><th>#</th><th>ID Tiket</th><th>Waktu</th><th>Layanan</th><th>Status</th><th>Nama / ID</th><th>No WA</th><th>Catatan</th><th>Balasan CS</th></tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>
</body>
</html>`);
            printWin.document.close();
            printWin.opener = null;
            printWin.print();
            showToast('Jendela export PDF dibuka (pilih Save as PDF).', 'info');
        }

        // =================================================================
        // ADMIN ACCOUNT MANAGEMENT & CLOUD INTEGRATIONS
        // =================================================================
