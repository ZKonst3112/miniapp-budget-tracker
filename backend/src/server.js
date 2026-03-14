import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, '..', 'data', 'db.json');

const app = express();
const PORT = process.env.PORT || 4000;

app.use(cors());
app.use(express.json());

function ensureDb() {
  if (!fs.existsSync(DB_PATH)) {
    const initial = { users: [], transactions: [] };
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

function getTelegramUser(req) {
  const telegramId = req.header('x-telegram-id') || req.query.telegramId || 'demo-user';
  const username = req.header('x-telegram-username') || req.query.username || 'demo';
  return { telegramId: String(telegramId), username: String(username) };
}

function upsertUser(user) {
  const db = readDb();
  let existing = db.users.find((item) => item.telegramId === user.telegramId);

  if (!existing) {
    existing = {
      id: crypto.randomUUID(),
      telegramId: user.telegramId,
      username: user.username,
      createdAt: new Date().toISOString()
    };
    db.users.push(existing);
    writeDb(db);
  }

  return existing;
}

function enrichSummary(transactions) {
  const income = transactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const expense = transactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + Number(t.amount), 0);

  const byCategory = transactions.reduce((acc, item) => {
    const key = item.category || 'Без категории';
    acc[key] = (acc[key] || 0) + Number(item.amount);
    return acc;
  }, {});

  return {
    income,
    expense,
    balance: income - expense,
    byCategory
  };
}

app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

app.get('/api/bootstrap', (req, res) => {
  const tgUser = getTelegramUser(req);
  const user = upsertUser(tgUser);
  const db = readDb();
  const transactions = db.transactions
    .filter((t) => t.userId === user.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json({
    user,
    transactions,
    summary: enrichSummary(transactions)
  });
});

app.post('/api/transactions', (req, res) => {
  const tgUser = getTelegramUser(req);
  const user = upsertUser(tgUser);

  const { type, amount, category, note, date } = req.body;

  if (!['income', 'expense'].includes(type)) {
    return res.status(400).json({ error: 'Некорректный тип операции' });
  }

  if (!amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Сумма должна быть больше нуля' });
  }

  const db = readDb();
  const transaction = {
    id: crypto.randomUUID(),
    userId: user.id,
    type,
    amount: Number(amount),
    category: category?.trim() || 'Без категории',
    note: note?.trim() || '',
    date: date || new Date().toISOString().slice(0, 10),
    createdAt: new Date().toISOString()
  };

  db.transactions.push(transaction);
  writeDb(db);

  const transactions = db.transactions
    .filter((t) => t.userId === user.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  res.status(201).json({
    transaction,
    transactions,
    summary: enrichSummary(transactions)
  });
});

app.delete('/api/transactions/:id', (req, res) => {
  const tgUser = getTelegramUser(req);
  const user = upsertUser(tgUser);
  const db = readDb();

  const before = db.transactions.length;
  db.transactions = db.transactions.filter(
    (t) => !(t.id === req.params.id && t.userId === user.id)
  );

  if (db.transactions.length === before) {
    return res.status(404).json({ error: 'Операция не найдена' });
  }

  writeDb(db);

  const transactions = db.transactions
    .filter((t) => t.userId === user.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  res.json({
    ok: true,
    transactions,
    summary: enrichSummary(transactions)
  });
});

app.listen(PORT, () => {
  ensureDb();
  console.log(`Backend started on http://localhost:${PORT}`);
});
