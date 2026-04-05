# Algoassists

Algoassists is a Firebase-based web application that helps students analyze source code, explain logic, generate README content, create diagrams, and prepare GitHub-ready changes from one workspace.

## Features

- Error detection with line-level explanations and suggested fixes
- Code explanation with beginner-friendly summaries
- README and documentation generation from imported project files
- Mermaid diagram generation for project flows
- GitHub utilities for repo status, commit drafting, and push workflows
- Firebase authentication with Firestore-backed user and activity data

## Tech Stack

- React 19 + Vite
- Firebase Auth, Firestore, Hosting, and Cloud Functions
- Tailwind CSS
- Monaco Editor
- Mermaid
- Gemini API through Firebase Functions

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/dishudhalwal12/algoassists.git
cd algoassists
```

### 2. Install frontend dependencies

```bash
npm install
```

### 3. Create the environment file

Copy `.env.example` to `.env` and replace the placeholder Firebase values with the real Firebase web app configuration for this project.

Important:

- Keep `VITE_USE_FUNCTIONS_EMULATOR=false` for normal local setup.
- `VITE_FIREBASE_DATABASE_URL` is optional and can stay blank unless the project uses Realtime Database.

### 4. Run the setup check

```bash
npm run doctor
```

### 5. Start the app

```bash
npm run dev
```

Open the local Vite URL shown in the terminal.

## Optional Local Backend Setup

The frontend can work against deployed Firebase Functions. Only install and run the local backend when you want emulator-based development.

```bash
npm --prefix functions install
npm run functions:serve
```

If you use the emulator for AI features, configure `GEMINI_API_KEY` locally and set `VITE_USE_FUNCTIONS_EMULATOR=true` in `.env`.

## Available Scripts

```bash
npm run dev
npm run build
npm run preview
npm run doctor
npm run test:app
npm test --prefix functions
```

## Validation

```bash
npm run test:app
npm test --prefix functions
npm run build
```

## Firebase Notes

- Cloud Functions deployment requires a Firebase project on the Blaze plan.
- Set the Gemini secret before deploying Functions:

```bash
firebase functions:secrets:set GEMINI_API_KEY
```

- GitHub actions inside the app use a user-provided personal access token stored locally in the browser through the Settings modal.

## Project Structure

- `src/` frontend application
- `functions/` Firebase Cloud Functions
- `scripts/` local utility scripts
- `context/` supporting project material
- `dataset/` bundled data and generated artifacts
