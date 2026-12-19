import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Circle,
  MapPin,
  MousePointer,
  RotateCcw,
  Save,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { MediaItem, PhotoAnnotation } from '../../../shared/types.ts';

interface PhotoAnnotatorModalProps {
  items: MediaItem[];
  initialIndex: number;
  editable?: boolean;
  roomPresets?: string[];
  onClose: () => void;
  onSave?: (
    mediaId: number,
    payload: { roomTag: string; caption: string; annotations: PhotoAnnotation[] }
  ) => Promise<void>;
}

type ToolMode = 'view' | 'pin' | 'circle' | 'arrow';

const PALETTE = ['#38BDF8', '#FACC15', '#F87171', '#FFFFFF'];

export const PhotoAnnotatorModal: React.FC<PhotoAnnotatorModalProps> = ({
  items,
  initialIndex,
  editable = false,
  roomPresets = [],
  onClose,
  onSave,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const current = items[index] || items[0];

  const [tool, setTool] = useState<ToolMode>('view');
  const [color, setColor] = useState('#38BDF8');
  const [annotations, setAnnotations] = useState<PhotoAnnotation[]>(current?.annotations || []);
  const [selectedAnnId, setSelectedAnnId] = useState<string | null>(null);
  const [caption, setCaption] = useState(current?.caption || '');
  const [roomTag, setRoomTag] = useState(current?.roomTag || '');
  const [saving, setSaving] = useState(false);

  // Zoom & Pan state for inspection (especially client pinch-to-zoom)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null);
  const dragPanRef = useRef<{ startX: number; startY: number; panX: number; panY: number } | null>(null);

  // Arrow drawing state
  const [arrowStart, setArrowStart] = useState<{ x: number; y: number } | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!current) return;
    setAnnotations(current.annotations || []);
    setCaption(current.caption || '');
    setRoomTag(current.roomTag || '');
    setSelectedAnnId(null);
    setArrowStart(null);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, [current?.id]);

  if (!current) return null;

  const getNormalizedCoords = (clientX: number, clientY: number) => {
    const el = stageRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const rect = el.getBoundingClientRect();
    const x = Math.min(0.98, Math.max(0.02, (clientX - rect.left) / rect.width));
    const y = Math.min(0.98, Math.max(0.02, (clientY - rect.top) / rect.height));
    return { x, y };
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (editable && tool !== 'view') {
      const { x, y } = getNormalizedCoords(e.clientX, e.clientY);
      if (tool === 'pin') {
        const id = `ann_${Date.now()}`;
        const next: PhotoAnnotation = {
          id,
          type: 'pin',
          x,
          y,
          label: 'Узел / линия',
          color,
        };
        setAnnotations((prev) => [...prev, next]);
        setSelectedAnnId(id);
        setTool('view');
      } else if (tool === 'circle') {
        const id = `ann_${Date.now()}`;
        const next: PhotoAnnotation = {
          id,
          type: 'circle',
          x,
          y,
          r: 0.08,
          label: 'Зона',
          color,
        };
        setAnnotations((prev) => [...prev, next]);
        setSelectedAnnId(id);
        setTool('view');
      } else if (tool === 'arrow') {
        setArrowStart({ x, y });
      }
      return;
    }

    if (zoom > 1) {
      dragPanRef.current = {
        startX: e.clientX,
        startY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragPanRef.current && zoom > 1 && tool === 'view') {
      const dx = e.clientX - dragPanRef.current.startX;
      const dy = e.clientY - dragPanRef.current.startY;
      setPan({ x: dragPanRef.current.panX + dx, y: dragPanRef.current.panY + dy });
    }
  };

  const handleStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragPanRef.current = null;
    if (editable && tool === 'arrow' && arrowStart) {
      const end = getNormalizedCoords(e.clientX, e.clientY);
      const dist = Math.hypot(end.x - arrowStart.x, end.y - arrowStart.y);
      const x2 = dist < 0.03 ? Math.min(0.95, arrowStart.x + 0.12) : end.x;
      const y2 = dist < 0.03 ? Math.max(0.05, arrowStart.y - 0.1) : end.y;
      const id = `ann_${Date.now()}`;
      setAnnotations((prev) => [
        ...prev,
        {
          id,
          type: 'arrow',
          x: arrowStart.x,
          y: arrowStart.y,
          x2,
          y2,
          label: 'Направление',
          color,
        },
      ]);
      setSelectedAnnId(id);
      setArrowStart(null);
      setTool('view');
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartRef.current = { dist: Math.hypot(dx, dy), zoom };
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchStartRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const nextZoom = Math.min(4, Math.max(1, pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)));
      setZoom(nextZoom);
      if (nextZoom <= 1.05) setPan({ x: 0, y: 0 });
    }
  };

  const selectedAnn = annotations.find((a) => a.id === selectedAnnId) || null;

  const updateSelectedLabel = (label: string) => {
    if (!selectedAnnId) return;
    setAnnotations((prev) => prev.map((a) => (a.id === selectedAnnId ? { ...a, label } : a)));
  };

  const removeSelected = () => {
    if (!selectedAnnId) return;
    setAnnotations((prev) => prev.filter((a) => a.id !== selectedAnnId));
    setSelectedAnnId(null);
  };

  const handleSave = async () => {
    if (!onSave) return;
    setSaving(true);
    try {
      await onSave(current.id, { roomTag, caption, annotations });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#040814]/95 text-white backdrop-blur-md">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-xs text-blue-300 tabular-nums shrink-0">
            {index + 1} / {items.length}
          </span>
          <span className="text-sm font-semibold truncate">
            {roomTag || current.roomTag || 'Фото работ'}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Уменьшить"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            }}
            className="min-h-[44px] px-2.5 flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 font-mono text-xs tabular-nums"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(4, Number((z + 0.5).toFixed(1))))}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors"
            aria-label="Увеличить"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 hover:bg-white/20 transition-colors ml-1"
            aria-label="Закрыть просмотр"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Main Photo Viewport */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-hidden p-3 sm:p-6 select-none"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
      >
        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}
            className="hidden sm:flex absolute left-4 z-20 min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-slate-900/80 border border-white/15 hover:bg-slate-800 transition-colors"
            aria-label="Предыдущее фото"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        <div
          ref={stageRef}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handleStagePointerMove}
          onPointerUp={handleStagePointerUp}
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transition: dragPanRef.current ? 'none' : 'transform 150ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
          className={`relative max-h-full max-w-full inline-block rounded-2xl overflow-hidden shadow-2xl ${
            editable && tool !== 'view' ? 'cursor-crosshair' : zoom > 1 ? 'cursor-grab' : 'cursor-default'
          }`}
        >
          <img
            src={current.url}
            alt={caption || current.roomTag || 'Фото объекта'}
            referrerPolicy="no-referrer"
            draggable={false}
            className="block max-h-[60vh] sm:max-h-[66vh] min-w-[260px] max-w-[92vw] w-auto object-contain select-none"
          />

          {/* Vector Overlay for Pins, Circles, Arrows */}
          <svg
            viewBox="0 0 1000 1000"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full pointer-events-none"
          >
            <defs>
              {PALETTE.map((hex) => (
                <marker
                  key={hex}
                  id={`arrow-${hex.slice(1)}`}
                  markerWidth="8"
                  markerHeight="8"
                  refX="6"
                  refY="4"
                  orient="auto"
                >
                  <path d="M0,0 L8,4 L0,8 Z" fill={hex} />
                </marker>
              ))}
            </defs>

            {annotations.map((ann) => {
              const cx = ann.x * 1000;
              const cy = ann.y * 1000;
              const isSelected = ann.id === selectedAnnId;

              if (ann.type === 'circle') {
                const rad = (ann.r || 0.08) * 1000;
                return (
                  <g key={ann.id}>
                    <circle
                      cx={cx}
                      cy={cy}
                      r={rad}
                      fill={ann.color}
                      fillOpacity={0.14}
                      stroke={ann.color}
                      strokeWidth={isSelected ? 10 : 7}
                    />
                  </g>
                );
              }

              if (ann.type === 'arrow') {
                const x2 = (ann.x2 ?? Math.min(0.95, ann.x + 0.12)) * 1000;
                const y2 = (ann.y2 ?? Math.max(0.05, ann.y - 0.1)) * 1000;
                return (
                  <line
                    key={ann.id}
                    x1={cx}
                    y1={cy}
                    x2={x2}
                    y2={y2}
                    stroke={ann.color}
                    strokeWidth={isSelected ? 11 : 8}
                    strokeLinecap="round"
                    markerEnd={`url(#arrow-${ann.color.slice(1)})`}
                  />
                );
              }

              return null;
            })}
          </svg>

          {/* Interactive HTML Pins & Floating Labels */}
          {annotations.map((ann, idx) => (
            <button
              key={ann.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedAnnId(ann.id === selectedAnnId ? null : ann.id);
              }}
              style={{ left: `${ann.x * 100}%`, top: `${ann.y * 100}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-10 group"
            >
              <span
                style={{ backgroundColor: ann.color }}
                className={`flex h-7 w-7 items-center justify-center rounded-full text-[11px] font-bold text-slate-950 shadow-lg ring-2 ${
                  selectedAnnId === ann.id ? 'ring-white scale-110' : 'ring-slate-950/80'
                } transition-transform`}
              >
                {idx + 1}
              </span>
              {ann.label && (
                <span className="mt-1 block max-w-[170px] truncate rounded-lg bg-slate-950/90 px-2 py-1 text-[11px] font-medium text-white border border-white/15 shadow-md">
                  {ann.label}
                </span>
              )}
            </button>
          ))}
        </div>

        {items.length > 1 && (
          <button
            type="button"
            onClick={() => setIndex((i) => (i + 1) % items.length)}
            className="hidden sm:flex absolute right-4 z-20 min-h-[48px] min-w-[48px] items-center justify-center rounded-2xl bg-slate-900/80 border border-white/15 hover:bg-slate-800 transition-colors"
            aria-label="Следующее фото"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Bottom Controls: Editor or Client Caption */}
      <div className="border-t border-white/10 bg-[#080E1E] px-4 py-3 pb-safe">
        {editable ? (
          <div className="mx-auto max-w-4xl space-y-3">
            {/* Annotation Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setTool('view')}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    tool === 'view' ? 'bg-blue-600 text-white' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <MousePointer className="h-3.5 w-3.5" />
                  Выбор
                </button>
                <button
                  type="button"
                  onClick={() => setTool('pin')}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    tool === 'pin' ? 'bg-[#38BDF8] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <MapPin className="h-3.5 w-3.5" />
                  Точка
                </button>
                <button
                  type="button"
                  onClick={() => setTool('circle')}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    tool === 'circle' ? 'bg-[#38BDF8] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <Circle className="h-3.5 w-3.5" />
                  Кружок
                </button>
                <button
                  type="button"
                  onClick={() => setTool('arrow')}
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                    tool === 'arrow' ? 'bg-[#38BDF8] text-slate-950' : 'bg-white/10 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  <ArrowUpRight className="h-3.5 w-3.5" />
                  Стрелка
                </button>
              </div>

              <div className="flex items-center gap-2">
                {PALETTE.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setColor(c)}
                    style={{ backgroundColor: c }}
                    className={`h-7 w-7 rounded-full border-2 transition-transform ${
                      color === c ? 'border-white scale-110' : 'border-transparent opacity-70'
                    }`}
                    aria-label={`Цвет ${c}`}
                  />
                ))}
                {annotations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAnnotations([])}
                    className="min-h-[36px] px-2.5 rounded-lg bg-white/10 text-xs text-slate-300 hover:bg-white/20 flex items-center gap-1"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Очистить
                  </button>
                )}
              </div>
            </div>

            {tool !== 'view' && (
              <p className="text-xs text-sky-300">
                {tool === 'arrow'
                  ? 'Нажмите на фото в начальной точке и отпустите в конечной точке стрелки.'
                  : 'Коснитесь нужного места на фото, чтобы поставить маркер.'}
              </p>
            )}

            {selectedAnn && (
              <div className="flex items-center gap-2 rounded-xl bg-white/10 p-2">
                <input
                  type="text"
                  value={selectedAnn.label || ''}
                  onChange={(e) => updateSelectedLabel(e.target.value)}
                  placeholder="Подпись к метке (напр. Кабель на духовку 3×4)"
                  className="flex-1 bg-transparent px-2 py-1.5 text-sm text-white placeholder:text-slate-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={removeSelected}
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/30"
                  aria-label="Удалить метку"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Room Tag & Photo Caption */}
            <div className="flex flex-wrap gap-1.5">
              {roomPresets.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setRoomTag(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    roomTag === preset
                      ? 'bg-blue-600 text-white'
                      : 'bg-white/10 text-slate-300 hover:bg-white/15'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={roomTag}
                onChange={(e) => setRoomTag(e.target.value)}
                placeholder="Зона / комната"
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
              />
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Пояснение к фото (напр. Линия розеток, h=300 мм)"
                className="sm:col-span-2 rounded-xl border border-white/15 bg-white/5 px-3 py-2.5 text-sm text-white placeholder:text-slate-400 focus:border-blue-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl bg-white/10 text-sm font-medium text-slate-200 hover:bg-white/15"
              >
                Отмена
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="min-h-[44px] px-5 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-sm font-bold flex items-center gap-2 disabled:opacity-60 transition-colors"
              >
                <Save className="h-4 w-4" />
                {saving ? 'Сохраняем...' : 'Сохранить заметки'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mx-auto max-w-3xl flex items-center justify-between gap-4">
            <div className="min-w-0">
              {current.roomTag && (
                <div className="text-xs font-semibold text-blue-300">{current.roomTag}</div>
              )}
              <p className="text-sm text-slate-100 mt-0.5">
                {current.caption || 'Скрытые коммуникации зафиксированы перед чистовой отделкой.'}
              </p>
            </div>
            {items.length > 1 && (
              <div className="flex items-center gap-1.5 sm:hidden shrink-0">
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i - 1 + items.length) % items.length)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i + 1) % items.length)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
