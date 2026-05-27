/* ═══════════════════════════════════════════════
   InvoiceForge — Sales Contract Logic
   File: public/js/sales-contract.js
═══════════════════════════════════════════════ */

/* ── STATE ── */
let sigSellerURL = null;
let sigBuyerURL  = null;
let editingSCId  = null;
let linkedInvData = null;
let scLocalHistory = JSON.parse(localStorage.getItem('scHistory') || '[]');

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  // Set today's date
  document.getElementById('sc-date').value = new Date().toISOString().split('T')[0];
  autoSCNum();

  // Init both signature canvases
  initSigCanvas('sig-seller', url => sigSellerURL = url);
  initSigCanvas('sig-buyer',  url => sigBuyerURL  = url);

  // Check if opened from invoice page (via sessionStorage or URL params)
  loadLinkedInvoice();

  // Render history
  renderSCHistory();
});

/* ── THEME ── */
function toggleTheme() {
  const h = document.documentElement;
  h.setAttribute('data-theme', h.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
}

/* ── SC NUMBER ── */
function autoSCNum() {
  const y = new Date().getFullYear();
  const n = String(Math.floor(Math.random() * 900) + 100);
  document.getElementById('sc-num').value = `SC-${y}-${n}`;
}

/* ══════════════════════════════════
   LOAD LINKED INVOICE DATA
══════════════════════════════════ */
async function loadLinkedInvoice() {
  // Try sessionStorage (opened from form "SC" button)
  const sessionData = sessionStorage.getItem('scInvoiceData');
  if (sessionData) {
    try {
      const d = JSON.parse(sessionData);
      autoFillFromInvoice(d);
      showRefBanner(`Invoice: ${d.invNum} — ${d.conName}`);
      sessionStorage.removeItem('scInvoiceData');
      return;
    } catch (e) { /* ignore */ }
  }

  // Try URL params (opened from history "SC" button)
  const params = new URLSearchParams(window.location.search);
  const invId  = params.get('invId');
  const invNum = params.get('invNum');
  const conName= params.get('conName');

  if (invId && invId !== 'undefined') {
    showRefBanner(`Invoice: ${invNum} — ${conName}`);
    document.getElementById('ref-inv-num').value = invNum || '';
    try {
      const res = await Api.getOne(invId);
      if (res.success) autoFillFromInvoice(res.data);
    } catch (e) { /* DB offline, just show ref */ }
  }
}

function autoFillFromInvoice(d) {
  linkedInvData = d;
  // Seller info
  sv('sel-name',  d.bizName  || '');
  sv('sel-addr1', d.bizAddr1 || '');
  sv('sel-addr2', d.bizAddr2 || '');
  sv('sel-rep',   d.bizSign  || '');
  // Buyer info
  sv('buy-name',  d.conName    || '');
  sv('buy-addr',  d.conAddr    || '');
  sv('buy-tel',   d.conTel     || '');
  sv('buy-fax',   d.conFax     || '');
  sv('buy-email', d.conEmail   || '');
  sv('buy-rep',   d.conContact || '');
  // Shipping
  sv('sc-pol', d.pol || '');
  sv('sc-pod', d.pod || '');
  sv('ref-inv-num', d.invNum || '');
  // Material from first item
  const firstItem = d.shipments?.[0]?.items?.[0];
  if (firstItem) sv('sc-material', firstItem.name || '');
  // Quantity from total NT WT
  if (d.totalNT) sv('sc-qty', d.totalNT.toFixed(3));
  calcSCTotal();
  showToast('✓ Auto-filled from invoice!');
}

function showRefBanner(text) {
  const banner = document.getElementById('inv-ref-banner');
  const refText = document.getElementById('inv-ref-text');
  if (banner) banner.style.display = 'flex';
  if (refText) refText.textContent = text;
}

function clearInvRef() {
  const banner = document.getElementById('inv-ref-banner');
  if (banner) banner.style.display = 'none';
  sv('ref-inv-num', '');
  linkedInvData = null;
}

/* ══════════════════════════════════
   CALCULATIONS
══════════════════════════════════ */
function calcSCTotal() {
  const price   = parseFloat(gv('sc-price-mt')) || 0;
  const qty     = parseFloat(gv('sc-qty'))      || 0;
  const deposit = parseFloat(gv('sc-deposit'))  || 0;
  const total   = price * qty;
  const balance = total - deposit;

  const totEl = document.getElementById('sc-total-val');
  const balEl = document.getElementById('sc-balance');
  if (totEl) totEl.value = total > 0 ? `$ ${total.toFixed(2)}` : '';
  if (balEl) balEl.value = total > 0 ? `$ ${balance.toFixed(2)}` : '';
}

/* ══════════════════════════════════
   COLLECT SC DATA
══════════════════════════════════ */
function collectSC() {
  const price   = parseFloat(gv('sc-price-mt')) || 0;
  const qty     = parseFloat(gv('sc-qty'))      || 0;
  const deposit = parseFloat(gv('sc-deposit'))  || 0;
  const total   = price * qty;
  return {
    scNum:    gv('sc-num'),
    scDate:   gv('sc-date'),
    refInvNum:gv('ref-inv-num'),
    scType:   gv('sc-type'),
    // Seller
    selName:  gv('sel-name'),
    selAddr1: gv('sel-addr1'),
    selAddr2: gv('sel-addr2'),
    selRep:   gv('sel-rep'),
    // Buyer
    buyName:  gv('buy-name'),
    buyAddr:  gv('buy-addr'),
    buyTel:   gv('buy-tel'),
    buyFax:   gv('buy-fax'),
    buyEmail: gv('buy-email'),
    buyRep:   gv('buy-rep'),
    // Goods
    material:    gv('sc-material'),
    priceMT:     price,
    qtyMT:       qty,
    totalValue:  total,
    pol:         gv('sc-pol'),
    pod:         gv('sc-pod'),
    shipDate:    gv('sc-ship-date'),
    origin:      gv('sc-origin'),
    deposit:     deposit,
    balance:     total - deposit,
    // Terms
    payTerms:    gv('sc-pay-terms'),
    addlCond:    gv('sc-addl-cond'),
    certText:    gv('sc-cert'),
    // Signatures
    sigSellerURL: sigSellerURL || '',
    sigBuyerURL:  sigBuyerURL  || '',
  };
}

/* ══════════════════════════════════
   SAVE TO DB / LOCAL
══════════════════════════════════ */
async function saveSC() {
  const d = collectSC();
  if (!d.scNum)   { showToast('⚠ Contract number required', 'warn'); return; }
  if (!d.selName) { showToast('⚠ Seller name required', 'warn'); return; }
  if (!d.buyName) { showToast('⚠ Buyer name required', 'warn'); return; }

  const btn = document.getElementById('btn-save-sc');
  const sp  = document.getElementById('sc-spin');
  btn.disabled = true;
  if (sp) sp.style.display = 'inline-block';
  setSCStatus('Saving…');

  try {
    let result;
    if (editingSCId) {
      result = await Api.updateSC(editingSCId, d);
    } else {
      result = await Api.createSC(d);
    }
    if (!result.success) throw new Error(result.message);
    editingSCId = result.data._id;
    setSCStatus(`✓ Saved (${editingSCId.slice(-6)})`);
    saveSCLocal(d);
    showToast('✓ Sales Contract saved to database!');
    renderSCHistory();
  } catch (e) {
    saveSCLocal(d);
    setSCStatus('✓ Saved locally (DB offline)');
    showToast('💾 Saved locally (DB offline)', 'warn');
    renderSCHistory();
  } finally {
    btn.disabled = false;
    if (sp) sp.style.display = 'none';
  }
}

function saveSCLocal(d) {
  const entry = {
    id: Date.now(), scNum: d.scNum, selName: d.selName,
    buyName: d.buyName, scDate: d.scDate,
    totalValue: d.totalValue, mongoId: editingSCId, data: d
  };
  scLocalHistory = scLocalHistory.filter(h => h.scNum !== d.scNum);
  scLocalHistory.unshift(entry);
  if (scLocalHistory.length > 40) scLocalHistory.pop();
  localStorage.setItem('scHistory', JSON.stringify(scLocalHistory));
}

function setSCStatus(msg) {
  const el = document.getElementById('sc-save-status');
  if (el) el.textContent = msg;
}

/* ══════════════════════════════════
   HISTORY
══════════════════════════════════ */
async function renderSCHistory() {
  const wrap  = document.getElementById('sc-hist-list');
  const count = document.getElementById('sc-hist-count');
  if (!wrap) return;

  let items = [];
  try {
    const res = await Api.getAllSC();
    if (res.success) items = res.data;
  } catch (e) {
    items = scLocalHistory;
  }

  if (count) count.textContent = `${items.length} saved`;
  if (!items.length) {
    wrap.innerHTML = '<div class="empty"><div class="ei">📜</div>No saved contracts yet.</div>';
    return;
  }

  wrap.innerHTML = '<div class="hist-list">' + items.map(sc => {
    const id  = sc._id || sc.mongoId || sc.id || '';
    const tot = sc.totalValue ?? 0;
    return `
    <div class="hist-item">
      <div class="hist-info">
        <strong>${esc(sc.scNum)} — ${esc(sc.buyName || '—')}</strong>
        <span>${sc.scDate || 'No date'}${sc.refInvNum ? ' · Inv: ' + esc(sc.refInvNum) : ''}</span>
      </div>
      <div style="display:flex;gap:.45rem;align-items:center;flex-wrap:wrap">
        <span class="hist-amt">$ ${(+tot).toFixed(2)}</span>
        <button class="btn btn-ghost btn-sm" onclick="loadSC('${id}')">📂 Load</button>
        <button class="btn btn-ghost btn-sm" onclick="previewSCById('${id}')">👁 View</button>
        <button class="btn btn-del  btn-sm" onclick="deleteSC('${id}',this)">✕</button>
      </div>
    </div>`;
  }).join('') + '</div>';
}

async function loadSC(id) {
  let d;
  try {
    const res = await Api.getOneSC(id);
    if (res.success) { d = res.data; editingSCId = id; }
  } catch (e) { /* fallback */ }

  if (!d) {
    const entry = scLocalHistory.find(h => String(h.id) === String(id) || h.mongoId === id);
    if (entry) d = entry.data;
  }
  if (!d) { showToast('Contract not found', 'warn'); return; }
  fillSCForm(d);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  showToast('✓ Contract loaded!');
}

function fillSCForm(d) {
  ['sc-num','sc-date','ref-inv-num','sc-type','sel-name','sel-addr1','sel-addr2','sel-rep',
   'buy-name','buy-addr','buy-tel','buy-fax','buy-email','buy-rep',
   'sc-material','sc-pol','sc-pod','sc-ship-date','sc-origin',
   'sc-pay-terms','sc-addl-cond','sc-cert'
  ].forEach(id => {
    const key = id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
                  .replace('scNum','scNum').replace('scDate','scDate');
    const map = {
      'sc-num':'scNum','sc-date':'scDate','ref-inv-num':'refInvNum','sc-type':'scType',
      'sel-name':'selName','sel-addr1':'selAddr1','sel-addr2':'selAddr2','sel-rep':'selRep',
      'buy-name':'buyName','buy-addr':'buyAddr','buy-tel':'buyTel','buy-fax':'buyFax',
      'buy-email':'buyEmail','buy-rep':'buyRep','sc-material':'material',
      'sc-pol':'pol','sc-pod':'pod','sc-ship-date':'shipDate','sc-origin':'origin',
      'sc-pay-terms':'payTerms','sc-addl-cond':'addlCond','sc-cert':'certText'
    };
    sv(id, d[map[id]] ?? '');
  });
  sv('sc-price-mt', d.priceMT || '');
  sv('sc-qty', d.qtyMT || '');
  sv('sc-deposit', d.deposit || '');
  calcSCTotal();
}

async function deleteSC(id, btn) {
  if (!confirm('Delete this contract?')) return;
  btn.disabled = true;
  try {
    await Api.removeSC(id);
  } catch (e) { /* ignore */ }
  scLocalHistory = scLocalHistory.filter(h => String(h.id) !== String(id) && h.mongoId !== id);
  localStorage.setItem('scHistory', JSON.stringify(scLocalHistory));
  renderSCHistory();
  showToast('✓ Deleted');
}

/* ══════════════════════════════════
   BUILD PREVIEW HTML
══════════════════════════════════ */
function buildSCHTML(d) {
  const fmtDate = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—';
  const f2 = n => (+n || 0).toFixed(2);
  const f3 = n => (+n || 0).toFixed(3);

  const selSig = d.sigSellerURL
    ? `<img src="${d.sigSellerURL}" style="max-height:50px;display:block;margin:0 auto 4px">`
    : `<div class="sc-sign-line"></div>`;
  const buySig = d.sigBuyerURL
    ? `<img src="${d.sigBuyerURL}" style="max-height:50px;display:block;margin:0 auto 4px">`
    : `<div class="sc-sign-line"></div>`;

  return `
  <div class="sc-header">
    <h1>SALES CONTRACT</h1>
    <div class="sc-sub">${esc(d.scType || 'CNF')}</div>
    <div class="sc-num">
      Contract # <strong>${esc(d.scNum)}</strong> &nbsp;·&nbsp;
      Date: <strong>${fmtDate(d.scDate)}</strong>
      ${d.refInvNum ? `&nbsp;·&nbsp; Ref Invoice: <strong>${esc(d.refInvNum)}</strong>` : ''}
    </div>
  </div>

  <div class="sc-meta-grid">
    <div class="sc-box">
      <h4>Seller / Exporter</h4>
      <p>
        <strong>${esc(d.selName)}</strong><br>
        ${esc(d.selAddr1)}<br>${esc(d.selAddr2)}
        ${d.selRep ? `<br><strong>Rep:</strong> ${esc(d.selRep)}` : ''}
      </p>
    </div>
    <div class="sc-box">
      <h4>Buyer / Importer</h4>
      <p>
        <strong>${esc(d.buyName)}</strong><br>
        ${esc(d.buyAddr).replace(/\n/g, '<br>')}
        ${d.buyTel   ? `<br>Tel: ${esc(d.buyTel)}`  : ''}
        ${d.buyFax   ? `, Fax: ${esc(d.buyFax)}`    : ''}
        ${d.buyEmail ? `<br>Email: ${esc(d.buyEmail)}` : ''}
        ${d.buyRep   ? `<br><strong>Contact:</strong> ${esc(d.buyRep)}` : ''}
      </p>
    </div>
  </div>

  <table class="sc-table">
    <thead>
      <tr><th style="width:38%">Description</th><th>Details</th></tr>
    </thead>
    <tbody>
      <tr><td class="lbl">Material / Goods</td><td><strong>${esc(d.material)}</strong></td></tr>
      <tr><td class="lbl">Quantity</td><td><strong>${f3(d.qtyMT)} MT</strong></td></tr>
      <tr><td class="lbl">Price per MT</td><td><strong>$ ${f2(d.priceMT)} USD</strong></td></tr>
      <tr><td class="lbl">Total Contract Value</td><td><strong style="color:#8a6d20;font-size:11.5px">$ ${f2(d.totalValue)} USD</strong></td></tr>
      <tr><td class="lbl">Contract Type</td><td>${esc(d.scType)}</td></tr>
      <tr><td class="lbl">Port of Loading (POL)</td><td>${esc(d.pol)}</td></tr>
      <tr><td class="lbl">Final Delivery (POD)</td><td>${esc(d.pod)}</td></tr>
      <tr><td class="lbl">Shipment Date</td><td>${fmtDate(d.shipDate)}</td></tr>
      <tr><td class="lbl">Country of Origin</td><td>${esc(d.origin)}</td></tr>
      ${d.deposit > 0 ? `
      <tr><td class="lbl">Advance / Deposit</td><td>$ ${f2(d.deposit)} USD</td></tr>
      <tr><td class="lbl">Balance Payable</td><td><strong>$ ${f2(d.balance)} USD</strong></td></tr>
      ` : ''}
    </tbody>
  </table>

  ${d.payTerms ? `
  <div class="sc-terms">
    <h4>Payment Terms</h4>
    ${esc(d.payTerms).replace(/\n/g, '<br>')}
  </div>` : ''}

  ${d.addlCond ? `
  <div class="sc-terms">
    <h4>Additional Conditions</h4>
    ${esc(d.addlCond).replace(/\n/g, '<br>')}
  </div>` : ''}

  ${d.certText ? `<div class="sc-cert">${esc(d.certText)}</div>` : ''}

  <div class="sc-sign-grid">
    <div class="sc-sign-box">
      <h4>Accepted (As Seller)</h4>
      ${selSig}
      <p><strong>${esc(d.selName)}</strong></p>
      <p class="sc-role">${esc(d.selRep) || 'AUTHORISED SIGNATORY'}</p>
    </div>
    <div class="sc-sign-box">
      <h4>Accepted (As Buyer)</h4>
      ${buySig}
      <p><strong>${esc(d.buyName)}</strong></p>
      <p class="sc-role">${esc(d.buyRep) || 'AUTHORISED SIGNATORY'}</p>
    </div>
  </div>`;
}

/* ── PREVIEW MODAL ── */
function previewSC() {
  const d = collectSC();
  document.getElementById('sc-print-area').innerHTML = buildSCHTML(d);
  document.getElementById('modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

async function previewSCById(id) {
  let d;
  try {
    const res = await Api.getOneSC(id);
    if (res.success) d = res.data;
  } catch (e) { /* fallback */ }
  if (!d) {
    const entry = scLocalHistory.find(h => String(h.id) === String(id) || h.mongoId === id);
    if (entry) d = entry.data;
  }
  if (!d) { showToast('Not found', 'warn'); return; }
  document.getElementById('sc-print-area').innerHTML = buildSCHTML(d);
  document.getElementById('modal').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  document.getElementById('modal').classList.remove('open');
  document.body.style.overflow = '';
}
document.addEventListener('DOMContentLoaded', () => {
  const m = document.getElementById('modal');
  if (m) m.addEventListener('click', e => { if (e.target === m) closeModal(); });
});

/* ══════════════════════════════════
   PDF (jsPDF)
══════════════════════════════════ */
function scPDF() {
  const d = collectSC();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
  const W = 210, PL = 15, PR = 15;
  let y = 15;

  // Gold header
  doc.setFillColor(201, 168, 76); doc.rect(0, 0, W, 32, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(20); doc.setTextColor(20, 14, 0);
  doc.text('SALES CONTRACT', W / 2, 16, { align: 'center' });
  doc.setFontSize(9); doc.setFont('helvetica', 'normal');
  doc.text(d.scType, W / 2, 22, { align: 'center' });
  doc.setFontSize(8.5);
  doc.text(`Contract # ${d.scNum}   ·   Date: ${d.scDate}${d.refInvNum ? '   ·   Ref Invoice: ' + d.refInvNum : ''}`, W / 2, 28, { align: 'center' });

  y = 40;

  // Two-column boxes: Seller | Buyer
  const boxH = 36;
  doc.setFillColor(253, 248, 240);
  doc.roundedRect(PL, y, 85, boxH, 2, 2, 'F');
  doc.roundedRect(W / 2 + 2, y, 85, boxH, 2, 2, 'F');

  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(138, 109, 32);
  doc.text('SELLER / EXPORTER:', PL + 3, y + 5);
  doc.text('BUYER / IMPORTER:',  W / 2 + 5, y + 5);

  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(20, 14, 0);
  doc.text(d.selName, PL + 3, y + 11);
  doc.text(d.buyName, W / 2 + 5, y + 11);

  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(70, 70, 70);
  doc.text(d.selAddr1, PL + 3, y + 17);
  doc.text(d.selAddr2, PL + 3, y + 22);
  if (d.selRep) doc.text(`Rep: ${d.selRep}`, PL + 3, y + 27);

  const buyLines = (d.buyAddr || '').split('\n').slice(0, 3);
  buyLines.forEach((l, i) => doc.text(l, W / 2 + 5, y + 17 + i * 5));
  if (d.buyTel) doc.text(`Tel: ${d.buyTel}`, W / 2 + 5, y + 17 + buyLines.length * 5);

  y += boxH + 8;

  // Goods table
  doc.autoTable({
    startY: y,
    head: [['Description', 'Details']],
    body: [
      ['Material / Goods',         d.material],
      ['Quantity',                  `${(+d.qtyMT||0).toFixed(3)} MT`],
      ['Price per MT',              `$ ${(+d.priceMT||0).toFixed(2)} USD`],
      ['Total Contract Value',      `$ ${(+d.totalValue||0).toFixed(2)} USD`],
      ['Contract Type',             d.scType],
      ['Port of Loading (POL)',     d.pol],
      ['Final Delivery (POD)',      d.pod],
      ['Shipment Date',             d.shipDate || '—'],
      ['Country of Origin',         d.origin],
      ...(d.deposit > 0 ? [
        ['Advance / Deposit',        `$ ${(+d.deposit).toFixed(2)} USD`],
        ['Balance Payable',          `$ ${(+d.balance).toFixed(2)} USD`],
      ] : [])
    ],
    theme: 'grid',
    headStyles: { fillColor: [201, 168, 76], textColor: [20, 14, 0], fontStyle: 'bold', fontSize: 8 },
    bodyStyles: { fontSize: 9, textColor: [40, 40, 40] },
    columnStyles: { 0: { cellWidth: 65, fontStyle: 'bold', textColor: [138, 109, 32] } },
    alternateRowStyles: { fillColor: [253, 248, 240] },
    margin: { left: PL, right: PR },
  });

  y = doc.lastAutoTable.finalY + 8;

  // Payment Terms
  if (d.payTerms) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(138, 109, 32);
    doc.text('PAYMENT TERMS:', PL, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(40, 40, 40);
    doc.text(d.payTerms, PL, y, { maxWidth: W - PL - PR });
    y += (d.payTerms.split('\n').length * 5) + 6;
  }

  // Additional Conditions
  if (d.addlCond) {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(138, 109, 32);
    doc.text('ADDITIONAL CONDITIONS:', PL, y); y += 5;
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(40, 40, 40);
    doc.text(d.addlCond, PL, y, { maxWidth: W - PL - PR });
    y += (d.addlCond.split('\n').length * 5) + 6;
  }

  // Cert
  if (d.certText) {
    doc.setFillColor(253, 248, 240); doc.roundedRect(PL, y - 3, W - PL - PR, 9, 2, 2, 'F');
    doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(8); doc.setTextColor(80, 60, 20);
    doc.text(d.certText, PL + 4, y + 2.5);
    y += 13;
  }

  // Signatures
  const midX = W / 2;
  if (d.sigSellerURL) { try { doc.addImage(d.sigSellerURL, 'PNG', PL, y, 44, 15); } catch (e) {} }
  if (d.sigBuyerURL)  { try { doc.addImage(d.sigBuyerURL,  'PNG', midX + 5, y, 44, 15); } catch (e) {} }

  const sigY = y + (d.sigSellerURL ? 17 : 2);
  doc.setDrawColor(201, 168, 76); doc.setLineWidth(0.5);
  doc.line(PL, sigY, PL + 75, sigY);
  doc.line(midX + 5, sigY, midX + 80, sigY);

  doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(138, 109, 32);
  doc.text('Accepted (As Seller)', PL, sigY + 5);
  doc.text('Accepted (As Buyer)',  midX + 5, sigY + 5);

  doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(30, 30, 30);
  doc.text(d.selName, PL, sigY + 10);
  doc.text(d.selRep || 'AUTHORISED SIGNATORY', PL, sigY + 15);
  doc.text(d.buyName, midX + 5, sigY + 10);
  doc.text(d.buyRep  || 'AUTHORISED SIGNATORY', midX + 5, sigY + 15);

  doc.save(`SalesContract_${d.scNum || 'export'}.pdf`);
  showToast('✓ PDF downloaded!');
}

/* ── EXCEL ── */
function scExcel() {
  const d = collectSC();
  const wb = XLSX.utils.book_new();
  const rows = [
    ['SALES CONTRACT'],
    ['Contract #', d.scNum, '', 'Date', d.scDate],
    ['Contract Type', d.scType, '', 'Ref Invoice', d.refInvNum],
    [],
    ['SELLER:', d.selName], [d.selAddr1], [d.selAddr2], ['Rep:', d.selRep],
    [],
    ['BUYER:', d.buyName], [d.buyAddr],
    ['Tel:', d.buyTel, 'Fax:', d.buyFax, 'Email:', d.buyEmail],
    [],
    ['GOODS & PRICING'],
    ['Material', d.material],
    ['Quantity (MT)', (+d.qtyMT||0).toFixed(3)],
    ['Price per MT ($)', (+d.priceMT||0).toFixed(2)],
    ['Total Value ($)', (+d.totalValue||0).toFixed(2)],
    ['POL', d.pol], ['POD', d.pod],
    ['Shipment Date', d.shipDate], ['Origin', d.origin],
    ['Advance/Deposit ($)', (+d.deposit||0).toFixed(2)],
    ['Balance ($)', (+d.balance||0).toFixed(2)],
    [],
    ['PAYMENT TERMS:', d.payTerms],
    ['ADDITIONAL CONDITIONS:', d.addlCond],
    [],
    [d.certText],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 24 }, { wch: 40 }, { wch: 10 }, { wch: 18 }, { wch: 24 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Sales Contract');
  XLSX.writeFile(wb, `SalesContract_${d.scNum || 'export'}.xlsx`);
  showToast('✓ Excel downloaded!');
}

/* ── RESET ── */
function resetSC() {
  if (!confirm('Reset all SC fields?')) return;
  ['sc-num','sc-date','ref-inv-num','sel-name','sel-addr1','sel-addr2','sel-rep',
   'buy-name','buy-addr','buy-tel','buy-fax','buy-email','buy-rep',
   'sc-material','sc-price-mt','sc-qty','sc-deposit','sc-pol','sc-pod',
   'sc-ship-date','sc-pay-terms','sc-addl-cond'
  ].forEach(id => sv(id, ''));
  sv('sc-type', 'CNF');
  sv('sc-origin', 'U.S.A.');
  sv('sc-cert', 'WE HEREBY CERTIFY THAT GOODS ARE OF U.S.A. ORIGIN AND WILL COMPLY WITH ALL APPLICABLE LAWS.');
  document.getElementById('sc-date').value = new Date().toISOString().split('T')[0];
  sv('sc-total-val', ''); sv('sc-balance', '');
  autoSCNum(); clearSigSeller(); clearSigBuyer();
  clearInvRef(); setSCStatus(''); editingSCId = null;
  showToast('✓ Form reset!');
}

/* ── SIGNATURE CANVASES ── */
function initSigCanvas(canvasId, onUpdate) {
  const c    = document.getElementById(canvasId); if (!c) return;
  const wrap = c.parentElement;
  c.width = wrap.offsetWidth || 380; c.height = 110;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#c9a84c'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  let dr = false, lx = 0, ly = 0;
  const pos = e => { const r = c.getBoundingClientRect(), s = e.touches ? e.touches[0] : e; return [s.clientX - r.left, s.clientY - r.top]; };
  c.addEventListener('mousedown',  e => { dr = true; [lx, ly] = pos(e); });
  c.addEventListener('touchstart', e => { e.preventDefault(); dr = true; [lx, ly] = pos(e); }, { passive: false });
  const draw = e => {
    if (!dr) return; if (e.touches) e.preventDefault();
    const [x, y] = pos(e);
    ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
    [lx, ly] = [x, y]; onUpdate(c.toDataURL());
  };
  c.addEventListener('mousemove',  draw);
  c.addEventListener('touchmove',  draw, { passive: false });
  ['mouseup', 'touchend'].forEach(ev => c.addEventListener(ev, () => dr = false));
}

function clearSigSeller() {
  const c = document.getElementById('sig-seller'); if (!c) return;
  c.getContext('2d').clearRect(0, 0, c.width, c.height); sigSellerURL = null;
}
function clearSigBuyer() {
  const c = document.getElementById('sig-buyer'); if (!c) return;
  c.getContext('2d').clearRect(0, 0, c.width, c.height); sigBuyerURL = null;
}

/* ── HELPERS ── */
function sv(id, val) { const el = document.getElementById(id); if (el) el.value = val || ''; }
function gv(id)      { return (document.getElementById(id)?.value || '').trim(); }
function esc(s)      { return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function showToast(msg, type = 'ok') {
  const t = document.getElementById('toast'); if (!t) return;
  document.getElementById('t-ico').textContent = type === 'warn' ? '⚠' : '✓';
  document.getElementById('t-msg').textContent = msg;
  t.style.borderColor = type === 'warn' ? 'rgba(234,179,8,.5)' : 'rgba(201,168,76,.42)';
  t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 3400);
}