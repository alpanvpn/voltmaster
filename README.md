# ВольтМастер — Цифровой паспорт объекта (PWA)

Веб-приложение в формате PWA для частных электриков, сантехников, инженеров ОВиК и ремонтных бригад. Позволяет фиксировать скрытые работы до отделки, наносить стрелки-аннотации прямо на фото, вести накладную с чеками и выдавать заказчику наклейку с **вечным QR-кодом**.

## Архитектура проекта

```text
├── client/src/                  # React 19 + TypeScript + Tailwind v4 + Motion
│   ├── components/              # Логотип, PWA-установка, редактор аннотаций, студия QR-наклеек
│   ├── hooks/                   # usePWAInstall, useOnlineStatus
│   ├── pages/                   # Landing (/), Master PWA (/app), Client Passport (/o/:slug), Admin (/admin)
│   └── utils/                   # Сжатие фото (Canvas 1600px WebP), PDF-печать, API-клиент
├── server/                      # Node.js + Express + Drizzle ORM (better-sqlite3)
│   ├── db/                      # schema.ts, index.ts, seed.ts (демо-мастер и объект)
│   ├── routes/                  # public.ts, master.ts, admin.ts
│   ├── security/                # scrypt, long-lived HttpOnly JWT, rate limiting, CSRF, проверка подписки
│   └── storage/                 # Абстракция хранения: локальная папка ./uploads или S3 (Yandex Object Storage)
├── shared/                      # Общие типы, константы специализаций и Zod-схемы валидации
├── public/                      # Иконки PWA (192, 512, maskable, apple-touch-icon, icon.svg)
└── server.ts                    # Единая точка входа Express + Vite (dev) / dist (prod) на порту 3000
```

## Демо-доступ после запуска

При первом старте база данных автоматически заполняется тестовыми данными (можно также запустить `npm run seed`):
- **Кабинет мастера (`/app`):** телефон `+7907777777` (Октай Асланбегов), кодовое слово `volt2026` (или кнопка «Быстрый демо-вход»).
- **Публичный паспорт по QR (`/o/vm7k92qx`):** готовый объект «Двушка на Ленина, 15» с размеченными фото, чеком и накладной.
- **Супер-Админка (`/admin`):** входит по `ADMIN_MASTER_KEY` из `.env` (если переменная не задана, при первом открытии `/admin` появится форма первичной установки ключа).

## Локальный запуск

1. Установите зависимости:
   ```bash
   npm install
   ```
2. Скопируйте переменные окружения:
   ```bash
   cp .env.example .env
   ```
   Задайте `JWT_SECRET` (длинная случайная строка) и `ADMIN_MASTER_KEY` (секретный пароль администратора).
3. Запустите в режиме разработки (Express + Vite на порту `3000`):
   ```bash
   npm run dev
   ```

## Деплой на российский VPS (Ubuntu/Debian + Node.js 22+)

Проект полностью автономен: не использует Firebase, Cloudflare, Telegram-ботов или зарубежные облака.

1. Склонируйте проект на сервер и установите Node.js 22 LTS.
2. Заполните `.env`:
   ```env
   NODE_ENV=production
   PORT=3000
   JWT_SECRET=your_long_random_secret_here
   ADMIN_MASTER_KEY=your_admin_master_key
   APP_URL=https://voltmaster.example.ru
   DATABASE_PATH=./data/voltmaster.db
   STORAGE_DRIVER=local
   UPLOAD_DIR=./uploads
   ```
   *Опционально для Yandex Object Storage:* установите `STORAGE_DRIVER=s3` и заполните `S3_ENDPOINT=https://storage.yandexcloud.net`, `S3_REGION=ru-central1`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`.
3. Соберите клиентскую часть и запустите сервер через `pm2` или `systemd`:
   ```bash
   npm install
   npm run build
   pm2 start "npm start" --name voltmaster
   ```
4. Настройте Nginx как reverse-proxy с SSL (Let's Encrypt) на `127.0.0.1:3000` (не забудьте `client_max_body_size 60M;` для загрузки видеообзоров).
