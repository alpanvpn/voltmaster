import fs from 'fs';
import path from 'path';
import { count, eq } from 'drizzle-orm';
import { db, ensureTables } from './index.ts';
import { leads, masters, materials, media, objects, offers, receipts } from './schema.ts';
import { hashSecret, normalizePhone } from '../security/auth.ts';
import { UPLOAD_BASE_DIR } from '../storage/index.ts';
import type { PanelSchema, QrStyleConfig } from '../../shared/types.ts';

export const DEMO_PANEL_SCHEMA: PanelSchema = {
  title: 'Щит распределительный ЩРв-24 (24 мод.)',
  rows: 2,
  modulesPerRow: 12,
  hasPerfopanel: false,
  incomingCable: 'ВВГнг(А)-LS 3×6',
  voltage: '230В',
  devices: [
    {
      id: 'd_in',
      qfLabel: 'QF1',
      type: 'breaker',
      brand: 'DEKraft',
      series: 'ВА-103 6кА',
      poles: 2,
      rating: 'C32',
      groupName: 'Вводной автомат',
      cable: '3×6 мм²',
      powerKw: 7.0,
      rowIndex: 0,
      slotIndex: 0,
      isOn: true,
    },
    {
      id: 'd_kv',
      qfLabel: 'KV1',
      type: 'relay',
      brand: 'DEKraft',
      series: 'РКН-63А',
      poles: 2,
      rating: '63A',
      groupName: 'Реле напряжения',
      cable: 'ПВ-3 6 мм²',
      powerKw: 0,
      rowIndex: 0,
      slotIndex: 2,
      isOn: true,
    },
    {
      id: 'd_rcd1',
      qfLabel: 'QD1',
      type: 'rcd',
      brand: 'ABB',
      series: 'FH202 AC',
      poles: 2,
      rating: '40А 30мА',
      groupName: 'УЗО общих линий',
      cable: 'ПВ-3 6 мм²',
      powerKw: 0,
      rowIndex: 0,
      slotIndex: 4,
      isOn: true,
    },
    {
      id: 'd_qf2',
      qfLabel: 'QF2',
      type: 'breaker',
      brand: 'DEKraft',
      series: 'ВА-103',
      poles: 1,
      rating: 'C10',
      groupName: 'Освещение (вся кв.)',
      cable: '3×1.5 мм²',
      powerKw: 1.5,
      rowIndex: 0,
      slotIndex: 6,
      isOn: true,
    },
    {
      id: 'd_qf3',
      qfLabel: 'QF3',
      type: 'breaker',
      brand: 'DEKraft',
      series: 'ВА-103',
      poles: 1,
      rating: 'C16',
      groupName: 'Розетки кухня фартук',
      cable: '3×2.5 мм²',
      powerKw: 3.5,
      rowIndex: 0,
      slotIndex: 7,
      isOn: true,
    },
    {
      id: 'd_qf4',
      qfLabel: 'QF4',
      type: 'breaker',
      brand: 'Schneider',
      series: 'Easy9',
      poles: 1,
      rating: 'C16',
      groupName: 'Розетки спальня и зал',
      cable: '3×2.5 мм²',
      powerKw: 3.2,
      rowIndex: 0,
      slotIndex: 8,
      isOn: true,
    },
    {
      id: 'd_qf5',
      qfLabel: 'QF5',
      type: 'breaker',
      brand: 'CHINT',
      series: 'NXB-63',
      poles: 1,
      rating: 'C25',
      groupName: 'Варочная панель / духовка',
      cable: '3×4 мм²',
      powerKw: 5.5,
      rowIndex: 0,
      slotIndex: 9,
      isOn: true,
    },
    {
      id: 'd_rcbo_wet',
      qfLabel: 'QD2',
      type: 'rcbo',
      brand: 'ABB',
      series: 'DSH941R',
      poles: 2,
      rating: 'C16 10мА',
      groupName: 'Санузел и стиральная машина',
      cable: '3×2.5 мм²',
      powerKw: 2.5,
      rowIndex: 1,
      slotIndex: 0,
      isOn: true,
    },
    {
      id: 'd_qf6',
      qfLabel: 'QF6',
      type: 'breaker',
      brand: 'IEK',
      series: 'ВА47-29',
      poles: 1,
      rating: 'C16',
      groupName: 'Посудомоечная машина',
      cable: '3×2.5 мм²',
      powerKw: 2.2,
      rowIndex: 1,
      slotIndex: 2,
      isOn: true,
    },
    {
      id: 'd_qf7',
      qfLabel: 'QF7',
      type: 'breaker',
      brand: 'EKF',
      series: 'PROxima',
      poles: 1,
      rating: 'C16',
      groupName: 'Кондиционер / балкон',
      cable: '3×2.5 мм²',
      powerKw: 1.8,
      rowIndex: 1,
      slotIndex: 3,
      isOn: true,
    },
  ],
  wires: [
    { id: 'w1', fromDeviceId: 'd_in', fromPos: 'bottom', toDeviceId: 'd_kv', toPos: 'top', color: '#B45309', label: 'L' },
    { id: 'w2', fromDeviceId: 'd_kv', fromPos: 'bottom', toDeviceId: 'd_rcd1', toPos: 'top', color: '#B45309', label: 'L' },
    { id: 'w3', fromDeviceId: 'd_rcd1', fromPos: 'bottom', toDeviceId: 'd_qf2', toPos: 'top', color: '#B45309', label: 'L' },
    { id: 'w4', fromDeviceId: 'd_in', fromPos: 'bottom', toDeviceId: 'd_rcd1', toPos: 'top', color: '#2563EB', label: 'N' },
  ],
  busbars: [
    { id: 'b1', rowIndex: 0, startSlot: 6, endSlot: 9, poles: 1 },
  ],
};

export const DEMO_QR_STYLE: QrStyleConfig = {
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  palette: 'graphite',
  showCenterLogo: true,
  stickerTheme: 'dark_header',
};

function generateDemoSvgFiles(): void {
  const demoDir = path.join(UPLOAD_BASE_DIR, 'demo');
  fs.mkdirSync(demoDir, { recursive: true });

  const panelSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900" fill="none">
    <rect width="1200" height="900" fill="#0B1220"/>
    <rect x="60" y="60" width="1080" height="780" rx="28" fill="#131E34" stroke="#2D4168" stroke-width="4"/>
    <rect x="190" y="110" width="820" height="680" rx="20" fill="#1E293B" stroke="#475569" stroke-width="5"/>
    <rect x="230" y="150" width="740" height="600" rx="12" fill="#0F172A" stroke="#334155" stroke-width="3"/>
    <rect x="260" y="210" width="680" height="18" fill="#64748B"/>
    <rect x="275" y="170" width="90" height="110" rx="6" fill="#E2E8F0" stroke="#94A3B8" stroke-width="2"/>
    <rect x="295" y="205" width="50" height="28" rx="4" fill="#DC2626"/>
    <text x="320" y="266" fill="#0F172A" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">C32 Ввод</text>
    <rect x="378" y="170" width="85" height="110" rx="6" fill="#F8FAFC" stroke="#94A3B8" stroke-width="2"/>
    <rect x="394" y="186" width="53" height="32" rx="4" fill="#020617"/>
    <text x="420" y="208" fill="#38BDF8" font-family="monospace" font-size="18" font-weight="bold" text-anchor="middle">230V</text>
    <text x="420" y="266" fill="#0F172A" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">РКН-63А</text>
    <g>
      <rect x="480" y="170" width="72" height="110" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>
      <rect x="496" y="208" width="40" height="22" rx="3" fill="#2563EB"/>
      <text x="516" y="266" fill="#0F172A" font-family="sans-serif" font-size="12" font-weight="bold" text-anchor="middle">УЗО 40А</text>
      <rect x="562" y="170" width="48" height="110" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>
      <rect x="572" y="208" width="28" height="22" rx="3" fill="#0F172A"/>
      <text x="586" y="266" fill="#0F172A" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">C10</text>
      <rect x="618" y="170" width="48" height="110" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>
      <rect x="628" y="208" width="28" height="22" rx="3" fill="#0F172A"/>
      <text x="642" y="266" fill="#0F172A" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">C16</text>
      <rect x="674" y="170" width="48" height="110" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>
      <rect x="684" y="208" width="28" height="22" rx="3" fill="#0F172A"/>
      <text x="698" y="266" fill="#0F172A" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">C16</text>
      <rect x="730" y="170" width="48" height="110" rx="6" fill="#F1F5F9" stroke="#94A3B8" stroke-width="2"/>
      <rect x="740" y="208" width="28" height="22" rx="3" fill="#0F172A"/>
      <text x="754" y="266" fill="#0F172A" font-family="sans-serif" font-size="11" font-weight="bold" text-anchor="middle">C25</text>
    </g>
    <rect x="260" y="405" width="680" height="18" fill="#64748B"/>
    <path d="M320 280 V340 H516 V365" stroke="#EF4444" stroke-width="6" stroke-linecap="round"/>
    <path d="M420 280 V350 H642 V365" stroke="#3B82F6" stroke-width="6" stroke-linecap="round"/>
    <path d="M880 160 V680" stroke="#FACC15" stroke-width="7" stroke-dasharray="10 6"/>
    <rect x="840" y="655" width="90" height="30" rx="6" fill="#22C55E"/>
    <text x="885" y="675" fill="#052E16" font-family="sans-serif" font-size="13" font-weight="bold" text-anchor="middle">PE Шина</text>
    <rect x="260" y="560" width="520" height="120" rx="10" fill="#1E293B" stroke="#334155" stroke-width="2"/>
    <text x="290" y="605" fill="#E2E8F0" font-family="sans-serif" font-size="22" font-weight="bold">Щит распределительный 24 мод. · ABB / DEKraft</text>
    <text x="290" y="642" fill="#94A3B8" font-family="monospace" font-size="16">Ввод: ВВГнг-LS 3x6 · Группы: 3x2.5 / 3x1.5 ГОСТ</text>
  </svg>`;

  const kitchenSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900" fill="none">
    <rect width="1200" height="900" fill="#E2E8F0"/>
    <path d="M0 300 H1200 M0 600 H1200 M400 0 V900 M800 0 V900" stroke="#CBD5E1" stroke-width="2"/>
    <rect x="0" y="0" width="1200" height="95" fill="#94A3B8"/>
    <path d="M90 65 H1080" stroke="#1E293B" stroke-width="18" stroke-linecap="round"/>
    <path d="M290 65 V480" stroke="#64748B" stroke-width="26" stroke-linecap="round"/>
    <path d="M290 65 V480" stroke="#0F172A" stroke-width="9"/>
    <path d="M610 65 V420 H730 V480" stroke="#64748B" stroke-width="26" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M610 65 V420 H730 V480" stroke="#1D4ED8" stroke-width="9" stroke-linejoin="round"/>
    <path d="M920 65 V680" stroke="#64748B" stroke-width="26" stroke-linecap="round"/>
    <path d="M920 65 V680" stroke="#B91C1C" stroke-width="10"/>
    <rect x="240" y="475" width="180" height="72" rx="14" fill="#334155"/>
    <circle cx="285" cy="511" r="24" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>
    <circle cx="345" cy="511" r="24" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>
    <rect x="680" y="475" width="120" height="72" rx="14" fill="#334155"/>
    <circle cx="715" cy="511" r="22" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>
    <circle cx="768" cy="511" r="22" fill="#0F172A" stroke="#38BDF8" stroke-width="4"/>
    <rect x="880" y="675" width="84" height="84" rx="14" fill="#334155"/>
    <circle cx="922" cy="717" r="28" fill="#0F172A" stroke="#EF4444" stroke-width="4"/>
    <path d="M60 480 H230" stroke="#0F172A" stroke-width="3" stroke-dasharray="8 6"/>
    <rect x="65" y="435" width="160" height="34" rx="8" fill="#0F172A"/>
    <text x="145" y="458" fill="#C8F53A" font-family="monospace" font-size="16" font-weight="bold" text-anchor="middle">H = 1050 мм</text>
    <rect x="60" y="790" width="1080" height="68" rx="14" fill="#0F172A" fill-opacity="0.9"/>
    <text x="90" y="832" fill="#F8FAFC" font-family="sans-serif" font-size="22" font-weight="bold">Кухня: фартук 1050 мм от чистого пола · отдельная линия 3×4 мм² на варочную</text>
  </svg>`;

  const bedroomSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900" viewBox="0 0 1200 900" fill="none">
    <rect width="1200" height="900" fill="#D6DCE5"/>
    <rect x="80" y="100" width="1040" height="700" rx="16" fill="#E5E9F0" stroke="#94A3B8" stroke-width="3"/>
    <path d="M120 155 H1060" stroke="#1E293B" stroke-width="14" stroke-linecap="round"/>
    <path d="M260 155 V560" stroke="#64748B" stroke-width="22"/>
    <path d="M260 155 V560" stroke="#2563EB" stroke-width="8"/>
    <path d="M920 155 V560" stroke="#64748B" stroke-width="22"/>
    <path d="M920 155 V560" stroke="#2563EB" stroke-width="8"/>
    <rect x="340" y="470" width="500" height="310" rx="16" fill="#CBD5E1" stroke="#64748B" stroke-width="3" stroke-dasharray="10 8"/>
    <text x="590" y="635" fill="#475569" font-family="sans-serif" font-size="24" font-weight="bold" text-anchor="middle">Зона изголовья кровати 180 см</text>
    <circle cx="260" cy="560" r="30" fill="#0F172A" stroke="#C8F53A" stroke-width="5"/>
    <circle cx="920" cy="560" r="30" fill="#0F172A" stroke="#C8F53A" stroke-width="5"/>
    <rect x="110" y="790" width="980" height="64" rx="14" fill="#0F172A" fill-opacity="0.9"/>
    <text x="140" y="829" fill="#F8FAFC" font-family="sans-serif" font-size="21" font-weight="bold">Спальня: прикроватные розетки + проходные выключатели от центра +260 мм</text>
  </svg>`;

  const receiptSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200" fill="none">
    <rect width="900" height="1200" fill="#E2E8F0"/>
    <rect x="140" y="70" width="620" height="1060" rx="12" fill="#FFFFFF" stroke="#CBD5E1" stroke-width="3"/>
    <text x="450" y="150" fill="#0F172A" font-family="monospace" font-size="30" font-weight="bold" text-anchor="middle">ЭЛЕКТРОМАРКЕТ «ФАЗА»</text>
    <text x="450" y="195" fill="#475569" font-family="monospace" font-size="18" text-anchor="middle">г. Казань · Товарный чек № 4812</text>
    <line x1="190" y1="230" x2="710" y2="230" stroke="#94A3B8" stroke-width="2" stroke-dasharray="6 6"/>
    <g font-family="monospace" font-size="20" fill="#1E293B">
      <text x="190" y="290">1. ВВГнг-LS 3x2.5 (150м)</text><text x="710" y="290" text-anchor="end">18 750 ₽</text>
      <text x="190" y="345">2. Щит ABB Mistral 36M</text><text x="710" y="345" text-anchor="end">6 400 ₽</text>
      <text x="190" y="400">3. УЗО ABB FH202 40A</text><text x="710" y="400" text-anchor="end">4 900 ₽</text>
      <text x="190" y="455">4. Автоматы SH201 (9 шт)</text><text x="710" y="455" text-anchor="end">5 850 ₽</text>
      <text x="190" y="510">5. Подрозетники (28 шт)</text><text x="710" y="510" text-anchor="end">1 960 ₽</text>
    </g>
    <line x1="190" y1="570" x2="710" y2="570" stroke="#0F172A" stroke-width="3"/>
    <text x="190" y="635" fill="#0F172A" font-family="monospace" font-size="28" font-weight="bold">ИТОГО ОПЛАЧЕНО:</text>
    <text x="710" y="635" fill="#0F172A" font-family="monospace" font-size="28" font-weight="bold" text-anchor="end">37 860 ₽</text>
    <circle cx="570" cy="830" r="85" stroke="#2563EB" stroke-width="4" stroke-opacity="0.65"/>
    <text x="570" y="825" fill="#2563EB" font-family="sans-serif" font-size="18" font-weight="bold" text-anchor="middle" opacity="0.8">ОПЛАЧЕНО</text>
    <text x="570" y="852" fill="#2563EB" font-family="monospace" font-size="14" text-anchor="middle" opacity="0.8">КАССА №2</text>
  </svg>`;

  fs.writeFileSync(path.join(demoDir, 'panel.svg'), panelSvg);
  fs.writeFileSync(path.join(demoDir, 'kitchen.svg'), kitchenSvg);
  fs.writeFileSync(path.join(demoDir, 'bedroom.svg'), bedroomSvg);
  fs.writeFileSync(path.join(demoDir, 'receipt.svg'), receiptSvg);
}

export async function seedIfEmpty(): Promise<void> {
  ensureTables();
  generateDemoSvgFiles();

  // Backfill interactive panel schema & receipts on existing demo object
  const existingDemoObj = await db.query.objects.findFirst({
    where: eq(objects.shortSlug, 'vm7k92qx'),
  });
  if (existingDemoObj) {
    await db
      .update(objects)
      .set({
        panelSchemaJson: JSON.stringify(DEMO_PANEL_SCHEMA),
        qrStyleJson: existingDemoObj.qrStyleJson || JSON.stringify(DEMO_QR_STYLE),
      })
      .where(eq(objects.id, existingDemoObj.id));

    // Rename legacy demo master to Октай Асланбегов (+7907777777)
    const oldDemoMaster = await db.query.masters.findFirst({
      where: eq(masters.id, existingDemoObj.masterId),
    });
    if (
      oldDemoMaster &&
      (oldDemoMaster.name === 'Алексей Громов' || oldDemoMaster.phone === '+79991234567')
    ) {
      await db
        .update(masters)
        .set({
          name: 'Октай Асланбегов',
          phone: normalizePhone('+7907777777'),
          messengerContact: '@oktay_electro',
        })
        .where(eq(masters.id, oldDemoMaster.id));
    }

    const existingReceipts = await db
      .select({ total: count() })
      .from(receipts)
      .where(eq(receipts.objectId, existingDemoObj.id))
      .get();
    if (!existingReceipts || existingReceipts.total === 0) {
      await db.insert(receipts).values([
        {
          objectId: existingDemoObj.id,
          storeName: 'Электромаркет «Фаза»',
          receiptNumber: 'Чек № 4812',
          receiptDate: '2026-12-04',
          amount: 26350,
          comment: 'Щит, УЗО, автоматика ABB и DEKraft',
          imageUrl: '/uploads/demo/receipt.svg',
          storageKey: 'demo/receipt.svg',
          createdAt: new Date().toISOString(),
        },
        {
          objectId: existingDemoObj.id,
          storeName: 'ЭТМ Казань',
          receiptNumber: 'УПД-90412',
          receiptDate: '2026-12-06',
          amount: 11510,
          comment: 'Кабель ВВГнг-LS ГОСТ, гофра и подрозетники',
          imageUrl: '',
          storageKey: '',
          createdAt: new Date().toISOString(),
        },
      ]);
    }
  }

  const existingCount = db.select({ total: count() }).from(masters).get();
  if (existingCount && existingCount.total > 0) {
    return;
  }

  const now = new Date();
  const subUntil = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString();
  const nowIso = now.toISOString();

  const [demoMaster] = await db
    .insert(masters)
    .values({
      name: 'Октай Асланбегов',
      phone: normalizePhone('+7907777777'),
      city: 'Казань',
      specialty: 'electrician',
      messengerContact: '@oktay_electro',
      accessCodeHash: hashSecret('volt2026'),
      subscriptionUntil: subUntil,
      freeObjectsLimit: 2,
      isBlocked: false,
      featureOffersEnabled: true,
      createdAt: nowIso,
    })
    .returning();

  const [demoObject] = await db
    .insert(objects)
    .values({
      masterId: demoMaster.id,
      shortSlug: 'vm7k92qx',
      title: 'Двушка на Ленина, 15',
      workType: 'electrician',
      address: 'г. Казань, ул. Ленина, д. 15, кв. 42',
      clientName: 'Дмитрий Соколов',
      clientPhone: '+79175553322',
      completedAt: '2026-12-08',
      showMaterials: true,
      notes: 'Полная замена проводки по ГОСТ. Все скрутки опрессованы гильзами ГМЛ, собран щит на 24 модуля с реле напряжения и двумя УЗО.',
      panelSchemaJson: JSON.stringify(DEMO_PANEL_SCHEMA),
      qrStyleJson: JSON.stringify(DEMO_QR_STYLE),
      createdAt: nowIso,
    })
    .returning();

  await db.insert(media).values([
    {
      objectId: demoObject.id,
      kind: 'photo',
      url: '/uploads/demo/panel.svg',
      storageKey: 'demo/panel.svg',
      roomTag: 'Щиток',
      caption: 'Собранный щит 24M: ввод C32, реле напряжения РКН-63А, раздельные группы УЗО',
      annotationsJson: JSON.stringify([
        { id: 'a1', type: 'pin', x: 0.35, y: 0.25, label: 'Реле напряжения 230V', color: '#C8F53A' },
        { id: 'a2', type: 'circle', x: 0.74, y: 0.74, r: 0.08, label: 'Шина заземления PE', color: '#38BDF8' },
      ]),
      videoExternalUrl: '',
      mimeType: 'image/svg+xml',
      sizeBytes: 4200,
      sortOrder: 1,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      kind: 'photo',
      url: '/uploads/demo/kitchen.svg',
      storageKey: 'demo/kitchen.svg',
      roomTag: 'Кухня',
      caption: 'Трассы фартука на высоте 1050 мм, силовой кабель 3×4 ВВГнг на варочную панель справа',
      annotationsJson: JSON.stringify([
        { id: 'a3', type: 'arrow', x: 0.65, y: 0.25, x2: 0.76, y2: 0.56, label: 'Силовая 3×4 мм²', color: '#FACC15' },
        { id: 'a4', type: 'pin', x: 0.28, y: 0.56, label: 'Блок розетки фартук', color: '#C8F53A' },
      ]),
      videoExternalUrl: '',
      mimeType: 'image/svg+xml',
      sizeBytes: 3800,
      sortOrder: 2,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      kind: 'photo',
      url: '/uploads/demo/bedroom.svg',
      storageKey: 'demo/bedroom.svg',
      roomTag: 'Спальня',
      caption: 'Прикроватные розетки и проходные выключатели с отступом ±260 мм от края кровати',
      annotationsJson: JSON.stringify([
        { id: 'a5', type: 'pin', x: 0.22, y: 0.62, label: 'Левый проходной + USB', color: '#38BDF8' },
      ]),
      videoExternalUrl: '',
      mimeType: 'image/svg+xml',
      sizeBytes: 3100,
      sortOrder: 3,
      createdAt: nowIso,
    },
  ]);

  await db.insert(receipts).values([
    {
      objectId: demoObject.id,
      storeName: 'Электромаркет «Фаза»',
      receiptNumber: 'Чек № 4812',
      receiptDate: '2026-12-04',
      amount: 26350,
      comment: 'Щит, УЗО, автоматика ABB и DEKraft',
      imageUrl: '/uploads/demo/receipt.svg',
      storageKey: 'demo/receipt.svg',
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      storeName: 'ЭТМ Казань',
      receiptNumber: 'УПД-90412',
      receiptDate: '2026-12-06',
      amount: 11510,
      comment: 'Кабель ВВГнг-LS ГОСТ, гофра и подрозетники',
      imageUrl: '',
      storageKey: '',
      createdAt: nowIso,
    },
  ]);

  await db.insert(materials).values([
    {
      objectId: demoObject.id,
      name: 'Кабель ВВГнг(А)-LS 3×2.5 ГОСТ (Конкорд)',
      quantity: 150,
      unit: 'м',
      unitPrice: 125,
      totalPrice: 18750,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      name: 'Щит встраиваемый ЩРв-24 (24 модуля)',
      quantity: 1,
      unit: 'шт',
      unitPrice: 6400,
      totalPrice: 6400,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      name: 'УЗО ABB FH202 AC-40/0.03 (40А 30мА)',
      quantity: 1,
      unit: 'шт',
      unitPrice: 4900,
      totalPrice: 4900,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      name: 'Автоматический выключатель DEKraft ВА-103 (9 шт)',
      quantity: 9,
      unit: 'шт',
      unitPrice: 650,
      totalPrice: 5850,
      createdAt: nowIso,
    },
    {
      objectId: demoObject.id,
      name: 'Подрозетники глубокие Schneider Electric 68×60',
      quantity: 28,
      unit: 'шт',
      unitPrice: 70,
      totalPrice: 1960,
      createdAt: nowIso,
    },
  ]);

  await db.insert(offers).values([
    {
      title: 'Скидка 12% на кабель ГОСТ и автоматику в ЭТМ',
      description: 'Специальное условие для мастеров с активным профилем ВольтМастер при заказе от 15 000 ₽.',
      promoCode: 'VOLT12',
      partnerUrl: 'https://www.etm.ru',
      discountLabel: '-12%',
      specialtyFilter: 'electrician',
      cityFilter: '',
      isActive: true,
      createdAt: nowIso,
    },
  ]);

  await db.insert(leads).values({
    name: 'Сергей Волков',
    phone: '+79268884411',
    city: 'Москва',
    specialty: 'plumber',
    messenger: '@volkov_santeh',
    comment: 'Делаю коллекторные узлы Rehau, нужен доступ на 3 месяца для бригады.',
    status: 'new',
    createdAt: nowIso,
  });

  console.log('Seed completed: demo master Октай Асланбегов +7907777777 / volt2026, demo passport /o/vm7k92qx');
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve('server/db/seed.ts');
if (isDirectRun) {
  seedIfEmpty()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed error:', err);
      process.exit(1);
    });
}
