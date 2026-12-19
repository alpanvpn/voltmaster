import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const masters = sqliteTable('masters', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  phone: text('phone').notNull().unique(),
  city: text('city').notNull().default(''),
  specialty: text('specialty').notNull().default('electrician'),
  messengerContact: text('messenger_contact').notNull().default(''),
  accessCodeHash: text('access_code_hash').notNull(),
  subscriptionUntil: text('subscription_until'),
  freeObjectsLimit: integer('free_objects_limit').notNull().default(2),
  isBlocked: integer('is_blocked', { mode: 'boolean' }).notNull().default(false),
  featureOffersEnabled: integer('feature_offers_enabled', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
});

export const objects = sqliteTable('objects', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  masterId: integer('master_id')
    .notNull()
    .references(() => masters.id, { onDelete: 'cascade' }),
  shortSlug: text('short_slug').notNull().unique(),
  title: text('title').notNull(),
  workType: text('work_type').notNull().default('electrician'),
  address: text('address').notNull(),
  clientName: text('client_name').notNull().default(''),
  clientPhone: text('client_phone').notNull().default(''),
  completedAt: text('completed_at').notNull(),
  showMaterials: integer('show_materials', { mode: 'boolean' }).notNull().default(true),
  notes: text('notes').notNull().default(''),
  panelSchemaJson: text('panel_schema_json').notNull().default(''),
  qrStyleJson: text('qr_style_json').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const media = sqliteTable('media', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  objectId: integer('object_id')
    .notNull()
    .references(() => objects.id, { onDelete: 'cascade' }),
  kind: text('kind').notNull().default('photo'), // photo | receipt | video
  url: text('url').notNull(),
  storageKey: text('storage_key').notNull(),
  roomTag: text('room_tag').notNull().default(''),
  caption: text('caption').notNull().default(''),
  annotationsJson: text('annotations_json').notNull().default('[]'),
  videoExternalUrl: text('video_external_url').notNull().default(''),
  mimeType: text('mime_type').notNull().default(''),
  sizeBytes: integer('size_bytes').notNull().default(0),
  sortOrder: integer('sort_order').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const materials = sqliteTable('materials', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  objectId: integer('object_id')
    .notNull()
    .references(() => objects.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  quantity: real('quantity').notNull().default(1),
  unit: text('unit').notNull().default('шт'),
  unitPrice: real('unit_price').notNull().default(0),
  totalPrice: real('total_price').notNull().default(0),
  createdAt: text('created_at').notNull(),
});

export const receipts = sqliteTable('receipts', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  objectId: integer('object_id')
    .notNull()
    .references(() => objects.id, { onDelete: 'cascade' }),
  storeName: text('store_name').notNull(),
  receiptNumber: text('receipt_number').notNull().default(''),
  receiptDate: text('receipt_date').notNull(),
  amount: real('amount').notNull().default(0),
  comment: text('comment').notNull().default(''),
  imageUrl: text('image_url').notNull().default(''),
  storageKey: text('storage_key').notNull().default(''),
  createdAt: text('created_at').notNull(),
});

export const leads = sqliteTable('leads', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  phone: text('phone').notNull(),
  city: text('city').notNull().default(''),
  specialty: text('specialty').notNull().default('electrician'),
  messenger: text('messenger').notNull().default(''),
  comment: text('comment').notNull().default(''),
  status: text('status').notNull().default('new'),
  createdAt: text('created_at').notNull(),
});

export const teams = sqliteTable('teams', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  ownerMasterId: integer('owner_master_id')
    .notNull()
    .references(() => masters.id, { onDelete: 'cascade' }),
  createdAt: text('created_at').notNull(),
});

export const teamMembers = sqliteTable('team_members', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  teamId: integer('team_id')
    .notNull()
    .references(() => teams.id, { onDelete: 'cascade' }),
  masterId: integer('master_id')
    .notNull()
    .references(() => masters.id, { onDelete: 'cascade' }),
  role: text('role').notNull().default('installer'),
  joinedAt: text('joined_at').notNull(),
});

export const offers = sqliteTable('offers', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  promoCode: text('promo_code').notNull().default(''),
  partnerUrl: text('partner_url').notNull().default(''),
  discountLabel: text('discount_label').notNull().default(''),
  specialtyFilter: text('specialty_filter').notNull().default('all'),
  cityFilter: text('city_filter').notNull().default(''),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  createdAt: text('created_at').notNull(),
});

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
