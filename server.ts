import 'dotenv/config';
import cookieParser from 'cookie-parser';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { seedIfEmpty } from './server/db/seed.ts';
import { adminRouter } from './server/routes/admin.ts';
import { masterRouter } from './server/routes/master.ts';
import { publicRouter } from './server/routes/public.ts';
import { requireCsrfHeader } from './server/security/auth.ts';
import { UPLOAD_BASE_DIR } from './server/storage/index.ts';

async function startServer() {
  await seedIfEmpty();

  const app = express();
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.set('trust proxy', 1);

  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  // Serve uploaded photos, receipts, videos, and demo graphics safely
  fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });
  app.use(
    '/uploads',
    express.static(UPLOAD_BASE_DIR, {
      fallthrough: false,
      maxAge: '7d',
      setHeaders(res, filePath) {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        if (filePath.endsWith('.svg')) {
          res.setHeader('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'");
        }
      },
    })
  );

  // Protect mutating API calls against cross-site form/request forgery
  app.use('/api', requireCsrfHeader);
  app.use('/api', publicRouter);
  app.use('/api', masterRouter);
  app.use('/api', adminRouter);

  // Friendly error handler (e.g., Multer file size limits)
  app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const message = err instanceof Error ? err.message : 'Внутренняя ошибка сервера';
    if (message.includes('File too large')) {
      res.status(413).json({ error: 'Файл превышает допустимый размер (максимум 50 МБ для видео, 10 МБ для фото).' });
      return;
    }
    console.error('Server error:', err);
    res.status(500).json({ error: 'Ошибка обработки запроса' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve('dist');
    app.use(express.static(distDir, { maxAge: '1d' }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ВольтМастер server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
