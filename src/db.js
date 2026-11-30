import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';

export const CATEGORIES = [
  'Food & Drinks',
  'Groceries',
  'Transport',
  'Bills & Recharge',
  'Shopping',
  'Health',
  'Entertainment',
  'Other',
];

export const PAYMENT_METHODS = ['cash', 'UPI', 'card'];

/**
 * Formats a Date into YYYY-MM-DD in Asia/Kolkata (IST) by default,
 * or the configured timezone, so "today" aligns for Indian users even in UTC containers.
 */
export function getLocalDateString(date = new Date(), timeZone = process.env.TZ || 'Asia/Kolkata') {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Initializes the SQLite database file and ensures the expenses table exists.
 */
export function initDatabase(dbPath = process.env.DB_PATH || path.join(process.cwd(), 'data', 'expenses.db')) {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL DEFAULT 'cash',
      category TEXT NOT NULL DEFAULT 'Other',
      description TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL,
      raw_text TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_expenses_date ON expenses(date);
    CREATE INDEX IF NOT EXISTS idx_expenses_category ON expenses(category);
  `);

  const insertStmt = db.prepare(`
    INSERT INTO expenses (amount, payment_method, category, description, date, raw_text)
    VALUES (@amount, @payment_method, @category, @description, @date, @raw_text)
  `);

  const getByIdStmt = db.prepare(`SELECT * FROM expenses WHERE id = ?`);

  const listAllStmt = db.prepare(`
    SELECT * FROM expenses
    ORDER BY date DESC, id DESC
  `);

  const listByMonthStmt = db.prepare(`
    SELECT * FROM expenses
    WHERE substr(date, 1, 7) = ?
    ORDER BY date DESC, id DESC
  `);

  const updateStmt = db.prepare(`
    UPDATE expenses
    SET amount = @amount,
        payment_method = @payment_method,
        category = @category,
        description = @description,
        date = @date
    WHERE id = @id
  `);

  const deleteStmt = db.prepare(`DELETE FROM expenses WHERE id = ?`);

  const todayTotalStmt = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
    FROM expenses
    WHERE date = ?
  `);

  const monthTotalStmt = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
    FROM expenses
    WHERE substr(date, 1, 7) = ?
  `);

  const byCategoryStmt = db.prepare(`
    SELECT category, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
    FROM expenses
    WHERE substr(date, 1, 7) = ?
    GROUP BY category
    ORDER BY total DESC
  `);

  const byPaymentStmt = db.prepare(`
    SELECT payment_method, COALESCE(SUM(amount), 0) AS total, COUNT(*) AS count
    FROM expenses
    WHERE substr(date, 1, 7) = ?
    GROUP BY payment_method
    ORDER BY total DESC
  `);

  const byDayRangeStmt = db.prepare(`
    SELECT date, COALESCE(SUM(amount), 0) AS total
    FROM expenses
    WHERE date >= ? AND date <= ?
    GROUP BY date
    ORDER BY date ASC
  `);

  return {
    dbPath,
    close() {
      db.close();
    },

    listExpenses({ month } = {}) {
      if (month && /^\d{4}-\d{2}$/.test(month)) {
        return listByMonthStmt.all(month);
      }
      return listAllStmt.all();
    },

    getExpenseById(id) {
      return getByIdStmt.get(id) || null;
    },

    createExpense({ amount, payment_method, category, description, date, raw_text = '' }) {
      const info = insertStmt.run({
        amount,
        payment_method,
        category,
        description,
        date,
        raw_text,
      });
      return getByIdStmt.get(info.lastInsertRowid);
    },

    updateExpense(id, { amount, payment_method, category, description, date }) {
      const existing = getByIdStmt.get(id);
      if (!existing) {
        return null;
      }
      updateStmt.run({
        id,
        amount,
        payment_method,
        category,
        description,
        date,
      });
      return getByIdStmt.get(id);
    },

    deleteExpense(id) {
      const info = deleteStmt.run(id);
      return info.changes > 0;
    },

    getSummary(todayStr = getLocalDateString(), daysCount = 7) {
      const monthPrefix = todayStr.slice(0, 7);
      const todayRow = todayTotalStmt.get(todayStr);
      const monthRow = monthTotalStmt.get(monthPrefix);
      const byCategory = byCategoryStmt.all(monthPrefix);
      const rawPaymentRows = byPaymentStmt.all(monthPrefix);

      // Ensure all three payment methods appear in a predictable order
      const paymentMap = new Map(rawPaymentRows.map((row) => [row.payment_method, row]));
      const byPaymentMethod = PAYMENT_METHODS.map((method) => {
        const found = paymentMap.get(method);
        return {
          payment_method: method,
          total: found ? Number(found.total) : 0,
          count: found ? Number(found.count) : 0,
        };
      });

      // Build continuous daily series ending on todayStr
      const [year, month, day] = todayStr.split('-').map(Number);
      const endUtc = new Date(Date.UTC(year, month - 1, day));
      const startUtc = new Date(endUtc);
      startUtc.setUTCDate(endUtc.getUTCDate() - (daysCount - 1));
      const startStr = startUtc.toISOString().slice(0, 10);

      const dayRows = byDayRangeStmt.all(startStr, todayStr);
      const dayMap = new Map(dayRows.map((row) => [row.date, Number(row.total)]));
      const byDay = [];
      for (let i = 0; i < daysCount; i++) {
        const d = new Date(startUtc);
        d.setUTCDate(startUtc.getUTCDate() + i);
        const iso = d.toISOString().slice(0, 10);
        const label = d.toLocaleDateString('en-IN', {
          timeZone: 'UTC',
          day: 'numeric',
          month: 'short',
        });
        byDay.push({
          date: iso,
          label,
          total: dayMap.get(iso) || 0,
        });
      }

      return {
        today: todayStr,
        month: monthPrefix,
        todayTotal: Number(todayRow?.total || 0),
        todayCount: Number(todayRow?.count || 0),
        monthTotal: Number(monthRow?.total || 0),
        monthCount: Number(monthRow?.count || 0),
        byCategory: byCategory.map((row) => ({
          category: row.category,
          total: Number(row.total),
          count: Number(row.count),
        })),
        byDay,
        byPaymentMethod,
      };
    },
  };
}
