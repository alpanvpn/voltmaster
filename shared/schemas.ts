import { z } from 'zod';

export const specialtySchema = z.enum(['electrician', 'plumber', 'hvac', 'renovation', 'other']);

export const photoAnnotationSchema = z.object({
  id: z.string().min(1).max(64),
  type: z.enum(['pin', 'circle', 'arrow']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  x2: z.number().min(0).max(1).optional(),
  y2: z.number().min(0).max(1).optional(),
  r: z.number().min(0.01).max(0.5).optional(),
  label: z.string().max(80).optional(),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default('#C8F53A'),
});

export const panelDeviceSchema = z.object({
  id: z.string().min(1).max(64),
  qfLabel: z.string().min(1).max(20),
  type: z.enum(['breaker', 'rcd', 'rcbo', 'relay', 'switch', 'afdd', 'spd']),
  brand: z.enum(['ABB', 'DEKraft', 'IEK', 'Schneider', 'EKF', 'CHINT']),
  series: z.string().max(40),
  poles: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  rating: z.string().min(1).max(30),
  groupName: z.string().max(80),
  cable: z.string().max(40),
  powerKw: z.number().min(0).max(100),
  rowIndex: z.number().int().min(0).max(5),
  slotIndex: z.number().int().min(0).max(40),
  isOn: z.boolean().default(true),
});

export const panelWireSchema = z.object({
  id: z.string().min(1).max(64),
  fromDeviceId: z.string().min(1).max(64),
  fromPos: z.enum(['top', 'bottom']),
  toDeviceId: z.string().min(1).max(64),
  toPos: z.enum(['top', 'bottom']),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  label: z.string().max(40).optional(),
});

export const panelBusbarSchema = z.object({
  id: z.string().min(1).max(64),
  rowIndex: z.number().int().min(0).max(5),
  startSlot: z.number().int().min(0).max(40),
  endSlot: z.number().int().min(0).max(40),
  poles: z.union([z.literal(1), z.literal(2), z.literal(3)]),
});

export const panelSchemaZod = z.object({
  title: z.string().max(120).default('Распределительный щит'),
  rows: z.number().int().min(1).max(4),
  modulesPerRow: z.number().int().min(6).max(24),
  hasPerfopanel: z.boolean().default(false),
  incomingCable: z.string().max(60).default('ВВГнг(А)-LS 3×6'),
  voltage: z.enum(['230В', '380В']).default('230В'),
  devices: z.array(panelDeviceSchema).max(60),
  wires: z.array(panelWireSchema).max(120),
  busbars: z.array(panelBusbarSchema).max(20),
});

export const qrStyleZod = z.object({
  dotStyle: z.enum(['square', 'rounded', 'dots']).default('rounded'),
  eyeStyle: z.enum(['square', 'rounded', 'circle']).default('rounded'),
  palette: z.enum(['graphite', 'cobalt', 'emerald', 'volt_dark']).default('graphite'),
  showCenterLogo: z.boolean().default(true),
  stickerTheme: z.enum(['dark_header', 'minimal', 'gost']).default('dark_header'),
});

export const masterLoginSchema = z.object({
  phone: z.string().trim().min(6, 'Введите номер телефона').max(30),
  accessCode: z.string().trim().min(3, 'Введите кодовое слово').max(64),
});

export const masterProfileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  city: z.string().trim().max(80).default(''),
  specialty: specialtySchema,
  messengerContact: z.string().trim().max(120).default(''),
});

export const leadCreateSchema = z.object({
  name: z.string().trim().min(2, 'Укажите имя').max(100),
  phone: z.string().trim().min(6, 'Укажите телефон').max(30),
  city: z.string().trim().max(80).default(''),
  specialty: specialtySchema.default('electrician'),
  messenger: z.string().trim().max(120).default(''),
  comment: z.string().trim().max(500).default(''),
});

export const createObjectSchema = z.object({
  title: z.string().trim().min(2, 'Введите название объекта').max(140),
  workType: specialtySchema.default('electrician'),
  address: z.string().trim().min(2, 'Введите адрес').max(200),
  clientName: z.string().trim().max(100).default(''),
  clientPhone: z.string().trim().max(30).default(''),
  completedAt: z.string().trim().min(4).max(32),
  showMaterials: z.boolean().default(true),
  notes: z.string().trim().max(2000).default(''),
  panelSchema: panelSchemaZod.nullable().optional(),
  qrStyle: qrStyleZod.nullable().optional(),
});

export const updateObjectSchema = createObjectSchema.partial();

export const updateMediaSchema = z.object({
  roomTag: z.string().trim().max(60).optional(),
  caption: z.string().trim().max(300).optional(),
  annotations: z.array(photoAnnotationSchema).max(30).optional(),
});

export const createVideoLinkSchema = z.object({
  roomTag: z.string().trim().max(60).default('Обзор'),
  caption: z.string().trim().max(300).default('Видеообзор скрытых работ'),
  videoExternalUrl: z
    .string()
    .trim()
    .url('Некорректная ссылка')
    .refine((val) => val.startsWith('https://') || val.startsWith('http://'), {
      message: 'Разрешены только http/https ссылки',
    }),
});

export const createMaterialSchema = z.object({
  name: z.string().trim().min(1, 'Укажите наименование').max(180),
  quantity: z.number().finite().positive('Количество должно быть больше 0').max(1000000),
  unit: z.string().trim().min(1).max(20).default('шт'),
  unitPrice: z.number().finite().min(0).max(100000000),
  totalPrice: z.number().finite().min(0).max(1000000000).optional(),
});

export const updateMaterialSchema = createMaterialSchema.partial();

export const createReceiptSchema = z.object({
  storeName: z.string().trim().min(1, 'Укажите магазин').max(140),
  receiptNumber: z.string().trim().max(60).default(''),
  receiptDate: z.string().trim().min(4).max(32),
  amount: z.number().finite().min(0).max(100000000),
  comment: z.string().trim().max(300).default(''),
});

export const updateReceiptSchema = createReceiptSchema.partial();

export const adminCreateMasterSchema = z.object({
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(6).max(30),
  city: z.string().trim().max(80).default(''),
  specialty: specialtySchema.default('electrician'),
  messengerContact: z.string().trim().max(120).default(''),
  accessCode: z.string().trim().min(4).max(64).optional(),
  subscriptionDays: z.number().int().min(0).max(3650).default(30),
  freeObjectsLimit: z.number().int().min(0).max(1000).default(2),
  featureOffersEnabled: z.boolean().default(false),
});

export const adminExtendSubscriptionSchema = z.object({
  action: z.enum(['add_30d', 'add_90d', 'add_365d', 'block', 'unblock', 'set_limit', 'toggle_offers']),
  freeObjectsLimit: z.number().int().min(0).max(1000).optional(),
  featureOffersEnabled: z.boolean().optional(),
});

export const adminLeadStatusSchema = z.object({
  status: z.enum(['new', 'contacted', 'approved', 'rejected']),
});

export const adminCreateOfferSchema = z.object({
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(2).max(500),
  promoCode: z.string().trim().max(60).default(''),
  partnerUrl: z
    .string()
    .trim()
    .max(300)
    .refine((v) => !v || v.startsWith('https://') || v.startsWith('http://'), 'Только http/https URL')
    .default(''),
  discountLabel: z.string().trim().max(40).default(''),
  specialtyFilter: z.string().trim().max(40).default('all'),
  cityFilter: z.string().trim().max(80).default(''),
  isActive: z.boolean().default(true),
});
