import { Router } from 'express';
import { asc, eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '../db/index.ts';
import { leads, masters, materials, media, objects, receipts } from '../db/schema.ts';
import { leadCreateSchema } from '../../shared/schemas.ts';
import { normalizePhone, rateLimit } from '../security/auth.ts';
import type { Specialty } from '../../shared/constants.ts';
import type { MediaKind, PanelSchema, PhotoAnnotation, QrStyleConfig } from '../../shared/types.ts';

export const publicRouter = Router();

publicRouter.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'voltmaster' });
});

publicRouter.get('/public/passports/:slug', async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  if (!/^[a-z0-9]{6,16}$/.test(slug)) {
    res.status(404).json({ error: 'Паспорт объекта не найден' });
    return;
  }

  const obj = await db.query.objects.findFirst({
    where: eq(objects.shortSlug, slug),
  });
  if (!obj) {
    res.status(404).json({ error: 'Паспорт объекта не найден' });
    return;
  }

  // Eternal QR Code Rule: never blocked on expired subscription
  const master = await db.query.masters.findFirst({
    where: eq(masters.id, obj.masterId),
  });
  if (!master) {
    res.status(404).json({ error: 'Мастер не найден' });
    return;
  }

  const mediaRows = await db
    .select()
    .from(media)
    .where(eq(media.objectId, obj.id))
    .orderBy(asc(media.sortOrder), asc(media.id));

  const materialRows = obj.showMaterials
    ? await db.select().from(materials).where(eq(materials.objectId, obj.id)).orderBy(asc(materials.id))
    : [];

  const receiptRows = obj.showMaterials
    ? await db.select().from(receipts).where(eq(receipts.objectId, obj.id)).orderBy(asc(receipts.id))
    : [];

  const materialsTotal = materialRows.reduce((sum, item) => sum + Number(item.totalPrice || 0), 0);
  const receiptsTotal = receiptRows.reduce((sum, item) => sum + Number(item.amount || 0), 0);

  res.json({
    object: {
      id: obj.id,
      shortSlug: obj.shortSlug,
      title: obj.title,
      workType: obj.workType as Specialty,
      address: obj.address,
      clientName: obj.clientName,
      completedAt: obj.completedAt,
      showMaterials: obj.showMaterials,
      notes: obj.notes,
      panelSchema: safeParseJson<PanelSchema>(obj.panelSchemaJson),
      qrStyle: safeParseJson<QrStyleConfig>(obj.qrStyleJson),
    },
    master: {
      name: master.name,
      phone: master.phone,
      city: master.city,
      specialty: master.specialty as Specialty,
      messengerContact: master.messengerContact,
    },
    media: mediaRows.map((m) => ({
      id: m.id,
      objectId: m.objectId,
      kind: m.kind as MediaKind,
      url: m.url,
      roomTag: m.roomTag,
      caption: m.caption,
      annotations: safeParseAnnotations(m.annotationsJson),
      videoExternalUrl: m.videoExternalUrl,
      mimeType: m.mimeType,
      sizeBytes: m.sizeBytes,
      sortOrder: m.sortOrder,
      createdAt: m.createdAt,
    })),
    materials: materialRows,
    receipts: receiptRows,
    materialsTotal,
    receiptsTotal,
  });
});

publicRouter.get('/public/qr/:slug', async (req, res) => {
  const slug = String(req.params.slug || '').trim().toLowerCase();
  if (!/^[a-z0-9]{6,16}$/.test(slug)) {
    res.status(400).json({ error: 'Некорректный идентификатор объекта' });
    return;
  }

  const host = req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000';
  const proto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
  const baseUrl =
    process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL.replace(/\/+$/, '')
      : `${proto}://${host}`;
  const targetUrl = `${baseUrl}/o/${slug}`;

  const format = req.query.format === 'svg' ? 'svg' : 'png';
  if (format === 'svg') {
    const svg = await QRCode.toString(targetUrl, {
      type: 'svg',
      margin: 1,
      width: 360,
      color: { dark: '#050A18', light: '#FFFFFF' },
    });
    res.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    res.send(svg);
    return;
  }

  const pngBuffer = await QRCode.toBuffer(targetUrl, {
    type: 'png',
    margin: 1,
    width: 480,
    color: { dark: '#050A18', light: '#FFFFFF' },
  });
  res.setHeader('Content-Type', 'image/png');
  res.send(pngBuffer);
});

publicRouter.post('/public/leads', rateLimit(8, 10 * 60 * 1000, 'lead'), async (req, res) => {
  const parsed = leadCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте заполнение полей' });
    return;
  }

  const nowIso = new Date().toISOString();
  const [created] = await db
    .insert(leads)
    .values({
      name: parsed.data.name,
      phone: normalizePhone(parsed.data.phone),
      city: parsed.data.city,
      specialty: parsed.data.specialty,
      messenger: parsed.data.messenger,
      comment: parsed.data.comment,
      status: 'new',
      createdAt: nowIso,
    })
    .returning();

  res.status(201).json({
    id: created.id,
    message: 'Заявка принята! Администратор свяжется с вами и выдаст кодовое слово.',
  });
});

function safeParseAnnotations(raw: string): PhotoAnnotation[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function safeParseJson<T>(raw: string | null | undefined): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}
