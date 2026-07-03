# NovaAI

A modern, responsive AI chatbot web app with a ChatGPT/Claude-style interface: sidebar chat history, dark/light mode, a typing animation, and a clean composer — built with plain HTML, CSS, and JavaScript (no framework or build step required).

![NovaAI](https://img.shields.io/badge/status-ready--to--deploy-7c5cff)

## Features

- 💬 **Multi-conversation chat history** — new chat, switch, rename via first message, delete, search, clear all
- 🌗 **Dark / light mode** with saved preference and system-preference detection
- ⌨️ **Typing / streaming animation** for assistant replies, plus an animated "thinking" indicator
- 📱 **Fully responsive** — collapsible sidebar and touch-friendly layout on mobile
- 💾 **Persistent locally** — conversations are saved in the browser via `localStorage`
- 🔌 **Backend-ready** — includes a Netlify Function that securely proxies requests to a real AI provider, so your API key never touches the browser
- 🧪 **Works out of the box** — a built-in mock responder means the UI is fully demoable with zero setup

## Folder structure

```
novaai/
├── index.html                  # App shell (sidebar, topbar, chat window, composer)
├── css/
│   └── styles.css              # Design tokens, layout, dark/light themes, animations
├── js/
│   ├── config.js                # API endpoint, model, and placeholder key/settings
│   └── script.js                # App logic: state, rendering, sending, streaming, theme
├── netlify/
│   └── functions/
│       └── chat.js              # Serverless proxy that calls the real AI API (key stays server-side)
├── netlify.toml                 # Netlify build/deploy + redirect configuration
├── package.json                 # Optional local dev scripts (no build step needed)
├── .gitignore
└── README.md
```

## Running it locally

No build tools are required — it's static HTML/CSS/JS.

**Option A — just open it**
Double-click `index.html`, or drag it into a browser. The app works fully in mock-response mode.

**Option B — local server (recommended)**
```bash
npm install
npm start
```
Then open the printed local URL (e.g. `http://localhost:5173`).

**Option C — with the Netlify Function locally**
```bash
npm install
npm run dev
```
This uses the Netlify CLI to serve the site *and* run `netlify/functions/chat.js` locally, so you can test the real backend proxy before deploying.

## Connecting a real AI model

By default, `js/config.js` has `FORCE_MOCK: true`, so NovaAI answers with a canned demo reply — no API key needed to try the UI.

To connect a real model:

1. Get an API key from your AI provider of choice (the included function targets the Anthropic API).
2. In the Netlify dashboard (or a local `.env` file if using `netlify dev`), set an environment variable:
   ```
   ANTHROPIC_API_KEY=sk-ant-...your real key...
   ```
   **Never** put your real key in `js/config.js` or any other frontend file — anything shipped to the browser is publicly visible. `js/config.js` intentionally only holds the placeholder `YOUR_API_KEY_HERE` as a reminder of this.
3. Open `js/config.js` and set:
   ```js
   FORCE_MOCK: false
   ```
4. Redeploy (or restart `netlify dev`). The frontend will now POST to `/.netlify/functions/chat`, which calls the real API server-side and returns `{ reply: "..." }`.

Want to use OpenAI, Gemini, or another provider instead? Edit the `fetch` call inside `netlify/functions/chat.js` — the frontend doesn't need to change, since it only expects `{ reply: string }` back.

## Deploying to Netlify

**Via Git (recommended)**
1. Push this project to a new GitHub repository.
2. In Netlify: **Add new site → Import an existing project → GitHub**, and pick the repo.
3. Build settings are already defined in `netlify.toml`:
   - Publish directory: `.`
   - Functions directory: `netlify/functions`
   - No build command needed
4. Click **Deploy site**. Netlify will detect `netlify.toml` automatically.
5. (Optional, for a live backend) Add the `ANTHROPIC_API_KEY` environment variable under **Site settings → Environment variables**, set `FORCE_MOCK: false` in `js/config.js`, commit, and redeploy.

**Via drag-and-drop**
1. Zip or select the `novaai` folder.
2. Go to [app.netlify.com/drop](https://app.netlify.com/drop) and drop the folder in.
3. Your site is live instantly (in mock-response mode unless you've also set up the function + environment variable, which requires a Git-connected site).

## Deploying to GitHub

```bash
git init
git add .
git commit -m "Initial commit: NovaAI chatbot"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/novaai.git
git push -u origin main
```

Then connect that repository to Netlify as described above for continuous deployment — every push to `main` redeploys the site automatically.

## Tech notes

- No frameworks, no bundler, no `node_modules` required to run the app — everything in `package.json` is optional tooling for local dev only.
- Fonts (Space Grotesk + Inter) load from Google Fonts via CDN `<link>` tags.
- All colors, spacing, and radii are defined as CSS custom properties in `css/styles.css` for easy theming.
- Chat data lives only in the visitor's browser (`localStorage`); there's no database. Add one (e.g. via a Netlify Function + a hosted DB) if you need chats to sync across devices.

## License

MIT — do whatever you'd like with this template.
