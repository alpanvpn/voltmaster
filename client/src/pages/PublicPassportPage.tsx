import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ExternalLink,
  FileDown,
  MapPin,
  MessageCircle,
  Phone,
  Receipt,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { SPECIALTIES } from '../../../shared/constants.ts';
import type { PublicPassportResponse } from '../../../shared/types.ts';
import { apiFetch, formatDateRu, formatMessengerHref, formatRub } from '../utils/api.ts';
import { printMaterialsInvoicePdf } from '../utils/pdfPrint.ts';
import { VoltLogo } from '../components/VoltLogo.tsx';
import { PhotoAnnotatorModal } from '../components/PhotoAnnotatorModal.tsx';
import { PanelBuilder } from '../components/PanelBuilder.tsx';

interface PublicPassportPageProps {
  slug: string;
  onNavigate: (path: string) => void;
}

export const PublicPassportPage: React.FC<PublicPassportPageProps> = ({ slug, onNavigate }) => {
  const [data, setData] = useState<PublicPassportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'works' | 'shield' | 'materials'>('works');
  const [roomFilter, setRoomFilter] = useState<string>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    apiFetch<PublicPassportResponse>(`/api/public/passports/${encodeURIComponent(slug)}`)
      .then((res) => setData(res))
      .catch((err) => setError(err instanceof Error ? err.message : 'Паспорт объекта не найден'))
      .finally(() => setLoading(false));
  }, [slug]);

  const photos = useMemo(() => (data?.media || []).filter((m) => m.kind === 'photo'), [data]);
  const videos = useMemo(() => (data?.media || []).filter((m) => m.kind === 'video'), [data]);

  const availableRooms = useMemo(
    () => Array.from(new Set(photos.map((p) => p.roomTag).filter(Boolean))),
    [photos]
  );

  const filteredPhotos = useMemo(() => {
    if (roomFilter === 'all') return photos;
    return photos.filter((p) => p.roomTag === roomFilter);
  }, [photos, roomFilter]);

  if (loading) {
    return (
      <div className="min-h-screen vm-light-canvas flex items-center justify-center p-6">
        <div className="h-9 w-9 rounded-full border-2 border-[#1025A8] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen vm-light-canvas text-[#0B1230] flex items-center justify-center p-6">
        <div className="max-w-md w-full vm-card rounded-3xl p-7 text-center space-y-4">
          <div className="flex justify-center">
            <VoltLogo lightText={false} showWordmark />
          </div>
          <h1 className="font-display text-xl font-bold">Паспорт объекта не найден</h1>
          <p className="text-sm text-slate-600">{error || 'Проверьте QR-код или ссылку.'}</p>
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="min-h-[44px] w-full rounded-xl bg-[#1025A8] text-white text-sm font-bold hover:bg-[#1632CC]"
          >
            На главную ВольтМастер
          </button>
        </div>
      </div>
    );
  }

  const workSpec = SPECIALTIES[data.object.workType] || SPECIALTIES.electrician;
  const masterSpec = SPECIALTIES[data.master.specialty] || SPECIALTIES.electrician;
  const messengerLink = formatMessengerHref(data.master.messengerContact);
  const telHref = `tel:${data.master.phone.replace(/[^\d+]/g, '')}`;
  const hasShield = Boolean(data.object.panelSchema && data.object.panelSchema.devices.length > 0);

  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230] flex flex-col">
      <header className="vm-cobalt-hero text-white overflow-hidden">
        <div className="pointer-events-none absolute inset-0 vm-cobalt-flutes opacity-60" />
        <div className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6 pt-4 pb-10 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="min-h-[38px] rounded-full bg-white/15 border border-white/25 px-3.5 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-white/25"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>На главную</span>
              </button>
              <span className="hidden sm:inline-flex">
                <VoltLogo size={26} lightText showWordmark />
              </span>
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-100">
              <ShieldCheck className="h-4 w-4" />
              <span>{workSpec.passportHeader}</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {data.object.title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-blue-100/90">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-blue-200 shrink-0" />
                {data.object.address}
              </span>
              <span>· Сдан: {formatDateRu(data.object.completedAt)}</span>
              {data.object.clientName && <span>· Заказчик: {data.object.clientName}</span>}
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl px-4 sm:px-6 -mt-5 pb-12 space-y-4 flex-1 relative z-10">
        {/* Master Contact Card */}
        <section className="vm-card rounded-3xl p-4 sm:p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <div className="text-xs text-slate-500">
                {masterSpec.masterRole} {data.master.city ? `· г. ${data.master.city}` : ''}
              </div>
              <div className="font-display text-lg font-bold text-[#0B1230]">{data.master.name}</div>
              <div className="font-mono text-xs text-[#1025A8] font-semibold">{data.master.phone}</div>
            </div>
            <div className="grid grid-cols-2 sm:flex items-center gap-2">
              <a
                href={telHref}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full bg-[#1025A8] hover:bg-[#1632CC] px-5 text-xs sm:text-sm font-bold text-white transition-colors"
              >
                <Phone className="h-4 w-4" />
                Позвонить
              </a>
              {messengerLink && (
                <a
                  href={messengerLink.href}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-5 text-xs sm:text-sm font-semibold text-[#0B1230] hover:bg-slate-100"
                >
                  <MessageCircle className="h-4 w-4 text-[#1025A8]" />
                  {messengerLink.type === 'wa' ? 'WhatsApp' : 'Telegram'}
                </a>
              )}
            </div>
          </div>
          {data.object.notes && (
            <p className="mt-3 pt-3 border-t border-slate-100 text-xs sm:text-sm text-slate-600 leading-relaxed">
              {data.object.notes}
            </p>
          )}
        </section>

        {/* Tabs */}
        <div className="flex items-center gap-1 rounded-2xl bg-white border border-slate-200 p-1 shadow-sm max-w-xl">
          <button
            type="button"
            onClick={() => setTab('works')}
            className={`flex-1 min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors ${
              tab === 'works' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Скрытые работы ({photos.length + videos.length})
          </button>
          {hasShield && (
            <button
              type="button"
              onClick={() => setTab('shield')}
              className={`flex-1 min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors ${
                tab === 'shield' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Схема щита
            </button>
          )}
          {data.object.showMaterials && (
            <button
              type="button"
              onClick={() => setTab('materials')}
              className={`flex-1 min-h-[42px] rounded-xl px-2 text-xs sm:text-sm font-bold transition-colors ${
                tab === 'materials' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Накладная ({data.materials.length})
            </button>
          )}
        </div>

        {/* Works Tab */}
        {tab === 'works' && (
          <section className="space-y-4">
            {availableRooms.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setRoomFilter('all')}
                  className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap ${
                    roomFilter === 'all'
                      ? 'bg-[#0B1B8E] text-white'
                      : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  Все зоны ({photos.length})
                </button>
                {availableRooms.map((room) => (
                  <button
                    key={room}
                    type="button"
                    onClick={() => setRoomFilter(room)}
                    className={`min-h-[38px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap ${
                      roomFilter === room
                        ? 'bg-[#0B1B8E] text-white'
                        : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {room}
                  </button>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {filteredPhotos.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="group text-left rounded-2xl vm-card overflow-hidden hover:border-blue-200 flex flex-col transition-all"
                >
                  <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <img
                      src={item.url}
                      alt={item.caption || item.roomTag}
                      className="h-full w-full object-cover"
                    />
                    {item.annotations.map((ann, aIdx) => (
                      <span
                        key={ann.id}
                        style={{ left: `${ann.x * 100}%`, top: `${ann.y * 100}%`, backgroundColor: ann.color }}
                        className="absolute -translate-x-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold text-slate-950 ring-2 ring-white"
                      >
                        {aIdx + 1}
                      </span>
                    ))}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent p-3 flex items-end justify-between">
                      <span className="text-xs font-semibold text-white">{item.roomTag || 'Зона'}</span>
                      {item.annotations.length > 0 && (
                        <span className="text-[11px] font-medium text-blue-100">{item.annotations.length} метки</span>
                      )}
                    </div>
                  </div>
                  <div className="p-3 text-xs text-slate-600 line-clamp-2">{item.caption}</div>
                </button>
              ))}
            </div>

            {videos.length > 0 && (
              <div className="space-y-2.5 pt-2">
                <h2 className="font-display text-base font-bold text-[#0B1230] flex items-center gap-2">
                  <Video className="h-4 w-4 text-[#1025A8]" /> Видеообзор
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {videos.map((v) => (
                    <div key={v.id} className="rounded-2xl vm-card p-3.5 space-y-2">
                      {v.url ? (
                        <video controls playsInline preload="metadata" src={v.url} className="w-full rounded-xl bg-black max-h-64" />
                      ) : (
                        <a
                          href={v.videoExternalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between rounded-xl bg-blue-50 border border-blue-100 p-3 text-xs font-semibold text-[#1025A8]"
                        >
                          <span>Открыть видеообзор</span>
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                      <div className="text-xs text-slate-600">{v.caption}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {/* Interactive Shield Tab */}
        {tab === 'shield' && data.object.panelSchema && (
          <PanelBuilder initialSchema={data.object.panelSchema} editable={false} />
        )}

        {/* Materials & Receipts Tab */}
        {tab === 'materials' && data.object.showMaterials && (
          <section className="space-y-4">
            <div className="vm-card rounded-3xl overflow-hidden">
              <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1230]">Накладная на материалы</h2>
                  <p className="text-xs text-slate-500">
                    Итого: <strong className="text-[#1025A8] tabular-nums">{formatRub(data.materialsTotal)}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    printMaterialsInvoicePdf({
                      objectTitle: data.object.title,
                      address: data.object.address,
                      clientName: data.object.clientName,
                      completedAt: data.object.completedAt,
                      workType: data.object.workType,
                      masterName: data.master.name,
                      masterPhone: data.master.phone,
                      materials: data.materials,
                    })
                  }
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-full bg-[#1025A8] px-5 text-xs font-bold text-white hover:bg-[#1632CC]"
                >
                  <FileDown className="h-4 w-4" />
                  Скачать PDF
                </button>
              </div>
              <div className="divide-y divide-slate-100">
                {data.materials.map((mat, idx) => (
                  <div key={mat.id} className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#0B1230]">
                        <span className="font-mono text-xs text-slate-400 mr-2">{idx + 1}.</span>
                        {mat.name}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {mat.quantity} {mat.unit} × {formatRub(mat.unitPrice)}
                      </div>
                    </div>
                    <div className="font-mono text-sm font-bold text-[#0B1230] tabular-nums shrink-0">
                      {formatRub(mat.totalPrice)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {data.receipts.length > 0 && (
              <div className="vm-card rounded-3xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#0B1230] flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-[#1025A8]" />
                    Чеки из магазинов ({data.receipts.length})
                  </h3>
                  <span className="font-mono text-sm font-bold text-[#1025A8] tabular-nums">
                    {formatRub(data.receiptsTotal)}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {data.receipts.map((rc) => (
                    <div key={rc.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {rc.imageUrl && (
                          <a href={rc.imageUrl} target="_blank" rel="noreferrer" className="shrink-0">
                            <img src={rc.imageUrl} alt={rc.storeName} className="h-14 w-11 rounded object-cover border border-slate-200" />
                          </a>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-xs text-[#0B1230] truncate">{rc.storeName}</div>
                          <div className="text-[11px] text-slate-500">{formatDateRu(rc.receiptDate)} {rc.receiptNumber}</div>
                          {rc.comment && <div className="text-[11px] text-slate-600 truncate">{rc.comment}</div>}
                        </div>
                      </div>
                      <div className="font-mono text-sm font-bold text-[#0B1230] tabular-nums shrink-0">
                        {formatRub(rc.amount)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white py-5 px-4 text-center text-xs text-slate-500">
        Паспорт создан в{' '}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="font-semibold text-[#1025A8] hover:underline inline-flex items-center gap-1"
        >
          <Camera className="h-3 w-3" /> ВольтМастер
        </button>
      </footer>

      {lightboxIndex !== null && (
        <PhotoAnnotatorModal
          items={filteredPhotos}
          initialIndex={lightboxIndex}
          editable={false}
          onClose={() => setLightboxIndex(null)}
        />
      )}
    </div>
  );
};
