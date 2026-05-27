/**
 * ═══════════════════════════════════════════════
 *  InvoiceForge — Backend Server
 *  File: server.js
 *  Stack: Node.js + Express + MongoDB (Mongoose)
 * ═══════════════════════════════════════════════
 */

const express  = require('express');
const mongoose = require('mongoose');
const cors     = require('cors');
const path     = require('path');
require('dotenv').config();

const app = express();

/* ════════════════════════════════
   MIDDLEWARE
════════════════════════════════ */
app.use(cors());
app.use(express.json({ limit: '20mb' }));     // large limit for base64 signatures/logos
app.use(express.urlencoded({ extended: true }));

// Serve frontend from /public folder
app.use(express.static(path.join(__dirname, 'public')));

/* ════════════════════════════════
   MONGODB CONNECTION
════════════════════════════════ */
const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/invoiceforge';

mongoose.connect(MONGO_URI)
  .then(() => console.log(`✅  MongoDB connected → ${MONGO_URI}`))
  .catch(err => { console.error('❌  MongoDB error:', err.message); process.exit(1); });

/* ════════════════════════════════
   SCHEMAS & MODELS
════════════════════════════════ */

/* ── Sub-item (Aluminium Engines etc.) ── */
const subItemSchema = new mongoose.Schema({
  name:    { type: String, default: '' },
  nt:      { type: Number, default: 0 },
  gr:      { type: Number, default: 0 },
  price:   { type: Number, default: 0 },
  amt:     { type: Number, default: 0 },
  packing: { type: String, default: '' },
  sc:      { type: String, default: '' },
}, { _id: false });

/* ── Shipment (one SL row) ── */
const shipmentSchema = new mongoose.Schema({
  particulars: { type: String, default: '' },
  container:   { type: String, default: '' },
  seal:        { type: String, default: '' },
  items:       [subItemSchema],
  slAmt:       { type: Number, default: 0 },
  slNT:        { type: Number, default: 0 },
  slGR:        { type: Number, default: 0 },
}, { _id: false });

/* ── Deposit ── */
const depositSchema = new mongoose.Schema({
  ref: { type: String, default: '' },
  val: { type: Number, default: 0 },
}, { _id: false });

/* ════════════
   INVOICE MODEL
════════════ */
const invoiceSchema = new mongoose.Schema({
  // Seller
  bizName:  { type: String, required: true },
  bizAddr1: { type: String, default: '' },
  bizAddr2: { type: String, default: '' },
  bizSign:  { type: String, default: '' },

  // Invoice meta
  invNum:  { type: String, required: true, unique: true },
  invDate: { type: String, default: '' },
  booking: { type: String, default: '' },
  shipCo:  { type: String, default: '' },
  pol:     { type: String, default: '' },
  pod:     { type: String, default: '' },
  status:  { type: String, enum: ['draft','sent','paid'], default: 'draft' },

  // Buyer
  conName:    { type: String, required: true },
  conAddr:    { type: String, default: '' },
  conTel:     { type: String, default: '' },
  conFax:     { type: String, default: '' },
  conEmail:   { type: String, default: '' },
  conContact: { type: String, default: '' },
  poNums:     { type: String, default: '' },

  // Bank
  bankName:    { type: String, default: '' },
  bankAcc:     { type: String, default: '' },
  bankBank:    { type: String, default: '' },
  bankAddr:    { type: String, default: '' },
  bankRouting: { type: String, default: '' },
  bankSwift:   { type: String, default: '' },
  certText:    { type: String, default: '' },

  // Data
  shipments:     [shipmentSchema],
  totalAmt:      { type: Number, default: 0 },
  totalNT:       { type: Number, default: 0 },
  totalGR:       { type: Number, default: 0 },
  deposits:      [depositSchema],
  totalDep:      { type: Number, default: 0 },
  netReceivable: { type: Number, default: 0 },

  // Assets (base64)
  signatureDataURL: { type: String, default: '' },
  logoDataURL:      { type: String, default: '' },

}, { timestamps: true });

const Invoice = mongoose.model('Invoice', invoiceSchema);

/* ════════════════
   SALES CONTRACT MODEL
════════════════ */
const salesContractSchema = new mongoose.Schema({
  scNum:     { type: String, required: true, unique: true },
  scDate:    { type: String, default: '' },
  refInvNum: { type: String, default: '' },   // linked invoice number
  scType:    { type: String, default: 'CNF' },

  // Seller
  selName:  { type: String, default: '' },
  selAddr1: { type: String, default: '' },
  selAddr2: { type: String, default: '' },
  selRep:   { type: String, default: '' },

  // Buyer
  buyName:  { type: String, default: '' },
  buyAddr:  { type: String, default: '' },
  buyTel:   { type: String, default: '' },
  buyFax:   { type: String, default: '' },
  buyEmail: { type: String, default: '' },
  buyRep:   { type: String, default: '' },

  // Goods
  material:   { type: String, default: '' },
  priceMT:    { type: Number, default: 0 },
  qtyMT:      { type: Number, default: 0 },
  totalValue: { type: Number, default: 0 },
  pol:        { type: String, default: '' },
  pod:        { type: String, default: '' },
  shipDate:   { type: String, default: '' },
  origin:     { type: String, default: 'U.S.A.' },
  deposit:    { type: Number, default: 0 },
  balance:    { type: Number, default: 0 },

  // Terms
  payTerms: { type: String, default: '' },
  addlCond: { type: String, default: '' },
  certText: { type: String, default: '' },

  // Signatures
  sigSellerURL: { type: String, default: '' },
  sigBuyerURL:  { type: String, default: '' },

}, { timestamps: true });

const SalesContract = mongoose.model('SalesContract', salesContractSchema);

/* ════════════════════════════════
   INVOICE ROUTES
════════════════════════════════ */

// GET all invoices (no signature blob in list)
app.get('/api/invoices', async (req, res) => {
  try {
    const { status, search } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { invNum:  { $regex: search, $options: 'i' } },
        { conName: { $regex: search, $options: 'i' } },
      ];
    }
    const docs = await Invoice.find(filter)
      .sort({ createdAt: -1 })
      .select('-signatureDataURL -logoDataURL');
    res.json({ success: true, count: docs.length, data: docs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET one invoice (full data)
app.get('/api/invoices/:id', async (req, res) => {
  try {
    const doc = await Invoice.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Invoice not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST create
app.post('/api/invoices', async (req, res) => {
  try {
    const doc = new Invoice(req.body);
    const saved = await doc.save();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    if (err.code === 11000)
      return res.status(400).json({ success: false, message: `Invoice number "${req.body.invNum}" already exists.` });
    res.status(500).json({ success: false, message: err.message });
  }
});

// PUT update
app.put('/api/invoices/:id', async (req, res) => {
  try {
    const doc = await Invoice.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    if (err.code === 11000)
      return res.status(400).json({ success: false, message: 'Invoice number already exists.' });
    res.status(500).json({ success: false, message: err.message });
  }
});

// PATCH status only
app.patch('/api/invoices/:id/status', async (req, res) => {
  try {
    const doc = await Invoice.findByIdAndUpdate(req.params.id, { status: req.body.status }, { new: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// DELETE
app.delete('/api/invoices/:id', async (req, res) => {
  try {
    const doc = await Invoice.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Invoice deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/* ════════════════════════════════
   SALES CONTRACT ROUTES
════════════════════════════════ */

app.get('/api/sales-contracts', async (req, res) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search) {
      filter.$or = [
        { scNum:   { $regex: search, $options: 'i' } },
        { buyName: { $regex: search, $options: 'i' } },
      ];
    }
    const docs = await SalesContract.find(filter)
      .sort({ createdAt: -1 })
      .select('-sigSellerURL -sigBuyerURL');
    res.json({ success: true, count: docs.length, data: docs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/sales-contracts/:id', async (req, res) => {
  try {
    const doc = await SalesContract.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Contract not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/sales-contracts', async (req, res) => {
  try {
    const doc = new SalesContract(req.body);
    const saved = await doc.save();
    res.status(201).json({ success: true, data: saved });
  } catch (err) {
    if (err.code === 11000)
      return res.status(400).json({ success: false, message: `Contract number "${req.body.scNum}" already exists.` });
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/sales-contracts/:id', async (req, res) => {
  try {
    const doc = await SalesContract.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/sales-contracts/:id', async (req, res) => {
  try {
    const doc = await SalesContract.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Not found' });
    res.json({ success: true, message: 'Contract deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/* ════════════════════════════════
   STATS ROUTE
════════════════════════════════ */
app.get('/api/stats', async (req, res) => {
  try {
    const [totalInv, paidInv, draftInv, totalSC, revenue] = await Promise.all([
      Invoice.countDocuments(),
      Invoice.countDocuments({ status: 'paid' }),
      Invoice.countDocuments({ status: 'draft' }),
      SalesContract.countDocuments(),
      Invoice.aggregate([{ $group: { _id: null, sum: { $sum: '$netReceivable' } } }]),
    ]);
    res.json({
      success: true,
      data: {
        totalInvoices: totalInv,
        paidInvoices:  paidInv,
        draftInvoices: draftInv,
        totalContracts: totalSC,
        totalRevenue:  revenue[0]?.sum || 0,
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

/* ── HEALTH CHECK ── */
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    db: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString()
  });
});

/* ── FRONTEND FALLBACK ── */
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/* ════════════════════════════════
   START SERVER
════════════════════════════════ */
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`\n🚀  InvoiceForge running at → http://localhost:${PORT}`);
  console.log(`🗄️   MongoDB URI            → ${MONGO_URI}`);
  console.log(`\n  Invoice API:`);
  console.log(`  GET  POST   /api/invoices`);
  console.log(`  GET  PUT DELETE  /api/invoices/:id`);
  console.log(`\n  Sales Contract API:`);
  console.log(`  GET  POST   /api/sales-contracts`);
  console.log(`  GET  PUT DELETE  /api/sales-contracts/:id`);
  console.log(`\n  GET  /api/stats`);
  console.log(`  GET  /api/health\n`);
});