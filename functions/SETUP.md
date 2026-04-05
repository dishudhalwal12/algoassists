# Algoassists Functions Setup

Use Firebase Functions secrets for all server-side credentials. Do not place these values in the frontend `.env`.

## Firebase Plan

This codebase uses Firebase v2 Functions. The target Firebase project must be upgraded to the Blaze plan before you can deploy because Google Cloud must enable:

- `cloudfunctions.googleapis.com`
- `cloudbuild.googleapis.com`
- `artifactregistry.googleapis.com`

## Required Secret

Set the Gemini API key:

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

GitHub repo actions now use a user-provided personal access token saved locally in the browser through the Algoassists Settings modal. No GitHub App secret setup is required for the delivery-day flow.

## Local Development

Install dependencies:

```bash
npm install
cd functions && npm install
```

Run the frontend:

```bash
npm run dev
```

Run the Functions emulator:

```bash
cd functions
npm run serve
```
