import React, { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  ClipboardCheck,
  RotateCcw,
  ShieldAlert,
  Table2,
  Zap,
} from 'lucide-react';

type ToolTab = 'cable' | 'conduit' | 'table' | 'checklist';

interface PueRow {
  section: number;
  cuConcealed: number;
  cuOpen: number;
  alConcealed: number;
  alOpen: number;
  recommendedBreaker: number;
  typicalLoad: string;
}

const PUE_TABLE: PueRow[] = [
  { section: 1.5, cuConcealed: 15, cuOpen: 23, alConcealed: 0, alOpen: 0, recommendedBreaker: 10, typicalLoad: 'Освещение (до 2.2 кВт)' },
  { section: 2.5, cuConcealed: 21, cuOpen: 30, alConcealed: 16, alOpen: 24, recommendedBreaker: 16, typicalLoad: 'Розетки, СМА (до 3.5 кВт)' },
  { section: 4, cuConcealed: 27, cuOpen: 41, alConcealed: 21, alOpen: 32, recommendedBreaker: 25, typicalLoad: 'Духовка, кондиционер (до 5.5 кВт)' },
  { section: 6, cuConcealed: 34, cuOpen: 50, alConcealed: 26, alOpen: 39, recommendedBreaker: 32, typicalLoad: 'Варочная панель, ввод 1ф (до 7 кВт)' },
  { section: 10, cuConcealed: 50, cuOpen: 80, alConcealed: 38, alOpen: 60, recommendedBreaker: 40, typicalLoad: 'Ввод квартиры / коттеджа (до 9–11 кВт)' },
  { section: 16, cuConcealed: 65, cuOpen: 100, alConcealed: 55, alOpen: 75, recommendedBreaker: 63, typicalLoad: 'Главный ввод дома / 3ф 15 кВт+' },
];

const STANDARD_BREAKERS = [6, 10, 16, 20, 25, 32, 40, 50, 63];

interface ConduitCableType {
  id: string;
  label: string;
  outerDiameterMm: number;
}

const CONDUIT_CABLES: ConduitCableType[] = [
  { id: 'vvg3x15', label: 'ВВГнг-LS 3×1.5', outerDiameterMm: 9.2 },
  { id: 'vvg3x25', label: 'ВВГнг-LS 3×2.5', outerDiameterMm: 10.8 },
  { id: 'vvg3x4', label: 'ВВГнг-LS 3×4', outerDiameterMm: 12.6 },
  { id: 'vvg3x6', label: 'ВВГнг-LS 3×6', outerDiameterMm: 14.5 },
  { id: 'vvg5x25', label: 'ВВГнг-LS 5×2.5', outerDiameterMm: 12.8 },
  { id: 'utp', label: 'Витая пара UTP Cat5e/6', outerDiameterMm: 5.8 },
];

const CONDUIT_INNER_DIAMETERS = [
  { outer: 16, inner: 10.7, label: 'Гофра Ø16 мм (внутр. 10.7)' },
  { outer: 20, inner: 14.1, label: 'Гофра Ø20 мм (внутр. 14.1)' },
  { outer: 25, inner: 18.3, label: 'Гофра Ø25 мм (внутр. 18.3)' },
  { outer: 32, inner: 24.3, label: 'Гофра Ø32 мм (внутр. 24.3)' },
  { outer: 40, inner: 31.2, label: 'Гофра Ø40 мм (внутр. 31.2)' },
  { outer: 50, inner: 39.6, label: 'Гофра Ø50 мм (внутр. 39.6)' },
];

interface ChecklistItem {
  id: string;
  title: string;
  norm: string;
  hint: string;
}

const ACCEPTANCE_CHECKLIST: ChecklistItem[] = [
  { id: 'insulation', title: 'Замер сопротивления изоляции', norm: '≥ 0.5 МОм (мегаомметр 500–1000 В)', hint: 'Между L–N, L–PE, N–PE при отключённых приборах' },
  { id: 'loop', title: 'Проверка петли «фаза-ноль»', norm: 'ПУЭ п. 1.7.79', hint: 'Убедиться, что ТКЗ достаточен для мгновенного срабатывания автомата' },
  { id: 'rcd_test', title: 'Тест УЗО и дифавтоматов кнопкой «Т»', norm: 'ГОСТ IEC 61008 / 61009', hint: 'Физическая проверка срабатывания + отключение на диф. токе 30 мА' },
  { id: 'pe_continuity', title: 'Целостность заземления PE и КУП/ДСУП', norm: 'ПУЭ п. 1.7.82', hint: 'Прозвонка PE в каждой розетке и корпусах светильников / ванной' },
  { id: 'torque', title: 'Протяжка клемм динамометрической отвёрткой', norm: '2.0–3.5 Н·м (по паспорту)', hint: 'Особенно ввод, реле напряжения, шины N/PE и клеммы УЗО' },
  { id: 'marking', title: 'Маркировка щита и однолинейная схема', norm: 'ГОСТ Р 51628', hint: 'Подписаны все автоматы QF/QD/KV + наклеен QR-паспорт на дверцу' },
  { id: 'hidden_photos', title: 'Фото скрытых трасс с привязками по рулетке', norm: 'До штукатурки / ГКЛ', hint: 'Загружены в цифровой паспорт объекта с размерами от углов и пола' },
  { id: 'polarity', title: 'Правильность фазировки и розеток', norm: 'N слева / L справа (стандарт)', hint: 'Проверка индикатором или тестером розеток, УЗДП/РКН без ошибок' },
];

const CHECKLIST_STORAGE_KEY = 'vm_acceptance_checklist_v1';

export const ElectricianTools: React.FC = () => {
  const [tab, setTab] = useState<ToolTab>('cable');

  const [inputMode, setInputMode] = useState<'power' | 'current'>('power');
  const [powerKw, setPowerKw] = useState('3.5');
  const [currentAInput, setCurrentAInput] = useState('16');
  const [voltage, setVoltage] = useState<230 | 380>(230);
  const [lengthM, setLengthM] = useState('18');
  const [cosPhi, setCosPhi] = useState('0.95');
  const [material, setMaterial] = useState<'cu' | 'al'>('cu');
  const [install, setInstall] = useState<'concealed' | 'open'>('concealed');

  const [conduitIdx, setConduitIdx] = useState(1);
  const [cableCounts, setCableCounts] = useState<Record<string, number>>({
    vvg3x15: 1,
    vvg3x25: 1,
    vvg3x4: 0,
    vvg3x6: 0,
    vvg5x25: 0,
    utp: 0,
  });

  const [checkedMap, setCheckedMap] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedMap));
    } catch {
      // ignore storage errors
    }
  }, [checkedMap]);

  const calcResult = useMemo(() => {
    const pf = Math.max(0.5, Math.min(1, parseFloat(cosPhi) || 0.95));
    const len = Math.max(1, parseFloat(lengthM) || 1);
    const pKw = Math.max(0.1, parseFloat(powerKw) || 0.1);
    const curRaw = Math.max(0.5, parseFloat(currentAInput) || 0.5);

    const currentA =
      inputMode === 'current'
        ? curRaw
        : voltage === 230
          ? (pKw * 1000) / (230 * pf)
          : (pKw * 1000) / (Math.sqrt(3) * 380 * pf);

    const rho = material === 'cu' ? 0.0175 : 0.028;
    const eligibleRows = PUE_TABLE.filter((r) => (material === 'cu' ? true : r.section >= 2.5));

    const getAmp = (r: PueRow) =>
      material === 'cu'
        ? install === 'concealed'
          ? r.cuConcealed
          : r.cuOpen
        : install === 'concealed'
          ? r.alConcealed
          : r.alOpen;

    let selectedRow = eligibleRows[eligibleRows.length - 1];
    for (const row of eligibleRows) {
      if (getAmp(row) >= currentA) {
        selectedRow = row;
        break;
      }
    }

    const computeDropPct = (section: number) => {
      const dropV =
        voltage === 230
          ? (2 * currentA * len * rho) / section
          : (Math.sqrt(3) * currentA * len * rho) / section;
      return (dropV / voltage) * 100;
    };

    let dropPct = computeDropPct(selectedRow.section);
    let steppedUpForDrop = false;
    if (dropPct > 5) {
      for (const row of eligibleRows) {
        if (row.section > selectedRow.section && computeDropPct(row.section) <= 5) {
          selectedRow = row;
          dropPct = computeDropPct(row.section);
          steppedUpForDrop = true;
          break;
        }
      }
    }

    const maxAmp = getAmp(selectedRow);
    let breaker = STANDARD_BREAKERS.find((b) => b >= currentA && b <= maxAmp);
    if (!breaker) {
      breaker =
        [...STANDARD_BREAKERS].reverse().find((b) => b <= maxAmp) ?? selectedRow.recommendedBreaker;
    }

    return {
      currentA,
      section: selectedRow.section,
      maxAmp,
      breaker,
      dropPct,
      dropV: (dropPct / 100) * voltage,
      steppedUpForDrop,
      overloadWarning: currentA > maxAmp,
    };
  }, [inputMode, powerKw, currentAInput, voltage, lengthM, cosPhi, material, install]);

  const conduitResult = useMemo(() => {
    const conduit = CONDUIT_INNER_DIAMETERS[conduitIdx] || CONDUIT_INNER_DIAMETERS[1];
    const conduitArea = Math.PI * Math.pow(conduit.inner / 2, 2);
    let totalCableArea = 0;
    let totalCables = 0;

    for (const c of CONDUIT_CABLES) {
      const qty = Math.max(0, cableCounts[c.id] || 0);
      totalCables += qty;
      totalCableArea += qty * Math.PI * Math.pow(c.outerDiameterMm / 2, 2);
    }

    const fillPct = conduitArea > 0 ? (totalCableArea / conduitArea) * 100 : 0;
    const recommendedNext = CONDUIT_INNER_DIAMETERS.find((item) => {
      const area = Math.PI * Math.pow(item.inner / 2, 2);
      return area > 0 && (totalCableArea / area) * 100 <= 40;
    });

    return {
      conduit,
      fillPct,
      totalCables,
      isOverfilled: fillPct > 40,
      isTight: fillPct > 35 && fillPct <= 40,
      recommendedNext,
    };
  }, [conduitIdx, cableCounts]);

  const doneCount = ACCEPTANCE_CHECKLIST.filter((i) => checkedMap[i.id]).length;

  const updateCount = (id: string, delta: number) => {
    setCableCounts((prev) => ({
      ...prev,
      [id]: Math.max(0, Math.min(20, (prev[id] || 0) + delta)),
    }));
  };

  return (
    <div className="space-y-4 text-[#0B1230]">
      {/* Sub-navigation Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 rounded-2xl bg-white border border-slate-200 shadow-sm">
        {[
          { id: 'cable' as const, label: 'Кабель и автомат', icon: Zap },
          { id: 'conduit' as const, label: 'Гофра ≤ 40%', icon: Cable },
          { id: 'table' as const, label: 'Таблица ПУЭ', icon: Table2 },
          { id: 'checklist' as const, label: `Приёмка ${doneCount}/${ACCEPTANCE_CHECKLIST.length}`, icon: ClipboardCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[42px] rounded-xl px-2.5 text-xs font-bold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                active
                  ? 'bg-[#1025A8] text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-[#0B1230]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{t.label}</span>
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {tab === 'cable' && (
          <motion.div
            key="cable"
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-1 lg:grid-cols-12 gap-4"
          >
            {/* Inputs */}
            <div className="lg:col-span-7 vm-card rounded-3xl p-4 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1230]">
                  Расчёт сечения кабеля и автомата
                </h3>
                <div className="inline-flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setInputMode('power')}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      inputMode === 'power' ? 'bg-white text-[#1025A8] shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    По мощности (кВт)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInputMode('current')}
                    className={`px-3 py-1.5 rounded-lg transition-colors ${
                      inputMode === 'current' ? 'bg-white text-[#1025A8] shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    По току (А)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {inputMode === 'power' ? (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Мощность нагрузки, кВт
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0.1"
                      value={powerKw}
                      onChange={(e) => setPowerKw(e.target.value)}
                      className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm font-mono"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Расчётный ток, А
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      value={currentAInput}
                      onChange={(e) => setCurrentAInput(e.target.value)}
                      className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm font-mono"
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Длина линии (в одну сторону), м
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={lengthM}
                    onChange={(e) => setLengthM(e.target.value)}
                    className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Сеть</label>
                  <select
                    value={voltage}
                    onChange={(e) => setVoltage(Number(e.target.value) === 380 ? 380 : 230)}
                    className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-xs font-semibold"
                  >
                    <option value={230}>230 В (1 фаза)</option>
                    <option value={380}>380 В (3 фазы)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Материал</label>
                  <select
                    value={material}
                    onChange={(e) => setMaterial(e.target.value === 'al' ? 'al' : 'cu')}
                    className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-xs font-semibold"
                  >
                    <option value="cu">Медь (ВВГнг-LS)</option>
                    <option value="al">Алюминий (АВВГ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Прокладка</label>
                  <select
                    value={install}
                    onChange={(e) => setInstall(e.target.value === 'open' ? 'open' : 'concealed')}
                    className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-xs font-semibold"
                  >
                    <option value="concealed">Скрыто / гофра</option>
                    <option value="open">Открыто</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">cos φ</label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.5"
                    max="1"
                    value={cosPhi}
                    onChange={(e) => setCosPhi(e.target.value)}
                    className="vm-input-light w-full min-h-[42px] rounded-xl px-2.5 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5 pt-1 text-[11px]">
                {[
                  { label: 'Свет 1.5 кВт', kw: '1.5', v: 230 as const, len: '15' },
                  { label: 'Розетки 3.5 кВт', kw: '3.5', v: 230 as const, len: '20' },
                  { label: 'Варочная 7 кВт', kw: '7.0', v: 230 as const, len: '14' },
                  { label: 'Ввод 3ф 15 кВт', kw: '15', v: 380 as const, len: '25' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setInputMode('power');
                      setPowerKw(preset.kw);
                      setVoltage(preset.v);
                      setLengthM(preset.len);
                    }}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-[#1025A8] transition-colors"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cobalt Result Card */}
            <div className="lg:col-span-5 vm-card-cobalt rounded-3xl p-4 sm:p-6 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="text-xs font-semibold text-blue-200">
                  Рекомендация по ПУЭ-7
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-2xl bg-white/12 border border-white/15 p-3">
                    <div className="text-[11px] text-blue-100/80">Ток линии</div>
                    <div className="font-mono text-2xl font-bold text-white tabular-nums mt-0.5">
                      {calcResult.currentA.toFixed(1)} А
                    </div>
                  </div>
                  <div className="rounded-2xl bg-white text-[#0B1B8E] p-3">
                    <div className="text-[11px] text-slate-500 font-semibold">Автомат</div>
                    <div className="font-mono text-2xl font-extrabold tabular-nums mt-0.5">
                      C{calcResult.breaker}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-white/10 border border-white/15 p-3.5 space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-blue-100">Мин. сечение жилы</span>
                    <span className="font-mono text-lg font-bold text-white">
                      {material === 'cu' ? '3×' : 'АВВГ '}
                      {calcResult.section} мм²
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-blue-100/85">
                    <span>Допустимый ток кабеля</span>
                    <span className="font-mono font-semibold text-white">до {calcResult.maxAmp} А</span>
                  </div>
                  <div className="flex items-center justify-between text-xs text-blue-100/85">
                    <span>Падение напряжения (ΔU)</span>
                    <span
                      className={`font-mono font-bold ${
                        calcResult.dropPct > 5
                          ? 'text-rose-200'
                          : calcResult.dropPct > 3
                            ? 'text-amber-200'
                            : 'text-emerald-200'
                      }`}
                    >
                      {calcResult.dropPct.toFixed(2)}% ({calcResult.dropV.toFixed(1)} В)
                    </span>
                  </div>
                </div>
              </div>

              {calcResult.overloadWarning ? (
                <div className="rounded-xl border border-rose-300/40 bg-rose-500/20 px-3 py-2.5 text-xs text-rose-50 flex items-start gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Ток превышает лимит таблицы 1.3.4 — разделите линию или выберите кабель больше 16 мм².</span>
                </div>
              ) : calcResult.dropPct > 3 ? (
                <div className="rounded-xl border border-amber-300/40 bg-amber-400/20 px-3 py-2.5 text-xs text-amber-50 flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    {calcResult.steppedUpForDrop
                      ? 'Сечение автоматически увеличено, чтобы падение напряжения не превысило 5%.'
                      : 'Падение напряжения выше 3% (для освещения норма до 3%, для розеток до 5%).'}
                  </span>
                </div>
              ) : (
                <div className="rounded-xl border border-emerald-300/35 bg-emerald-500/20 px-3 py-2.5 text-xs text-emerald-50 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>Соответствует ПУЭ табл. 1.3.4 / 1.3.6 и запасу по падению напряжения.</span>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {tab === 'conduit' && (
          <motion.div
            key="conduit"
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="vm-card rounded-3xl p-4 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1230]">
                  Наполнение гофры / трубы (ПУЭ п. 2.1.61 ≤ 40%)
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Не допускается забивать трубу больше чем на 40% внутреннего сечения — иначе перегрев и невозможность перетяжки.
                </p>
              </div>
              <select
                value={conduitIdx}
                onChange={(e) => setConduitIdx(Number(e.target.value))}
                className="vm-input-light min-h-[42px] rounded-xl px-3 text-xs font-semibold shrink-0"
              >
                {CONDUIT_INNER_DIAMETERS.map((item, idx) => (
                  <option key={item.outer} value={idx}>
                    {item.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {CONDUIT_CABLES.map((c) => {
                const qty = cableCounts[c.id] || 0;
                return (
                  <div
                    key={c.id}
                    className="rounded-2xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0B1230] truncate">{c.label}</div>
                      <div className="text-[11px] font-mono text-slate-500">≈ Ø{c.outerDiameterMm} мм</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCount(c.id, -1)}
                        className="h-9 w-9 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 font-bold text-base"
                        aria-label={`Убрать ${c.label}`}
                      >
                        −
                      </button>
                      <span className="w-6 text-center font-mono text-sm font-bold text-[#0B1230] tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCount(c.id, 1)}
                        className="h-9 w-9 rounded-lg bg-[#1025A8] text-white font-bold text-base hover:bg-[#1632CC]"
                        aria-label={`Добавить ${c.label}`}
                      >
                        +
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="rounded-2xl bg-[#F3F6FD] border border-blue-100 p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs sm:text-sm">
                <span className="text-slate-700">
                  Заполнение (кабелей: <strong className="text-[#0B1230] font-mono">{conduitResult.totalCables}</strong>)
                </span>
                <span
                  className={`font-mono text-base font-extrabold tabular-nums ${
                    conduitResult.isOverfilled
                      ? 'text-rose-600'
                      : conduitResult.isTight
                        ? 'text-amber-600'
                        : 'text-[#1025A8]'
                  }`}
                >
                  {conduitResult.fillPct.toFixed(1)}% / 40%
                </span>
              </div>

              <div className="relative h-3.5 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 rounded-full ${
                    conduitResult.isOverfilled
                      ? 'bg-rose-500'
                      : conduitResult.isTight
                        ? 'bg-amber-500'
                        : 'bg-[#1025A8]'
                  }`}
                  style={{ width: `${Math.min(100, (conduitResult.fillPct / 50) * 100)}%` }}
                />
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#0B1230]/70"
                  style={{ left: '80%' }}
                  title="Норма ПУЭ 40%"
                />
              </div>

              <div className="text-xs">
                {conduitResult.isOverfilled ? (
                  <span className="text-rose-700 font-semibold">
                    Перегруз гофры!{' '}
                    {conduitResult.recommendedNext
                      ? `Возьмите минимум Ø${conduitResult.recommendedNext.outer} мм.`
                      : 'Разделите трассу на две гофры.'}
                  </span>
                ) : conduitResult.isTight ? (
                  <span className="text-amber-700 font-medium">
                    Впритык к норме 40% — на поворотах протяжка будет тугой.
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium">
                    Норма соблюдена — кабель легко протянется и охлаждается.
                  </span>
                )}
              </div>
            </div>
          </motion.div>
        )}

        {tab === 'table' && (
          <motion.div
            key="table"
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="vm-card rounded-3xl p-4 sm:p-6 space-y-3"
          >
            <div>
              <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1230]">
                Шпаргалка ПУЭ-7 (табл. 1.3.4 — медь ВВГнг-LS)
              </h3>
              <p className="text-xs text-slate-600 mt-0.5">
                Длительно допустимый ток для двух-/трёхжильных медных кабелей и безопасный номинал автомата.
              </p>
            </div>

            <div className="overflow-x-auto rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs min-w-[540px]">
                <thead className="bg-slate-50 text-slate-600 text-[11px] font-semibold">
                  <tr>
                    <th className="py-2.5 px-3">Сечение</th>
                    <th className="py-2.5 px-3">Скрыто (труба)</th>
                    <th className="py-2.5 px-3">Открыто</th>
                    <th className="py-2.5 px-3">Автомат (макс.)</th>
                    <th className="py-2.5 px-3">Типовая нагрузка</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {PUE_TABLE.map((row) => (
                    <tr key={row.section} className="hover:bg-blue-50/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0B1230]">3×{row.section} мм²</td>
                      <td className="py-2.5 px-3 font-mono text-[#1025A8] font-semibold">до {row.cuConcealed} А</td>
                      <td className="py-2.5 px-3 font-mono text-slate-700">до {row.cuOpen} А</td>
                      <td className="py-2.5 px-3 font-mono font-extrabold text-[#1025A8]">
                        C{row.recommendedBreaker}
                      </td>
                      <td className="py-2.5 px-3 text-slate-600">{row.typicalLoad}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              Важно: для розеточного кабеля 3×2.5 мм² в скрытой прокладке ставится автомат <strong className="text-[#0B1230]">C16</strong> (реже B16), а на освещение 3×1.5 мм² — <strong className="text-[#0B1230]">C10</strong>. На мокрые зоны (ванная, СМА, посудомойка) — УЗО/диф <strong className="text-[#0B1230]">10–30 мА</strong>.
            </p>
          </motion.div>
        )}

        {tab === 'checklist' && (
          <motion.div
            key="checklist"
            initial={{ opacity: 0.85, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18 }}
            className="vm-card rounded-3xl p-4 sm:p-6 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#0B1230]">
                  Чек-лист приёмки и замеров перед сдачей
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Прогресс сохраняется прямо на вашем телефоне — удобно проходить по объекту.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckedMap({})}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Сбросить</span>
              </button>
            </div>

            <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full bg-[#1025A8] transition-all duration-300"
                style={{ width: `${(doneCount / ACCEPTANCE_CHECKLIST.length) * 100}%` }}
              />
            </div>

            <div className="space-y-2">
              {ACCEPTANCE_CHECKLIST.map((item) => {
                const checked = Boolean(checkedMap[item.id]);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setCheckedMap((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                    }
                    className={`w-full text-left rounded-2xl border p-3.5 flex items-start gap-3 transition-all ${
                      checked
                        ? 'bg-emerald-50 border-emerald-200'
                        : 'bg-slate-50/70 border-slate-200 hover:bg-blue-50/50'
                    }`}
                  >
                    <span
                      className={`mt-0.5 h-5 w-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#1025A8] border-[#1025A8] text-white'
                          : 'border-slate-300 bg-white text-transparent'
                      }`}
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`text-sm font-bold ${
                            checked ? 'line-through text-slate-400' : 'text-[#0B1230]'
                          }`}
                        >
                          {item.title}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-[#1025A8]">
                          {item.norm}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-0.5">{item.hint}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
