let refundProofData = '';
let refundProofName = '';
let refundProofBusy = false;

function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Perkecil gambar (maks. 1280px, JPEG) agar muat di penyimpanan browser & cloud
function compressImageFile(file) {
    return new Promise((resolve, reject) => {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            try {
                const w = img.naturalWidth, h = img.naturalHeight;
                let side = 1280, quality = 0.7, out = '';
                for (let attempt = 0; attempt < 4; attempt++) {
                    const scale = Math.min(1, side / Math.max(w, h));
                    const cw = Math.max(1, Math.round(w * scale));
                    const ch = Math.max(1, Math.round(h * scale));
                    const canvas = document.createElement('canvas');
                    canvas.width = cw;
                    canvas.height = ch;
                    const ctx = canvas.getContext('2d');
                    ctx.fillStyle = '#ffffff';
                    ctx.fillRect(0, 0, cw, ch);
                    ctx.drawImage(img, 0, 0, cw, ch);
                    out = canvas.toDataURL('image/jpeg', quality);
                    if (out.length <= 260000) break;
                    side = Math.round(side * 0.82);
                    quality = Math.max(0.5, quality - 0.07);
                }
                URL.revokeObjectURL(url);
                resolve(out);
            } catch (err) {
                URL.revokeObjectURL(url);
                reject(err);
            }
        };
        img.onerror = () => {
            URL.revokeObjectURL(url);
            reject(new Error('Gambar tidak dapat dibaca'));
        };
        img.src = url;
    });
}

async function handleRefundProofSelect(event) {
    const input = event.target;
    const file = input.files && input.files[0];
    if (!file) return;

    if (!/^image\//.test(file.type)) {
        showToast('File harus berupa gambar (JPG, PNG, atau screenshot).', 'error');
        input.value = '';
        return;
    }
    if (file.size > 15 * 1024 * 1024) {
        showToast('Ukuran gambar terlalu besar (maksimal 15 MB).', 'error');
        input.value = '';
        return;
    }

    refundProofBusy = true;
    try {
        const dataUrl = await compressImageFile(file);
        refundProofData = dataUrl;
        refundProofName = file.name || 'bukti-transfer.jpg';

        const approxBytes = Math.round((dataUrl.length - dataUrl.indexOf(',') - 1) * 0.75);
        document.getElementById('refund-proof-img').src = dataUrl;
        document.getElementById('refund-proof-name').textContent = refundProofName;
        document.getElementById('refund-proof-size').textContent = `Setelah dikecilkan: ${formatFileSize(approxBytes)}`;
        document.getElementById('refund-proof-preview').classList.remove('hidden');
        document.getElementById('refund-proof-drop').classList.add('hidden');
        showToast('Bukti transfer berhasil ditambahkan.', 'success');
    } catch (err) {
        clearRefundProof();
        showToast('Gagal memproses gambar. Coba pilih file JPG atau PNG lain.', 'error');
    } finally {
        refundProofBusy = false;
        input.value = '';
    }
}

function clearRefundProof() {
    refundProofData = '';
    refundProofName = '';
    const fileEl = document.getElementById('refund_bukti_file');
    if (fileEl) fileEl.value = '';
    const img = document.getElementById('refund-proof-img');
    if (img) img.removeAttribute('src');
    document.getElementById('refund-proof-preview')?.classList.add('hidden');
    document.getElementById('refund-proof-drop')?.classList.remove('hidden');
}

// Mengembalikan data refund yang sudah bersih, atau null (dengan toast) jika belum valid
function validateRefundForm() {
    const bankEl = document.getElementById('refund_bank');
    const nameEl = document.getElementById('refund_rek_nama');
    const noEl = document.getElementById('refund_rek_no');

    const bank = bankEl.value.trim();
    const name = nameEl.value.trim();
    const number = noEl.value.trim().replace(/[\s.\-]/g, '');

    if (!bank) {
        showToast('Nama bank wajib diisi.', 'warning');
        bankEl.focus();
        return null;
    }
    if (!name) {
        showToast('Nama pemilik rekening wajib diisi.', 'warning');
        nameEl.focus();
        return null;
    }
    if (!/^\d{6,20}$/.test(number)) {
        showToast('No. rekening harus berupa angka (6–20 digit).', 'warning');
        noEl.focus();
        return null;
    }
    if (refundProofBusy) {
        showToast('Gambar bukti transfer masih diproses, tunggu sebentar.', 'info');
        return null;
    }
    if (!refundProofData) {
        showToast('Bukti transfer wajib dilampirkan (pilih gambar).', 'warning');
        document.getElementById('refund-proof-drop')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return null;
    }
    return { bank, name, number, proof: refundProofData, proofName: refundProofName };
}

function dataUrlToBlob(dataUrl) {
    const parts = String(dataUrl).split(',');
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const bin = atob(parts[1] || '');
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return new Blob([arr], { type: mime });
}

// Buka gambar bukti transfer di tab baru. Tanpa argumen = tiket yang sedang dibuka di modal CS.
function openRefundProofImage(ticketId, directData) {
    let data = directData;
    if (!data) {
        const t = allTickets.find(x => x.id === (ticketId || activeModalTicketId));
        data = t && document.getElementById('modal-refund-proof-img').getAttribute('src');
    }
    if (!data) {
        showToast('Bukti transfer tidak tersedia.', 'warning');
        return;
    }
    try {
        window.open(URL.createObjectURL(dataUrlToBlob(data)), '_blank', 'noopener,noreferrer');
    } catch (e) {
        showToast('Gagal membuka gambar bukti transfer.', 'error');
    }
}

function populateRefundSection(ticket, editable = false) {
    const sec = document.getElementById('modal-refund-section');
    if (!sec) return;
    const isRefund = ticket.subCategory === 'Refund';
    sec.classList.toggle('hidden', !isRefund);
    if (!isRefund) return;

    [['edit-t-refund-bank', 'refundBank'], ['edit-t-refund-name', 'refundAccountName'], ['edit-t-refund-number', 'refundAccountNumber']]
        .forEach(([id, key]) => {
            const el = document.getElementById(id);
            el.value = ticket[key] || '';
            lockTicketField(el, !editable);
        });

    const hasProof = !!ticket.hasRefundProof;
    const img = document.getElementById('modal-refund-proof-img');
    img.removeAttribute('src');
    if (hasProof) portalApi('/tickets/' + encodeURIComponent(ticket.id) + '/refund-proof')
        .then(result => {
            if (activeModalTicketId === ticket.id) img.src = result.image;
        }).catch(() => {});
    document.getElementById('modal-refund-proof-name').textContent = ticket.refundProofName || 'bukti-transfer.jpg';
    document.getElementById('modal-refund-proof-wrap').classList.toggle('hidden', !hasProof);
    document.getElementById('modal-refund-proof-empty').classList.toggle('hidden', hasProof);
}

function copyRefundAccountNumber() {
    const val = (document.getElementById('edit-t-refund-number').value || '').trim();
    if (!val) {
        showToast('No. rekening kosong.', 'warning');
        return;
    }
    copyTextFallback(val, 'No. rekening berhasil disalin!');
}
