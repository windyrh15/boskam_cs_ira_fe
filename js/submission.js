// Notifikasi suara "Tiket masuk" (bunyi chime + suara bicara)
let _ticketAudioCtx = null;
function playTicketSound() {
    ringTopbarBell();
    if (typeof notifSoundMuted !== 'undefined' && notifSoundMuted) return;
    try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) {
            _ticketAudioCtx = _ticketAudioCtx || new AC();
            if (_ticketAudioCtx.state === 'suspended') _ticketAudioCtx.resume();
            const ctx = _ticketAudioCtx;
            [[880, 0], [1175, 0.16]].forEach(([freq, delay]) => {
                const osc = ctx.createOscillator();
                const gain = ctx.createGain();
                osc.type = 'sine';
                osc.frequency.value = freq;
                const t0 = ctx.currentTime + delay;
                gain.gain.setValueAtTime(0.0001, t0);
                gain.gain.exponentialRampToValueAtTime(0.35, t0 + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
                osc.connect(gain).connect(ctx.destination);
                osc.start(t0);
                osc.stop(t0 + 0.4);
            });
        }
    } catch (e) {}
    try {
        if ('speechSynthesis' in window) {
            const u = new SpeechSynthesisUtterance('Tiket masuk');
            u.lang = 'id-ID';
            u.rate = 1;
            setTimeout(() => { try { window.speechSynthesis.speak(u); } catch (e) {} }, 450);
        }
    } catch (e) {}
}

let pendingSubmission = null;
async function finalizeTicketSubmission(ticket) {
    if (!canOperateCs()) return false;
    const fields = [
        'category', 'subCategory', 'customerName', 'customerIdOrPhone', 'phone', 'address',
        'longLat', 'locationLink', 'nik', 'email', 'covered', 'notes', 'schedule', 'summary', 'refundBank',
        'refundAccountName', 'refundAccountNumber', 'refundProof', 'refundProofName'
    ];
    const data = Object.fromEntries(fields.filter(key => key in ticket).map(key => [key, ticket[key]]));
    const payload = JSON.stringify(data);
    if (pendingSubmission?.payload !== payload) pendingSubmission = { payload, id: crypto.randomUUID() };
    try {
        const saved = displayTicket(await portalApi('/tickets', {
            method: 'POST', data: { ...data, id: pendingSubmission.id }
        }));
        if (refreshingTickets) await refreshingTickets;
        if (!currentCsUser) return false;
        pendingSubmission = null;
        updateLists(saved, false, true);
        lastSubmittedTicket = saved;
        document.getElementById('receipt-ticket-code').textContent = saved.id;
        const receipt = document.getElementById('receipt-card');
        receipt.classList.remove('hidden');
        receipt.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        playTicketSound();
        showToast('Tiket berhasil masuk ke Dashboard CS!', 'success');
        return true;
    } catch {
        return false;
    }
}


function buildTicketWaSummary(ticket) {
    const rawCust = String(ticket.customerName || '').trim();
    const idMatch = rawCust.match(/\(([^)]+)\)/);
    const custId = idMatch ? idMatch[1].trim() : (ticket.customerIdOrPhone || '-');
    const custName = rawCust.replace(/\s*\([^)]+\)\s*$/, '').trim() || '-';
    const crmMatch = (typeof crmCustomers !== 'undefined' && Array.isArray(crmCustomers))
        ? crmCustomers.find(c =>
            (c.id && custId && c.id.toLowerCase() === custId.toLowerCase()) ||
            (c.telp && ticket.phone && c.telp.toLowerCase() === String(ticket.phone).toLowerCase())
          )
        : null;
    const snModem = (crmMatch && crmMatch.cpeSn) ? crmMatch.cpeSn : '-';
    const btsInfo = (crmMatch && crmMatch.bts) ? crmMatch.bts : '-';
    const coord = ticket.longLat || (crmMatch && crmMatch.lat && crmMatch.lng ? `${crmMatch.lat}, ${crmMatch.lng}` : '-');
    const alamat = ticket.address || (crmMatch ? [crmMatch.kelurahan, crmMatch.kecamatan, crmMatch.kota, crmMatch.provinsi].filter(Boolean).join(', ') : '-');
    const reply = ticket.csReply || ticket.csNote || '-';

    return [
        `*TIKET INTERNET SUPPORT - PT. BOSKAM ARTHA TAMA*`,
        `• No. Tiket     : ${ticket.id || '-'}`,
        `• Kategori      : ${ticket.category || '-'} / ${ticket.subCategory || '-'}`,
        `• Status        : ${ticket.status || 'Open'}`,
        `• Waktu Masuk   : ${ticket.createdAt || '-'}`,
        `• ID Pelanggan  : ${custId}`,
        `• Nama Pelanggan: ${custName}`,
        `• No. WA / Telp : ${ticket.phone || '-'}`,
        ticket.nik ? `• NIK           : ${ticket.nik}` : '',
        `• SN CPE / ONT  : ${snModem}`,
        `• BTS / Cluster : ${btsInfo}`,
        `• Alamat        : ${alamat}`,
        `• Long / Lat    : ${coord}`,
        ...(ticket.locationLink ? [`• Link Lokasi   : ${ticket.locationLink}`] : []),
        ticket.schedule ? `• Jadwal        : ${ticket.schedule}` : '',
        ticket.refundBank ? `• Bank Refund    : ${ticket.refundBank}` : '',
        ticket.refundAccountName ? `• Atas Nama      : ${ticket.refundAccountName}` : '',
        ticket.refundAccountNumber ? `• No. Rekening   : ${ticket.refundAccountNumber}` : '',
        (ticket.refundProof || ticket.hasRefundProof) ? `• Bukti Transfer : terlampir di Dashboard CS` : '',
        `• Kendala/Alasan: ${ticket.notes || ticket.summary || '-'}`,
        `• Catatan CS    : ${reply}`
    ].filter(Boolean).join('\n');
}

async function copyTextFallback(text, successMsg) {
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(text);
            showToast(successMsg, 'success');
            return;
        } catch {}
    }
    const temp = document.createElement('textarea');
    temp.value = text;
    temp.style.position = 'fixed';
    temp.style.left = '-9999px';
    document.body.appendChild(temp);
    temp.select();
    const copied = document.execCommand('copy');
    temp.remove();
    showToast(copied ? successMsg : 'Teks gagal disalin.', copied ? 'success' : 'error');
}

function copyReceiptTicketCode() {
    if (!lastSubmittedTicket) return;
    copyTextFallback(lastSubmittedTicket.id, `Nomor Tiket ${lastSubmittedTicket.id} disalin!`);
}

function goTrackSubmittedTicket() {
    if (!lastSubmittedTicket) return;
    switchAppMode('cs');
    navigateCsSection('status');
    document.getElementById('track-search-input').value = lastSubmittedTicket.id;
    renderSearchResults(lastSubmittedTicket.id);
}

function sendReceiptToWhatsAppCS() {
    if (!lastSubmittedTicket) return;
    const text = buildTicketWaSummary(lastSubmittedTicket);
    const cleanWa = (integrations.waCsNumber || '').replace(/[^0-9]/g, '');
    const url = cleanWa
        ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(text)}`
        : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
}

// =================================================================
// PORTAL PELANGGAN: CEK STATUS & BALASAN CS
// =================================================================
