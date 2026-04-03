# SmartDev From Report

This folder was reconstructed from the Word report `shiva shankar 123.docx`.

What is included:
- Extracted `index.html`, `src/index.css`, `src/index.tsx`, and `src/App.tsx`
- Recreated support files (`types.ts`, `apiService.ts`, `geminiService.ts`)
- Basic Vite scaffolding and a tiny Python static server

Notes:
- The machine currently does not have `node` / `npm`, so the React app cannot be built here yet.
- The AI runtime described in the report is represented by local demo functions so the project structure is complete.

Run on this machine:
- Double-click `start-smartdev.cmd`
- It uses the portable Node.js folder next to this project and opens the app at `http://127.0.0.1:4173`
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
