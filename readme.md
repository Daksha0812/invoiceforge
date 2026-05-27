# 🧾 InvoiceForge v3.0
### Export Invoice + Sales Contract System
**Stack:** Node.js · Express · MongoDB Atlas · GitHub · Render

---

## 📁 Project Structure

```
invoiceforge/
│
├── public/                        ← Frontend (sab HTML/CSS/JS yahan)
│   ├── index.html                 ← Main Invoice Form
│   ├── css/
│   │   └── style.css              ← Shared styles (glassmorphism theme)
│   ├── js/
│   │   ├── api.js                 ← Backend API calls (fetch helpers)
│   │   ├── main.js                ← Invoice form logic + PDF + Excel
│   │   └── sales-contract.js     ← Sales Contract logic
│   └── pages/
│       └── sales-contract.html   ← Sales Contract Page (separate tab)
│
├── server.js                      ← Backend (Express + MongoDB)
├── package.json                   ← npm dependencies
├── render.yaml                    ← Render auto-deploy config
├── .env.example                   ← Environment variables template
├── .gitignore
└── README.md
```

---

## ✨ Features

| Feature | Details |
|---------|---------|
| **Invoice Form** | Beneficiary, Consignee, Booking#, POL/POD, Shipping Co. |
| **Line Items** | SL#, Particulars, Container#, Seal#, NT WT MT, GR WT MT, Price → Amount |
| **Multiple Items per SL** | Aluminium Engines, Steel Engines, Transmissions etc. |
| **Deposits** | Multiple deposit rows → Net Receivable auto-calc |
| **Sales Contract** | Linked to invoice, auto-fills buyer/seller details |
| **PDF Download** | jsPDF — professional gold-header layout |
| **Excel Export** | SheetJS — full data export |
| **Print** | Browser print (clean white layout) |
| **Dark / Light Mode** | Toggle in header |
| **Signature** | Draw signature (Seller + Buyer on SC) |
| **Logo Upload** | Company logo on invoice |
| **MongoDB Save** | All invoices + contracts saved in database |
| **History** | Load, edit, delete any saved invoice/contract |
| **Offline Fallback** | localStorage if DB unavailable |

---

## 🚀 DEPLOY GUIDE — Step by Step

### STEP 1 — MongoDB Atlas (Free Cloud Database)

1. Go to → **https://www.mongodb.com/atlas**
2. Sign up free (use Google)
3. Create deployment → **M0 FREE** → AWS → Create
4. Set username + password → Save them!
5. Network Access → **Allow from anywhere** (0.0.0.0/0)
6. Click **Connect** → **Drivers** → Copy connection string:
   ```
   mongodb+srv://myuser:mypassword@cluster0.xxxxx.mongodb.net/invoiceforge
   ```

---

### STEP 2 — GitHub Repository

1. Go to → **https://github.com** → Sign in
2. Click **"+"** → **New repository**
3. Name: `invoiceforge` → **Public** → Create
4. Upload all files (drag & drop):

```
Upload these files/folders:
✓ public/          (entire folder with all subfolders)
✓ server.js
✓ package.json
✓ render.yaml
✓ .env.example
✓ .gitignore
✓ README.md
```

5. Commit message: `"Initial commit"` → **Commit changes**

---

### STEP 3 — Render Deploy

1. Go to → **https://render.com** → Sign up with GitHub
2. Dashboard → **New +** → **Web Service**
3. Connect your `invoiceforge` GitHub repo
4. Fill settings:

| Field | Value |
|-------|-------|
| Name | `invoiceforge` |
| Region | Singapore (India ke paas) |
| Branch | `main` |
| Runtime | `Node` |
| Build Command | `npm install` |
| Start Command | `node server.js` |

5. **Environment Variables** → Add:
   - `MONGO_URI` → paste your Atlas connection string
   - `PORT` → `3000`

6. Click **Create Web Service**
7. Wait 3-5 minutes → Status: **Live** ✅

**Your URL:**
```
https://invoiceforge.onrender.com
```

---

### STEP 4 — Test karo

```
Invoice Page:        https://invoiceforge.onrender.com
Sales Contract:      https://invoiceforge.onrender.com/pages/sales-contract.html
API Health:          https://invoiceforge.onrender.com/api/health
All Invoices (API):  https://invoiceforge.onrender.com/api/invoices
```

---

## 💡 How to Use

### Invoice banana:
```
1. Beneficiary → Company name, address fill karo
2. Invoice Details → Invoice# (auto ya manual), Date, Booking#, POL, POD
3. Consignee → Buyer ka naam, address, PO numbers
4. Items → "+ Add Shipment (SL)" click karo
   ↳ Particulars, Container#, Seal# bharo
   ↳ "+ Item" → ALUMINIUM ENGINES → NT WT, GR WT, Price
   ↳ "+ Item" → STEEL ENGINES → NT WT, GR WT, Price
5. Deposits → Amount + SC Reference dalo
6. Bank Details + Signature
7. "💾 Save to DB" → MongoDB mein save
8. "👁 Preview" → Invoice dekho
9. "📄 PDF" ya "📊 Excel" → Download karo
```

### Sales Contract banana:
```
Invoice form mein "📜 Sales Contract" button click karo
↳ New tab mein Sales Contract page khulega
↳ Invoice ka data auto-fill ho jayega!
↳ Price per MT, Quantity, Payment Terms bharo
↳ Seller + Buyer dono ke signature draw karo
↳ "💾 Save" → "📄 PDF" download karo
```

---

## 🔁 Code Update karna

```bash
# Local changes ke baad:
git add .
git commit -m "Update: describe your change"
git push origin main

# Render automatically redeploy karega!
```

---

## ❗ Common Issues

| Problem | Solution |
|---------|----------|
| Render build failed | `package.json` GitHub pe upload hua? Check karo |
| MongoDB connection failed | Atlas → Network Access → 0.0.0.0/0 allow karo |
| MONGO_URI error | .env mein password mein special chars? URL-encode karo |
| Free Render slow | Pehli baar 30-60 sec lagta hai (sleep mode) |
| SC page na khule | `public/pages/` folder sahi se upload hua? |

---

## 📞 API Reference

```
# Invoices
GET    /api/invoices           → All invoices
POST   /api/invoices           → Create invoice
GET    /api/invoices/:id       → Get one invoice
PUT    /api/invoices/:id       → Update invoice
DELETE /api/invoices/:id       → Delete invoice
PATCH  /api/invoices/:id/status → Update status only

# Sales Contracts
GET    /api/sales-contracts
POST   /api/sales-contracts
GET    /api/sales-contracts/:id
PUT    /api/sales-contracts/:id
DELETE /api/sales-contracts/:id

# Other
GET    /api/stats              → Dashboard stats
GET    /api/health             → DB connection check
```

---

*InvoiceForge v3.0 — Built for professional export invoicing*