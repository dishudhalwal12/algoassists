# CodeMedic

CodeMedic is a production-ready Firebase web app for code analysis, explanations, documentation generation, diagrams, and GitHub publishing. The frontend is built with React + Vite, the backend runs on Firebase Cloud Functions, and app data is stored in Firebase Auth + Firestore.

## Delivery Plan

1. Harden authentication and profile bootstrap so every signed-in user gets a reliable Firestore profile and admin access is only granted through the allowlist.
2. Replace mock protected-screen data with real live data, clear empty states, and persisted session history.
3. Improve production readiness with route-level code splitting, vendor chunking, environment templates, and deployment instructions.
4. Verify the full stack with Cloud Functions tests and a production frontend build.

## What Changed

- Added a server-backed `syncUserProfile` callable so login and registration always create or normalize the Firestore user profile.
- Preserved admin access only for allowlisted emails, while keeping existing admin users stable.
- Removed fake dashboard/admin/GitHub/docs/explainer/diagram data from protected flows and replaced it with real empty or live states.
- Added lazy-loaded routes and manual Vite chunking to reduce the initial bundle cost.
- Added an `.env.example` and this README for easier delivery-day setup and deployment.

## Stack

- Frontend: React 19, Vite, React Router, Tailwind CSS, Monaco Editor, Mermaid
- Backend: Firebase Cloud Functions (Node 20)
- Data: Firebase Auth, Firestore
- Integrations: Gemini via Cloud Functions, GitHub personal access token flow

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   npm --prefix functions install
   ```
2. Create the frontend env file:
   ```bash
   cp .env.example .env
   ```
3. Fill in the Firebase web app values in `.env`.
4. Start the frontend:
   ```bash
   npm run dev
   ```
5. Run the Functions emulator in another terminal for AI, docs, diagrams, health checks, and GitHub actions during local development:
   ```bash
   npm run functions:serve
   ```

When running the Vite app on `localhost` or `127.0.0.1`, the frontend now prefers the local Functions emulator automatically unless `VITE_USE_FUNCTIONS_EMULATOR=false` is set explicitly.

## Firebase Plan And Secrets

Cloud Functions deployment for this repo requires the Firebase project to be on the Blaze plan because the `cloudfunctions`, `cloudbuild`, and `artifactregistry` APIs must be enabled before deployment will succeed.

Set this before deploying Cloud Functions:

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

For emulator-only local work, `GEMINI_API_KEY` can also be exported in the shell before starting the emulator.

GitHub delivery no longer depends on project secrets. Instead, each user saves a fine-grained GitHub personal access token locally from the in-app Settings modal.

## Admin Access

- Users can request `Admin` during registration.
- The backend only grants `Admin` when the user's email exists in the `adminAllowlist` collection.
- Otherwise the account is created as `Student`, which avoids broken role state during sign-up.

## Test And Build

```bash
npm run test:app
npm test --prefix functions
npm run build
```

## Deploy

```bash
firebase deploy --only functions,hosting,firestore:rules,firestore:indexes
```

## Core Collections

- `users`
- `sessions`
- `errorRuns`
- `documents`
- `diagrams`
- `githubActions`
- `usageEvents`
- `adminAllowlist`

## Notes

- The app now opens with a blank workspace so every analysis and generated artifact comes from real user input.
- Protected pages now avoid fabricated “live” activity and only show real data for the signed-in account.
- The active workspace file is now the source of truth for editing, detection, explainers, and GitHub diffs, while docs, diagrams, and assistant flows can still use summarized multi-file context.
