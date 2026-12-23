# HANA

## Files
- frontend/index.html: all screens, commands, voice, local storage
- backend/server.js: serves the frontend and calls OpenAI (key stays here)
- capacitor.config.json: Android app settings
- .github/workflows/apk.yml: builds the APK on GitHub

The app sends chat to POST /api/chat with your app token. Everything else stays on the device.

## AI setup (required)
1. Create a free key in Google AI Studio (or use an OpenAI key).
2. Local: `npm install`, `cp .env.example .env`, fill it in, `npm run dev`, open http://localhost:3000, then enter that URL and your token in Settings.
3. For the phone: deploy to an HTTPS Node host (for example Render). Build: `npm install`. Start: `npm start`. Set GEMINI_API_KEY and APP_TOKEN.
4. Open https://your-server/api/health and check aiKeySet is true.

## APK
Upload all files (including .github) to GitHub, run Actions > Build APK, download the artifact.

## Limits
db.json is one shared store for a single user and may be wiped when a free host restarts.
Calendar is an "add to Google Calendar" link, not two-way sync.
Not built: user accounts, PostgreSQL, contact picker, app icon, splash screen, release APK.

## Added voice control
Say "help" for the list. STOP cancels listening, speech and timers. Hands-free needs "Hana" first and the app open.
