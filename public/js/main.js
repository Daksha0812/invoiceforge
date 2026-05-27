/* ═══════════════════════════════════════════════
   InvoiceForge — Invoice Form Logic
   File: public/js/main.js
═══════════════════════════════════════════════ */

/* ── STATE ── */
let sigURL    = null;
let logoURL   = null;
let slCount   = 0;
let editingId = null;       // MongoDB _id if editing
let localHistory = JSON.parse(localStorage.getItem('ifHistory') || '[]');

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  setDefaultDates();
  autoNum();
  addDeposit('', '');
  addDeposit('', '');
  initSig();
  initLogo();
  renderHistory();
  checkDBConnection();
});

function setDefaultDates() {
  const today = new Date().toISOString().split('T')[0];
  document.getElementById('inv-date').value = today;
}

/* ── CHECK DB ── */
async function checkDBConnection() {
  try {
    const res = await Api.health();
    if (res.db === 'connected') {
      document.getElementById('db-status').textContent = '🟢 Database Connected';
      document.getElementById('db-status').style.color = 'var(--teal-l)';
    }
  } catch (e) {
    document.getElementById('db-status').textContent = '🔴 DB Offline (using local save)';
  }
}

/* ── THEME ── */
function toggleTheme() {
  const h = document.documentElement;
  const next = h.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  h.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
}

/* ── INVOICE NUMBER ── */
function autoNum() {
  const y = new Date().getFullYear();
  const n = String(Math.floor(Math.random() * 900) + 100);
  document.getElementById('inv-num').value = `RC-${y}${n}`;
}

/* ══════════════════════════════════
   SHIPMENT ITEMS
══════════════════════════════════ */
function addShipment(data = {}) {
  slCount++;
  const id = `sl${slCount}`;
  const body = document.getElementById('items-body');

  const slRow = document.createElement('tr');
  slRow.className = 'sl-row'; slRow.dataset.sl = id;
  slRow.innerHTML = `
    <td class="sl-num">${slCount}</td>
    <td><input type="text" placeholder="e.g. LKQ MIXED LOAD" value="${esc(data.particulars||'')}" /></td>
    <td><input type="text" placeholder="TXGU6690025" value="${esc(data.container||'')}" /></td>
    <td><input type="text" placeholder="03151997" value="${esc(data.seal||'')}" /></td>
    <td colspan="3" style="font-size:.72rem;color:var(--txt2);text-align:center;padding:.4rem">
      ↓ Add items below
    </td>
    <td class="amt" id="${id}-slamt">0.000</td>
    <td colspan="2" style="padding:.4rem .5rem">
      <button class="btn btn-teal btn-xs" onclick="addSubItem('${id}',null,{})">+ Item</button>
    </td>
    <td style="text-align:center">
      <button class="btn btn-del btn-xs" onclick="removeSL('${id}')">✕</button>
    </td>`;
  body.appendChild(slRow);

  // Add default sub-items from data, or one blank
  const subItems = data.items?.length ? data.items : [{}];
  subItems.forEach(si => addSubItem(id, null, si));
  recalc();
}

function addSubItem(slId, btnEl, data = {}) {
  const body = document.getElementById('items-body');
  // Find last row of this SL to insert after
  let insertAfter = null;
  [...body.querySelectorAll('tr')].forEach(r => {
    if (r.dataset.sl === slId || r.dataset.parent === slId) insertAfter = r;
  });

  const sub = document.createElement('tr');
  sub.className = 'sub-row'; sub.dataset.parent = slId;
  sub.innerHTML = `
    <td style="text-align:center;color:var(--txt2);font-size:.8rem">↳</td>
    <td style="padding-left:1rem">
      <input type="text" placeholder="ALUMINIUM ENGINES" value="${esc(data.name||'')}" oninput="recalc()" />
    </td>
    <td></td><td></td>
    <td><input type="number" min="0" step="0.001" value="${data.nt||''}" placeholder="0.000" oninput="recalc()" /></td>
    <td><input type="number" min="0" step="0.001" value="${data.gr||''}" placeholder="0.000" oninput="recalc()" /></td>
    <td><input type="number" min="0" step="0.01"  value="${data.price||''}" placeholder="0.00" oninput="recalc()" /></td>
    <td class="amt sub-amt">0.000</td>
    <td><input type="text" placeholder="18 BOXES" value="${esc(data.packing||'')}" style="width:80px" /></td>
    <td><input type="text" placeholder="SC#" value="${esc(data.sc||'')}" style="width:65px" /></td>
    <td style="text-align:center">
      <button class="btn btn-del btn-xs" onclick="this.closest('tr').remove();recalc()">✕</button>
    </td>`;

  if (insertAfter) insertAfter.after(sub);
  else body.appendChild(sub);
  recalc();
}

function removeSL(slId) {
  const body = document.getElementById('items-body');
  body.querySelectorAll(`[data-sl="${slId}"],[data-parent="${slId}"]`).forEach(r => r.remove());
  // Renumber
  let n = 0;
  body.querySelectorAll('.sl-row').forEach(r => { n++; r.querySelector('.sl-num').textContent = n; });
  slCount = n;
  recalc();
}

function clearItems() {
  document.getElementById('items-body').innerHTML = '';
  slCount = 0;
  recalc();
}

/* ── RECALCULATE ── */
function recalc() {
  const body = document.getElementById('items-body');
  let totalNT = 0, totalGR = 0, totalAmt = 0;

  body.querySelectorAll('.sl-row').forEach(slRow => {
    const slId = slRow.dataset.sl;
    let slNT = 0, slGR = 0, slAmt = 0;
    body.querySelectorAll(`[data-parent="${slId}"]`).forEach(sub => {
      const ins = sub.querySelectorAll('input[type="number"]');
      const nt  = parseFloat(ins[0]?.value) || 0;
      const gr  = parseFloat(ins[1]?.value) || 0;
      const pr  = parseFloat(ins[2]?.value) || 0;
      const amt = nt * pr;
      const sa  = sub.querySelector('.sub-amt');
      if (sa) sa.textContent = amt.toFixed(3);
      slNT += nt; slGR += gr; slAmt += amt;
    });
    const slAmtEl = document.getElementById(`${slId}-slamt`);
    if (slAmtEl) slAmtEl.textContent = slAmt.toFixed(3);
    totalNT += slNT; totalGR += slGR; totalAmt += slAmt;
  });

  // Footer totals
  const tn = document.getElementById('tot-nt');
  const tg = document.getElementById('tot-gr');
  const ta = document.getElementById('tot-amt');
  if (tn) tn.textContent = totalNT.toFixed(3) + ' MT';
  if (tg) tg.textContent = totalGR.toFixed(3) + ' MT';
  if (ta) ta.textContent = '$ ' + totalAmt.toFixed(3);

  // Deposits
  let totalDep = 0;
  document.querySelectorAll('.d-val').forEach(i => { totalDep += parseFloat(i.value) || 0; });

  const net = totalAmt - totalDep;
  const dTot = document.getElementById('disp-total');
  const dNet = document.getElementById('disp-net');
  if (dTot) dTot.textContent = '$ ' + totalAmt.toFixed(3);
  if (dNet) dNet.textContent = '$ ' + net.toFixed(3);
}

/* ── DEPOSITS ── */
function addDeposit(val = '', ref = '') {
  const wrap = document.getElementById('deposit-rows');
  const div  = document.createElement('div');
  div.className = 'dep-item';
  div.innerHTML = `
    <input class="d-ref" type="text" placeholder="SC Ref (e.g. 12376)" value="${esc(ref)}" />
    <input class="d-val" type="number" min="0" step="0.01" value="${val||''}"
      placeholder="Amount" oninput="recalc()"
      style="width:100px;text-align:right;background:var(--inp);border:1px solid var(--bdr);
             border-radius:7px;color:var(--txt);font-family:Inter,sans-serif;font-size:.83rem;
             padding:.28rem .5rem;outline:none" />
    <button class="btn btn-del btn-xs" onclick="this.parentElement.remove();recalc()">✕</button>`;
  wrap.appendChild(div);
}

/* ══════════════════════════════════
   COLLECT ALL FORM DATA
══════════════════════════════════ */
function collectData() {
  const body = document.getElementById('items-body');
  const shipments = [];

  body.querySelectorAll('.sl-row').forEach(slRow => {
    const slId = slRow.dataset.sl;
    const ins  = slRow.querySelectorAll('input');
    const items = [];
    body.querySelectorAll(`[data-parent="${slId}"]`).forEach(sub => {
      const si = sub.querySelectorAll('input');
      const nt    = parseFloat(si[1]?.value) || 0;
      const gr    = parseFloat(si[2]?.value) || 0;
      const price = parseFloat(si[3]?.value) || 0;
      items.push({
        name: si[0]?.value || '',
        nt, gr, price,
        amt: nt * price,
        packing: si[4]?.value || '',
        sc:      si[5]?.value || ''
      });
    });
    shipments.push({
      particulars: ins[0]?.value || '',
      container:   ins[1]?.value || '',
      seal:        ins[2]?.value || '',
      items,
      slAmt: items.reduce((s, i) => s + i.amt, 0),
      slNT:  items.reduce((s, i) => s + i.nt,  0),
      slGR:  items.reduce((s, i) => s + i.gr,  0),
    });
  });

  const totalAmt = shipments.reduce((s, sl) => s + sl.slAmt, 0);
  const totalNT  = shipments.reduce((s, sl) => s + sl.slNT,  0);
  const totalGR  = shipments.reduce((s, sl) => s + sl.slGR,  0);

  const deposits = [];
  document.querySelectorAll('.dep-item').forEach(d => {
    const ref = d.querySelector('.d-ref')?.value.trim() || '';
    const val = parseFloat(d.querySelector('.d-val')?.value) || 0;
    if (val > 0) deposits.push({ ref, val });
  });
  const totalDep = deposits.reduce((s, d) => s + d.val, 0);

  return {
    bizName:  gv('biz-name'),
    bizAddr1: gv('biz-addr1'),
    bizAddr2: gv('biz-addr2'),
    bizSign:  gv('biz-sign'),
    invNum:   gv('inv-num'),
    invDate:  gv('inv-date'),
    booking:  gv('booking'),
    shipCo:   gv('ship-co'),
    pol:      gv('pol'),
    pod:      gv('pod'),
    conName:  gv('con-name'),
    conAddr:  gv('con-addr'),
    conTel:   gv('con-tel'),
    conFax:   gv('con-fax'),
    conEmail: gv('con-email'),
    conContact: gv('con-contact'),
    poNums:   gv('po-nums'),
    bankName:    gv('bank-name'),
    bankAcc:     gv('bank-acc'),
    bankBank:    gv('bank-bank'),
    bankAddr:    gv('bank-addr'),
    bankRouting: gv('bank-routing'),
    bankSwift:   gv('bank-swift'),
    certText:    gv('cert-text'),
    status:      gv('inv-status'),
    shipments, totalAmt, totalNT, totalGR,
    deposits, totalDep,
    netReceivable: totalAmt - totalDep,
    signatureDataURL: sigURL || '',
    logoDataURL:      logoURL || '',
  };
}

/* ── GET VALUE HELPER ── */
function gv(id) {
  return (document.getElementById(id)?.value || '').trim();
}

/* ══════════════════════════════════
   SAVE TO DATABASE
══════════════════════════════════ */
async function saveInvoice() {
  const d = collectData();
  if (!d.invNum)   { showToast('⚠ Invoice number required', 'warn'); return; }
  if (!d.conName)  { showToast('⚠ Consignee name required', 'warn'); return; }
  if (!d.shipments.length) { showToast('⚠ Add at least one shipment', 'warn'); return; }

  const btn = document.getElementById('btn-save');
  const sp  = document.getElementById('save-spin');
  btn.disabled = true;
  if (sp) sp.style.display = 'inline-block';
  setSaveStatus('Saving…');

  try {
    let result;
    if (editingId) {
      result = await Api.update(editingId, d);
    } else {
      result = await Api.create(d);
    }
    if (!result.success) throw new Error(result.message);

    editingId = result.data._id;
    setSaveStatus(`✓ Saved (${editingId.slice(-6)})`);
    saveToLocal(d);           // also keep local backup
    showToast(editingId ? '✓ Invoice updated!' : '✓ Invoice saved to database!');
    renderHistory();
  } catch (e) {
    // Fallback to localStorage if DB unavailable
    saveToLocal(d);
    setSaveStatus('✓ Saved locally (DB offline)');
    showToast('💾 Saved locally (DB offline)', 'warn');
    renderHistory();
  } finally {
    btn.disabled = false;
    if (sp) sp.style.display = 'none';
  }
}

/* ── LOCAL BACKUP ── */
function saveToLocal(d) {
  const entry = {
    id: Date.now(), invNum: d.invNum, conName: d.conName,
    invDate: d.invDate, net: d.netReceivable, mongoId: editingId,
    data: d
  };
  localHistory = localHistory.filter(h => h.invNum !== d.invNum);
  localHistory.unshift(entry);
  if (localHistory.length > 50) localHistory.pop();
  localStorage.setItem('ifHistory', JSON.stringify(localHistory));
}

function setSaveStatus(msg) {
  const el = document.getElementById('save-status');
  if (el) el.textContent = msg;
}

/* ══════════════════════════════════
   LOAD FROM DB or LOCAL
══════════════════════════════════ */
async function renderHistory() {
  const wrap  = document.getElementById('hist-list');
  const count = document.getElementById('hist-count');
  if (!wrap) return;

  // Try DB first
  let items = [];
  try {
    const res = await Api.getAll();
    if (res.success) items = res.data;
  } catch (e) {
    items = localHistory;
  }

  if (count) count.textContent = `${items.length} saved`;
  if (!items.length) {
    wrap.innerHTML = '<div class="empty"><div class="ei">📄</div>No saved invoices yet.</div>';
    return;
  }

  wrap.innerHTML = '<div class="hist-list">' + items.map(inv => {
    const id  = inv._id || inv.id || inv.mongoId || '';
    const net = inv.netReceivable ?? inv.net ?? 0;
    const st  = inv.status || 'draft';
    return `
      <div class="hist-item">
        <div class="hist-info">
          <strong>${esc(inv.invNum)} — ${esc(inv.conName || '—')}</strong>
          <span>${inv.invDate || 'No date'} &nbsp;·&nbsp; <span class="badge badge-${st}">${st}</span></span>
        </div>
        <div style="display:flex;gap:.45rem;align-items:center;flex-wrap:wrap">
          <span class="hist-amt">$ ${(+net).toFixed(2)}</span>
          <button class="btn btn-ghost btn-sm" onclick="loadInvoice('${id}')">📂 Load</button>
          <button class="btn btn-ghost btn-sm" onclick="openSC('${id}','${esc(inv.invNum)}','${esc(inv.conName||'')}')">📜 SC</button>
          <button class="btn btn-del  btn-sm" onclick="deleteInvoice('${id}',this)">✕</button>
        </div>
      </div>`;
  }).join('') + '</div>';
}

async function loadInvoice(id) {
  let d;
  // Try DB
  try {
    const res = await Api.getOne(id);
    if (res.success) { d = res.data; editingId = id; }
  } catch (e) { /* fall through */ }

  // Fallback to local
  if (!d) {
    const entry = localHistory.find(h => String(h.id) === String(id) || h.mongoId === id);
    if (entry) d = entry.data;
  }
  if (!d) { showToast('Invoice not found', 'warn'); return; }

  fillForm(d);
  showToast('✓ Invoice loaded for editing');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function fillForm(d) {
  const sv = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
  sv('biz-name', d.bizName); sv('biz-addr1', d.bizAddr1); sv('biz-addr2', d.bizAddr2);
  sv('biz-sign', d.bizSign); sv('inv-num',   d.invNum);   sv('inv-date', d.invDate);
  sv('booking',  d.booking); sv('ship-co',   d.shipCo);   sv('pol',  d.pol); sv('pod', d.pod);
  sv('con-name', d.conName); sv('con-addr',  d.conAddr);  sv('con-tel',  d.conTel);
  sv('con-fax',  d.conFax);  sv('con-email', d.conEmail); sv('con-contact', d.conContact);
  sv('po-nums',  d.poNums);  sv('bank-name', d.bankName); sv('bank-acc', d.bankAcc);
  sv('bank-bank',d.bankBank);sv('bank-addr', d.bankAddr); sv('bank-routing', d.bankRouting);
  sv('bank-swift',d.bankSwift); sv('cert-text', d.certText); sv('inv-status', d.status||'draft');

  clearItems();
  (d.shipments || []).forEach(sl => addShipment(sl));

  document.getElementById('deposit-rows').innerHTML = '';
  if (d.deposits?.length) d.deposits.forEach(dep => addDeposit(dep.val, dep.ref));
  else { addDeposit('', ''); addDeposit('', ''); }

  if (d.logoDataURL) {
    logoURL = d.logoDataURL;
    const prev = document.getElementById('logo-prev');
    const ph   = document.getElementById('logo-ph');
    if (prev) { prev.src = logoURL; prev.style.display = 'block'; }
    if (ph) ph.style.display = 'none';
  }
  recalc();
}

async function deleteInvoice(id, btn) {
  if (!confirm('Delete this invoice?')) return;
  btn.disabled = true;
  try {
    await Api.remove(id);
    localHistory = localHistory.filter(h => h.mongoId !== id && String(h.id) !== String(id));
    localStorage.setItem('ifHistory', JSON.stringify(localHistory));
    renderHistory();
    showToast('✓ Deleted');
  } catch (e) {
    localHistory = localHistory.filter(h => String(h.id) !== String(id));
    localStorage.setItem('ifHistory', JSON.stringify(localHistory));
    renderHistory();
    showToast('✓ Deleted locally');
    btn.disabled = false;
  }
}

/* ══════════════════════════════════
   SALES CONTRACT — open SC page
══════════════════════════════════ */
function openSCFromForm() {
  // Save current form data to sessionStorage then open SC page
  const d = collectData();
  sessionStorage.setItem('scInvoiceData', JSON.stringify(d));
  window.open('pages/sales-contract.html', '_blank');
}

function openSC(mongoId, invNum, conName) {
  // Open SC page with reference to this invoice
  const url = `pages/sales-contract.html?invId=${mongoId}&invNum=${encodeURIComponent(invNum)}&conName=${encodeURIComponent(conName)}`;
  window.open(url, '_blank');
}

/* ══════════════════════════════════
   PREVIEW MODAL
══════════════════════════════════ */
function previewInvoice() {
  const d = collectData();
  document.getElementById('print-area').innerHTML = buildPrintHTML(d);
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
   BUILD PREVIEW HTML
══════════════════════════════════ */
function buildPrintHTML(d) {
  const fmtDate = s => s ? new Date(s + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }) : '—';
  const f3 = n => (+n || 0).toFixed(3);
  const f2 = n => (+n || 0).toFixed(2);

  const logoHtml = d.logoDataURL
    ? `<img src="${d.logoDataURL}" style="max-height:65px;max-width:160px;object-fit:contain" />`
    : `<div style="font-family:Georgia,serif;font-size:1.6rem;font-weight:700;color:#c9a84c">${esc(d.bizName)}</div>`;

  const poTags = (d.poNums || '').split('\n').filter(p => p.trim())
    .map(p => `<span style="font-size:9px;background:#f5eedc;border:1px solid #d8c898;border-radius:4px;padding:2px 8px;color:#6a5010;font-weight:600;margin:2px;display:inline-block">${esc(p.trim())}</span>`).join('');

  let slRows = ''; let slN = 0;
  (d.shipments || []).forEach(sl => {
    slN++;
    slRows += `<tr style="background:#fdf8ef">
      <td style="text-align:center;font-weight:700;color:#8a6d20">${slN}</td>
      <td colspan="3"><strong>${esc(sl.particulars)}</strong><br>
        <span style="font-size:9px;color:#888">${esc(sl.container)}${sl.seal ? ' · Seal: ' + esc(sl.seal) : ''}</span>
      </td>
      <td style="text-align:right;font-weight:700">${f3(sl.slNT)}</td>
      <td style="text-align:right;font-weight:700">${f3(sl.slGR)}</td>
      <td></td>
      <td style="text-align:right;font-weight:700">$ ${f2(sl.slAmt)}</td>
      <td colspan="2"></td>
    </tr>`;
    sl.items.forEach(it => {
      slRows += `<tr>
        <td></td>
        <td colspan="3" style="padding-left:18px;font-style:italic;color:#444;font-size:10px">${esc(it.name)}</td>
        <td style="text-align:right">${f3(it.nt)}</td>
        <td style="text-align:right">${f3(it.gr)}</td>
        <td style="text-align:right">$ ${f2(it.price)}</td>
        <td style="text-align:right;font-weight:600">$ ${f2(it.amt)}</td>
        <td style="font-size:9px">${esc(it.packing)}</td>
        <td style="font-size:9px">${esc(it.sc)}</td>
      </tr>`;
    });
  });

  const depRows = (d.deposits || []).map(dep =>
    `<div style="display:flex;justify-content:space-between;padding:3px 0;font-size:10.5px;color:#b03030">
      <span>Less: Deposit Received${dep.ref ? ' (' + esc(dep.ref) + ')' : ''}</span>
      <span>- $ ${f2(dep.val)}</span>
    </div>`
  ).join('');

  const sigHtml = d.signatureDataURL
    ? `<img src="${d.signatureDataURL}" style="max-height:50px;display:block;margin-bottom:4px">`
    : `<div style="width:160px;border-bottom:1.5px solid #c9a84c;margin-bottom:4px"></div>`;

  return `
  <div style="display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px double #8a6d20;padding-bottom:14px;margin-bottom:14px">
    <div>
      <div style="font-size:10px;color:#8a6d20;font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-bottom:4px">BENEFICIARY:</div>
      ${logoHtml}
      <div style="font-size:10px;color:#444;margin-top:4px;line-height:1.7">${esc(d.bizAddr1)}<br>${esc(d.bizAddr2)}</div>
    </div>
    <div style="text-align:right">
      <div style="font-family:Georgia,serif;font-size:22px;font-weight:700;color:#111">INVOICE</div>
      <div style="font-size:10.5px;color:#8a6d20;font-weight:600;letter-spacing:.06em"># ${esc(d.invNum)}</div>
      <table style="margin-left:auto;font-size:10px;border-collapse:collapse;margin-top:6px">
        <tr><td style="color:#8a6d20;font-weight:600;text-align:right;padding-right:8px">Date:</td><td><strong>${fmtDate(d.invDate)}</strong></td></tr>
        <tr><td style="color:#8a6d20;font-weight:600;text-align:right;padding-right:8px">Booking #</td><td>${esc(d.booking)}</td></tr>
        <tr><td style="color:#8a6d20;font-weight:600;text-align:right;padding-right:8px">Shipping Co.:</td><td>${esc(d.shipCo)}</td></tr>
        <tr><td style="color:#8a6d20;font-weight:600;text-align:right;padding-right:8px">POL:</td><td>${esc(d.pol)}</td></tr>
        <tr><td style="color:#8a6d20;font-weight:600;text-align:right;padding-right:8px">POD:</td><td>${esc(d.pod)}</td></tr>
      </table>
    </div>
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">
    <div style="border:1px solid #d8c898;border-radius:6px;padding:9px 11px">
      <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#8a6d20;margin-bottom:5px">CONSIGNEE:</div>
      <div style="font-size:10.5px;color:#333;line-height:1.65">
        <strong>${esc(d.conName)}</strong><br>
        ${esc(d.conAddr).replace(/\n/g, '<br>')}
        ${d.conTel ? '<br>Tel: ' + esc(d.conTel) : ''}${d.conFax ? ', Fax: ' + esc(d.conFax) : ''}
        ${d.conEmail ? '<br>Email: ' + esc(d.conEmail) : ''}
        ${d.conContact ? '<br>Contact: <strong>' + esc(d.conContact) + '</strong>' : ''}
      </div>
    </div>
    <div style="border:1px solid #d8c898;border-radius:6px;padding:9px 11px">
      <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#8a6d20;margin-bottom:6px">PURCHASE ORDER #</div>
      <div>${poTags || '<span style="color:#aaa;font-size:10px">—</span>'}</div>
    </div>
  </div>

  <table style="width:100%;border-collapse:collapse;margin-bottom:10px;font-size:10px">
    <thead>
      <tr style="background:#c9a84c">
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:left;width:30px">SL</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:left">Particulars / Container</th>
        <th colspan="2" style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase"></th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:right">NT WT MT</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:right">GR WT MT</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:right">Price $</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase;text-align:right">Amount $</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase">Packing</th>
        <th style="padding:5px 7px;color:#140e00;font-size:8.5px;text-transform:uppercase">SC #</th>
      </tr>
    </thead>
    <tbody>
      ${slRows || '<tr><td colspan="10" style="text-align:center;padding:14px;color:#aaa">No items added</td></tr>'}
    </tbody>
    <tfoot>
      <tr style="background:#f5eedc">
        <td colspan="4" style="padding:5px 7px;font-weight:700;font-size:10.5px">TOTAL AMOUNT: CNF:</td>
        <td style="text-align:right;padding:5px 7px;font-weight:700">${f3(d.totalNT)}</td>
        <td style="text-align:right;padding:5px 7px;font-weight:700">${f3(d.totalGR)}</td>
        <td></td>
        <td style="text-align:right;padding:5px 7px;font-weight:700;color:#8a6d20">$ ${f2(d.totalAmt)}</td>
        <td colspan="2"></td>
      </tr>
    </tfoot>
  </table>

  <div style="display:flex;justify-content:flex-end;margin-bottom:10px">
    <div style="min-width:280px;border:1px solid #d8c898;border-radius:5px;overflow:hidden">
      <div style="display:flex;justify-content:space-between;padding:5px 10px;font-size:10.5px;border-bottom:1px solid #e8ddc8">
        <span style="color:#666">Total Amount</span><span style="font-weight:600">$ ${f2(d.totalAmt)}</span>
      </div>
      ${depRows}
      <div style="display:flex;justify-content:space-between;padding:7px 10px;font-size:12px;font-weight:700;background:#f5eedc;border-top:2px solid #c9a84c">
        <span>NET RECEIVABLE</span><span>$ ${f2(d.netReceivable)}</span>
      </div>
    </div>
  </div>

  <div style="font-size:10px;font-weight:600;font-style:italic;color:#333;padding:7px 10px;border:1px solid #d8c898;border-radius:5px;background:#fdf8ef;margin-bottom:10px">
    ${esc(d.certText)}
  </div>

  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;border-top:1px solid #d8c898;padding-top:10px">
    <div>
      <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#8a6d20;margin-bottom:6px">
        FOR ${esc(d.bizName)},
      </div>
      ${sigHtml}
      <div style="font-size:10px;color:#333;font-weight:600">${esc(d.bizSign) || 'AUTHORISED SIGNATORY'}</div>
      <div style="font-size:8.5px;color:#888">AUTHORISED SIGNATORY</div>
    </div>
    <div>
      <div style="font-size:8.5px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:#8a6d20;margin-bottom:5px">BANK DETAILS:</div>
      <div style="font-size:10.5px;color:#333;line-height:1.8">
        <strong>NAME OF ACCOUNT:</strong> ${esc(d.bankName)}<br>
        <strong>Account #</strong> ${esc(d.bankAcc)}<br>
        <strong>Bank Name:</strong> ${esc(d.bankBank)}<br>
        ${d.bankAddr ? '<strong>Bank Address:</strong> ' + esc(d.bankAddr) + '<br>' : ''}
        ${d.bankRouting ? '<strong>ROUTING # / ABA#</strong> ' + esc(d.bankRouting) + '<br>' : ''}
        ${d.bankSwift ? '<strong>SWIFT:</strong> ' + esc(d.bankSwift) : ''}
      </div>
    </div>
  </div>`;
}

/* ══════════════════════════════════
   PDF (jsPDF)
══════════════════════════════════ */
function downloadPDF() {
  const d = collectData();
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ orientation: 'l', unit: 'mm', format: 'a4' });
  const W = 297, PL = 12, PR = 12;
  let y = 12;

  // Gold header
  doc.setFillColor(201, 168, 76); doc.rect(0, 0, W, 28, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(20, 14, 0);
  doc.text('INVOICE', W - PR, 16, { align: 'right' });
  doc.setFontSize(10); doc.setFont('helvetica', 'normal');
  doc.text(`# ${d.invNum}`, W - PR, 23, { align: 'right' });

  if (d.logoDataURL) { try { doc.addImage(d.logoDataURL, 'PNG', PL, 5, 36, 17); } catch (e) {} }
  else {
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12);
    doc.text(d.bizName || 'Company', PL, 17);
  }

  y = 34;
  doc.setFontSize(8.5); doc.setTextColor(60, 60, 60);
  [[`Date: ${d.invDate}`,           `Booking #: ${d.booking}`],
   [`Shipping: ${d.shipCo}`,        `POL: ${d.pol}  |  POD: ${d.pod}`]
  ].forEach(([l, r]) => { doc.text(l, PL, y); doc.text(r, W / 2, y); y += 5; });

  y += 2;
  // Consignee
  doc.setFillColor(253, 248, 240); doc.roundedRect(PL, y - 3, 130, 28, 2, 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(138, 109, 32);
  doc.text('CONSIGNEE:', PL + 3, y + 1);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(9); doc.setTextColor(20, 14, 0);
  doc.text(d.conName, PL + 3, y + 7);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(70, 70, 70);
  (d.conAddr || '').split('\n').slice(0, 3).forEach((l, i) => doc.text(l, PL + 3, y + 13 + i * 4));

  // PO Box
  doc.setFillColor(253, 248, 240); doc.roundedRect(PL + 134, y - 3, W - PL - 134 - PR, 28, 2, 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(138, 109, 32);
  doc.text('P.O. NUMBERS:', PL + 137, y + 1);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(40, 40, 40);
  (d.poNums || '').split('\n').slice(0, 5).forEach((p, i) => doc.text(p.trim(), PL + 137, y + 7 + i * 4.5));

  y += 34;

  // Table
  const head = [['SL', 'Particulars', 'Container', 'Seal', 'NT WT MT', 'GR WT MT', 'Price $', 'Amount $', 'Packing', 'SC']];
  const body = [];
  let sln = 0;
  d.shipments.forEach(sl => {
    sln++;
    body.push([{ content: String(sln), styles: { fontStyle: 'bold', halign: 'center', fillColor: [253, 248, 240] } },
      { content: sl.particulars, styles: { fontStyle: 'bold', fillColor: [253, 248, 240] } },
      { content: sl.container,   styles: { fillColor: [253, 248, 240] } },
      { content: sl.seal,        styles: { fillColor: [253, 248, 240] } },
      { content: sl.slNT.toFixed(3), styles: { halign: 'right', fillColor: [253, 248, 240] } },
      { content: sl.slGR.toFixed(3), styles: { halign: 'right', fillColor: [253, 248, 240] } },
      { content: '', styles: { fillColor: [253, 248, 240] } },
      { content: sl.slAmt.toFixed(2), styles: { halign: 'right', fontStyle: 'bold', fillColor: [253, 248, 240] } },
      { content: '', styles: { fillColor: [253, 248, 240] } },
      { content: '', styles: { fillColor: [253, 248, 240] } }]);
    sl.items.forEach(it => body.push([
      '', { content: '  ' + it.name, styles: { fontStyle: 'italic', textColor: [80, 80, 80] } },
      '', '',
      { content: it.nt.toFixed(3),    styles: { halign: 'right' } },
      { content: it.gr.toFixed(3),    styles: { halign: 'right' } },
      { content: '$ ' + it.price.toFixed(2), styles: { halign: 'right' } },
      { content: it.amt.toFixed(2),   styles: { halign: 'right' } },
      it.packing, it.sc
    ]));
  });
  body.push([
    { content: 'TOTAL CNF:', colSpan: 4, styles: { fontStyle: 'bold', fillColor: [201, 168, 76], textColor: [20, 14, 0] } },
    { content: d.totalNT.toFixed(3), styles: { halign: 'right', fontStyle: 'bold', fillColor: [201, 168, 76], textColor: [20, 14, 0] } },
    { content: d.totalGR.toFixed(3), styles: { halign: 'right', fontStyle: 'bold', fillColor: [201, 168, 76], textColor: [20, 14, 0] } },
    { content: '', styles: { fillColor: [201, 168, 76] } },
    { content: '$ ' + d.totalAmt.toFixed(2), styles: { halign: 'right', fontStyle: 'bold', fillColor: [201, 168, 76], textColor: [20, 14, 0] } },
    { content: '', colSpan: 2, styles: { fillColor: [201, 168, 76] } }
  ]);

  doc.autoTable({
    startY: y, head, body, theme: 'grid',
    headStyles: { fillColor: [201, 168, 76], textColor: [20, 14, 0], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fontSize: 8, textColor: [40, 40, 40] },
    columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 4: { halign: 'right' }, 5: { halign: 'right' }, 6: { halign: 'right' }, 7: { halign: 'right' } },
    margin: { left: PL, right: PR },
  });

  y = doc.lastAutoTable.finalY + 6;
  const tX = W - PR - 80;

  d.deposits.forEach(dep => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(160, 40, 40);
    doc.text(`Less: Deposit${dep.ref ? ' (' + dep.ref + ')' : ''}`, tX, y);
    doc.text(`- $ ${dep.val.toFixed(2)}`, W - PR, y, { align: 'right' }); y += 5.5;
  });

  doc.setFillColor(201, 168, 76); doc.roundedRect(tX - 3, y - 3.5, W - PR - tX + 3 + PR, 9, 2, 2, 'F');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.setTextColor(20, 14, 0);
  doc.text('NET RECEIVABLE', tX, y + 2.5);
  doc.text(`$ ${d.netReceivable.toFixed(2)}`, W - PR, y + 2.5, { align: 'right' });
  y += 12;

  doc.setFillColor(253, 248, 240); doc.roundedRect(PL, y - 3, 170, 9, 2, 2, 'F');
  doc.setFont('helvetica', 'bolditalic'); doc.setFontSize(8.5); doc.setTextColor(80, 60, 20);
  doc.text(d.certText, PL + 4, y + 2.5);
  y += 13;

  if (d.signatureDataURL) { try { doc.addImage(d.signatureDataURL, 'PNG', PL, y, 44, 15); } catch (e) {} }
  doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(138, 109, 32);
  doc.text(`FOR  ${d.bizName},`, PL, y + (d.signatureDataURL ? 17 : 0));
  doc.setFont('helvetica', 'normal'); doc.setTextColor(40, 40, 40);
  doc.text(d.bizSign || 'AUTHORISED SIGNATORY', PL, y + (d.signatureDataURL ? 23 : 6));

  const bX = W / 2;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(7.5); doc.setTextColor(138, 109, 32);
  doc.text('BANK DETAILS:', bX, y);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(40, 40, 40);
  [
    `NAME OF ACCOUNT: ${d.bankName}`, `Account # ${d.bankAcc}`,
    `Bank Name: ${d.bankBank}`, d.bankAddr,
    `ROUTING # / ABA#: ${d.bankRouting}`, `SWIFT: ${d.bankSwift}`
  ].filter(Boolean).forEach((l, i) => doc.text(l, bX, y + 5 + i * 4.5));

  doc.save(`Invoice_${d.invNum || 'export'}.pdf`);
  showToast('✓ PDF downloaded!');
}

/* ── EXCEL ── */
function downloadExcel() {
  const d = collectData();
  const wb = XLSX.utils.book_new();
  const rows = [
    ['INVOICE'],
    ['Invoice #', d.invNum, '', 'Date', d.invDate],
    ['Booking #', d.booking, '', 'Shipping Co', d.shipCo],
    ['POL', d.pol, '', 'POD', d.pod],
    [],
    ['BENEFICIARY:', d.bizName], [d.bizAddr1], [d.bizAddr2], [],
    ['CONSIGNEE:', d.conName], [d.conAddr],
    ['Tel:', d.conTel, 'Fax:', d.conFax, 'Email:', d.conEmail], [],
    ['P.O. Numbers:', (d.poNums || '').replace(/\n/g, ', ')], [],
    ['SL#', 'Particulars', 'Container #', 'Seal #', 'NT WT MT', 'GR WT MT', 'Price $', 'Amount $', 'Packing', 'SC #'],
  ];
  let sln = 0;
  d.shipments.forEach(sl => {
    sln++;
    rows.push([sln, sl.particulars, sl.container, sl.seal, sl.slNT.toFixed(3), sl.slGR.toFixed(3), '', sl.slAmt.toFixed(2), '', '']);
    sl.items.forEach(it => rows.push(['', '  ' + it.name, '', '', it.nt.toFixed(3), it.gr.toFixed(3), '$ ' + it.price.toFixed(2), it.amt.toFixed(2), it.packing, it.sc]));
  });
  rows.push([]);
  rows.push(['TOTAL CNF:', '', '', '', d.totalNT.toFixed(3), d.totalGR.toFixed(3), '', '$ ' + d.totalAmt.toFixed(2)]);
  d.deposits.forEach(dep => rows.push([`Less: Deposit (${dep.ref || ''})`, '', '', '', '', '', '', '- $ ' + dep.val.toFixed(2)]));
  rows.push(['NET RECEIVABLE:', '', '', '', '', '', '', '$ ' + d.netReceivable.toFixed(2)]);
  rows.push([], [d.certText]);
  rows.push([], ['BANK DETAILS:'], ['Name of Account:', d.bankName], ['Account #:', d.bankAcc],
    ['Bank:', d.bankBank], ['Routing/ABA#:', d.bankRouting], ['SWIFT:', d.bankSwift]);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [{ wch: 5 }, { wch: 28 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 12 }, { wch: 13 }, { wch: 12 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws, 'Invoice');
  XLSX.writeFile(wb, `Invoice_${d.invNum || 'export'}.xlsx`);
  showToast('✓ Excel downloaded!');
}

/* ── RESET ── */
function resetForm() {
  if (!confirm('Reset all fields?')) return;
  ['biz-name', 'biz-addr1', 'biz-addr2', 'biz-sign', 'booking', 'ship-co', 'pol', 'pod',
   'con-name', 'con-addr', 'con-tel', 'con-fax', 'con-email', 'con-contact', 'po-nums',
   'bank-name', 'bank-acc', 'bank-bank', 'bank-addr', 'bank-routing', 'bank-swift'
  ].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  document.getElementById('inv-date').value = new Date().toISOString().split('T')[0];
  document.getElementById('cert-text').value = 'WE HEREBY CERTIFY THAT GOODS ARE OF U.S.A. ORIGIN.';
  document.getElementById('inv-status').value = 'draft';
  autoNum(); clearItems(); clearSig(); clearLogoFn();
  document.getElementById('deposit-rows').innerHTML = '';
  addDeposit('', ''); addDeposit('', ''); recalc();
  editingId = null; setSaveStatus('');
  showToast('✓ Form reset!');
}

/* ── LOGO ── */
function initLogo() {
  const inp = document.getElementById('logo-inp');
  if (inp) inp.addEventListener('change', e => handleLogo(e.target));
}
function handleLogo(inp) {
  const f = inp.files[0]; if (!f) return;
  if (f.size > 2 * 1024 * 1024) { showToast('⚠ Logo must be under 2MB', 'warn'); return; }
  const r = new FileReader();
  r.onload = e => {
    logoURL = e.target.result;
    const prev = document.getElementById('logo-prev');
    const ph   = document.getElementById('logo-ph');
    if (prev) { prev.src = logoURL; prev.style.display = 'block'; }
    if (ph) ph.style.display = 'none';
  };
  r.readAsDataURL(f);
}
function clearLogoFn() {
  logoURL = null;
  const inp  = document.getElementById('logo-inp');
  const prev = document.getElementById('logo-prev');
  const ph   = document.getElementById('logo-ph');
  if (inp)  inp.value = '';
  if (prev) prev.style.display = 'none';
  if (ph)   ph.style.display = 'block';
}

/* ── SIGNATURE ── */
function initSig() {
  const c    = document.getElementById('sig-canvas'); if (!c) return;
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
    [lx, ly] = [x, y]; sigURL = c.toDataURL();
  };
  c.addEventListener('mousemove',  draw);
  c.addEventListener('touchmove',  draw, { passive: false });
  ['mouseup', 'touchend'].forEach(ev => c.addEventListener(ev, () => dr = false));
}
function clearSig() {
  const c = document.getElementById('sig-canvas'); if (!c) return;
  c.getContext('2d').clearRect(0, 0, c.width, c.height);
  sigURL = null;
}

/* ── TOAST ── */
function showToast(msg, type = 'ok') {
  const t = document.getElementById('toast');
  if (!t) return;
  document.getElementById('t-ico').textContent  = type === 'warn' ? '⚠' : '✓';
  document.getElementById('t-msg').textContent  = msg;
  t.style.borderColor = type === 'warn' ? 'rgba(234,179,8,.5)' : 'rgba(201,168,76,.42)';
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3400);
}

/* ── UTILS ── */
function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}