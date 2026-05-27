/* ═══════════════════════════════════════════════
   InvoiceForge — API Helper
   File: public/js/api.js
   All fetch calls to the backend in one place.
═══════════════════════════════════════════════ */

// Auto-detect API base URL
const API_BASE = window.location.protocol === 'file:'
  ? 'http://localhost:3000/api'
  : '/api';

const Api = {

  /* ── INVOICES ── */

  // Get all invoices (with optional search/status filter)
  async getAll(params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/invoices${q ? '?' + q : ''}`);
    return res.json();
  },

  // Get one invoice by ID
  async getOne(id) {
    const res = await fetch(`${API_BASE}/invoices/${id}`);
    return res.json();
  },

  // Create new invoice
  async create(data) {
    const res = await fetch(`${API_BASE}/invoices`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  // Update existing invoice
  async update(id, data) {
    const res = await fetch(`${API_BASE}/invoices/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  // Delete invoice
  async remove(id) {
    const res = await fetch(`${API_BASE}/invoices/${id}`, { method: 'DELETE' });
    return res.json();
  },

  // Update status only
  async setStatus(id, status) {
    const res = await fetch(`${API_BASE}/invoices/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    return res.json();
  },

  /* ── SALES CONTRACTS ── */

  async getAllSC(params = {}) {
    const q = new URLSearchParams(params).toString();
    const res = await fetch(`${API_BASE}/sales-contracts${q ? '?' + q : ''}`);
    return res.json();
  },

  async getOneSC(id) {
    const res = await fetch(`${API_BASE}/sales-contracts/${id}`);
    return res.json();
  },

  async createSC(data) {
    const res = await fetch(`${API_BASE}/sales-contracts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  async updateSC(id, data) {
    const res = await fetch(`${API_BASE}/sales-contracts/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },

  async removeSC(id) {
    const res = await fetch(`${API_BASE}/sales-contracts/${id}`, { method: 'DELETE' });
    return res.json();
  },

  /* ── STATS ── */
  async getStats() {
    const res = await fetch(`${API_BASE}/stats`);
    return res.json();
  },

  /* ── HEALTH ── */
  async health() {
    const res = await fetch(`${API_BASE}/health`);
    return res.json();
  }
};