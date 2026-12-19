import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Palette, Printer, Share2, X } from 'lucide-react';
import { SPECIALTIES, type Specialty } from '../../../shared/constants.ts';
import type { QrStyleConfig } from '../../../shared/types.ts';
import { formatDateRu } from '../utils/api.ts';
import { printStickerPdf } from '../utils/pdfPrint.ts';

interface QrStickerModalProps {
  shortSlug: string;
  objectTitle: string;
  address: string;
  completedAt: string;
  workType: Specialty;
  masterName: string;
  masterPhone: string;
  initialStyle?: QrStyleConfig | null;
  onSaveStyle?: (style: QrStyleConfig) => Promise<void>;
  onClose: () => void;
}

type StickerFormat = '58x40' | '50x50' | 'a4';

const DEFAULT_STYLE: QrStyleConfig = {
  dotStyle: 'rounded',
  eyeStyle: 'rounded',
  palette: 'cobalt',
  showCenterLogo: true,
  stickerTheme: 'dark_header',
};

const PALETTES: Record<
  QrStyleConfig['palette'],
  { label: string; fg: string; bg: string; eye: string; logoBg: string; logoFg: string }
> = {
  graphite: {
    label: 'Графит',
    fg: '#050A18',
    bg: '#FFFFFF',
    eye: '#050A18',
    logoBg: '#050A18',
    logoFg: '#FFFFFF',
  },
  cobalt: {
    label: 'Кобальт',
    fg: '#0B1B8E',
    bg: '#FFFFFF',
    eye: '#1632CC',
    logoBg: '#1025A8',
    logoFg: '#FFFFFF',
  },
  emerald: {
    label: 'Изумруд',
    fg: '#064E3B',
    bg: '#FFFFFF',
    eye: '#059669',
    logoBg: '#059669',
    logoFg: '#FFFFFF',
  },
  volt_dark: {
    label: 'Тёмный',
    fg: '#F8FAFC',
    bg: '#060D2E',
    eye: '#81A0FF',
    logoBg: '#FFFFFF',
    logoFg: '#060D2E',
  },
};

export const QrStickerModal: React.FC<QrStickerModalProps> = ({
  shortSlug,
  objectTitle,
  address,
  completedAt,
  workType,
  masterName,
  masterPhone,
  initialStyle,
  onSaveStyle,
  onClose,
}) => {
  const [format, setFormat] = useState<StickerFormat>('58x40');
  const [style, setStyle] = useState<QrStyleConfig>(() => initialStyle || DEFAULT_STYLE);
  const [copied, setCopied] = useState(false);
  const [savingStyle, setSavingStyle] = useState(false);
  const [styleSaved, setStyleSaved] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const publicUrl = `${window.location.origin}/o/${shortSlug}`;
  const headerTitle = SPECIALTIES[workType]?.passportHeader || 'ПАСПОРТ ОБЪЕКТА';

  useEffect(() => {
    renderStickerCanvas();
  }, [format, style, shortSlug, objectTitle, address, completedAt, workType, masterName, masterPhone]);

  const drawStyledQr = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number) => {
    const qr = QRCode.create(publicUrl, { errorCorrectionLevel: 'H' });
    const count = qr.modules.size;
    const margin = 2;
    const totalCells = count + margin * 2;
    const cell = size / totalCells;
    const pal = PALETTES[style.palette];

    ctx.fillStyle = pal.bg;
    roundRectPath(ctx, x, y, size, size, 18);
    ctx.fill();

    if (style.palette === 'volt_dark') {
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      roundRectPath(ctx, x, y, size, size, 18);
      ctx.stroke();
    }

    const isFinderZone = (r: number, c: number) =>
      (r < 7 && c < 7) || (r < 7 && c >= count - 7) || (r >= count - 7 && c < 7);

    const centerRadiusCells = style.showCenterLogo ? Math.ceil(count * 0.14) : 0;
    const mid = Math.floor(count / 2);
    const isCenterLogoZone = (r: number, c: number) =>
      style.showCenterLogo &&
      Math.abs(r - mid) <= centerRadiusCells &&
      Math.abs(c - mid) <= centerRadiusCells;

    ctx.fillStyle = pal.fg;
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (!qr.modules.get(r, c)) continue;
        if (isFinderZone(r, c) || isCenterLogoZone(r, c)) continue;

        const px = x + (c + margin) * cell;
        const py = y + (r + margin) * cell;

        if (style.dotStyle === 'dots') {
          ctx.beginPath();
          ctx.arc(px + cell / 2, py + cell / 2, cell * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else if (style.dotStyle === 'rounded') {
          roundRectPath(ctx, px + cell * 0.06, py + cell * 0.06, cell * 0.88, cell * 0.88, cell * 0.3);
          ctx.fill();
        } else {
          ctx.fillRect(px, py, cell + 0.4, cell + 0.4);
        }
      }
    }

    const drawEye = (startRow: number, startCol: number) => {
      const ex = x + (startCol + margin) * cell;
      const ey = y + (startRow + margin) * cell;
      const outer = cell * 7;
      const inner = cell * 3;
      const eyeR = style.eyeStyle === 'circle' ? outer / 2 : style.eyeStyle === 'rounded' ? cell * 1.6 : 0;

      ctx.fillStyle = pal.eye;
      if (style.eyeStyle === 'circle') {
        ctx.beginPath();
        ctx.arc(ex + outer / 2, ey + outer / 2, outer / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.bg;
        ctx.beginPath();
        ctx.arc(ex + outer / 2, ey + outer / 2, outer / 2 - cell, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = pal.eye;
        ctx.beginPath();
        ctx.arc(ex + outer / 2, ey + outer / 2, inner / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        roundRectPath(ctx, ex, ey, outer, outer, eyeR);
        ctx.fill();
        ctx.fillStyle = pal.bg;
        roundRectPath(ctx, ex + cell, ey + cell, outer - cell * 2, outer - cell * 2, Math.max(0, eyeR - cell * 0.5));
        ctx.fill();
        ctx.fillStyle = pal.eye;
        roundRectPath(
          ctx,
          ex + cell * 2,
          ey + cell * 2,
          inner,
          inner,
          style.eyeStyle === 'rounded' ? cell * 0.7 : 0
        );
        ctx.fill();
      }
    };

    drawEye(0, 0);
    drawEye(0, count - 7);
    drawEye(count - 7, 0);

    if (style.showCenterLogo) {
      const boxSize = (centerRadiusCells * 2 + 1) * cell;
      const bx = x + size / 2 - boxSize / 2;
      const by = y + size / 2 - boxSize / 2;

      ctx.fillStyle = pal.bg;
      roundRectPath(ctx, bx - 4, by - 4, boxSize + 8, boxSize + 8, 14);
      ctx.fill();

      ctx.fillStyle = pal.logoBg;
      roundRectPath(ctx, bx, by, boxSize, boxSize, 12);
      ctx.fill();

      const cx = x + size / 2;
      const cy = y + size / 2;
      const s = boxSize * 0.34;
      ctx.fillStyle = pal.logoFg;
      ctx.beginPath();
      ctx.moveTo(cx + s * 0.25, cy - s * 0.95);
      ctx.lineTo(cx - s * 0.7, cy + s * 0.12);
      ctx.lineTo(cx - s * 0.05, cy + s * 0.12);
      ctx.lineTo(cx - s * 0.3, cy + s * 0.95);
      ctx.lineTo(cx + s * 0.7, cy - s * 0.15);
      ctx.lineTo(cx + s * 0.05, cy - s * 0.15);
      ctx.closePath();
      ctx.fill();
    }
  };

  const renderStickerCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const dims: Record<StickerFormat, { w: number; h: number }> = {
      '58x40': { w: 1160, h: 800 },
      '50x50': { w: 1000, h: 1000 },
      a4: { w: 1200, h: 860 },
    };
    const { w, h } = dims[format];
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isDarkTheme = style.palette === 'volt_dark';
    ctx.fillStyle = isDarkTheme && style.stickerTheme === 'dark_header' ? '#060D2E' : '#FFFFFF';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = style.stickerTheme === 'minimal' ? '#CBD5E1' : '#0B1230';
    ctx.lineWidth = style.stickerTheme === 'gost' ? 12 : 8;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    const headerH = format === '50x50' ? 140 : 126;
    if (style.stickerTheme === 'dark_header') {
      ctx.fillStyle = '#0C1C7A';
      ctx.fillRect(18, 18, w - 36, headerH);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(76, 44);
      ctx.lineTo(52, 86);
      ctx.lineTo(72, 86);
      ctx.lineTo(66, 120);
      ctx.lineTo(94, 76);
      ctx.lineTo(73, 76);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 38px "Rubik", Arial, sans-serif';
      ctx.fillText(headerTitle, 118, 94);
      ctx.fillStyle = '#BFDBFE';
      ctx.font = '600 22px "Nunito", Arial, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('ВольтМастер', w - 48, 92);
      ctx.textAlign = 'left';
    } else {
      ctx.fillStyle = '#F3F6FD';
      ctx.fillRect(22, 22, w - 44, headerH - 6);
      ctx.strokeStyle = '#0B1230';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(22, headerH + 16);
      ctx.lineTo(w - 22, headerH + 16);
      ctx.stroke();

      ctx.fillStyle = '#0B1230';
      ctx.font = '800 38px "Rubik", Arial, sans-serif';
      ctx.fillText(headerTitle, 48, 94);
      ctx.fillStyle = '#475569';
      ctx.font = '700 22px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(style.stickerTheme === 'gost' ? 'ГОСТ · ПАСПОРТ' : 'ВольтМастер', w - 48, 92);
      ctx.textAlign = 'left';
    }

    const textColorPrimary = isDarkTheme && style.stickerTheme === 'dark_header' ? '#F8FAFC' : '#0B1230';
    const textColorMuted = isDarkTheme && style.stickerTheme === 'dark_header' ? '#CBD5E1' : '#475569';

    if (format === '50x50') {
      const qrSize = 440;
      const qrX = (w - qrSize) / 2;
      const qrY = headerH + 40;
      drawStyledQr(ctx, qrX, qrY, qrSize);

      ctx.fillStyle = textColorPrimary;
      ctx.font = '700 34px "Rubik", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(truncateText(objectTitle, 30), w / 2, qrY + qrSize + 56);

      ctx.fillStyle = textColorMuted;
      ctx.font = '500 25px "Nunito", Arial, sans-serif';
      ctx.fillText(truncateText(address, 38), w / 2, qrY + qrSize + 98);

      ctx.fillStyle = textColorPrimary;
      ctx.font = '700 27px "Nunito", Arial, sans-serif';
      ctx.fillText(`Монтаж: ${masterName}, ${masterPhone}`, w / 2, h - 76);

      ctx.fillStyle = textColorMuted;
      ctx.font = '500 21px "JetBrains Mono", monospace';
      ctx.fillText(`Дата: ${formatDateRu(completedAt)} · /o/${shortSlug}`, w / 2, h - 40);
      ctx.textAlign = 'left';
    } else {
      const qrSize = 470;
      const qrX = 48;
      const qrY = headerH + 54;
      drawStyledQr(ctx, qrX, qrY, qrSize);

      const textX = qrX + qrSize + 44;
      ctx.fillStyle = textColorMuted;
      ctx.font = '600 21px "Nunito", Arial, sans-serif';
      ctx.fillText('СКАНИРУЙТЕ ДЛЯ ПРОСМОТРА СХЕМ И ФОТО', textX, qrY + 34);

      ctx.fillStyle = textColorPrimary;
      ctx.font = '800 38px "Rubik", Arial, sans-serif';
      wrapText(objectTitle, 24)
        .slice(0, 2)
        .forEach((line, idx) => {
          ctx.fillText(line, textX, qrY + 96 + idx * 46);
        });

      ctx.fillStyle = textColorMuted;
      ctx.font = '500 25px "Nunito", Arial, sans-serif';
      wrapText(address, 30)
        .slice(0, 2)
        .forEach((line, idx) => {
          ctx.fillText(line, textX, qrY + 214 + idx * 34);
        });

      ctx.fillStyle = textColorMuted;
      ctx.font = '600 23px "JetBrains Mono", monospace';
      ctx.fillText(`Дата работ: ${formatDateRu(completedAt)}`, textX, qrY + 314);

      ctx.fillStyle = isDarkTheme && style.stickerTheme === 'dark_header' ? '#13226B' : '#F1F5F9';
      roundRectPath(ctx, textX, qrY + 344, w - textX - 48, 118, 12);
      ctx.fill();

      ctx.fillStyle = textColorPrimary;
      ctx.font = '700 27px "Rubik", Arial, sans-serif';
      ctx.fillText(`Монтаж: ${truncateText(masterName, 24)}`, textX + 20, qrY + 390);
      ctx.fillStyle = isDarkTheme && style.stickerTheme === 'dark_header' ? '#BFDBFE' : '#1025A8';
      ctx.font = '700 30px "JetBrains Mono", monospace';
      ctx.fillText(masterPhone, textX + 20, qrY + 436);
    }

    setPreviewUrl(canvas.toDataURL('image/png'));
  };

  const handleSaveStyle = async () => {
    if (!onSaveStyle) return;
    setSavingStyle(true);
    try {
      await onSaveStyle(style);
      setStyleSaved(true);
      setTimeout(() => setStyleSaved(false), 2000);
    } finally {
      setSavingStyle(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(publicUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${headerTitle} — ${objectTitle}`,
          text: `Цифровой паспорт объекта (${address}). Фото скрытых работ, схема щита и материалы:`,
          url: publicUrl,
        });
        return;
      } catch {
        // Fallback
      }
    }
    await handleCopy();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060D2E]/60 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-2xl rounded-t-3xl sm:rounded-3xl bg-white text-[#0B1230] shadow-2xl border border-slate-200 max-h-[94vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-3.5 border-b border-slate-100">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] rounded-xl bg-slate-100 hover:bg-slate-200 px-2.5 flex items-center gap-1 text-xs font-bold text-slate-800 shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Назад</span>
            </button>
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0B1230] truncate">
                Стилизация QR-кода и наклейки
              </h2>
              <p className="text-xs text-slate-500 truncate max-w-xs sm:max-w-md">
                {objectTitle} · {address}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 shrink-0"
            aria-label="Закрыть"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Short Link + Share */}
          <div className="rounded-2xl bg-[#F3F6FD] border border-blue-100 p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-slate-700 truncate">{publicUrl}</span>
              <a
                href={`/o/${shortSlug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1025A8] hover:underline shrink-0"
              >
                Открыть <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="min-h-[42px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1230] hover:bg-slate-50 flex items-center justify-center gap-1.5"
              >
                {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Скопировано' : 'Копировать'}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="min-h-[42px] rounded-xl bg-[#1025A8] px-3 text-xs font-bold text-white hover:bg-[#1632CC] flex items-center justify-center gap-1.5"
              >
                <Share2 className="h-4 w-4" />
                Отправить клиенту
              </button>
            </div>
          </div>

          {/* Live Sticker Preview */}
          <div className="flex justify-center rounded-2xl bg-slate-100 p-3 border border-slate-200">
            <canvas ref={canvasRef} className="hidden" />
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Предпросмотр стилизованной наклейки"
                className="max-h-56 w-auto rounded-lg shadow-md border border-slate-200"
              />
            )}
          </div>

          {/* QR Stylization Controls */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#0B1230]">
                <Palette className="h-4 w-4 text-[#1025A8]" />
                <span>Дизайн QR-кода</span>
              </div>
              {onSaveStyle && (
                <button
                  type="button"
                  disabled={savingStyle}
                  onClick={handleSaveStyle}
                  className="text-xs font-bold text-[#1025A8] hover:underline"
                >
                  {styleSaved ? 'Стиль сохранён' : savingStyle ? 'Сохраняем...' : 'Сохранить стиль'}
                </button>
              )}
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(Object.keys(PALETTES) as Array<QrStyleConfig['palette']>).map((key) => {
                const pal = PALETTES[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setStyle((s) => ({ ...s, palette: key }))}
                    className={`min-h-[38px] rounded-xl border px-2 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                      style.palette === key
                        ? 'border-[#1025A8] bg-white text-[#1025A8] shadow-sm'
                        : 'border-slate-200 bg-white/60 text-slate-600'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: pal.eye }}
                      className="h-3 w-3 rounded-full border border-black/15 shrink-0"
                    />
                    <span className="truncate">{pal.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Модули QR</div>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
                  {[
                    { id: 'square' as const, label: 'Квадрат' },
                    { id: 'rounded' as const, label: 'Мягкие' },
                    { id: 'dots' as const, label: 'Точки' },
                  ].map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => setStyle((s) => ({ ...s, dotStyle: d.id }))}
                      className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                        style.dotStyle === d.id ? 'bg-[#1025A8] text-white' : 'text-slate-600'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-slate-500 mb-1">Углы (глазки)</div>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
                  {[
                    { id: 'square' as const, label: 'Острые' },
                    { id: 'rounded' as const, label: 'Скругл.' },
                    { id: 'circle' as const, label: 'Круг' },
                  ].map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      onClick={() => setStyle((s) => ({ ...s, eyeStyle: e.id }))}
                      className={`min-h-[32px] rounded-lg text-[11px] font-semibold ${
                        style.eyeStyle === e.id ? 'bg-[#1025A8] text-white' : 'text-slate-600'
                      }`}
                    >
                      {e.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-1">
                {[
                  { id: 'dark_header' as const, label: 'Синяя шапка' },
                  { id: 'minimal' as const, label: 'Минимал' },
                  { id: 'gost' as const, label: 'ГОСТ' },
                ].map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    onClick={() => setStyle((s) => ({ ...s, stickerTheme: th.id }))}
                    className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border ${
                      style.stickerTheme === th.id
                        ? 'bg-[#0B1230] text-white border-[#0B1230]'
                        : 'bg-white text-slate-600 border-slate-200'
                    }`}
                  >
                    {th.label}
                  </button>
                ))}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={style.showCenterLogo}
                  onChange={(e) => setStyle((s) => ({ ...s, showCenterLogo: e.target.checked }))}
                  className="h-4 w-4 accent-[#1025A8]"
                />
                Логотип ⚡ в центре
              </label>
            </div>
          </div>

          {/* Format Switcher */}
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            {[
              { id: '58x40' as const, label: 'Термо 58×40' },
              { id: '50x50' as const, label: 'Квадрат 50×50' },
              { id: 'a4' as const, label: 'Карточка А4' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFormat(opt.id)}
                className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                  format === opt.id ? 'bg-[#1025A8] text-white' : 'text-slate-600'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Download / Print */}
        <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 grid grid-cols-2 gap-2.5 pb-safe">
          <button
            type="button"
            onClick={() => {
              if (!previewUrl) return;
              const link = document.createElement('a');
              link.href = previewUrl;
              link.download = `nakleyka-${shortSlug}-${format}.png`;
              link.click();
            }}
            className="min-h-[46px] rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[#0B1230] hover:bg-slate-100 flex items-center justify-center gap-2"
          >
            <Download className="h-4 w-4" />
            Скачать PNG
          </button>
          <button
            type="button"
            onClick={() => previewUrl && printStickerPdf(previewUrl, objectTitle, format)}
            className="min-h-[46px] rounded-xl bg-[#1025A8] px-4 text-sm font-bold text-white hover:bg-[#1632CC] flex items-center justify-center gap-2"
          >
            <Printer className="h-4 w-4" />
            Печать PDF
          </button>
        </div>
      </div>
    </div>
  );
};

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

function wrapText(text: string, maxChars: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length <= maxChars) {
      current = (current + ' ' + word).trim();
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}
