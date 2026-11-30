import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  CATEGORIES,
  PAYMENT_METHODS,
  getLocalDateString,
  initDatabase,
} from './db.js';
import { isAiConfigured, parseExpenseText } from './parser.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

/**
 * Loads key=value pairs from .env if present without failing when missing.
 */
function loadOptionalEnvFile(envPath = path.join(ROOT_DIR, '.env')) {
  if (!fs.existsSync(envPath)) return;
  try {
    const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eqIdx = line.indexOf('=');
      if (eqIdx === -1) continue;
      const key = line.slice(0, eqIdx).trim();
      let val = line.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key && process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn('Could not read .env file, continuing with environment defaults:', err.message);
  }
}

loadOptionalEnvFile();

function validateExpensePayload(body) {
  const amount = Number(body?.amount);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000000) {
    return { error: 'Please enter a valid amount greater than 0.' };
  }

  const rawPayment = String(body?.payment_method || 'cash').trim();
  const payment_method = PAYMENT_METHODS.includes(rawPayment) ? rawPayment : 'cash';

  const rawCategory = String(body?.category || 'Other').trim();
  const category = CATEGORIES.includes(rawCategory) ? rawCategory : 'Other';

  const description = String(body?.description || '').trim() || (category === 'Other' ? 'Expense' : category);

  const rawDate = String(body?.date || '').trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(rawDate) ? rawDate : getLocalDateString();

  const raw_text = String(body?.raw_text || '').trim();

  return {
    data: {
      amount: Math.round(amount * 100) / 100,
      payment_method,
      category,
      description,
      date,
      raw_text,
    },
  };
}

export function createApp({ dbPath } = {}) {
  const db = initDatabase(dbPath);
  const app = express();

  app.use(express.json({ limit: '1mb' }));
  app.use(express.static(path.join(ROOT_DIR, 'public')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, aiConfigured: isAiConfigured() });
  });

  app.get('/api/config', (_req, res) => {
    res.json({
      aiConfigured: isAiConfigured(),
      categories: CATEGORIES,
      paymentMethods: PAYMENT_METHODS,
      today: getLocalDateString(),
    });
  });

  app.post('/api/parse', async (req, res, next) => {
    try {
      const text = typeof req.body?.text === 'string' ? req.body.text : '';
      const clientDate = typeof req.body?.clientDate === 'string' ? req.body.clientDate : undefined;
      if (!text.trim()) {
        return res.status(400).json({ error: 'Please speak or type your expense first.' });
      }
      const parsed = await parseExpenseText(text, clientDate);
      return res.json(parsed);
    } catch (err) {
      return next(err);
    }
  });

  app.get('/api/expenses', (req, res) => {
    const month = typeof req.query.month === 'string' ? req.query.month.trim() : undefined;
    const expenses = db.listExpenses({ month });
    res.json({ expenses });
  });

  app.post('/api/expenses', (req, res) => {
    const validation = validateExpensePayload(req.body);
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }
    const expense = db.createExpense(validation.data);
    return res.status(201).json({ expense });
  });

  app.put('/api/expenses/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid expense ID.' });
    }
    const validation = validateExpensePayload(req.body);
    if (validation.error) {
      return res.status(400).json({ error: validation.error });
    }
    const updated = db.updateExpense(id, validation.data);
    if (!updated) {
      return res.status(404).json({ error: 'Expense not found.' });
    }
    return res.json({ expense: updated });
  });

  app.delete('/api/expenses/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Invalid expense ID.' });
    }
    const deleted = db.deleteExpense(id);
    if (!deleted) {
      return res.status(404).json({ error: 'Expense not found.' });
    }
    return res.json({ deleted: true, id });
  });

  app.get('/api/summary', (req, res) => {
    const todayParam = typeof req.query.today === 'string' ? req.query.today.trim() : '';
    const todayStr = /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? todayParam : getLocalDateString();
    const daysParam = Number(req.query.days);
    const daysCount = Number.isInteger(daysParam) && daysParam >= 3 && daysParam <= 31 ? daysParam : 7;

    const summary = db.getSummary(todayStr, daysCount);
    res.json({
      ...summary,
      aiConfigured: isAiConfigured(),
    });
  });

  // Fallback for SPA navigation
  app.get('*', (_req, res) => {
    res.sendFile(path.join(ROOT_DIR, 'public', 'index.html'));
  });

  app.use((err, _req, res, _next) => {
    console.error('Server error:', err);
    if (err instanceof SyntaxError && err.status === 400) {
      return res.status(400).json({ error: 'Invalid JSON request body.' });
    }
    return res.status(500).json({ error: 'Something went wrong on the server.' });
  });

  return { app, db };
}

const PORT = Number(process.env.PORT) || 3000;
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const { app, db } = createApp();
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Voice Expense Tracker running at http://localhost:${PORT}`);
    console.log(`Database file: ${db.dbPath}`);
    console.log(`Parsing mode: ${isAiConfigured() ? 'AI (Anthropic)' : 'Basic built-in parser'}`);
  });

  const shutdown = () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}
