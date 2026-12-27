# ParcelRakshak

**Your Parcel. Your Rights. Your Voice.**

ParcelRakshak is a bilingual (Hindi + English) consumer-help and parcel-complaint platform starter project. Version 1 is designed to cover:
- E-commerce orders (Amazon, Flipkart, Myntra, Meesho and others)
- Private courier services
- India Post
- Complaint registration and reference IDs
- Complaint status tracking (starter API)
- Evidence-ready complaint workflow (upload module will be added in a later phase)
- Guided escalation to official consumer grievance channels

## Important scope note

This project does **not** have privileged access to Amazon, Flipkart, courier-company, India Post, National Consumer Helpline, or e-Jagriti systems. It cannot independently change a shipment address, cancel an order, force a delivery, or file a government case. Those actions require official APIs, authorized integrations, or the customer submitting through the relevant official channel. The platform will help customers prepare, document, route, and track complaints without falsely claiming that a company or government authority has received them.

## Technology
- Frontend: React + Vite
- Backend: Node.js + Express
- Database: PostgreSQL
- API: REST

## Folder structure

```text
ParcelRakshak/
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       └── styles.css
├── backend/
│   ├── package.json
│   ├── .env.example
│   └── src/
│       ├── server.js
│       ├── config/db.js
│       └── routes/complaints.js
├── database/
│   ├── schema.sql
│   └── README.md
├── .gitignore
└── README.md
```

## Requirements
- Node.js LTS
- PostgreSQL
- PowerShell on Windows

## Setup (after extracting the ZIP)

### 1. Create the PostgreSQL database
Open pgAdmin or the PostgreSQL SQL Shell and create a database named `parcelrakshak`.

Run the contents of `database/schema.sql` inside that database.

### 2. Configure backend
Open PowerShell:

```powershell
cd D:\ParcelRakshak\backend
Copy-Item .env.example .env
npm.cmd install
```

Edit `backend/.env` and set your PostgreSQL username/password and database details.

Start backend:

```powershell
npm.cmd run dev
```

Backend URL: `http://localhost:5000`
Health check: `http://localhost:5000/api/health`

### 3. Configure frontend
Open a **second** PowerShell window:

```powershell
cd D:\ParcelRakshak\frontend
npm.cmd install
npm.cmd run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`.

## Current starter features
- Hindi / English language toggle
- Select E-commerce, Courier, or India Post
- Register a parcel-related complaint
- Generate a complaint reference ID
- Store complaints in PostgreSQL
- View recent complaints from the database

## Planned next phases
1. User registration, login and secure authentication
2. Complaint details, evidence upload and tracking timeline
3. Company / service-provider routing and response panel
4. Official consumer grievance guidance and escalation records
5. Admin moderation, abuse prevention and audit logs
6. AI-assisted complaint drafting (with user review)

## Safety and privacy
Do not commit `.env` files or real customer personal information to GitHub. For real deployment, add authentication, authorization, rate limiting, input validation, secure file storage, retention controls, HTTPS, audit logging, and a privacy policy before accepting real users.
