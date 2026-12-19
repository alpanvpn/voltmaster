import type { Specialty } from './constants.ts';

export interface PhotoAnnotation {
  id: string;
  type: 'pin' | 'circle' | 'arrow';
  x: number;
  y: number;
  x2?: number;
  y2?: number;
  r?: number;
  label?: string;
  color: string;
}

export type PanelDeviceType = 'breaker' | 'rcd' | 'rcbo' | 'relay' | 'switch' | 'afdd' | 'spd';
export type PanelBrand = 'ABB' | 'DEKraft' | 'IEK' | 'Schneider' | 'EKF' | 'CHINT';

export interface PanelDevice {
  id: string;
  qfLabel: string; // QF1, KV1, QD1...
  type: PanelDeviceType;
  brand: PanelBrand;
  series: string;
  poles: 1 | 2 | 3 | 4;
  rating: string; // e.g. 'C16', 'C25', '40A 30mA', '63A'
  groupName: string; // e.g. 'Розетки кухня'
  cable: string; // e.g. '3×2.5'
  powerKw: number;
  rowIndex: number; // 0-based
  slotIndex: number; // 0-based module slot
  isOn: boolean;
}

export interface PanelWire {
  id: string;
  fromDeviceId: string;
  fromPos: 'top' | 'bottom';
  toDeviceId: string;
  toPos: 'top' | 'bottom';
  color: string; // '#B45309' (L), '#2563EB' (N), '#16A34A' (PE)
  label?: string;
}

export interface PanelBusbar {
  id: string;
  rowIndex: number;
  startSlot: number;
  endSlot: number;
  poles: 1 | 2 | 3;
}

export interface PanelSchema {
  title: string;
  rows: number; // 1..3
  modulesPerRow: number; // 12 | 18 | 24
  hasPerfopanel: boolean;
  incomingCable: string;
  voltage: '230В' | '380В';
  devices: PanelDevice[];
  wires: PanelWire[];
  busbars: PanelBusbar[];
}

export interface QrStyleConfig {
  dotStyle: 'square' | 'rounded' | 'dots';
  eyeStyle: 'square' | 'rounded' | 'circle';
  palette: 'graphite' | 'cobalt' | 'emerald' | 'volt_dark';
  showCenterLogo: boolean;
  stickerTheme: 'dark_header' | 'minimal' | 'gost';
}

export interface MasterProfile {
  id: number;
  name: string;
  phone: string;
  city: string;
  specialty: Specialty;
  messengerContact: string;
  subscriptionUntil: string | null;
  freeObjectsLimit: number;
  isBlocked: boolean;
  featureOffersEnabled: boolean;
  createdAt: string;
  objectsCount?: number;
  photosCount?: number;
  canWrite?: boolean;
  writeLockReason?: string | null;
}

export interface ProjectObject {
  id: number;
  masterId: number;
  shortSlug: string;
  title: string;
  workType: Specialty;
  address: string;
  clientName: string;
  clientPhone: string;
  completedAt: string;
  showMaterials: boolean;
  notes: string;
  panelSchema: PanelSchema | null;
  qrStyle: QrStyleConfig | null;
  createdAt: string;
  mediaCount?: number;
  photosCount?: number;
  videosCount?: number;
  materialsTotal?: number;
  receiptsTotal?: number;
}

export type MediaKind = 'photo' | 'receipt' | 'video';

export interface MediaItem {
  id: number;
  objectId: number;
  kind: MediaKind;
  url: string;
  roomTag: string;
  caption: string;
  annotations: PhotoAnnotation[];
  videoExternalUrl: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
  createdAt: string;
}

export interface MaterialItem {
  id: number;
  objectId: number;
  name: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  createdAt: string;
}

export interface ReceiptItem {
  id: number;
  objectId: number;
  storeName: string;
  receiptNumber: string;
  receiptDate: string;
  amount: number;
  comment: string;
  imageUrl: string;
  createdAt: string;
}

export interface ObjectDetailResponse {
  object: ProjectObject;
  media: MediaItem[];
  materials: MaterialItem[];
  receipts: ReceiptItem[];
  materialSuggestions: string[];
  canWrite: boolean;
  writeLockReason: string | null;
}

export interface PublicPassportResponse {
  object: {
    id: number;
    shortSlug: string;
    title: string;
    workType: Specialty;
    address: string;
    clientName: string;
    completedAt: string;
    showMaterials: boolean;
    notes: string;
    panelSchema: PanelSchema | null;
    qrStyle: QrStyleConfig | null;
  };
  master: {
    name: string;
    phone: string;
    city: string;
    specialty: Specialty;
    messengerContact: string;
  };
  media: MediaItem[];
  materials: MaterialItem[];
  receipts: ReceiptItem[];
  materialsTotal: number;
  receiptsTotal: number;
}

export interface LeadItem {
  id: number;
  name: string;
  phone: string;
  city: string;
  specialty: Specialty;
  messenger: string;
  comment: string;
  status: 'new' | 'contacted' | 'approved' | 'rejected';
  createdAt: string;
}

export interface PartnerOffer {
  id: number;
  title: string;
  description: string;
  promoCode: string;
  partnerUrl: string;
  discountLabel: string;
  specialtyFilter: string;
  cityFilter: string;
  isActive: boolean;
  createdAt: string;
}
