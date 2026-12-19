import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  Download,
  FileSpreadsheet,
  GitBranch,
  Layers,
  MousePointer,
  Plus,
  Printer,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Tag,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  PanelBrand,
  PanelBusbar,
  PanelDevice,
  PanelDeviceType,
  PanelSchema,
  PanelWire,
} from '../../../shared/types.ts';

interface PanelBuilderProps {
  initialSchema: PanelSchema | null;
  editable?: boolean;
  onSave?: (schema: PanelSchema) => Promise<void>;
  onImportToMaterials?: (items: Array<{ name: string; quantity: number; unit: string; unitPrice: number }>) => Promise<void>;
}

const DEFAULT_PANEL: PanelSchema = {
  title: 'Щит распределительный ЩРв-24 (24 мод.)',
  rows: 2,
  modulesPerRow: 12,
  hasPerfopanel: false,
  incomingCable: 'ВВГнг(А)-LS 3×6',
  voltage: '230В',
  devices: [
    {
      id: 'dev_main',
      qfLabel: 'QF1',
      type: 'breaker',
      brand: 'DEKraft',
      series: 'ВА-103 6кА',
      poles: 2,
      rating: 'C32',
      groupName: 'Вводной автомат',
      cable: '3×6 мм²',
      powerKw: 7,
      rowIndex: 0,
      slotIndex: 0,
      isOn: true,
    },
  ],
  wires: [],
  busbars: [],
};

interface BrandStyle {
  id: PanelBrand;
  logoColor: string;
  leverBg: string;
  leverBorder: string;
  leverOffBg: string;
  badgeText: string;
  breakingCap: string;
}

const BRAND_STYLES: Record<PanelBrand, BrandStyle> = {
  DEKraft: {
    id: 'DEKraft',
    logoColor: '#047857',
    leverBg: 'linear-gradient(180deg, #059669 0%, #047857 60%, #065F46 100%)',
    leverBorder: '#064E3B',
    leverOffBg: 'linear-gradient(180deg, #10B981 0%, #059669 100%)',
    badgeText: 'DEKraft',
    breakingCap: '6000',
  },
  IEK: {
    id: 'IEK',
    logoColor: '#B45309',
    leverBg: 'linear-gradient(180deg, #FBBF24 0%, #F59E0B 60%, #D97706 100%)',
    leverBorder: '#92400E',
    leverOffBg: 'linear-gradient(180deg, #FCD34D 0%, #F59E0B 100%)',
    badgeText: 'MASTER IEK',
    breakingCap: '6000',
  },
  Schneider: {
    id: 'Schneider',
    logoColor: '#15803D',
    leverBg: 'linear-gradient(180deg, #334155 0%, #1E293B 60%, #0F172A 100%)',
    leverBorder: '#020617',
    leverOffBg: 'linear-gradient(180deg, #475569 0%, #334155 100%)',
    badgeText: 'Easy9',
    breakingCap: '4500',
  },
  CHINT: {
    id: 'CHINT',
    logoColor: '#1D4ED8',
    leverBg: 'linear-gradient(180deg, #38BDF8 0%, #0EA5E9 60%, #0284C7 100%)',
    leverBorder: '#0369A1',
    leverOffBg: 'linear-gradient(180deg, #7DD3FC 0%, #38BDF8 100%)',
    badgeText: 'CHINT',
    breakingCap: '6000',
  },
  ABB: {
    id: 'ABB',
    logoColor: '#DC2626',
    leverBg: 'linear-gradient(180deg, #27272A 0%, #18181B 60%, #09090B 100%)',
    leverBorder: '#09090B',
    leverOffBg: 'linear-gradient(180deg, #52525B 0%, #27272A 100%)',
    badgeText: 'ABB',
    breakingCap: '6000',
  },
  EKF: {
    id: 'EKF',
    logoColor: '#EA580C',
    leverBg: 'linear-gradient(180deg, #F97316 0%, #EA580C 60%, #C2410C 100%)',
    leverBorder: '#9A3412',
    leverOffBg: 'linear-gradient(180deg, #FB923C 0%, #EA580C 100%)',
    badgeText: 'EKF',
    breakingCap: '4500',
  },
};

const BRAND_LIST: PanelBrand[] = ['DEKraft', 'IEK', 'Schneider', 'CHINT', 'ABB', 'EKF'];

const DEVICE_TYPES: Array<{ id: PanelDeviceType; label: string; defaultRating: string; defaultPoles: 1 | 2 }> = [
  { id: 'breaker', label: 'Автоматический выключатель', defaultRating: 'C16', defaultPoles: 1 },
  { id: 'rcd', label: 'УЗО (выключатель диф. тока)', defaultRating: '40А 30мА', defaultPoles: 2 },
  { id: 'rcbo', label: 'Дифавтомат', defaultRating: 'C16 30мА', defaultPoles: 2 },
  { id: 'relay', label: 'Реле напряжения (RBUZ / РКН)', defaultRating: '63A', defaultPoles: 2 },
  { id: 'afdd', label: 'УЗДП (защита от искрения)', defaultRating: 'C16 30мА', defaultPoles: 2 },
  { id: 'spd', label: 'УЗИП (защита от перенапряжений)', defaultRating: 'T2 40кА', defaultPoles: 2 },
  { id: 'switch', label: 'Выключатель нагрузки (рубильник)', defaultRating: '63A', defaultPoles: 2 },
];

/* Realistic recessed metal terminal screw */
const ScrewTerminal: React.FC<{
  active?: boolean;
  label?: string;
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
  ferruleColor?: string;
}> = ({ active = false, label, onClick, title, ferruleColor }) => (
  <button
    type="button"
    onClick={onClick}
    title={title}
    className={`relative flex flex-col items-center justify-center rounded-sm transition-transform hover:scale-110 ${
      active ? 'ring-2 ring-amber-400 bg-amber-100' : ''
    }`}
    style={{ width: 18, height: 18 }}
  >
    {/* Metal screw head */}
    <span
      className="relative flex items-center justify-center rounded-full border border-slate-500 shadow-inner"
      style={{
        width: 14,
        height: 14,
        background: 'radial-gradient(circle at 35% 30%, #FFFFFF 0%, #CBD5E1 52%, #64748B 100%)',
      }}
    >
      {/* Cross slot */}
      <span className="absolute h-[1.5px] w-[9px] bg-slate-700/80 rounded-full" />
      <span className="absolute w-[1.5px] h-[9px] bg-slate-700/80 rounded-full" />
    </span>
    {ferruleColor && (
      <span
        className="absolute -bottom-0.5 h-1 w-2.5 rounded-t-[1px]"
        style={{ backgroundColor: ferruleColor }}
      />
    )}
    {label && (
      <span className="sr-only">{label}</span>
    )}
  </button>
);

export const PanelBuilder: React.FC<PanelBuilderProps> = ({
  initialSchema,
  editable = false,
  onSave,
  onImportToMaterials,
}) => {
  const [schema, setSchema] = useState<PanelSchema>(() => initialSchema || DEFAULT_PANEL);
  const [subTab, setSubTab] = useState<'shield' | 'diagram' | 'labels' | 'bom'>('shield');
  const [tool, setTool] = useState<'select' | 'wire' | 'busbar'>('select');
  const [wireColor, setWireColor] = useState<'#B45309' | '#2563EB' | '#16A34A'>('#B45309');
  const [wireStart, setWireStart] = useState<{ deviceId: string; pos: 'top' | 'bottom' } | null>(null);
  const [busbarStart, setBusbarStart] = useState<PanelDevice | null>(null);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [showWires, setShowWires] = useState<boolean>(true);

  const [showAddDrawer, setShowAddDrawer] = useState(false);
  const [showConfigDrawer, setShowConfigDrawer] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [importedFlag, setImportedFlag] = useState(false);
  const [testFlashId, setTestFlashId] = useState<string | null>(null);
  const [showAudit, setShowAudit] = useState(false);

  // Add device form state
  const [newBrand, setNewBrand] = useState<PanelBrand>('DEKraft');
  const [newType, setNewType] = useState<PanelDeviceType>('breaker');
  const [newPoles, setNewPoles] = useState<1 | 2 | 3 | 4>(1);
  const [newRating, setNewRating] = useState('C16');
  const [newGroup, setNewGroup] = useState('Розетки');
  const [newCable, setNewCable] = useState('3×2.5 мм²');
  const [newPower, setNewPower] = useState('3.5');
  const [newRow, setNewRow] = useState(0);

  const selectedDevice = useMemo(
    () => schema.devices.find((d) => d.id === selectedDeviceId) || null,
    [schema.devices, selectedDeviceId]
  );

  // Check if main breaker or relay is off (for realistic power-down visual on voltage relay)
  const mainPowerOn = useMemo(() => {
    const incoming = schema.devices.find((d) => d.qfLabel === 'QF1');
    return incoming ? incoming.isOn : true;
  }, [schema.devices]);

  const totalPowerKw = useMemo(
    () => schema.devices.reduce((acc, d) => acc + (d.powerKw || 0), 0),
    [schema.devices]
  );

  const findFreeSlot = (rowIndex: number, poles: number): number => {
    const rowDevs = schema.devices.filter((d) => d.rowIndex === rowIndex);
    for (let slot = 0; slot <= schema.modulesPerRow - poles; slot++) {
      const collides = rowDevs.some(
        (d) => slot < d.slotIndex + d.poles && slot + poles > d.slotIndex
      );
      if (!collides) return slot;
    }
    return -1;
  };

  const handleAddDevice = (e: React.FormEvent) => {
    e.preventDefault();
    let targetRow = newRow;
    let slot = findFreeSlot(targetRow, newPoles);
    if (slot < 0) {
      for (let r = 0; r < schema.rows; r++) {
        const s = findFreeSlot(r, newPoles);
        if (s >= 0) {
          targetRow = r;
          slot = s;
          break;
        }
      }
    }
    if (slot < 0) return;

    const prefix =
      newType === 'relay'
        ? 'KV'
        : newType === 'spd'
          ? 'FV'
          : newType === 'afdd'
            ? 'AF'
            : newType === 'rcd' || newType === 'rcbo'
              ? 'QD'
              : 'QF';
    const nextNum = schema.devices.filter((d) => d.qfLabel.startsWith(prefix)).length + 1;
    const created: PanelDevice = {
      id: `dev_${Date.now()}`,
      qfLabel: `${prefix}${nextNum}`,
      type: newType,
      brand: newBrand,
      series:
        newBrand === 'DEKraft'
          ? 'ВА-103'
          : newBrand === 'ABB'
            ? 'SH201'
            : newBrand === 'Schneider'
              ? 'Easy9'
              : newBrand === 'CHINT'
                ? 'NXB-63'
                : 'PRO',
      poles: newPoles,
      rating: newRating,
      groupName: newGroup || 'Группа',
      cable: newCable,
      powerKw: Number(newPower) || 0,
      rowIndex: targetRow,
      slotIndex: slot,
      isOn: true,
    };

    setSchema((prev) => ({
      ...prev,
      devices: [...prev.devices, created],
    }));
    setSelectedDeviceId(created.id);
    setShowAddDrawer(false);
  };

  const handleTerminalTap = (deviceId: string, pos: 'top' | 'bottom') => {
    if (!editable || tool !== 'wire') return;
    if (!wireStart) {
      setWireStart({ deviceId, pos });
      return;
    }
    if (wireStart.deviceId === deviceId && wireStart.pos === pos) {
      setWireStart(null);
      return;
    }
    const newWire: PanelWire = {
      id: `w_${Date.now()}`,
      fromDeviceId: wireStart.deviceId,
      fromPos: wireStart.pos,
      toDeviceId: deviceId,
      toPos: pos,
      color: wireColor,
      label: wireColor === '#2563EB' ? 'N' : wireColor === '#16A34A' ? 'PE' : 'L',
    };
    setSchema((prev) => ({
      ...prev,
      wires: [...prev.wires, newWire],
    }));
    setWireStart(null);
  };

  const handleDeviceTap = (dev: PanelDevice) => {
    if (tool === 'busbar' && editable) {
      if (!busbarStart) {
        setBusbarStart(dev);
        return;
      }
      if (busbarStart.rowIndex === dev.rowIndex && busbarStart.id !== dev.id) {
        const startSlot = Math.min(busbarStart.slotIndex, dev.slotIndex);
        const endSlot = Math.max(busbarStart.slotIndex + busbarStart.poles - 1, dev.slotIndex + dev.poles - 1);
        const bus: PanelBusbar = {
          id: `bus_${Date.now()}`,
          rowIndex: dev.rowIndex,
          startSlot,
          endSlot,
          poles: 1,
        };
        setSchema((prev) => ({
          ...prev,
          busbars: [...prev.busbars, bus],
        }));
      }
      setBusbarStart(null);
      setTool('select');
      return;
    }

    if (tool === 'select') {
      setSelectedDeviceId(dev.id === selectedDeviceId ? null : dev.id);
    }
  };

  const toggleBreakerSwitch = (id: string) => {
    setSchema((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === id ? { ...d, isOn: !d.isOn } : d)),
    }));
  };

  const handleRcdTest = (dev: PanelDevice) => {
    setTestFlashId(dev.id);
    setTimeout(() => {
      setTestFlashId(null);
      toggleBreakerSwitch(dev.id);
    }, 220);
  };

  const updateSelectedDevice = (patch: Partial<PanelDevice>) => {
    if (!selectedDeviceId) return;
    setSchema((prev) => ({
      ...prev,
      devices: prev.devices.map((d) => (d.id === selectedDeviceId ? { ...d, ...patch } : d)),
    }));
  };

  const deleteSelectedDevice = () => {
    if (!selectedDeviceId) return;
    setSchema((prev) => ({
      ...prev,
      devices: prev.devices.filter((d) => d.id !== selectedDeviceId),
      wires: prev.wires.filter((w) => w.fromDeviceId !== selectedDeviceId && w.toDeviceId !== selectedDeviceId),
    }));
    setSelectedDeviceId(null);
  };

  const handlePersist = async () => {
    if (!onSave) return;
    setSaving(true);
    setSavedFlag(false);
    try {
      await onSave(schema);
      setSavedFlag(true);
      setTimeout(() => setSavedFlag(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  // Auto-calculated BOM for Закупка tab
  const bomItems = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; unit: string; unitPrice: number }>();
    const totalMods = schema.rows * schema.modulesPerRow;
    map.set('enclosure', {
      name: `Корпус щита на ${totalMods} модулей${schema.hasPerfopanel ? ' с перфопанелью' : ''}`,
      quantity: 1,
      unit: 'шт',
      unitPrice: totalMods <= 24 ? 4200 : 6800,
    });

    for (const dev of schema.devices) {
      const typeRu =
        dev.type === 'rcd'
          ? 'УЗО'
          : dev.type === 'rcbo'
            ? 'Дифавтомат'
            : dev.type === 'afdd'
              ? 'УЗДП'
              : dev.type === 'spd'
                ? 'УЗИП'
                : dev.type === 'relay'
                  ? 'Реле напряжения'
                  : dev.type === 'switch'
                    ? 'Выключатель нагрузки'
                    : 'Автомат';
      const key = `${typeRu}_${dev.brand}_${dev.poles}P_${dev.rating}`;
      const priceGuess =
        dev.type === 'afdd'
          ? 7900
          : dev.type === 'spd'
            ? 4600
            : dev.type === 'rcd' || dev.type === 'rcbo'
              ? 3400
              : dev.type === 'relay'
                ? 2900
                : dev.poles > 1
                  ? 1100
                  : 580;
      const existing = map.get(key);
      if (existing) {
        existing.quantity += 1;
      } else {
        map.set(key, {
          name: `${typeRu} ${dev.brand} ${dev.poles}P ${dev.rating}`,
          quantity: 1,
          unit: 'шт',
          unitPrice: priceGuess,
        });
      }
    }

    if (schema.busbars.length > 0) {
      map.set('busbar', {
        name: 'Шина соединительная (гребёнка) 1P',
        quantity: schema.busbars.length,
        unit: 'шт',
        unitPrice: 450,
      });
    }
    return Array.from(map.values());
  }, [schema]);

  // Compute orthogonal Manhattan wire coordinates in SVG overlay space (per 1000-unit enclosure width)
  const SVG_W = 1000;
  const ROW_H = 198;
  const ROW_GAP = 32;
  const TOP_PAD = 42;
  const SVG_H = TOP_PAD + schema.rows * ROW_H + (schema.rows - 1) * ROW_GAP + 28;

  const getTerminalCoord = (deviceId: string, pos: 'top' | 'bottom', offsetRatio = 0.5) => {
    const dev = schema.devices.find((d) => d.id === deviceId);
    if (!dev) return { x: 500, y: 100, rowTop: TOP_PAD, rowIdx: 0 };
    const slotW = (SVG_W - 40) / schema.modulesPerRow;
    const x = 20 + (dev.slotIndex + dev.poles * offsetRatio) * slotW;
    const rowTop = TOP_PAD + dev.rowIndex * (ROW_H + ROW_GAP);
    const y = pos === 'top' ? rowTop + 26 : rowTop + ROW_H - 26;
    return { x, y, rowTop, rowIdx: dev.rowIndex };
  };

  const buildManhattanPath = (w: PanelWire, idx: number): string => {
    const laneOffset = (idx % 4) * 5;
    const p1 = getTerminalCoord(w.fromDeviceId, w.fromPos, w.label === 'N' ? 0.72 : 0.32);
    const p2 = getTerminalCoord(w.toDeviceId, w.toPos, w.label === 'N' ? 0.72 : 0.32);

    if (p1.rowIdx === p2.rowIdx) {
      const channelY =
        w.fromPos === 'bottom' && w.toPos === 'top'
          ? p1.rowTop + ROW_H - 2 - laneOffset
          : w.fromPos === 'top' && w.toPos === 'top'
            ? p1.rowTop + 6 - laneOffset
            : p1.rowTop + ROW_H + 4 + laneOffset;
      const midX = (p1.x + p2.x) / 2;
      if (w.fromPos !== w.toPos) {
        return `M ${p1.x} ${p1.y} V ${p1.rowTop + ROW_H + 6 - laneOffset} H ${midX} V ${p2.rowTop - 10 + laneOffset} H ${p2.x} V ${p2.y}`;
      }
      return `M ${p1.x} ${p1.y} V ${channelY} H ${p2.x} V ${p2.y}`;
    }

    const midY = (p1.y + p2.y) / 2 + laneOffset;
    return `M ${p1.x} ${p1.y} V ${midY} H ${p2.x} V ${p2.y}`;
  };

  const usedModules = schema.devices.reduce((s, d) => s + d.poles, 0);
  const totalModules = schema.rows * schema.modulesPerRow;

  // Live ПУЭ-7 automated panel audit (checks breaker vs cable, missing KV/RCD/AFDD, spare DIN space)
  const auditIssues = useMemo(() => {
    const issues: Array<{ level: 'error' | 'warn' | 'info'; text: string }> = [];
    const hasRelay = schema.devices.some((d) => d.type === 'relay');
    const hasRcd = schema.devices.some((d) => d.type === 'rcd' || d.type === 'rcbo');
    const hasAfdd = schema.devices.some((d) => d.type === 'afdd');

    if (!hasRelay) {
      issues.push({
        level: 'warn',
        text: 'Нет реле напряжения (KV / РКН) — рекомендуется для защиты техники при обрыве нуля.',
      });
    }
    if (!hasRcd) {
      issues.push({
        level: 'error',
        text: 'Нет ни одного УЗО или дифавтомата (30/10 мА) — нарушение ПУЭ п. 7.1.71 по защите человека.',
      });
    }

    for (const dev of schema.devices) {
      if (dev.type !== 'breaker' && dev.type !== 'rcbo' && dev.type !== 'afdd') continue;
      const ratingMatch = dev.rating.match(/(\d+)/);
      const amp = ratingMatch ? Number(ratingMatch[1]) : 0;
      const cableNorm = (dev.cable || '').replace(',', '.');
      if (/1\.5/.test(cableNorm) && amp > 10) {
        issues.push({
          level: 'error',
          text: `${dev.qfLabel} (${dev.rating}): на кабель ${dev.cable} нельзя ставить автомат выше 10 А (риск перегрева)!`,
        });
      } else if (/2\.5/.test(cableNorm) && amp > 16) {
        issues.push({
          level: 'error',
          text: `${dev.qfLabel} (${dev.rating}): на кабель ${dev.cable} ставьте максимум C16 / B16 (ПУЭ табл. 1.3.4).`,
        });
      } else if (/[×x]\s*4(\D|$)/.test(cableNorm) && amp > 25) {
        issues.push({
          level: 'warn',
          text: `${dev.qfLabel} (${dev.rating}): для кабеля ${dev.cable} обычно выбирают автомат не выше 25 А.`,
        });
      } else if (/[×x]\s*6(\D|$)/.test(cableNorm) && amp > 32) {
        issues.push({
          level: 'warn',
          text: `${dev.qfLabel} (${dev.rating}): для кабеля ${dev.cable} безопасный номинал не выше 32 А.`,
        });
      }
    }

    if (totalModules > 0 && usedModules / totalModules > 0.85) {
      issues.push({
        level: 'warn',
        text: `Заполнено ${usedModules} из ${totalModules} мод. — лучше оставлять 20–30% свободного места под расширение.`,
      });
    }

    if (!hasAfdd && schema.devices.length >= 4) {
      issues.push({
        level: 'info',
        text: 'Опционально: для спален, детских или деревянных домов добавьте УЗДП (защита от искрения).',
      });
    }

    return issues;
  }, [schema.devices, usedModules, totalModules]);

  return (
    <div className="rounded-[28px] overflow-hidden vm-card text-[#0B1230]">
      {/* Top Header Bar */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5 bg-white">
        <div className="min-w-0">
          <div className="text-[11px] font-semibold text-[#1025A8] flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-[#1025A8]" />
            <span>Обзор щита · {schema.rows}×{schema.modulesPerRow} мод. · {schema.voltage}</span>
          </div>
          <div className="font-display text-base sm:text-lg font-bold text-[#0B1230] truncate">{schema.title}</div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {subTab === 'shield' && (
            <div className="inline-flex items-center rounded-xl bg-slate-100 border border-slate-200 p-0.5 text-xs text-[#0B1230]">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-white transition-colors"
                title="Уменьшить"
              >
                <ZoomOut className="h-3.5 w-3.5" />
              </button>
              <span className="px-1.5 font-mono text-[11px] tabular-nums">{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.5, +(z + 0.15).toFixed(2)))}
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-white transition-colors"
                title="Приблизить"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg hover:bg-white transition-colors"
                  title="Сбросить масштаб"
                >
                  <RotateCcw className="h-3 w-3" />
                </button>
              )}
            </div>
          )}

          {editable && (
            <>
              <button
                type="button"
                onClick={() => setShowConfigDrawer(true)}
                className="min-h-[36px] px-3 rounded-xl bg-slate-100 border border-slate-200 hover:bg-slate-200/80 text-xs font-semibold text-[#0B1230] inline-flex items-center gap-1.5 transition-colors"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Корпус</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handlePersist}
                className="min-h-[36px] px-3.5 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm transition-colors"
              >
                {savedFlag ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
                <span>{savedFlag ? 'Сохранено' : saving ? 'Сохраняем...' : 'Сохранить щит'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="grid grid-cols-4 border-b border-slate-200 bg-[#F8FAFD] text-xs font-semibold">
        {[
          { id: 'shield' as const, label: 'Щит', icon: Cpu },
          { id: 'diagram' as const, label: 'Схема ГОСТ', icon: GitBranch },
          { id: 'labels' as const, label: 'Маркировка', icon: Tag },
          { id: 'bom' as const, label: 'Закупка', icon: FileSpreadsheet },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`min-h-[44px] flex items-center justify-center gap-1.5 border-b-2 transition-colors px-2 ${
                subTab === t.id
                  ? 'border-[#1025A8] text-[#1025A8] bg-white'
                  : 'border-transparent text-slate-500 hover:text-[#0B1230]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: HYPER-REALISTIC DIN-RAIL SHIELD */}
      {subTab === 'shield' && (
        <div className="p-3 sm:p-5 space-y-3.5 bg-[#F8FAFD]">
          {/* Quick Guide Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 px-1">
            <span>
              Нажмите на <strong className="text-[#0B1230]">тумблер (I/0)</strong>, чтобы щёлкнуть автомат, или на корпус для параметров.
            </span>
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-[#0B1230]">
              <input
                type="checkbox"
                checked={showWires}
                onChange={(e) => setShowWires(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#1025A8]"
              />
              Показать провода
            </label>
          </div>

          {/* Collapsible ПУЭ-7 Live Auto-Audit Banner */}
          <div
            className={`rounded-2xl border px-3.5 py-2.5 text-xs ${
              auditIssues.some((i) => i.level === 'error')
                ? 'border-rose-200 bg-rose-50 text-rose-900'
                : auditIssues.length > 0
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <button
              type="button"
              onClick={() => setShowAudit((v) => !v)}
              className="w-full flex items-center justify-between gap-2 text-left font-bold"
            >
              <span className="inline-flex items-center gap-2">
                {auditIssues.some((i) => i.level === 'error') ? (
                  <ShieldAlert className="h-4 w-4 text-rose-600 shrink-0" />
                ) : auditIssues.length > 0 ? (
                  <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                ) : (
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                )}
                <span>
                  {auditIssues.length > 0
                    ? `Проверка схемы (ПУЭ): подсказок ${auditIssues.length} — ${showAudit ? 'скрыть' : 'показать'}`
                    : 'Проверка схемы (ПУЭ): критических замечаний нет'}
                </span>
              </span>
              {auditIssues.length > 0 &&
                (showAudit ? <ChevronUp className="h-4 w-4 shrink-0" /> : <ChevronDown className="h-4 w-4 shrink-0" />)}
            </button>
            {showAudit && auditIssues.length > 0 && (
              <ul className="mt-2.5 space-y-1.5 border-t border-black/10 pt-2">
                {auditIssues.map((iss, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-[11px] leading-snug">
                    <span
                      className={`mt-1 h-1.5 w-1.5 rounded-full shrink-0 ${
                        iss.level === 'error'
                          ? 'bg-rose-500'
                          : iss.level === 'warn'
                            ? 'bg-amber-500'
                            : 'bg-[#1025A8]'
                      }`}
                    />
                    <span>{iss.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Realistic White/Gray Plastic Enclosure Scroll Viewport */}
          <div className="overflow-x-auto rounded-2xl border-2 border-slate-500/80 bg-[#CBD5E1] shadow-inner">
            <div
              className="relative transition-transform origin-top-left"
              style={{
                width: `${Math.max(760, schema.modulesPerRow * 66)}px`,
                transform: `scale(${zoom})`,
                marginBottom: zoom > 1 ? `${(zoom - 1) * 420}px` : 0,
              }}
            >
              {/* Inner Enclosure Frame */}
              <div className="p-4 sm:p-5 bg-gradient-to-b from-[#F1F5F9] via-[#E2E8F0] to-[#CBD5E1] relative">
                {/* Corner mounting screws */}
                <span className="absolute top-2.5 left-2.5 h-3 w-3 rounded-full bg-slate-400 border border-slate-600 shadow-inner" />
                <span className="absolute top-2.5 right-2.5 h-3 w-3 rounded-full bg-slate-400 border border-slate-600 shadow-inner" />
                <span className="absolute bottom-2.5 left-2.5 h-3 w-3 rounded-full bg-slate-400 border border-slate-600 shadow-inner" />
                <span className="absolute bottom-2.5 right-2.5 h-3 w-3 rounded-full bg-slate-400 border border-slate-600 shadow-inner" />

                {/* Top Incoming Cable Gland Header (like video!) */}
                <div className="flex items-start justify-between gap-4 pb-2 mb-1 pl-8 pr-2">
                  <div className="flex items-center gap-3">
                    {/* Black Rubber Cable Gland */}
                    <div className="relative flex flex-col items-center">
                      <div className="w-8 h-3 rounded-t-md bg-slate-900 border border-slate-700" />
                      <div className="w-11 h-3.5 rounded-sm bg-gradient-to-b from-slate-800 to-slate-950 border border-slate-700 shadow" />
                      <div className="flex items-start gap-1.5 mt-0.5">
                        <span className="w-1.5 h-5 rounded-b-sm bg-amber-800" title="Фаза L" />
                        <span className="w-1.5 h-5 rounded-b-sm bg-blue-600" title="Ноль N" />
                        <span className="w-1.5 h-5 rounded-b-sm pe-stripe" title="Земля PE" />
                      </div>
                    </div>
                    <div className="leading-tight">
                      <div className="font-mono text-xs font-bold text-slate-900">
                        Ввод: {schema.incomingCable}
                      </div>
                      <div className="text-[11px] text-slate-600 font-medium">
                        от ВРУ / этажного щита · {schema.voltage}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-mono text-[11px] font-semibold text-slate-700">
                    <div>Занято: {usedModules} / {totalModules} мод.</div>
                    <div className="text-blue-700">Нагрузка: ~{totalPowerKw.toFixed(1)} кВт</div>
                  </div>
                </div>

                {/* DIN Rails Stack + Orthogonal Wire Overlay */}
                <div className="relative space-y-8 pt-2 pb-3">
                  {/* Orthogonal Manhattan Wiring SVG Layer */}
                  {showWires && (
                    <svg
                      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
                      preserveAspectRatio="none"
                      className="pointer-events-none absolute inset-0 h-full w-full z-20"
                    >
                      {schema.wires.map((w, idx) => {
                        const pathD = buildManhattanPath(w, idx);
                        return (
                          <g key={w.id}>
                            <path
                              d={pathD}
                              fill="none"
                              stroke="rgba(15,23,42,0.22)"
                              strokeWidth="7"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />
                            <path
                              d={pathD}
                              fill="none"
                              stroke={w.color}
                              strokeWidth="4.2"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />
                          </g>
                        );
                      })}
                    </svg>
                  )}

                  {Array.from({ length: schema.rows }).map((_, rIdx) => {
                    const isPerfoRow = schema.hasPerfopanel && rIdx === schema.rows - 1;
                    const rowDevs = schema.devices
                      .filter((d) => d.rowIndex === rIdx)
                      .sort((a, b) => a.slotIndex - b.slotIndex);
                    const rowBuses = schema.busbars.filter((b) => b.rowIndex === rIdx);

                    if (isPerfoRow) {
                      return (
                        <div
                          key={rIdx}
                          className="relative rounded-xl border-2 border-slate-500/80 bg-slate-300 shadow-inner py-12 px-6 text-center"
                          style={{
                            backgroundImage:
                              'radial-gradient(#475569 2px, transparent 2px)',
                            backgroundSize: '14px 14px',
                          }}
                        >
                          <span className="absolute top-2 left-2 h-3 w-3 rounded-full bg-slate-500 border border-slate-700" />
                          <span className="absolute top-2 right-2 h-3 w-3 rounded-full bg-slate-500 border border-slate-700" />
                          <span className="absolute bottom-2 left-2 h-3 w-3 rounded-full bg-slate-500 border border-slate-700" />
                          <span className="absolute bottom-2 right-2 h-3 w-3 rounded-full bg-slate-500 border border-slate-700" />
                          <div className="inline-block rounded-xl bg-slate-900/90 px-4 py-2 text-xs font-bold text-white shadow">
                            Перфопанель для роутера, БП и слаботочки (ряд {rIdx + 1})
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={rIdx} className="relative px-3 py-3 rounded-xl bg-slate-200/75 border border-slate-300/90">
                        {/* Stamped Metal DIN-Rail Bar with Oval Slots */}
                        <div
                          className="absolute inset-x-1 top-1/2 -translate-y-1/2 h-11 rounded-sm border-y-2 border-slate-500/60 shadow-inner flex items-center justify-around px-4"
                          style={{
                            background:
                              'linear-gradient(180deg, #94A3B8 0%, #E2E8F0 22%, #CBD5E1 50%, #E2E8F0 78%, #64748B 100%)',
                          }}
                        >
                          {Array.from({ length: schema.modulesPerRow }).map((__, i) => (
                            <span
                              key={i}
                              className="h-3 w-6 rounded-full bg-slate-500/45 border border-slate-600/35"
                            />
                          ))}
                        </div>

                        {/* Row Label Watermark */}
                        <div className="absolute -right-1 top-1/2 -translate-y-1/2 rotate-90 origin-center text-[9px] font-mono font-bold text-slate-500 tracking-widest pointer-events-none">
                          РЯД {rIdx + 1}
                        </div>

                        {/* Comb Busbar (Гребёнка) */}
                        {rowBuses.map((bus) => {
                          const leftPct = (bus.startSlot / schema.modulesPerRow) * 100;
                          const widthPct = ((bus.endSlot - bus.startSlot + 1) / schema.modulesPerRow) * 100;
                          return (
                            <div
                              key={bus.id}
                              style={{ left: `calc(${leftPct}% + 6px)`, width: `calc(${widthPct}% - 12px)` }}
                              className="absolute top-0.5 h-3 bg-gradient-to-b from-amber-500 to-amber-700 border border-amber-900 rounded-sm z-30 shadow flex items-center justify-around px-1"
                              title="Соединительная шина (гребёнка)"
                            >
                              <span className="text-[8px] font-mono font-bold text-amber-100 leading-none">
                                ГРЕБЁНКА {bus.poles}P
                              </span>
                            </div>
                          );
                        })}

                        {/* Modules Grid */}
                        <div
                          className="relative z-10 grid gap-[3px]"
                          style={{
                            gridTemplateColumns: `repeat(${schema.modulesPerRow}, minmax(0, 1fr))`,
                          }}
                        >
                          {Array.from({ length: schema.modulesPerRow }).map((__, slot) => {
                            const devStartingHere = rowDevs.find((d) => d.slotIndex === slot);
                            const coveredByPrev = rowDevs.some(
                              (d) => slot > d.slotIndex && slot < d.slotIndex + d.poles
                            );
                            if (coveredByPrev) return null;

                            if (!devStartingHere) {
                              return (
                                <div
                                  key={slot}
                                  className="h-[172px] rounded-md border border-dashed border-slate-400/45 bg-transparent flex items-center justify-center text-[10px] font-mono font-bold text-slate-500/70"
                                >
                                  {slot + 1}
                                </div>
                              );
                            }

                            const brand = BRAND_STYLES[devStartingHere.brand] || BRAND_STYLES.DEKraft;
                            const isSelected = selectedDeviceId === devStartingHere.id;
                            const isWireSource = wireStart?.deviceId === devStartingHere.id;
                            const isTestFlashing = testFlashId === devStartingHere.id;

                            return (
                              <div
                                key={devStartingHere.id}
                                style={{
                                  gridColumn: `span ${devStartingHere.poles} / span ${devStartingHere.poles}`,
                                  background: 'linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 52%, #E2E8F0 100%)',
                                }}
                                onClick={() => handleDeviceTap(devStartingHere)}
                                className={`relative h-[172px] rounded-[7px] border-2 flex flex-col justify-between p-1.5 cursor-pointer select-none transition-all shadow-md ${
                                  isSelected
                                    ? 'border-blue-600 ring-2 ring-blue-400/80 z-20'
                                    : isWireSource
                                      ? 'border-amber-500 ring-2 ring-amber-300 z-20'
                                      : 'border-slate-400/90 hover:border-slate-600'
                                }`}
                              >
                                {/* Top Recessed Screw Terminals */}
                                <div className="flex items-center justify-around py-0.5 bg-slate-200/85 rounded-t border-b border-slate-300/90 -mx-1 -mt-1 px-1">
                                  {Array.from({ length: devStartingHere.poles }).map((___, pIdx) => (
                                    <div key={pIdx} className="flex flex-col items-center">
                                      <ScrewTerminal
                                        active={tool === 'wire'}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleTerminalTap(devStartingHere.id, 'top');
                                        }}
                                        title={`Верхняя клемма ${devStartingHere.qfLabel}`}
                                        ferruleColor={pIdx === 1 && devStartingHere.poles === 2 ? '#2563EB' : '#92400E'}
                                      />
                                      <span className="text-[7px] font-mono font-bold text-slate-500 leading-none mt-0.5">
                                        {devStartingHere.poles === 2 && pIdx === 1 ? 'N' : pIdx * 2 + 1}
                                      </span>
                                    </div>
                                  ))}
                                </div>

                                {/* Brand Header + Iconic Yellow QF Marker */}
                                <div className="flex items-start justify-between gap-1 pt-0.5">
                                  <div className="leading-none min-w-0">
                                    <div
                                      style={{ color: brand.logoColor }}
                                      className="text-[9px] font-extrabold tracking-tight truncate"
                                    >
                                      {brand.badgeText}
                                    </div>
                                    <div className="text-[7px] font-mono text-slate-500 truncate mt-0.5">
                                      {devStartingHere.series}
                                    </div>
                                  </div>
                                  <span className="rounded bg-[#FDE047] border border-amber-500/70 px-1 py-0.5 font-mono text-[9px] font-extrabold text-slate-950 leading-none shrink-0 shadow-xs">
                                    {devStartingHere.qfLabel}
                                  </span>
                                </div>

                                {/* FACEPLATE BODY BY DEVICE TYPE */}
                                {devStartingHere.type === 'relay' ? (
                                  /* Realistic RBUZ / Voltage Relay Digital Faceplate */
                                  <div className="my-auto flex flex-col items-center gap-1.5 px-1">
                                    <div className="w-full rounded-md bg-slate-950 border-2 border-slate-700 py-1.5 px-2 text-center shadow-inner relative">
                                      <span
                                        className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${
                                          mainPowerOn && devStartingHere.isOn ? 'bg-emerald-400' : 'bg-slate-600'
                                        }`}
                                      />
                                      <div
                                        className={`font-mono text-xl font-extrabold tracking-wider leading-none ${
                                          mainPowerOn && devStartingHere.isOn
                                            ? 'text-[#F8FAFC]'
                                            : 'text-slate-600'
                                        }`}
                                      >
                                        {mainPowerOn && devStartingHere.isOn ? '230' : 'OFF'}
                                      </div>
                                      <div className="text-[7px] font-mono text-sky-400 mt-0.5">
                                        {mainPowerOn && devStartingHere.isOn ? 'вход · норма' : 'нет питания'}
                                      </div>
                                    </div>
                                    <div className="flex items-center justify-center gap-2 w-full">
                                      {['−', 'i', '+'].map((btn) => (
                                        <span
                                          key={btn}
                                          className="h-4 w-5 rounded bg-slate-300 border border-slate-500 text-[9px] font-bold text-slate-800 flex items-center justify-center shadow-xs"
                                        >
                                          {btn}
                                        </span>
                                      ))}
                                    </div>
                                    <div className="text-[8px] font-mono font-bold text-slate-600">
                                      РКН · {devStartingHere.rating}
                                    </div>
                                  </div>
                                ) : devStartingHere.type === 'rcd' || devStartingHere.type === 'rcbo' ? (
                                  /* Realistic RCD / RCBO with T-Test button & lever */
                                  <div className="my-auto flex flex-col gap-1">
                                    <div className="flex items-center justify-between gap-1 text-[9px] font-mono font-bold text-slate-900">
                                      <span>{devStartingHere.rating}</span>
                                      <span className="border border-slate-500 px-0.5 text-[7px] text-slate-700 leading-tight">
                                        {brand.breakingCap}
                                      </span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-1 items-center rounded bg-slate-100 border border-slate-300 p-1">
                                      <div className="flex flex-col items-center gap-0.5">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRcdTest(devStartingHere);
                                          }}
                                          className={`w-7 h-5 rounded text-[9px] font-extrabold border shadow-sm transition-transform active:scale-95 ${
                                            isTestFlashing
                                              ? 'bg-amber-400 text-slate-950 border-amber-700'
                                              : 'bg-slate-800 text-white border-slate-950 hover:bg-slate-700'
                                          }`}
                                          title="Нажмите для проверки УЗО"
                                        >
                                          T
                                        </button>
                                        <span className="text-[6px] text-slate-600 leading-none text-center">
                                          тест раз/мес
                                        </span>
                                      </div>
                                      {/* Toggle Lever with Status Window */}
                                      <div className="flex flex-col items-center gap-0.5">
                                        <span
                                          className={`h-1.5 w-6 rounded-sm border border-slate-400 ${
                                            devStartingHere.isOn ? 'bg-rose-600' : 'bg-emerald-500'
                                          }`}
                                        />
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            toggleBreakerSwitch(devStartingHere.id);
                                          }}
                                          style={{
                                            background: devStartingHere.isOn ? brand.leverBg : brand.leverOffBg,
                                            borderColor: brand.leverBorder,
                                          }}
                                          className={`w-8 h-6 rounded border text-[8px] font-bold text-white shadow transition-transform ${
                                            devStartingHere.isOn ? '-translate-y-0.5' : 'translate-y-0.5 opacity-85'
                                          }`}
                                          title="Переключить рычаг"
                                        >
                                          {devStartingHere.isOn ? 'I' : '0'}
                                        </button>
                                      </div>
                                    </div>
                                    <div className="text-[7px] font-medium text-slate-600 truncate text-center leading-tight">
                                      {devStartingHere.groupName}
                                    </div>
                                  </div>
                                ) : devStartingHere.type === 'afdd' ? (
                                  /* Realistic AFDD (УЗДП) Faceplate with Arc Status LED */
                                  <div className="my-auto flex flex-col gap-1">
                                    <div className="flex items-center justify-between gap-1 text-[9px] font-mono font-bold text-slate-900">
                                      <span>УЗДП</span>
                                      <span className="h-2 w-2 rounded-full bg-emerald-500 border border-emerald-800" title="Норма · нет дуги" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-1 items-center rounded bg-amber-50 border border-amber-300 p-1">
                                      <div className="flex flex-col items-center gap-0.5">
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleRcdTest(devStartingHere);
                                          }}
                                          className="w-7 h-5 rounded text-[8px] font-extrabold bg-amber-500 text-slate-950 border border-amber-700"
                                          title="Тест УЗДП"
                                        >
                                          T
                                        </button>
                                        <span className="text-[6px] text-amber-800 leading-none">дуга</span>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleBreakerSwitch(devStartingHere.id);
                                        }}
                                        style={{
                                          background: devStartingHere.isOn ? brand.leverBg : brand.leverOffBg,
                                          borderColor: brand.leverBorder,
                                        }}
                                        className={`w-8 h-6 rounded border text-[8px] font-bold text-white shadow ${
                                          devStartingHere.isOn ? '-translate-y-0.5' : 'translate-y-0.5 opacity-85'
                                        }`}
                                      >
                                        {devStartingHere.isOn ? 'I' : '0'}
                                      </button>
                                    </div>
                                    <div className="text-[7px] font-mono font-semibold text-slate-600 truncate text-center">
                                      {devStartingHere.rating}
                                    </div>
                                  </div>
                                ) : devStartingHere.type === 'spd' ? (
                                  /* Realistic SPD (УЗИП) Surge Protector Cartridge Window */
                                  <div className="my-auto flex flex-col items-center gap-1.5 px-1">
                                    <div className="text-[9px] font-mono font-extrabold text-slate-800">
                                      УЗИП {devStartingHere.rating}
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      {Array.from({ length: Math.min(2, devStartingHere.poles) }).map((___, ci) => (
                                        <div
                                          key={ci}
                                          className="w-7 h-10 rounded border border-slate-500 bg-slate-100 flex flex-col items-center justify-center gap-1 shadow-inner"
                                        >
                                          <span
                                            className={`h-2.5 w-4 rounded-sm border border-slate-600 ${
                                              devStartingHere.isOn ? 'bg-emerald-500' : 'bg-rose-600'
                                            }`}
                                          />
                                          <span className="text-[6px] font-mono font-bold text-slate-600">
                                            {devStartingHere.isOn ? 'OK' : 'ЗАМ'}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                    <div className="text-[7px] text-slate-600 font-semibold text-center truncate w-full">
                                      {devStartingHere.groupName}
                                    </div>
                                  </div>
                                ) : (
                                  /* Realistic MCB Breaker Faceplate */
                                  <div className="my-auto flex flex-col gap-1 items-center">
                                    <div className="w-full flex items-center justify-between px-0.5">
                                      <span className="font-mono text-[10px] font-extrabold text-slate-900">
                                        {devStartingHere.rating}
                                      </span>
                                      <span className="border border-slate-400 px-0.5 text-[7px] font-mono text-slate-600 leading-tight">
                                        {brand.breakingCap}
                                      </span>
                                    </div>

                                    {/* Status Flag Indicator Window (Red = ON / Green = OFF) */}
                                    <div className="w-full flex justify-center">
                                      <span
                                        className={`h-1.5 w-7 rounded-sm border border-slate-400 transition-colors ${
                                          devStartingHere.isOn ? 'bg-rose-600' : 'bg-emerald-500'
                                        }`}
                                        title={devStartingHere.isOn ? 'Включено (I)' : 'Отключено (O)'}
                                      />
                                    </div>

                                    {/* Recessed Lever Slot */}
                                    <div className="w-full rounded bg-slate-800/15 border border-slate-300/90 py-1 flex items-center justify-center shadow-inner">
                                      <button
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleBreakerSwitch(devStartingHere.id);
                                        }}
                                        style={{
                                          background: devStartingHere.isOn ? brand.leverBg : brand.leverOffBg,
                                          borderColor: brand.leverBorder,
                                          width: devStartingHere.poles > 1 ? '72%' : '82%',
                                        }}
                                        className={`h-7 rounded-[4px] border text-[8px] font-extrabold text-white shadow-md transition-all flex items-center justify-center ${
                                          devStartingHere.isOn ? '-translate-y-0.5' : 'translate-y-1 opacity-85'
                                        }`}
                                        title="Нажмите чтобы включить / выключить"
                                      >
                                        {devStartingHere.isOn ? 'I · ВКЛ' : 'O · ОТКЛ'}
                                      </button>
                                    </div>

                                    <div className="w-full text-[7.5px] font-semibold text-slate-600 truncate text-center leading-tight">
                                      {devStartingHere.groupName}
                                    </div>
                                  </div>
                                )}

                                {/* Bottom Recessed Screw Terminals */}
                                <div className="flex items-center justify-around py-0.5 bg-slate-200/85 rounded-b border-t border-slate-300/90 -mx-1 -mb-1 px-1">
                                  {Array.from({ length: devStartingHere.poles }).map((___, pIdx) => (
                                    <div key={pIdx} className="flex flex-col items-center">
                                      <span className="text-[7px] font-mono font-bold text-slate-500 leading-none mb-0.5">
                                        {devStartingHere.poles === 2 && pIdx === 1 ? 'N' : pIdx * 2 + 2}
                                      </span>
                                      <ScrewTerminal
                                        active={tool === 'wire'}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleTerminalTap(devStartingHere.id, 'bottom');
                                        }}
                                        title={`Нижняя клемма ${devStartingHere.qfLabel}`}
                                        ferruleColor={pIdx === 1 && devStartingHere.poles === 2 ? '#2563EB' : '#92400E'}
                                      />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Realistic Bottom N & PE Insulated Brass Busbar Blocks */}
                <div className="mt-2 pt-3 border-t border-slate-400/60 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 rounded-lg bg-blue-600 border-2 border-blue-800 px-3 py-1.5 shadow">
                    <span className="font-mono text-xs font-extrabold text-white">N</span>
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <span
                          key={i}
                          className="h-2.5 w-2.5 rounded-full bg-amber-300 border border-amber-700 shadow-inner"
                        />
                      ))}
                    </div>
                  </div>

                  <div className="text-[10px] font-mono font-semibold text-slate-600 hidden sm:block">
                    Сборка по ПУЭ / ГОСТ · Нажмите «Т» на УЗО для проверки
                  </div>

                  <div className="flex items-center gap-2 rounded-lg bg-emerald-600 border-2 border-emerald-800 px-3 py-1.5 shadow">
                    <div className="flex items-center gap-1.5">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <span
                          key={i}
                          className="h-2.5 w-2.5 rounded-full bg-amber-300 border border-amber-700 shadow-inner"
                        />
                      ))}
                    </div>
                    <span className="font-mono text-xs font-extrabold text-yellow-200">PE</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Selected Device Inspector Card */}
          {selectedDevice && (
            <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-bold text-[#0B1230] flex items-center gap-2">
                  <span className="rounded bg-[#FDE047] border border-amber-400/70 px-1.5 py-0.5 font-mono text-xs font-extrabold text-slate-950">
                    {selectedDevice.qfLabel}
                  </span>
                  <span>
                    {selectedDevice.brand} {selectedDevice.rating} ({selectedDevice.poles}P)
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {editable && (
                    <button
                      type="button"
                      onClick={deleteSelectedDevice}
                      className="min-h-[34px] px-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold inline-flex items-center gap-1 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Удалить
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedDeviceId(null)}
                    className="min-h-[34px] min-w-[34px] rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center hover:bg-slate-200"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {editable ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    value={selectedDevice.groupName}
                    onChange={(e) => updateSelectedDevice({ groupName: e.target.value })}
                    placeholder="Назначение группы"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={selectedDevice.rating}
                    onChange={(e) => updateSelectedDevice({ rating: e.target.value })}
                    placeholder="Номинал (C16)"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={selectedDevice.cable}
                    onChange={(e) => updateSelectedDevice({ cable: e.target.value })}
                    placeholder="Кабель (3×2.5 мм²)"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                </div>
              ) : (
                <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                  <span>Линия: <strong className="text-[#0B1230]">{selectedDevice.groupName}</strong></span>
                  <span>·</span>
                  <span>Кабель: <strong className="text-[#0B1230] font-mono">{selectedDevice.cable}</strong></span>
                  <span>·</span>
                  <span>Мощность: <strong className="text-[#1025A8] font-mono">{selectedDevice.powerKw} кВт</strong></span>
                </div>
              )}
            </div>
          )}

          {/* Action Toolbar */}
          {editable && (
            <div className="space-y-2">
              {tool === 'wire' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50 border border-blue-200 px-3 py-2 text-xs">
                  <span className="text-[#1025A8] font-medium">
                    {wireStart
                      ? 'Теперь нажмите на вторую клемму (винт), куда провести провод.'
                      : 'Режим «Провод»: нажмите на первый винт, затем на второй.'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { c: '#B45309' as const, label: 'L' },
                      { c: '#2563EB' as const, label: 'N' },
                      { c: '#16A34A' as const, label: 'PE' },
                    ].map((wc) => (
                      <button
                        key={wc.c}
                        type="button"
                        onClick={() => setWireColor(wc.c)}
                        style={{ backgroundColor: wc.c }}
                        className={`h-7 px-2.5 rounded-lg text-[11px] font-bold text-white border-2 ${
                          wireColor === wc.c ? 'border-[#0B1230]' : 'border-transparent opacity-70'
                        }`}
                      >
                        {wc.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tool === 'busbar' && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900 font-medium">
                  {busbarStart
                    ? `Начало: ${busbarStart.qfLabel}. Нажмите на последний автомат в ряду.`
                    : 'Режим «Гребёнка»: нажмите на первый и последний автомат в одном ряду.'}
                </div>
              )}

              <div className="grid grid-cols-4 gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <button
                  type="button"
                  onClick={() => setTool('select')}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    tool === 'select' ? 'bg-[#0B1230] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <MousePointer className="h-3.5 w-3.5" />
                  Выбор
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTool(tool === 'wire' ? 'select' : 'wire');
                    setWireStart(null);
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    tool === 'wire' ? 'bg-[#0B1230] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Cable className="h-3.5 w-3.5" />
                  Провод
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTool(tool === 'busbar' ? 'select' : 'busbar');
                    setBusbarStart(null);
                  }}
                  className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    tool === 'busbar' ? 'bg-[#0B1230] text-white shadow-xs' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Layers className="h-3.5 w-3.5" />
                  Гребёнка
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddDrawer(true)}
                  className="min-h-[44px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold flex items-center justify-center gap-1 shadow-sm transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Аппарат
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: AUTO-GENERATED SINGLE-LINE ГОСТ DIAGRAM */}
      {subTab === 'diagram' && (
        <div className="p-4 sm:p-5 bg-white text-[#0B1230] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold">Однолинейная схема по ГОСТ</h3>
              <p className="text-xs text-slate-500">Автоматически построена по установленным аппаратам и линиям</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print min-h-[38px] px-3.5 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Печать PDF
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-300 print:border-slate-900 rounded-xl p-4 bg-[#F8FAFD] print:bg-white">
            <svg
              width={Math.max(720, schema.devices.length * 108)}
              height="310"
              viewBox={`0 0 ${Math.max(720, schema.devices.length * 108)} 310`}
              className="mx-auto"
            >
              {/* Feeder Header */}
              <text x="24" y="24" fontSize="13" fontWeight="bold" fill="#0F172A">
                Ввод от ВРУ дома: {schema.incomingCable} · {schema.voltage} · 50 Гц
              </text>
              <text x="24" y="42" fontSize="11" fill="#475569">
                Руст = {totalPowerKw.toFixed(1)} кВт · Iрасч = {((totalPowerKw * 1000) / 230 * 0.7).toFixed(1)} А (cos φ = 0.95)
              </text>

              {/* Main Distribution Busbar */}
              <line x1="65" y1="62" x2="65" y2="96" stroke="#0F172A" strokeWidth="2.5" />
              <line
                x1="65"
                y1="96"
                x2={Math.max(540, schema.devices.length * 102 - 20)}
                y2="96"
                stroke="#0F172A"
                strokeWidth="3.2"
              />

              {schema.devices.map((dev, idx) => {
                const x = 65 + idx * 102;
                const isRcd = dev.type === 'rcd' || dev.type === 'rcbo';
                const isRelay = dev.type === 'relay';
                return (
                  <g key={dev.id}>
                    {/* Drop line */}
                    <line x1={x} y1="96" x2={x} y2="128" stroke="#0F172A" strokeWidth="2" />
                    {/* Terminal dot */}
                    <circle cx={x} cy="96" r="3.5" fill="#0F172A" />

                    {/* Symbol */}
                    {isRelay ? (
                      <g>
                        <rect x={x - 16} y="128" width="32" height="32" fill="#F8FAFC" stroke="#0F172A" strokeWidth="2" />
                        <text x={x} y="149" textAnchor="middle" fontSize="14" fontWeight="bold" fill="#0F172A">
                          U
                        </text>
                      </g>
                    ) : (
                      <g>
                        {/* GOST breaker crosshatch X */}
                        <line x1={x - 4} y1="124" x2={x + 4} y2="132" stroke="#0F172A" strokeWidth="2" />
                        <line x1={x + 4} y1="124" x2={x - 4} y2="132" stroke="#0F172A" strokeWidth="2" />
                        <line x1={x} y1="128" x2={x - 12} y2="162" stroke="#0F172A" strokeWidth="2.2" />
                        <circle cx={x} cy="162" r="2.8" fill="#0F172A" />
                        {isRcd && (
                          <ellipse cx={x} cy="176" rx="14" ry="7" fill="none" stroke="#1D4ED8" strokeWidth="1.8" />
                        )}
                      </g>
                    )}

                    {/* Output line + load arrow */}
                    <line x1={x} y1="162" x2={x} y2="218" stroke="#0F172A" strokeWidth="2" />
                    <polygon points={`${x - 4.5},212 ${x + 4.5},212 ${x},222`} fill="#0F172A" />

                    {/* Labels */}
                    <text x={x} y="242" textAnchor="middle" fontSize="12" fontWeight="bold" fill="#0F172A">
                      {dev.qfLabel}
                    </text>
                    <text x={x} y="258" textAnchor="middle" fontSize="10.5" fontWeight="600" fill="#1D4ED8">
                      {dev.rating}
                    </text>
                    <text x={x} y="274" textAnchor="middle" fontSize="10" fill="#475569">
                      {dev.cable || '3×2.5'}
                    </text>
                    <text x={x} y="290" textAnchor="middle" fontSize="9.5" fill="#64748B">
                      {dev.groupName.slice(0, 15)}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200 print:border-slate-300">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="bg-[#0B1230] text-white">
                  <th className="p-2.5 text-left">Обозн.</th>
                  <th className="p-2.5 text-left">Аппарат</th>
                  <th className="p-2.5 text-left">Номинал</th>
                  <th className="p-2.5 text-left">Кабель</th>
                  <th className="p-2.5 text-right">Руст, кВт</th>
                  <th className="p-2.5 text-left">Потребитель</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-[#0B1230] bg-white">
                {schema.devices.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50">
                    <td className="p-2.5 font-mono font-bold text-[#1025A8] print:text-slate-900">{d.qfLabel}</td>
                    <td className="p-2.5">{d.brand} {d.series} {d.poles}P</td>
                    <td className="p-2.5 font-mono font-semibold">{d.rating}</td>
                    <td className="p-2.5 font-mono">{d.cable}</td>
                    <td className="p-2.5 font-mono text-right tabular-nums">{d.powerKw || 0}</td>
                    <td className="p-2.5 font-medium">{d.groupName}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: MODULE MARKING STRIP */}
      {subTab === 'labels' && (
        <div className="p-4 sm:p-5 bg-white text-[#0B1230] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">Маркировка на дверцу щита</h3>
              <p className="text-xs text-slate-500">Готовая полоса подписей под каждый модуль для печати</p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="no-print min-h-[38px] px-3.5 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
            >
              <Printer className="h-3.5 w-3.5" />
              Распечатать
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {schema.devices.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border-2 border-slate-300 print:border-slate-900 p-2.5 text-center bg-[#F8FAFD] print:bg-slate-50"
              >
                <div className="flex items-center justify-between text-[10px] font-mono font-bold">
                  <span className="rounded bg-[#FDE047] px-1 text-slate-950">{d.qfLabel}</span>
                  <span className="text-slate-600 print:text-slate-700">{d.rating}</span>
                </div>
                <div className="mt-1.5 text-xs font-bold text-[#0B1230] leading-tight">{d.groupName}</div>
                <div className="mt-1 text-[10px] font-mono text-[#1025A8]">{d.cable}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: SPECIFICATION / PROCUREMENT LIST */}
      {subTab === 'bom' && (
        <div className="p-4 sm:p-5 bg-white text-[#0B1230] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold">Спецификация для закупки</h3>
              <p className="text-xs text-slate-500">Автоподбор по брендам, полюсам и номиналам</p>
            </div>
            {editable && onImportToMaterials && (
              <button
                type="button"
                onClick={async () => {
                  await onImportToMaterials(bomItems);
                  setImportedFlag(true);
                  setTimeout(() => setImportedFlag(false), 3000);
                }}
                className="min-h-[40px] px-4 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold inline-flex items-center gap-1.5 transition-colors"
              >
                {importedFlag ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
                {importedFlag ? 'Добавлено в накладную' : 'Перенести всё в накладную'}
              </button>
            )}
          </div>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl overflow-hidden bg-white">
            {bomItems.map((item, idx) => (
              <div key={idx} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                <div className="font-semibold text-[#0B1230]">{item.name}</div>
                <div className="font-mono font-bold text-[#1025A8] shrink-0 tabular-nums">
                  {item.quantity} {item.unit}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ADD DEVICE DRAWER */}
      {showAddDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060D2E]/55 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleAddDevice}
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 text-[#0B1230] shadow-2xl p-5 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Добавить аппарат на DIN-рейку</h3>
              <button
                type="button"
                onClick={() => setShowAddDrawer(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Бренд</label>
              <div className="grid grid-cols-3 gap-1.5">
                {BRAND_LIST.map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setNewBrand(b)}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border transition-colors ${
                      newBrand === b
                        ? 'bg-[#1025A8] text-white border-[#1025A8]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Тип аппарата</label>
              <select
                value={newType}
                onChange={(e) => {
                  const t = e.target.value as PanelDeviceType;
                  setNewType(t);
                  const meta = DEVICE_TYPES.find((dt) => dt.id === t);
                  if (meta) {
                    setNewRating(meta.defaultRating);
                    setNewPoles(meta.defaultPoles);
                  }
                }}
                className="vm-input-light w-full min-h-[44px] rounded-xl px-3 text-sm"
              >
                {DEVICE_TYPES.map((dt) => (
                  <option key={dt.id} value={dt.id}>
                    {dt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Полюсов</label>
                <select
                  value={newPoles}
                  onChange={(e) => setNewPoles(Number(e.target.value) as 1 | 2 | 3 | 4)}
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-sm"
                >
                  <option value={1}>1P</option>
                  <option value={2}>2P</option>
                  <option value={3}>3P</option>
                  <option value={4}>4P</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Номинал</label>
                <input
                  required
                  type="text"
                  value={newRating}
                  onChange={(e) => setNewRating(e.target.value)}
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Ряд</label>
                <select
                  value={newRow}
                  onChange={(e) => setNewRow(Number(e.target.value))}
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-sm"
                >
                  {Array.from({ length: schema.rows }).map((_, idx) => (
                    <option key={idx} value={idx}>
                      Ряд {idx + 1}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Группа</label>
                <input
                  type="text"
                  value={newGroup}
                  onChange={(e) => setNewGroup(e.target.value)}
                  placeholder="Розетки кухня"
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Кабель</label>
                <input
                  type="text"
                  value={newCable}
                  onChange={(e) => setNewCable(e.target.value)}
                  placeholder="3×2.5 мм²"
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white font-bold text-sm transition-colors"
            >
              Поставить на DIN-рейку
            </button>
          </form>
        </div>
      )}

      {/* ENCLOSURE CONFIG DRAWER */}
      {showConfigDrawer && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060D2E]/55 backdrop-blur-sm p-0 sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl sm:rounded-3xl bg-white border border-slate-200 text-[#0B1230] shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold">Настройки корпуса щита</h3>
              <button
                type="button"
                onClick={() => setShowConfigDrawer(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Название щита</label>
              <input
                type="text"
                value={schema.title}
                onChange={(e) => setSchema((s) => ({ ...s, title: e.target.value }))}
                className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Рядов DIN-реек</label>
                <select
                  value={schema.rows}
                  onChange={(e) => setSchema((s) => ({ ...s, rows: Number(e.target.value) }))}
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
                >
                  <option value={1}>1 ряд</option>
                  <option value={2}>2 ряда</option>
                  <option value={3}>3 ряда</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Модулей в ряду</label>
                <select
                  value={schema.modulesPerRow}
                  onChange={(e) => setSchema((s) => ({ ...s, modulesPerRow: Number(e.target.value) }))}
                  className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
                >
                  <option value={12}>12 модулей</option>
                  <option value={18}>18 модулей</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Вводной кабель</label>
              <input
                type="text"
                value={schema.incomingCable}
                onChange={(e) => setSchema((s) => ({ ...s, incomingCable: e.target.value }))}
                className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
              />
            </div>

            <label className="flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 p-3 cursor-pointer">
              <span className="text-xs font-semibold text-[#0B1230]">Перфопанель вместо последнего ряда</span>
              <input
                type="checkbox"
                checked={schema.hasPerfopanel}
                onChange={(e) => setSchema((s) => ({ ...s, hasPerfopanel: e.target.checked }))}
                className="h-4 w-4 accent-[#1025A8]"
              />
            </label>

            <button
              type="button"
              onClick={() => setShowConfigDrawer(false)}
              className="w-full min-h-[46px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white font-bold text-sm transition-colors"
            >
              Применить
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
