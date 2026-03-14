# Telegram Mini App — учёт доходов и расходов

Готовый MVP мини-приложения для Telegram, в котором можно:
- добавлять доходы и расходы;
- смотреть баланс;
- видеть историю операций;
- смотреть простую аналитику по категориям.

## Стек
- Frontend: React + Vite
- Backend: Node.js + Express
- Хранилище: JSON-файл (для MVP)

## Структура
- `frontend/` — интерфейс Telegram Mini App
- `backend/` — API и хранение данных

## Запуск локально

### 1) Backend
```bash
cd backend
npm install
npm run dev
```

Backend поднимется на `http://localhost:4000`

### 2) Frontend
```bash
cd frontend
npm install
npm run dev
```

Frontend поднимется на `http://localhost:5173`

## Подключение к Telegram Mini App

1. Создай бота через BotFather.
2. Задай кнопку Menu Button или Web App кнопку.
3. Разверни frontend на HTTPS-домене.
4. Укажи URL frontend в настройках Web App у бота.

## Как сейчас работает авторизация
В MVP используется Telegram WebApp объект:
- `window.Telegram.WebApp.initDataUnsafe.user`

Если приложение открыто вне Telegram, включается demo-режим:
- `telegramId = demo-user`
- `username = demo`

## Что стоит добавить следующим этапом
- нормальную валидацию `initData` на backend;
- базу PostgreSQL / Supabase;
- фильтр по месяцам;
- редактирование операций;
- лимиты по категориям;
- экспорт в CSV / Excel;
- графики;
- облачное хранение.

## Важное замечание
Сейчас backend хранит данные в `backend/data/db.json`. Это удобно для MVP и тестов, но для продакшена лучше перейти на PostgreSQL или Supabase.
