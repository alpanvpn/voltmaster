import { Router } from 'express';
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import multer from 'multer';
import { db } from '../db/index.ts';
import { masters, materials, media, objects, offers, receipts } from '../db/schema.ts';
import {
  createMaterialSchema,
  createObjectSchema,
  createReceiptSchema,
  createVideoLinkSchema,
  masterLoginSchema,
  masterProfileUpdateSchema,
  updateMaterialSchema,
  updateMediaSchema,
  updateObjectSchema,
} from '../../shared/schemas.ts';
import { MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, type Specialty } from '../../shared/constants.ts';
import type { MediaKind, PanelSchema, PhotoAnnotation, QrStyleConfig } from '../../shared/types.ts';
import {
  type AuthedMasterRequest,
  clearSessionCookie,
  evaluateMasterWriteAccess,
  generateRandomSlug,
  MASTER_COOKIE_NAME,
  normalizePhone,
  rateLimit,
  requireMasterAuth,
  setSessionCookie,
  signMasterToken,
  verifySecret,
} from '../security/auth.ts';
import { storage, validateMediaMagicBytes } from '../storage/index.ts';

export const masterRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_BYTES,
    files: 20,
  },
});

masterRouter.post('/master/login', rateLimit(10, 5 * 60 * 1000, 'master_login'), async (req, res) => {
  const parsed = masterLoginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Введите телефон и кодовое слово' });
    return;
  }

  const normalized = normalizePhone(parsed.data.phone);
  const master = await db.query.masters.findFirst({
    where: eq(masters.phone, normalized),
  });

  if (!master || !verifySecret(parsed.data.accessCode, master.accessCodeHash)) {
    res.status(401).json({ error: 'Неверный номер телефона или кодовое слово' });
    return;
  }

  const token = signMasterToken(master.id);
  setSessionCookie(res, req, MASTER_COOKIE_NAME, token, 60 * 24 * 60 * 60 * 1000);

  const writeCheck = await evaluateMasterWriteAccess(master.id, false);
  res.json({
    master: {
      id: master.id,
      name: master.name,
      phone: master.phone,
      city: master.city,
      specialty: master.specialty as Specialty,
      messengerContact: master.messengerContact,
      subscriptionUntil: master.subscriptionUntil,
      freeObjectsLimit: master.freeObjectsLimit,
      isBlocked: master.isBlocked,
      featureOffersEnabled: master.featureOffersEnabled,
      createdAt: master.createdAt,
      canWrite: writeCheck.canWrite,
      writeLockReason: writeCheck.reason,
    },
  });
});

masterRouter.post('/master/logout', (req, res) => {
  clearSessionCookie(res, req, MASTER_COOKIE_NAME);
  res.json({ ok: true });
});

masterRouter.get('/master/me', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const master = await db.query.masters.findFirst({
    where: eq(masters.id, masterId),
  });
  if (!master) {
    res.status(401).json({ error: 'Профиль не найден' });
    return;
  }

  const masterObjs = await db.select().from(objects).where(eq(objects.masterId, masterId));
  const objIds = masterObjs.map((o) => o.id);
  const mediaRows =
    objIds.length > 0
      ? await db.select({ id: media.id }).from(media).where(inArray(media.objectId, objIds))
      : [];

  const writeCheck = await evaluateMasterWriteAccess(masterId, false);
  const createCheck = await evaluateMasterWriteAccess(masterId, true);

  let partnerOffers: Array<typeof offers.$inferSelect> = [];
  if (master.featureOffersEnabled) {
    const allActive = await db.select().from(offers).where(eq(offers.isActive, true)).orderBy(desc(offers.id));
    partnerOffers = allActive.filter(
      (o) =>
        (o.specialtyFilter === 'all' || o.specialtyFilter === master.specialty) &&
        (!o.cityFilter || o.cityFilter.toLowerCase() === master.city.toLowerCase())
    );
  }

  res.json({
    master: {
      id: master.id,
      name: master.name,
      phone: master.phone,
      city: master.city,
      specialty: master.specialty as Specialty,
      messengerContact: master.messengerContact,
      subscriptionUntil: master.subscriptionUntil,
      freeObjectsLimit: master.freeObjectsLimit,
      isBlocked: master.isBlocked,
      featureOffersEnabled: master.featureOffersEnabled,
      createdAt: master.createdAt,
      objectsCount: masterObjs.length,
      photosCount: mediaRows.length,
      canWrite: writeCheck.canWrite,
      canCreateObject: createCheck.canWrite,
      writeLockReason: writeCheck.reason || createCheck.reason,
    },
    offers: partnerOffers,
  });
});

masterRouter.patch('/master/me', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const parsed = masterProfileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректные данные профиля' });
    return;
  }
  const [updated] = await db
    .update(masters)
    .set({
      name: parsed.data.name,
      city: parsed.data.city,
      specialty: parsed.data.specialty,
      messengerContact: parsed.data.messengerContact,
    })
    .where(eq(masters.id, req.masterId!))
    .returning();

  res.json({ master: updated });
});

masterRouter.get('/master/objects', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const q = String(req.query.q || '').trim().toLowerCase();
  const workType = String(req.query.workType || '').trim();

  const rows = await db
    .select()
    .from(objects)
    .where(eq(objects.masterId, masterId))
    .orderBy(desc(objects.id));

  const objIds = rows.map((r) => r.id);
  const allMedia =
    objIds.length > 0 ? await db.select().from(media).where(inArray(media.objectId, objIds)) : [];
  const allMaterials =
    objIds.length > 0 ? await db.select().from(materials).where(inArray(materials.objectId, objIds)) : [];
  const allReceipts =
    objIds.length > 0 ? await db.select().from(receipts).where(inArray(receipts.objectId, objIds)) : [];

  const enriched = rows
    .filter((obj) => {
      if (workType && workType !== 'all' && obj.workType !== workType) return false;
      if (!q) return true;
      return (
        obj.title.toLowerCase().includes(q) ||
        obj.address.toLowerCase().includes(q) ||
        obj.clientName.toLowerCase().includes(q) ||
        obj.clientPhone.toLowerCase().includes(q)
      );
    })
    .map((obj) => {
      const objMedia = allMedia.filter((m) => m.objectId === obj.id);
      const objMats = allMaterials.filter((m) => m.objectId === obj.id);
      const objRecs = allReceipts.filter((r) => r.objectId === obj.id);
      return {
        ...obj,
        workType: obj.workType as Specialty,
        panelSchema: safeParseJson<PanelSchema>(obj.panelSchemaJson),
        qrStyle: safeParseJson<QrStyleConfig>(obj.qrStyleJson),
        mediaCount: objMedia.length,
        photosCount: objMedia.filter((m) => m.kind === 'photo').length,
        videosCount: objMedia.filter((m) => m.kind === 'video').length,
        materialsTotal: objMats.reduce((s, item) => s + Number(item.totalPrice || 0), 0),
        receiptsTotal: objRecs.reduce((s, item) => s + Number(item.amount || 0), 0),
      };
    });

  res.json({ objects: enriched });
});

masterRouter.post('/master/objects', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const access = await evaluateMasterWriteAccess(masterId, true);
  if (!access.canWrite) {
    res.status(403).json({ error: access.reason });
    return;
  }

  const parsed = createObjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте данные объекта' });
    return;
  }

  let slug = generateRandomSlug(8);
  for (let i = 0; i < 5; i++) {
    const existing = await db.query.objects.findFirst({ where: eq(objects.shortSlug, slug) });
    if (!existing) break;
    slug = generateRandomSlug(8);
  }

  const nowIso = new Date().toISOString();
  const [created] = await db
    .insert(objects)
    .values({
      masterId,
      shortSlug: slug,
      title: parsed.data.title,
      workType: parsed.data.workType,
      address: parsed.data.address,
      clientName: parsed.data.clientName,
      clientPhone: parsed.data.clientPhone,
      completedAt: parsed.data.completedAt,
      showMaterials: parsed.data.showMaterials,
      notes: parsed.data.notes,
      panelSchemaJson: parsed.data.panelSchema ? JSON.stringify(parsed.data.panelSchema) : '',
      qrStyleJson: parsed.data.qrStyle ? JSON.stringify(parsed.data.qrStyle) : '',
      createdAt: nowIso,
    })
    .returning();

  res.status(201).json({
    object: {
      ...created,
      panelSchema: safeParseJson<PanelSchema>(created.panelSchemaJson),
      qrStyle: safeParseJson<QrStyleConfig>(created.qrStyleJson),
    },
  });
});

masterRouter.get('/master/objects/:id', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const objId = Number(req.params.id);
  if (!Number.isInteger(objId) || objId <= 0) {
    res.status(400).json({ error: 'Некорректный ID объекта' });
    return;
  }

  const obj = await db.query.objects.findFirst({
    where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
  });
  if (!obj) {
    res.status(404).json({ error: 'Объект не найден' });
    return;
  }

  const objMedia = await db
    .select()
    .from(media)
    .where(eq(media.objectId, objId))
    .orderBy(asc(media.sortOrder), asc(media.id));

  const objMaterials = await db
    .select()
    .from(materials)
    .where(eq(materials.objectId, objId))
    .orderBy(asc(materials.id));

  const objReceipts = await db
    .select()
    .from(receipts)
    .where(eq(receipts.objectId, objId))
    .orderBy(desc(receipts.id));

  const masterObjects = await db.select({ id: objects.id }).from(objects).where(eq(objects.masterId, masterId));
  const masterObjIds = masterObjects.map((o) => o.id);
  const pastMaterials =
    masterObjIds.length > 0
      ? await db.select({ name: materials.name }).from(materials).where(inArray(materials.objectId, masterObjIds))
      : [];
  const suggestions = Array.from(new Set(pastMaterials.map((m) => m.name))).slice(0, 60);

  const access = await evaluateMasterWriteAccess(masterId, false);

  res.json({
    object: {
      ...obj,
      workType: obj.workType as Specialty,
      panelSchema: safeParseJson<PanelSchema>(obj.panelSchemaJson),
      qrStyle: safeParseJson<QrStyleConfig>(obj.qrStyleJson),
    },
    media: objMedia.map((m) => ({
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
    materials: objMaterials,
    receipts: objReceipts,
    materialSuggestions: suggestions,
    canWrite: access.canWrite,
    writeLockReason: access.reason,
  });
});

masterRouter.patch('/master/objects/:id', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const objId = Number(req.params.id);
  const existing = await db.query.objects.findFirst({
    where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
  });
  if (!existing) {
    res.status(404).json({ error: 'Объект не найден' });
    return;
  }

  const parsed = updateObjectSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректные данные' });
    return;
  }

  const [updated] = await db
    .update(objects)
    .set({
      title: parsed.data.title ?? existing.title,
      workType: parsed.data.workType ?? existing.workType,
      address: parsed.data.address ?? existing.address,
      clientName: parsed.data.clientName ?? existing.clientName,
      clientPhone: parsed.data.clientPhone ?? existing.clientPhone,
      completedAt: parsed.data.completedAt ?? existing.completedAt,
      showMaterials: parsed.data.showMaterials ?? existing.showMaterials,
      notes: parsed.data.notes ?? existing.notes,
      panelSchemaJson:
        parsed.data.panelSchema !== undefined
          ? parsed.data.panelSchema
            ? JSON.stringify(parsed.data.panelSchema)
            : ''
          : existing.panelSchemaJson,
      qrStyleJson:
        parsed.data.qrStyle !== undefined
          ? parsed.data.qrStyle
            ? JSON.stringify(parsed.data.qrStyle)
            : ''
          : existing.qrStyleJson,
    })
    .where(eq(objects.id, objId))
    .returning();

  res.json({
    object: {
      ...updated,
      panelSchema: safeParseJson<PanelSchema>(updated.panelSchemaJson),
      qrStyle: safeParseJson<QrStyleConfig>(updated.qrStyleJson),
    },
  });
});

masterRouter.delete('/master/objects/:id', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const objId = Number(req.params.id);
  const existing = await db.query.objects.findFirst({
    where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
  });
  if (!existing) {
    res.status(404).json({ error: 'Объект не найден' });
    return;
  }

  const files = await db.select().from(media).where(eq(media.objectId, objId));
  for (const f of files) {
    await storage.deleteFile(f.storageKey);
  }
  const recFiles = await db.select().from(receipts).where(eq(receipts.objectId, objId));
  for (const rf of recFiles) {
    await storage.deleteFile(rf.storageKey);
  }
  await db.delete(objects).where(eq(objects.id, objId));
  res.json({ ok: true });
});

masterRouter.post(
  '/master/objects/:id/media',
  requireMasterAuth,
  upload.array('files', 20),
  async (req: AuthedMasterRequest, res) => {
    const masterId = req.masterId!;
    const access = await evaluateMasterWriteAccess(masterId, false);
    if (!access.canWrite) {
      res.status(403).json({ error: access.reason });
      return;
    }

    const objId = Number(req.params.id);
    const existing = await db.query.objects.findFirst({
      where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
    });
    if (!existing) {
      res.status(404).json({ error: 'Объект не найден' });
      return;
    }

    const files = (req.files as Express.Multer.File[]) || [];
    if (files.length === 0) {
      res.status(400).json({ error: 'Файлы не выбраны' });
      return;
    }

    const kindRaw = String(req.body.kind || 'photo');
    const kind: MediaKind = kindRaw === 'receipt' ? 'receipt' : kindRaw === 'video' ? 'video' : 'photo';
    const roomTag = String(req.body.roomTag || (kind === 'receipt' ? 'Чек' : '')).slice(0, 60);
    const caption = String(req.body.caption || '').slice(0, 300);

    const savedItems = [];
    const nowIso = new Date().toISOString();

    for (const file of files) {
      const allowVideo = kind === 'video';
      const maxSize = allowVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > maxSize) {
        res.status(400).json({
          error: `Файл слишком большой. Максимум для ${allowVideo ? 'видео — 50 МБ' : 'фото — 10 МБ'}.`,
        });
        return;
      }

      const check = validateMediaMagicBytes(file.buffer, file.mimetype, allowVideo);
      if (!check.valid) {
        res.status(400).json({
          error: `Неподдерживаемый или повреждённый формат файла (${file.originalname}). Разрешены JPG, PNG, WebP${allowVideo ? ', MP4, MOV, WebM' : ''}.`,
        });
        return;
      }

      const stored = await storage.saveBuffer({
        buffer: file.buffer,
        extension: check.extension,
        mimeType: check.mimeType,
        subdir: `obj_${objId}`,
      });

      const [inserted] = await db
        .insert(media)
        .values({
          objectId: objId,
          kind,
          url: stored.url,
          storageKey: stored.storageKey,
          roomTag,
          caption,
          annotationsJson: '[]',
          videoExternalUrl: '',
          mimeType: stored.mimeType,
          sizeBytes: stored.sizeBytes,
          sortOrder: Date.now(),
          createdAt: nowIso,
        })
        .returning();

      savedItems.push({
        ...inserted,
        kind: inserted.kind as MediaKind,
        annotations: [],
      });
    }

    res.status(201).json({ media: savedItems });
  }
);

masterRouter.post('/master/objects/:id/video-link', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const access = await evaluateMasterWriteAccess(masterId, false);
  if (!access.canWrite) {
    res.status(403).json({ error: access.reason });
    return;
  }

  const objId = Number(req.params.id);
  const existing = await db.query.objects.findFirst({
    where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
  });
  if (!existing) {
    res.status(404).json({ error: 'Объект не найден' });
    return;
  }

  const parsed = createVideoLinkSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректная ссылка на видео' });
    return;
  }

  const [inserted] = await db
    .insert(media)
    .values({
      objectId: objId,
      kind: 'video',
      url: '',
      storageKey: '',
      roomTag: parsed.data.roomTag,
      caption: parsed.data.caption,
      annotationsJson: '[]',
      videoExternalUrl: parsed.data.videoExternalUrl,
      mimeType: 'text/url',
      sizeBytes: 0,
      sortOrder: Date.now(),
      createdAt: new Date().toISOString(),
    })
    .returning();

  res.status(201).json({
    media: {
      ...inserted,
      annotations: [],
    },
  });
});

masterRouter.patch('/master/media/:mediaId', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const mediaId = Number(req.params.mediaId);
  const item = await db.query.media.findFirst({ where: eq(media.id, mediaId) });
  if (!item) {
    res.status(404).json({ error: 'Медиафайл не найден' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, item.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  const parsed = updateMediaSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректные данные' });
    return;
  }

  const [updated] = await db
    .update(media)
    .set({
      roomTag: parsed.data.roomTag !== undefined ? parsed.data.roomTag : item.roomTag,
      caption: parsed.data.caption !== undefined ? parsed.data.caption : item.caption,
      annotationsJson:
        parsed.data.annotations !== undefined
          ? JSON.stringify(parsed.data.annotations)
          : item.annotationsJson,
    })
    .where(eq(media.id, mediaId))
    .returning();

  res.json({
    media: {
      ...updated,
      annotations: safeParseAnnotations(updated.annotationsJson),
    },
  });
});

masterRouter.delete('/master/media/:mediaId', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const mediaId = Number(req.params.mediaId);
  const item = await db.query.media.findFirst({ where: eq(media.id, mediaId) });
  if (!item) {
    res.status(404).json({ error: 'Файл не найден' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, item.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  await storage.deleteFile(item.storageKey);
  await db.delete(media).where(eq(media.id, mediaId));
  res.json({ ok: true });
});

masterRouter.post('/master/objects/:id/materials', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const access = await evaluateMasterWriteAccess(masterId, false);
  if (!access.canWrite) {
    res.status(403).json({ error: access.reason });
    return;
  }

  const objId = Number(req.params.id);
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(404).json({ error: 'Объект не найден' });
    return;
  }

  const parsed = createMaterialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте строку материала' });
    return;
  }

  const total =
    parsed.data.totalPrice !== undefined
      ? Math.round(parsed.data.totalPrice * 100) / 100
      : Math.round(parsed.data.quantity * parsed.data.unitPrice * 100) / 100;

  const [created] = await db
    .insert(materials)
    .values({
      objectId: objId,
      name: parsed.data.name,
      quantity: parsed.data.quantity,
      unit: parsed.data.unit,
      unitPrice: parsed.data.unitPrice,
      totalPrice: total,
      createdAt: new Date().toISOString(),
    })
    .returning();

  res.status(201).json({ material: created });
});

masterRouter.patch('/master/materials/:materialId', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const materialId = Number(req.params.materialId);
  const existing = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
  if (!existing) {
    res.status(404).json({ error: 'Позиция не найдена' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, existing.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  const parsed = updateMaterialSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Некорректные данные' });
    return;
  }

  const nextQty = parsed.data.quantity ?? existing.quantity;
  const nextUnitPrice = parsed.data.unitPrice ?? existing.unitPrice;
  const nextTotal =
    parsed.data.totalPrice !== undefined
      ? Math.round(parsed.data.totalPrice * 100) / 100
      : Math.round(nextQty * nextUnitPrice * 100) / 100;

  const [updated] = await db
    .update(materials)
    .set({
      name: parsed.data.name ?? existing.name,
      quantity: nextQty,
      unit: parsed.data.unit ?? existing.unit,
      unitPrice: nextUnitPrice,
      totalPrice: nextTotal,
    })
    .where(eq(materials.id, materialId))
    .returning();

  res.json({ material: updated });
});

masterRouter.delete('/master/materials/:materialId', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const materialId = Number(req.params.materialId);
  const existing = await db.query.materials.findFirst({ where: eq(materials.id, materialId) });
  if (!existing) {
    res.status(404).json({ error: 'Позиция не найдена' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, existing.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  await db.delete(materials).where(eq(materials.id, materialId));
  res.json({ ok: true });
});

// Structured Store Receipts
masterRouter.post(
  '/master/objects/:id/receipts',
  requireMasterAuth,
  upload.single('file'),
  async (req: AuthedMasterRequest, res) => {
    const masterId = req.masterId!;
    const access = await evaluateMasterWriteAccess(masterId, false);
    if (!access.canWrite) {
      res.status(403).json({ error: access.reason });
      return;
    }

    const objId = Number(req.params.id);
    const parentObj = await db.query.objects.findFirst({
      where: and(eq(objects.id, objId), eq(objects.masterId, masterId)),
    });
    if (!parentObj) {
      res.status(404).json({ error: 'Объект не найден' });
      return;
    }

    const parsed = createReceiptSchema.safeParse({
      storeName: req.body.storeName,
      receiptNumber: req.body.receiptNumber || '',
      receiptDate: req.body.receiptDate || new Date().toISOString().slice(0, 10),
      amount: Number(req.body.amount || 0),
      comment: req.body.comment || '',
    });
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Проверьте данные чека' });
      return;
    }

    let imageUrl = '';
    let storageKey = '';
    if (req.file) {
      if (req.file.size > MAX_IMAGE_BYTES) {
        res.status(400).json({ error: 'Фото чека больше 10 МБ' });
        return;
      }
      const check = validateMediaMagicBytes(req.file.buffer, req.file.mimetype, false);
      if (!check.valid) {
        res.status(400).json({ error: 'Допустимы только JPG, PNG или WebP фото чека' });
        return;
      }
      const stored = await storage.saveBuffer({
        buffer: req.file.buffer,
        extension: check.extension,
        mimeType: check.mimeType,
        subdir: `obj_${objId}_receipts`,
      });
      imageUrl = stored.url;
      storageKey = stored.storageKey;
    }

    const [created] = await db
      .insert(receipts)
      .values({
        objectId: objId,
        storeName: parsed.data.storeName,
        receiptNumber: parsed.data.receiptNumber,
        receiptDate: parsed.data.receiptDate,
        amount: Math.round(parsed.data.amount * 100) / 100,
        comment: parsed.data.comment,
        imageUrl,
        storageKey,
        createdAt: new Date().toISOString(),
      })
      .returning();

    res.status(201).json({ receipt: created });
  }
);

masterRouter.post('/master/receipts/:receiptId/to-material', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const receiptId = Number(req.params.receiptId);
  const rec = await db.query.receipts.findFirst({ where: eq(receipts.id, receiptId) });
  if (!rec) {
    res.status(404).json({ error: 'Чек не найден' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, rec.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  const label = `По чеку: ${rec.storeName}${rec.receiptNumber ? ` (${rec.receiptNumber})` : ''}`;
  const [created] = await db
    .insert(materials)
    .values({
      objectId: rec.objectId,
      name: label.slice(0, 180),
      quantity: 1,
      unit: 'компл.',
      unitPrice: rec.amount,
      totalPrice: rec.amount,
      createdAt: new Date().toISOString(),
    })
    .returning();

  res.status(201).json({ material: created });
});

masterRouter.delete('/master/receipts/:receiptId', requireMasterAuth, async (req: AuthedMasterRequest, res) => {
  const masterId = req.masterId!;
  const receiptId = Number(req.params.receiptId);
  const rec = await db.query.receipts.findFirst({ where: eq(receipts.id, receiptId) });
  if (!rec) {
    res.status(404).json({ error: 'Чек не найден' });
    return;
  }
  const parentObj = await db.query.objects.findFirst({
    where: and(eq(objects.id, rec.objectId), eq(objects.masterId, masterId)),
  });
  if (!parentObj) {
    res.status(403).json({ error: 'Нет доступа' });
    return;
  }

  await storage.deleteFile(rec.storageKey);
  await db.delete(receipts).where(eq(receipts.id, receiptId));
  res.json({ ok: true });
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
