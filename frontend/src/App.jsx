import { useEffect, useMemo, useState } from 'react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000';

const expenseCategories = ['Еда', 'Транспорт', 'Жилье', 'Развлечения', 'Подписки', 'Одежда', 'Другое'];
const incomeCategories = ['Зарплата', 'Подработка', 'Подарок', 'Инвестиции', 'Другое'];

function getTelegramProfile() {
  const tg = window.Telegram?.WebApp;
  const user = tg?.initDataUnsafe?.user;

  if (tg) {
    tg.ready();
    tg.expand();
    tg.setHeaderColor('#121826');
    tg.setBackgroundColor('#0b1020');
  }

  return {
    id: user?.id ? String(user.id) : 'demo-user',
    username: user?.username || user?.first_name || 'demo'
  };
}

function currency(value) {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0
  }).format(value || 0);
}

function App() {
  const [profile] = useState(getTelegramProfile());
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState({ income: 0, expense: 0, balance: 0, byCategory: {} });
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState({
    type: 'expense',
    amount: '',
    category: 'Еда',
    note: '',
    date: new Date().toISOString().slice(0, 10)
  });

  const categories = form.type === 'expense' ? expenseCategories : incomeCategories;

  async function request(path, options = {}) {
    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-telegram-id': profile.id,
        'x-telegram-username': profile.username,
        ...(options.headers || {})
      }
    });

    if (!res.ok) {
      const error = await res.json().catch(() => ({ error: 'Ошибка сервера' }));
      throw new Error(error.error || 'Ошибка запроса');
    }

    return res.json();
  }

  async function bootstrap() {
    setLoading(true);
    try {
      const data = await request('/api/bootstrap');
      setTransactions(data.transactions);
      setSummary(data.summary);
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    bootstrap();
  }, []);

  useEffect(() => {
    if (!categories.includes(form.category)) {
      setForm((prev) => ({ ...prev, category: categories[0] }));
    }
  }, [form.type]);

  async function handleSubmit(event) {
    event.preventDefault();

    try {
      const data = await request('/api/transactions', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          amount: Number(form.amount)
        })
      });

      setTransactions(data.transactions);
      setSummary(data.summary);
      setForm((prev) => ({
        ...prev,
        amount: '',
        note: '',
        date: new Date().toISOString().slice(0, 10)
      }));
    } catch (error) {
      alert(error.message);
    }
  }

  async function handleDelete(id) {
    try {
      const data = await request(`/api/transactions/${id}`, { method: 'DELETE' });
      setTransactions(data.transactions);
      setSummary(data.summary);
    } catch (error) {
      alert(error.message);
    }
  }

  const visibleTransactions = useMemo(() => {
    if (filter === 'all') return transactions;
    return transactions.filter((item) => item.type === filter);
  }, [transactions, filter]);

  const topCategories = useMemo(() => {
    return Object.entries(summary.byCategory || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [summary]);

  if (loading) {
    return <div className="screen"><div className="card">Загрузка...</div></div>;
  }

  return (
    <div className="screen">
      <header className="hero">
        <div>
          <p className="muted">Привет, @{profile.username}</p>
          <h1>Учёт доходов и расходов</h1>
        </div>
        <button className="ghost" onClick={bootstrap}>Обновить</button>
      </header>

      <section className="stats-grid">
        <div className="card stat-card">
          <span className="muted">Баланс</span>
          <strong>{currency(summary.balance)}</strong>
        </div>
        <div className="card stat-card">
          <span className="muted">Доходы</span>
          <strong>{currency(summary.income)}</strong>
        </div>
        <div className="card stat-card">
          <span className="muted">Расходы</span>
          <strong>{currency(summary.expense)}</strong>
        </div>
      </section>

      <section className="card">
        <h2>Добавить операцию</h2>
        <form className="form" onSubmit={handleSubmit}>
          <div className="row two">
            <label>
              Тип
              <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="expense">Расход</option>
                <option value="income">Доход</option>
              </select>
            </label>
            <label>
              Сумма
              <input
                type="number"
                min="1"
                placeholder="1000"
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
                required
              />
            </label>
          </div>

          <div className="row two">
            <label>
              Категория
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {categories.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </label>
            <label>
              Дата
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </label>
          </div>

          <label>
            Комментарий
            <input
              type="text"
              placeholder="Например: такси, обед, зарплата"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </label>

          <button className="primary" type="submit">Сохранить</button>
        </form>
      </section>

      <section className="card">
        <div className="section-head">
          <h2>Аналитика</h2>
        </div>
        <div className="category-list">
          {topCategories.length === 0 && <p className="muted">Пока нет данных.</p>}
          {topCategories.map(([name, amount]) => {
            const max = topCategories[0]?.[1] || 1;
            const width = Math.max((amount / max) * 100, 8);
            return (
              <div key={name} className="category-item">
                <div className="category-line">
                  <span>{name}</span>
                  <strong>{currency(amount)}</strong>
                </div>
                <div className="bar"><div className="fill" style={{ width: `${width}%` }} /></div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h2>История</h2>
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="all">Все</option>
            <option value="income">Доходы</option>
            <option value="expense">Расходы</option>
          </select>
        </div>

        <div className="history">
          {visibleTransactions.length === 0 && <p className="muted">Операций пока нет.</p>}
          {visibleTransactions.map((item) => (
            <article className="transaction" key={item.id}>
              <div>
                <div className="transaction-top">
                  <strong>{item.category}</strong>
                  <span className={item.type === 'income' ? 'income' : 'expense'}>
                    {item.type === 'income' ? '+' : '-'}{currency(item.amount)}
                  </span>
                </div>
                <p className="muted">{item.note || 'Без комментария'}</p>
                <small className="muted">{item.date}</small>
              </div>
              <button className="delete" onClick={() => handleDelete(item.id)}>Удалить</button>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export default App;
