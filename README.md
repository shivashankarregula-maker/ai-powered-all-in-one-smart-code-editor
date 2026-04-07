# SmartDev From Report

This folder was reconstructed from the Word report `shiva shankar 123.docx`.

What is included:
- Extracted `index.html`, `src/index.css`, `src/index.tsx`, and `src/App.tsx`
- Recreated support files (`types.ts`, `apiService.ts`, `geminiService.ts`)
- Basic Vite scaffolding and a tiny Python static server

Run on this machine:
- Double-click `start-smartdev.cmd`
- It uses the portable Node.js folder next to this project and opens the app at `http://127.0.0.1:4173`
- It now starts in Wi-Fi/mobile mode too, so devices on the same network can open `http://YOUR-PC-IP:4173`
- To stop it later, run `stop-smartdev.cmd`

AI setup:
- Open the app and click the `Settings` icon
- Keep the default Judge0 endpoint for real code execution, or replace it with your own Judge0 instance
- Add a Judge0 auth token only if your Judge0 instance requires `X-Auth-Token`
- Paste your Gemini API key if you want auto-debugging, smarter fixes, and AI chat
- Turn on `Auto Debug` if you want analysis to run automatically after typing pauses
- Diagnostics appear with line numbers, and clicking an issue jumps the editor to that line

Compiler support:
- The editor now runs code through Judge0 for actual compilation/execution
- Current built-in language options include JavaScript, TypeScript, Python, Java, C, C++, C#, Go, Rust, SQL, PHP, Ruby, Kotlin, and Swift

## GitHub Pages deployment

This project is configured for the repository:

`shivashankarregula-maker/ai-powered-all-in-one-smart-code-editor`

Publish steps:
1. Push this project to the `main` branch of that repository.
2. In GitHub, open `Settings > Pages`.
3. Set `Source` to `GitHub Actions`.
4. In `Settings > Secrets and variables > Actions`, add the secret `VITE_GEMINI_API_KEY`.
5. Push again or run the `Deploy to GitHub Pages` workflow manually.

Published URL:

`https://shivashankarregula-maker.github.io/ai-powered-all-in-one-smart-code-editor/`

Notes:
- The Vite base path is already set for GitHub Pages under this repo name.
- Do not commit `.env.local`; keep secrets in GitHub Actions secrets for deployment.
