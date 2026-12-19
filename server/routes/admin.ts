import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { db } from '../db/index.ts';
import { appSettings, leads, masters, media, objects, offers } from '../db/schema.ts';
import {
  adminCreateMasterSchema,
  adminCreateOfferSchema,
  adminExtendSubscriptionSchema,
  adminLeadStatusSchema,
} from '../../shared/schemas.ts';
import {
  ADMIN_COOKIE_NAME,
  clearSessionCookie,
  generateAccessCode,
  hashSecret,
  isAdminConfigured,
  normalizePhone,
  rateLimit,
  requireAdminAuth,
  setSessionCookie,
  signAdminToken,
  verifyAdminKey,
} from '../security/auth.ts';

export const adminRouter = Router();

const adminKeyInputSchema = z.object({
  key: z.string().trim().min(6, 'Минимум 6 символов').max(128),
});

adminRouter.get('/admin/status', async (req, res) => {
  const cfg = await isAdminConfigured();
  const token = req.cookies?.[ADMIN_COOKIE_NAME];
  let authenticated = false;
  if (token && typeof token === 'string') {
    const decoded = jwt.decode(token) as { role?: string } | null;
    if (decoded?.role === 'admin') {
      // Full verification through middleware check
      try {
        await new Promise<void>((resolve, reject) => {
          requireAdminAuth(req, {
            status: () => ({ json: () => reject(new Error('unauth')) }),
          } as unknown as Parameters<typeof requireAdminAuth>[1], () => resolve());
        });
        authenticated = true;
      } catch {
        authenticated = false;
      }
    }
  }
  res.json({ authenticated, setupMode: cfg.mode });
});

// First-run atomic admin claim if ADMIN_MASTER_KEY env variable is not yet configured
adminRouter.post('/admin/claim', rateLimit(5, 10 * 60 * 1000, 'admin_claim'), async (req, res) => {
  const cfg = await isAdminConfigured();
  if (cfg.mode !== 'unclaimed') {
    res.status(409).json({ error: 'Ключ администратора уже настроен. Используйте вход.' });
    return;
  }

  const parsed = adminKeyInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректный ключ' });
    return;
  }

  const keyHash = hashSecret(parsed.data.key);
  await db
    .insert(appSettings)
    .values({ key: 'admin_key_hash', value: keyHash })
    .onConflictDoNothing();

  const token = signAdminToken();
  setSessionCookie(res, req, ADMIN_COOKIE_NAME, token, 12 * 60 * 60 * 1000);
  res.json({ ok: true });
});

adminRouter.post('/admin/login', rateLimit(6, 5 * 60 * 1000, 'admin_login'), async (req, res) => {
  const parsed = adminKeyInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Введите мастер-ключ администратора' });
    return;
  }

  const ok = await verifyAdminKey(parsed.data.key);
  if (!ok) {
    res.status(401).json({ error: 'Неверный мастер-ключ администратора' });
    return;
  }

  const token = signAdminToken();
  setSessionCookie(res, req, ADMIN_COOKIE_NAME, token, 12 * 60 * 60 * 1000);
  res.json({ ok: true });
});

adminRouter.post('/admin/logout', (req, res) => {
  clearSessionCookie(res, req, ADMIN_COOKIE_NAME);
  res.json({ ok: true });
});

adminRouter.get('/admin/overview', requireAdminAuth, async (_req, res) => {
  const allMasters = await db.select().from(masters).orderBy(desc(masters.id));
  const allObjects = await db.select().from(objects);
  const allMedia = await db.select({ id: media.id, objectId: media.objectId }).from(media);
  const allLeads = await db.select().from(leads).orderBy(desc(leads.id));
  const allOffers = await db.select().from(offers).orderBy(desc(offers.id));

  const enrichedMasters = allMasters.map((m) => {
    const mObjs = allObjects.filter((o) => o.masterId === m.id);
    const objIdSet = new Set(mObjs.map((o) => o.id));
    const mMedia = allMedia.filter((f) => objIdSet.has(f.objectId));
    return {
      id: m.id,
      name: m.name,
      phone: m.phone,
      city: m.city,
      specialty: m.specialty,
      messengerContact: m.messengerContact,
      subscriptionUntil: m.subscriptionUntil,
      freeObjectsLimit: m.freeObjectsLimit,
      isBlocked: m.isBlocked,
      featureOffersEnabled: m.featureOffersEnabled,
      createdAt: m.createdAt,
      objectsCount: mObjs.length,
      photosCount: mMedia.length,
    };
  });

  res.json({
    stats: {
      totalMasters: allMasters.length,
      totalObjects: allObjects.length,
      totalMedia: allMedia.length,
      newLeads: allLeads.filter((l) => l.status === 'new').length,
    },
    masters: enrichedMasters,
    leads: allLeads,
    offers: allOffers,
  });
});

adminRouter.post('/admin/masters', requireAdminAuth, async (req, res) => {
  const parsed = adminCreateMasterSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте форму мастера' });
    return;
  }

  const normalizedPhone = normalizePhone(parsed.data.phone);
  const existing = await db.query.masters.findFirst({ where: eq(masters.phone, normalizedPhone) });
  if (existing) {
    res.status(409).json({ error: 'Мастер с таким телефоном уже существует' });
    return;
  }

  const rawCode = parsed.data.accessCode || generateAccessCode();
  const subUntil =
    parsed.data.subscriptionDays > 0
      ? new Date(Date.now() + parsed.data.subscriptionDays * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const [created] = await db
    .insert(masters)
    .values({
      name: parsed.data.name,
      phone: normalizedPhone,
      city: parsed.data.city,
      specialty: parsed.data.specialty,
      messengerContact: parsed.data.messengerContact,
      accessCodeHash: hashSecret(rawCode),
      subscriptionUntil: subUntil,
      freeObjectsLimit: parsed.data.freeObjectsLimit,
      isBlocked: false,
      featureOffersEnabled: parsed.data.featureOffersEnabled,
      createdAt: new Date().toISOString(),
    })
    .returning();

  res.status(201).json({
    master: {
      id: created.id,
      name: created.name,
      phone: created.phone,
      city: created.city,
      specialty: created.specialty,
      messengerContact: created.messengerContact,
      subscriptionUntil: created.subscriptionUntil,
      freeObjectsLimit: created.freeObjectsLimit,
      isBlocked: created.isBlocked,
      featureOffersEnabled: created.featureOffersEnabled,
      createdAt: created.createdAt,
    },
    generatedAccessCode: rawCode,
  });
});

adminRouter.post('/admin/masters/:id/subscription', requireAdminAuth, async (req, res) => {
  const masterId = Number(req.params.id);
  const master = await db.query.masters.findFirst({ where: eq(masters.id, masterId) });
  if (!master) {
    res.status(404).json({ error: 'Мастер не найден' });
    return;
  }

  const parsed = adminExtendSubscriptionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Некорректное действие' });
    return;
  }

  const now = Date.now();
  const baseTime =
    master.subscriptionUntil && new Date(master.subscriptionUntil).getTime() > now
      ? new Date(master.subscriptionUntil).getTime()
      : now;

  let nextSub = master.subscriptionUntil;
  let nextBlocked = master.isBlocked;
  let nextLimit = master.freeObjectsLimit;
  let nextOffers = master.featureOffersEnabled;

  switch (parsed.data.action) {
    case 'add_30d':
      nextSub = new Date(baseTime + 30 * 24 * 60 * 60 * 1000).toISOString();
      nextBlocked = false;
      break;
    case 'add_90d':
      nextSub = new Date(baseTime + 90 * 24 * 60 * 60 * 1000).toISOString();
      nextBlocked = false;
      break;
    case 'add_365d':
      nextSub = new Date(baseTime + 365 * 24 * 60 * 60 * 1000).toISOString();
      nextBlocked = false;
      break;
    case 'block':
      nextBlocked = true;
      break;
    case 'unblock':
      nextBlocked = false;
      break;
    case 'set_limit':
      if (parsed.data.freeObjectsLimit !== undefined) {
        nextLimit = parsed.data.freeObjectsLimit;
      }
      break;
    case 'toggle_offers':
      nextOffers = parsed.data.featureOffersEnabled ?? !master.featureOffersEnabled;
      break;
  }

  const [updated] = await db
    .update(masters)
    .set({
      subscriptionUntil: nextSub,
      isBlocked: nextBlocked,
      freeObjectsLimit: nextLimit,
      featureOffersEnabled: nextOffers,
    })
    .where(eq(masters.id, masterId))
    .returning();

  res.json({ master: updated });
});

adminRouter.post('/admin/masters/:id/reset-code', requireAdminAuth, async (req, res) => {
  const masterId = Number(req.params.id);
  const master = await db.query.masters.findFirst({ where: eq(masters.id, masterId) });
  if (!master) {
    res.status(404).json({ error: 'Мастер не найден' });
    return;
  }
  const newCode = generateAccessCode();
  await db
    .update(masters)
    .set({ accessCodeHash: hashSecret(newCode) })
    .where(eq(masters.id, masterId));

  res.json({ generatedAccessCode: newCode });
});

adminRouter.patch('/admin/leads/:id', requireAdminAuth, async (req, res) => {
  const leadId = Number(req.params.id);
  const parsed = adminLeadStatusSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Некорректный статус' });
    return;
  }
  const [updated] = await db
    .update(leads)
    .set({ status: parsed.data.status })
    .where(eq(leads.id, leadId))
    .returning();

  if (!updated) {
    res.status(404).json({ error: 'Заявка не найдена' });
    return;
  }
  res.json({ lead: updated });
});

adminRouter.post('/admin/offers', requireAdminAuth, async (req, res) => {
  const parsed = adminCreateOfferSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте поля оффера' });
    return;
  }
  const [created] = await db
    .insert(offers)
    .values({
      title: parsed.data.title,
      description: parsed.data.description,
      promoCode: parsed.data.promoCode,
      partnerUrl: parsed.data.partnerUrl,
      discountLabel: parsed.data.discountLabel,
      specialtyFilter: parsed.data.specialtyFilter,
      cityFilter: parsed.data.cityFilter,
      isActive: parsed.data.isActive,
      createdAt: new Date().toISOString(),
    })
    .returning();
  res.status(201).json({ offer: created });
});

adminRouter.patch('/admin/offers/:id', requireAdminAuth, async (req, res) => {
  const offerId = Number(req.params.id);
  const existing = await db.query.offers.findFirst({ where: eq(offers.id, offerId) });
  if (!existing) {
    res.status(404).json({ error: 'Оффер не найден' });
    return;
  }
  const [updated] = await db
    .update(offers)
    .set({ isActive: !existing.isActive })
    .where(eq(offers.id, offerId))
    .returning();
  res.json({ offer: updated });
});

adminRouter.delete('/admin/offers/:id', requireAdminAuth, async (req, res) => {
  const offerId = Number(req.params.id);
  await db.delete(offers).where(eq(offers.id, offerId));
  res.json({ ok: true });
});
