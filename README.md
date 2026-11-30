# VoiceMint — Voice-First Expense Tracker

A mobile-first, voice-first expense tracking web app built for people who use cash, UPI, and cards in daily life and prefer speaking over typing.

## What the app does

- **Tap & Speak**: Uses the browser's Web Speech API (no API key needed) with English (`en-IN`) and Hindi (`hi-IN`) support, plus a text box fallback if the microphone is unavailable or blocked.
- **Smart Parsing (No Key Required)**:
  - Works out of the box with a built-in rule-based parser for English, Hindi, and Hinglish (e.g., `"Paid 60 rupees in cash for a roll at the college canteen"`, `"sixty rupees ka auto liya UPI se"`, `"dhai sau rupaye grocery card se"`).
  - Optionally uses Anthropic Claude for parsing when `ANTHROPIC_API_KEY` is set.
- **Confirmation Card**: Always shows editable fields (amount, payment method, category, description, date) with **Save**, **Edit**, and **Cancel** — never saves without confirmation.
- **Expenses List & Dashboard**: Edit or delete any saved expense, and view today's total, monthly total, payment method split, category pie chart, and 7-day spending bar chart (inline SVG, no external CDNs).
- **SQLite Storage**: Automatically creates the SQLite database on first start and persists data in a Docker volume.

## How to run with Docker

1. Make sure Docker Desktop is running.
2. From the project folder, run:

   ```bash
   docker compose up --build
   ```

3. Open **http://localhost:3000** in your browser (Google Chrome recommended for voice input).

### Optional AI parsing

The app starts and works with no `.env` file and no secret keys. If you want LLM-based parsing, copy `.env.example` to `.env` and set your Anthropic key:

```bash
cp .env.example .env
```

## Known limits

- **Browser support**: The Web Speech API works best in Google Chrome (desktop and Android). Firefox and some embedded browsers do not support `SpeechRecognition` and will fall back to the text box.
- **Speech accuracy**: Recognition accuracy varies with background noise, regional accents, and mixed Hindi/English (Hinglish) phrasing; the confirmation card lets you review and edit before saving.
- **Microphone permissions**: Browsers require microphone access to be allowed by the user (and work on `localhost` or `https://`).
