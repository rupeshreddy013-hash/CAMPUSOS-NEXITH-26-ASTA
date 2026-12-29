# CampusOS — Unified Multi-Tenant Digital Campus Platform

CampusOS is a multi-tenant higher-education SaaS platform combining a dual onboarding wizard (6-stage Smart Campus Quick Launch + 12-step Advanced Setup), independent published college websites (`/campus/{slug}`), 10 authentication screens, an 18-page Super Admin Portal with strict confidentiality gates, 15 role-based ERP portals, and a server-verified Gemini AI Assistant with deterministic offline fallback.

## Zero-Cost Firebase Spark Architecture (₹0 Extra Expenditure)
- **Firebase Authentication**: Google Sign-In + Email/Password (no paid SMS/MFA add-ons).
- **Cloud Firestore**: Spark free tier (`50,000` reads/day, `20,000` writes/day, `1 GiB` storage).
- **Firebase Hosting**: Configured in `firebase.json`.
- **Deferred / External-Service-Only Features** (labeled honestly as previews): SMS OTP, Cloud Functions, Cloud Storage, real payment gateways (Razorpay/Stripe), custom DNS provisioning, and automated paid cloud backups.

## Pre-Seeded Fictional Demonstration Campuses
- **SREC Demo Campus** (`/campus/srec`) — Purple theme — 50 fictional students, 10 fictional faculty
- **Deccan Institute of Technology** (`/campus/deccan`) — Blue theme — 50 fictional students, 10 fictional faculty
- **Kaveri School of Management** (`/campus/kaveri`) — Green theme — 50 fictional students, 10 fictional faculty

All demo data is fictional and isolated in local browser state (`localStorage`). Real authenticated sessions never use the demo role switcher, and demo mode is hard-blocked from writing to Firestore.

## Local Development
```bash
npm install
npm run dev
```
Runs the Express + Vite server on `http://localhost:3000`. Set `GEMINI_API_KEY` in `.env` (server-side only; never exposed to the browser) to enable live AI responses via `/api/ai/chat`. Without a key, when quota is exhausted, or when offline, `/api/ai/chat` returns a deterministic local fallback.

## Security Architecture
- **Zone A (Public Read)**: `/slugs/{slug}` and `/colleges/{collegeId}/public_site/published`.
- **Zone B (Super Admin Operational Metadata)**: `/colleges/{collegeId}` summary, plans, tickets, audit logs, and support access requests.
- **Zone C (Private & Confidential — Denied to Normal Super Admins)**: `students`, `faculty`, `attendance`, `admissions`, `grievances`, `notices`, `site_drafts`, `confidential_marks`, `confidential_payroll`, `confidential_finance`, `confidential_documents`.
- **Atomic Registration**: `registerCollegeInFirestore` uses `runTransaction` to reserve `/slugs/{slug}` uniquely and create `/colleges/{collegeId}` forced to `status: 'pending'`.
- **Temporary Support Access**: Requires explicit, unexpired, non-revoked approval by the target college's Admin/Principal.
- **Honest Caveat**: Firestore Security Rules govern client SDK traffic only. Administrative IAM credentials bypass Security Rules and must be strictly protected externally.

## Running Automated Tests Locally

### 1. Pure Logic Unit Tests (No JVM Required)
Runs validation, slug uniqueness, duplicate college detection, CSV mapping/deduplication, attendance record ID generation, shortage calculations, and campus intelligence logic:
```bash
npx tsx tests/campus-logic.test.ts
```

### 2. Firestore Security Rules Emulator Tests
Verified toolchain versions:
- **Node.js**: `v22.24.0` (Node.js 20/22+ supported)
- **firebase-tools**: `15.39.0`
- **Java JDK**: **`21+` strictly required** by `firebase-tools 15.x` (Java 11 and 17 are not supported).

Run locally on a machine with **Java JDK 21+** installed:
```bash
java -version   # Confirm JDK 21 or newer
node -v         # Confirm Node.js 20 or 22+
npm i -D @firebase/rules-unit-testing firebase-tools
npx firebase emulators:exec --only firestore "npx tsx tests/firestore.rules.test.ts"
```

> **Note**: In build containers where Java JDK 21 is not pre-installed, the Firestore Emulator rules test suite cannot execute and must be reported as **Not Executed** until run in a JDK 21+ environment.

## Deploying to Firebase Spark Hosting & Firestore
```bash
npm run build
npx firebase deploy --only firestore:rules,firestore:indexes,hosting
```
