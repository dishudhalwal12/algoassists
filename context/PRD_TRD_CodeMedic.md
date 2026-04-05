# PRD_TRD_Algoassists.md

# Algoassists — Product Requirements Document (PRD)
**Version:** 1.0  
**Prepared for:** Codex / Development Use  
**Project Type:** BCA Final Year Major Project — Web Application  
**Domain:** AI-Assisted Software Development  
**Stack:** React.js + Firebase + Node.js + Claude AI + GitHub API  

---

## Section P1: Project Overview

Algoassists is an AI-powered web application designed to assist students and beginner developers in writing, debugging, and understanding code efficiently. It integrates real-time error detection, automated documentation, and GitHub workflow assistance to simplify development.

**Core problem:** Beginners struggle with debugging, understanding errors, managing Git workflows, and maintaining documentation.

**Solution summary:** Algoassists provides AI-driven analysis, automated suggestions, and simplified workflows to reduce debugging time and improve learning.

---

## Section P2: User Roles

**Role: Student Developer**
- Who they are: Beginner or intermediate coder
- What they can do:
  - Write and edit code
  - Detect and fix errors
  - Generate documentation
  - Use GitHub integration
- Their dashboard: Code editor, error panel, repo status

**Role: Admin**
- Who they are: System manager (inferred)
- What they can do:
  - Monitor usage
  - Manage users
- Their dashboard: Analytics and user control panel

---

## Section P3: Feature List

**Feature: Error Detection**
- Description: Detects code errors using AI
- User role(s): Student
- Input: Code
- Output: Errors + fixes
- Edge cases: Invalid code format
- Priority: High

**Feature: GitHub Integration**
- Description: Push code easily
- User role(s): Student
- Input: Repo data
- Output: Successful commits
- Edge cases: Auth failure
- Priority: High

**Feature: Documentation Generator**
- Description: Auto generates README
- User role(s): Student
- Input: Codebase
- Output: README.md
- Edge cases: Empty repo
- Priority: Medium

**Feature: Code Explanation**
- Description: Explains code logic
- User role(s): Student
- Input: Code snippet
- Output: Explanation
- Edge cases: Complex code
- Priority: High

**Feature: Diagram Generator**
- Description: Creates architecture diagrams
- User role(s): Student
- Input: Code
- Output: Diagram
- Edge cases: Unsupported structure
- Priority: Medium

---

## Section P4: User Flows

**Flow: Authentication**
1. Open app
2. Register/Login
3. Redirect to dashboard

**Flow: Error Fix**
1. Write code
2. Click fix
3. AI analyzes
4. Shows result

**Flow: GitHub Push**
1. Connect GitHub
2. Click push
3. Commit auto generated

---

## Section P5: Pages

| Page | Route | Access | Components |
|------|------|--------|-----------|
| Landing | / | Public | Hero |
| Login | /login | Public | Form |
| Dashboard | /dashboard | User | Editor |
| Docs | /docs | User | Markdown |
| Diagram | /diagram | User | Charts |

---

## Section P6: UI/UX

- Sidebar layout
- Responsive
- Components: Editor, cards, modals

---

# Algoassists — Technical Requirements Document (TRD)
**Version:** 1.0  
**Stack:** React + Firebase  
**ML:** Claude AI  

---

## T1 Architecture

React → Firebase → Claude API → GitHub API

---

## T2 Firestore

**Collection: users**
- uid
- name
- email
- role

---

## T3 Auth

Email/password + role based redirect

---

## T4 Structure

src/components, pages, firebase

---

## T5 Routes

/ /login /dashboard

---

## T6 Env

Firebase keys

---

## T7 ML

NLP model via Claude API

---

## T8 APIs

Claude + GitHub

---

## T9 Setup

npm install, firebase config
