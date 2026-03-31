# The Rejoice Collection (RC) — Full Stack

## Overview
A full-stack luxury e-commerce marketplace built with Node.js/Express (backend) and a vanilla JS SPA (frontend). Styled after Amazon's UI with gold/pink luxury branding.

## Architecture
- **Runtime**: Node.js 20
- **Framework**: Express 4.x
- **Session**: express-session (server-side sessions, 7-day expiry)
- **File uploads**: Multer (stored in /uploads, max 5MB)
- **Database**: JSON file (`data.json`) — persistent across restarts
- **Frontend**: Single-page app in `public/index.html` using fetch() for all API calls
- **Port**: 5000 (bound to 0.0.0.0)

## Key Files
- `server.js` — Express backend with all REST API endpoints
- `public/index.html` — Complete SPA frontend
- `data.json` — Persistent JSON database
- `uploads/` — Uploaded files (payment receipts, product/announcement images)

## Admin Credentials
- **Email/Username**: `michaelvictor0014`
- **Password**: `Goodynessy1`
- **Admin Passkey** (2nd factor): `RC2024`

## Features
- User registration, login, logout (session-based)
- Shop with product grid, categories, search, sort
- Product detail with price negotiation
- Shopping cart (client-side) + checkout with payment receipt upload
- User dashboard: orders, security, addresses, support chat
- Admin dashboard (2FA via passkey):
  - Analytics & revenue chart
  - User management (role, status, view/edit)
  - Order management (status updates, cancellations)
  - Product management (add/edit/delete/toggle visibility, image upload)
  - Announcements/Ads (create/edit/delete, featured, image upload)
  - Price negotiations (approve/reject)
  - Password reset requests (generate temp password + code)
  - Support chat (per-user messaging)
  - Store settings (banner, bank details)

## API Endpoints
- `GET/POST /api/auth/me|register|login|logout|verify-passkey|change-password|reset-request|verify-reset`
- `GET/PUT /api/profile` and `/api/profile/password`
- `GET/POST/PUT/DELETE /api/products[/:id]`
- `GET/POST/PUT /api/orders[/:id/status|cancel|refund]`
- `GET/PUT /api/users[/:id]`
- `GET/POST /api/chats/me|all|:userId`
- `GET/POST/PUT/DELETE /api/announcements[/:id]`
- `GET/POST/PUT /api/negotiations[/:id]`
- `GET/POST /api/reset-requests[/:id/generate]`
- `GET/PUT /api/settings`
- `POST /api/upload`

## Workflow
- **Start application**: `node server.js` on port 5000 (webview)

## Deployment
- Target: Autoscale
- Run: `node server.js`
