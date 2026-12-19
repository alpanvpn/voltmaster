import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Cpu,
  Eye,
  EyeOff,
  FileDown,
  FolderKanban,
  Gift,
  Lock,
  LogOut,
  Plus,
  QrCode,
  Receipt,
  Search,
  Trash2,
  User,
  Video,
  Wrench,
} from 'lucide-react';
import {
  ADMIN_SUPPORT_HINT,
  MATERIAL_UNITS,
  SPECIALTIES,
  SPECIALTY_LIST,
  type Specialty,
} from '../../../shared/constants.ts';
import type {
  MasterProfile,
  ObjectDetailResponse,
  PanelSchema,
  PartnerOffer,
  PhotoAnnotation,
  ProjectObject,
  QrStyleConfig,
} from '../../../shared/types.ts';
import { apiFetch, formatDateRu, formatRub } from '../utils/api.ts';
import { compressImageFile } from '../utils/imageCompress.ts';
import { printMaterialsInvoicePdf } from '../utils/pdfPrint.ts';
import { VoltLogo } from '../components/VoltLogo.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';
import { PhotoAnnotatorModal } from '../components/PhotoAnnotatorModal.tsx';
import { QrStickerModal } from '../components/QrStickerModal.tsx';
import { PanelBuilder } from '../components/PanelBuilder.tsx';
import { ElectricianTools } from '../components/ElectricianTools.tsx';

interface MasterWorkspacePageProps {
  initialObjectId?: number | null;
  onNavigate: (path: string) => void;
}

export const MasterWorkspacePage: React.FC<MasterWorkspacePageProps> = ({
  initialObjectId = null,
  onNavigate,
}) => {
  const [authLoading, setAuthLoading] = useState(true);
  const [master, setMaster] = useState<(MasterProfile & { canCreateObject?: boolean }) | null>(null);
  const [offers, setOffers] = useState<PartnerOffer[]>([]);
  const [activeNav, setActiveNav] = useState<'objects' | 'tools' | 'profile'>('objects');
  const [selectedObjectId, setSelectedObjectId] = useState<number | null>(initialObjectId);

  const [loginPhone, setLoginPhone] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [objectsList, setObjectsList] = useState<ProjectObject[]>([]);
  const [searchQ, setSearchQ] = useState('');
  const [workFilter, setWorkFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [qrModalObject, setQrModalObject] = useState<ProjectObject | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newWorkType, setNewWorkType] = useState<Specialty>('electrician');
  const [newAddress, setNewAddress] = useState('');
  const [newClientName, setNewClientName] = useState('');
  const [newClientPhone, setNewClientPhone] = useState('');
  const [newCompletedAt, setNewCompletedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [profName, setProfName] = useState('');
  const [profCity, setProfCity] = useState('');
  const [profSpec, setProfSpec] = useState<Specialty>('electrician');
  const [profMessenger, setProfMessenger] = useState('');
  const [profSaved, setProfSaved] = useState(false);

  useEffect(() => {
    setSelectedObjectId(initialObjectId);
  }, [initialObjectId]);

  const loadMasterSession = async () => {
    setAuthLoading(true);
    try {
      const me = await apiFetch<{
        master: MasterProfile & { canCreateObject?: boolean };
        offers: PartnerOffer[];
      }>('/api/master/me');
      setMaster(me.master);
      setOffers(me.offers || []);
      setProfName(me.master.name);
      setProfCity(me.master.city);
      setProfSpec(me.master.specialty);
      setProfMessenger(me.master.messengerContact);
      setNewWorkType(me.master.specialty);
      await loadObjects();
    } catch {
      setMaster(null);
    } finally {
      setAuthLoading(false);
    }
  };

  const loadObjects = async (q = searchQ, wt = workFilter) => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (wt !== 'all') params.set('workType', wt);
    const res = await apiFetch<{ objects: ProjectObject[] }>(`/api/master/objects?${params.toString()}`);
    setObjectsList(res.objects);
  };

  useEffect(() => {
    loadMasterSession();
  }, []);

  useEffect(() => {
    if (!master) return;
    const timer = setTimeout(() => {
      loadObjects(searchQ, workFilter).catch(() => undefined);
    }, 150);
    return () => clearTimeout(timer);
  }, [searchQ, workFilter, master?.id]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await apiFetch('/api/master/login', {
        method: 'POST',
        body: JSON.stringify({ phone: loginPhone, accessCode: loginCode }),
      });
      await loadMasterSession();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Ошибка входа');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleDemoFillAndLogin = async () => {
    setLoginPhone('+7907777777');
    setLoginCode('volt2026');
    setLoginError(null);
    setLoggingIn(true);
    try {
      await apiFetch('/api/master/login', {
        method: 'POST',
        body: JSON.stringify({ phone: '+7907777777', accessCode: 'volt2026' }),
      });
      await loadMasterSession();
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Ошибка демо-входа');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/master/logout', { method: 'POST' });
    setMaster(null);
    setSelectedObjectId(null);
  };

  const handleCreateObject = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreating(true);
    try {
      const res = await apiFetch<{ object: ProjectObject }>('/api/master/objects', {
        method: 'POST',
        body: JSON.stringify({
          title: newTitle,
          workType: newWorkType,
          address: newAddress,
          clientName: newClientName,
          clientPhone: newClientPhone,
          completedAt: newCompletedAt,
          showMaterials: true,
        }),
      });
      setShowCreateModal(false);
      setNewTitle('');
      setNewAddress('');
      setNewClientName('');
      setNewClientPhone('');
      await loadMasterSession();
      openObjectDetail(res.object.id);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Не удалось создать объект');
    } finally {
      setCreating(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfSaved(false);
    await apiFetch('/api/master/me', {
      method: 'PATCH',
      body: JSON.stringify({
        name: profName,
        city: profCity,
        specialty: profSpec,
        messengerContact: profMessenger,
      }),
    });
    await loadMasterSession();
    setProfSaved(true);
    setTimeout(() => setProfSaved(false), 2500);
  };

  const openObjectDetail = (id: number) => {
    setSelectedObjectId(id);
    onNavigate(`/app/objects/${id}`);
  };

  const closeObjectDetail = () => {
    setSelectedObjectId(null);
    onNavigate('/app');
    loadMasterSession().catch(() => undefined);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen vm-light-canvas flex items-center justify-center p-6">
        <div className="h-9 w-9 rounded-full border-2 border-[#1025A8] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!master) {
    return (
      <div className="min-h-screen vm-cobalt-hero text-white flex flex-col justify-between p-4 sm:p-6 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 vm-cobalt-flutes opacity-70" />
        <header className="relative z-10 mx-auto w-full max-w-5xl flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[40px] rounded-full bg-white/15 border border-white/25 px-3.5 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-white/25"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>На главную</span>
            </button>
            <span className="hidden sm:inline-flex">
              <VoltLogo lightText showWordmark />
            </span>
          </div>
          <PWAInstallButton variant="dark" />
        </header>

        <main className="relative z-10 mx-auto w-full max-w-md my-auto py-6">
          <div className="rounded-3xl bg-white text-[#0B1230] p-6 sm:p-7 space-y-5 shadow-2xl shadow-blue-950/35">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B1230]">Вход для мастера</h1>
              <p className="text-sm text-slate-500 mt-1">
                По номеру телефона и кодовому слову.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-3.5">
              <input
                required
                type="tel"
                value={loginPhone}
                onChange={(e) => setLoginPhone(e.target.value)}
                placeholder="Телефон: +7 907 777-77-77"
                className="vm-input-light w-full min-h-[46px] rounded-xl px-4 text-sm"
              />
              <input
                required
                type="password"
                value={loginCode}
                onChange={(e) => setLoginCode(e.target.value)}
                placeholder="Кодовое слово"
                className="vm-input-light w-full min-h-[46px] rounded-xl px-4 text-sm"
              />
              {loginError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                  {loginError}
                </div>
              )}
              <button
                type="submit"
                disabled={loggingIn}
                className="w-full min-h-[48px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white font-bold text-sm disabled:opacity-60 transition-colors"
              >
                {loggingIn ? 'Входим...' : 'Войти в кабинет'}
              </button>
            </form>

            <div className="border-t border-slate-100 pt-3.5">
              <button
                type="button"
                onClick={handleDemoFillAndLogin}
                disabled={loggingIn}
                className="w-full min-h-[44px] rounded-xl bg-[#F3F6FD] border border-blue-100 px-4 text-xs font-semibold text-[#1025A8] hover:bg-blue-100/70 transition-colors"
              >
                Быстрый демо-вход: Октай Асланбегов (+7907777777)
              </button>
            </div>
          </div>
        </main>

        <footer className="relative z-10 text-center text-xs text-blue-100/80">
          Нет кодового слова?{' '}
          <button type="button" onClick={() => onNavigate('/')} className="text-white font-semibold underline hover:text-blue-100">
            Оставить заявку
          </button>
        </footer>
      </div>
    );
  }

  if (selectedObjectId) {
    return (
      <ObjectDetailView
        objectId={selectedObjectId}
        master={master}
        onBack={closeObjectDetail}
      />
    );
  }

  const subActive = Boolean(master.subscriptionUntil && new Date(master.subscriptionUntil) > new Date());

  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230] pb-24 sm:pb-12">
      <header className="sticky top-0 z-30 vm-light-bar border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 px-2.5 text-xs font-semibold text-slate-800 inline-flex items-center gap-1"
              title="На главную"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Главная</span>
            </button>
            <VoltLogo size={28} lightText={false} showWordmark />
          </div>

          <div className="hidden sm:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveNav('objects')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
                activeNav === 'objects' ? 'bg-[#EEF2FF] text-[#1025A8]' : 'text-slate-600 hover:text-[#0B1230]'
              }`}
            >
              Мои объекты
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('tools')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors inline-flex items-center gap-1.5 ${
                activeNav === 'tools' ? 'bg-[#EEF2FF] text-[#1025A8]' : 'text-slate-600 hover:text-[#0B1230]'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>Инструменты</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveNav('profile')}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold transition-colors ${
                activeNav === 'profile' ? 'bg-[#EEF2FF] text-[#1025A8]' : 'text-slate-600 hover:text-[#0B1230]'
              }`}
            >
              Профиль
            </button>
          </div>

          <div className="flex items-center gap-2">
            <PWAInstallButton variant="light" />
            <button
              type="button"
              onClick={() => setShowCreateModal(true)}
              className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#1025A8] hover:bg-[#1632CC] px-4 text-xs font-bold text-white transition-colors"
            >
              <Plus className="h-4 w-4" />
              Новый объект
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-5 space-y-4">
        {!master.canWrite && master.writeLockReason && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>{master.writeLockReason}</div>
          </div>
        )}

        {activeNav === 'objects' ? (
          <>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h1 className="font-display text-2xl font-bold text-[#0B1230]">Мои объекты</h1>
                <p className="text-xs text-slate-500">
                  {master.name} · {SPECIALTIES[master.specialty]?.label} · {master.objectsCount ?? objectsList.length} об.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(true)}
                className="sm:hidden w-full min-h-[46px] rounded-2xl bg-[#1025A8] text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Plus className="h-5 w-5" />
                <span>Новый объект</span>
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Поиск по названию, адресу или клиенту..."
                  className="vm-input-light w-full min-h-[44px] rounded-xl pl-10 pr-4 text-sm"
                />
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
                <button
                  type="button"
                  onClick={() => setWorkFilter('all')}
                  className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                    workFilter === 'all' ? 'bg-[#0B1B8E] text-white' : 'bg-white border border-slate-200 text-slate-700'
                  }`}
                >
                  Все
                </button>
                {SPECIALTY_LIST.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => setWorkFilter(sp.id)}
                    className={`min-h-[40px] px-3.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                      workFilter === sp.id ? 'bg-[#0B1B8E] text-white' : 'bg-white border border-slate-200 text-slate-700'
                    }`}
                  >
                    {sp.label}
                  </button>
                ))}
              </div>
            </div>

            {objectsList.length === 0 ? (
              <div className="vm-card rounded-3xl p-8 text-center space-y-3">
                <FolderKanban className="h-9 w-9 text-slate-400 mx-auto" />
                <div className="font-display text-lg font-bold text-[#0B1230]">Объектов пока нет</div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-full bg-[#1025A8] px-5 text-sm font-bold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Создать объект
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {objectsList.map((obj) => (
                  <div
                    key={obj.id}
                    className="vm-card rounded-3xl p-4 sm:p-5 flex flex-col justify-between gap-3 hover:border-blue-200 transition-colors"
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => openObjectDetail(obj.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') openObjectDetail(obj.id);
                      }}
                      className="cursor-pointer space-y-1.5 text-left"
                    >
                      <div className="text-xs font-medium text-[#1025A8]">
                        {SPECIALTIES[obj.workType]?.label} · {formatDateRu(obj.completedAt)}
                      </div>
                      <h2 className="font-display text-lg font-bold text-[#0B1230] leading-snug">
                        {obj.title}
                      </h2>
                      <p className="text-xs text-slate-500 line-clamp-1">{obj.address}</p>
                    </div>

                    <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                      <div className="text-xs text-slate-600 tabular-nums">
                        <span>{obj.photosCount ?? 0} фото</span>
                        {obj.panelSchema && <span> · щит {obj.panelSchema.devices.length} апп.</span>}
                        <span> · </span>
                        <strong className="text-[#0B1230]">{formatRub(obj.materialsTotal ?? 0)}</strong>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQrModalObject(obj)}
                          className="min-h-[38px] px-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1230] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <QrCode className="h-3.5 w-3.5 text-[#1025A8]" />
                          QR
                        </button>
                        <button
                          type="button"
                          onClick={() => openObjectDetail(obj.id)}
                          className="min-h-[38px] px-3.5 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold"
                        >
                          Открыть
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {master.featureOffersEnabled && offers.length > 0 && (
              <section className="pt-2 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-600">
                  <Gift className="h-4 w-4 text-[#1025A8]" />
                  <span>Предложения от партнёров</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {offers.map((offer) => (
                    <div
                      key={offer.id}
                      className="rounded-2xl border border-blue-200 bg-[#EEF2FF] p-3.5 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-semibold text-xs text-[#0B1230]">{offer.title}</div>
                        <div className="text-[11px] text-slate-600 mt-0.5">{offer.description}</div>
                      </div>
                      {offer.promoCode && (
                        <span className="font-mono text-xs font-bold text-[#1025A8] shrink-0">{offer.promoCode}</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : activeNav === 'tools' ? (
          <div className="space-y-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-[#0B1230]">Инструменты электрика (ПУЭ-7)</h1>
              <p className="text-xs text-slate-500">
                Подбор кабеля и автомата, наполнение гофры, таблица токов и чек-лист приёмки объекта.
              </p>
            </div>
            <ElectricianTools />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-5 space-y-3">
              <div className="vm-card-cobalt rounded-3xl p-5 space-y-3">
                <div className="text-xs text-blue-200">Статус подписки</div>
                <div className="font-display text-xl font-bold">
                  {master.isBlocked
                    ? 'Доступ ограничен'
                    : subActive
                      ? `Активна до ${formatDateRu(master.subscriptionUntil)}`
                      : `Лимит: ${master.objectsCount ?? 0} / ${master.freeObjectsLimit}`}
                </div>
                <p className="text-xs text-blue-100/90">
                  Созданные QR-паспорта работают вечно. {ADMIN_SUPPORT_HINT}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700 hover:bg-rose-100 flex items-center justify-center gap-2"
              >
                <LogOut className="h-4 w-4" /> Выйти
              </button>
            </div>

            <form onSubmit={handleSaveProfile} className="lg:col-span-7 vm-card rounded-3xl p-5 space-y-3.5">
              <h2 className="font-display text-lg font-bold text-[#0B1230]">Профиль мастера</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  value={profName}
                  onChange={(e) => setProfName(e.target.value)}
                  placeholder="Имя"
                  className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
                />
                <input
                  type="text"
                  value={profCity}
                  onChange={(e) => setProfCity(e.target.value)}
                  placeholder="Город"
                  className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
                />
                <select
                  value={profSpec}
                  onChange={(e) => setProfSpec(e.target.value as Specialty)}
                  className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
                >
                  {SPECIALTY_LIST.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={profMessenger}
                  onChange={(e) => setProfMessenger(e.target.value)}
                  placeholder="Telegram / WhatsApp"
                  className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
                />
              </div>
              {profSaved && <div className="text-xs font-semibold text-emerald-700">Сохранено</div>}
              <button type="submit" className="min-h-[44px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] px-5 text-sm font-bold text-white">
                Сохранить
              </button>
            </form>
          </div>
        )}
      </main>

      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 vm-light-bar border-t pb-safe">
        <div className="grid grid-cols-4 h-16 items-center">
          <button
            type="button"
            onClick={() => setActiveNav('objects')}
            className={`flex flex-col items-center justify-center h-full ${
              activeNav === 'objects' ? 'text-[#1025A8]' : 'text-slate-400'
            }`}
          >
            <FolderKanban className="h-5 w-5" />
            <span className="text-[10px] font-semibold mt-0.5">Объекты</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('tools')}
            className={`flex flex-col items-center justify-center h-full ${
              activeNav === 'tools' ? 'text-[#1025A8]' : 'text-slate-400'
            }`}
          >
            <Wrench className="h-5 w-5" />
            <span className="text-[10px] font-semibold mt-0.5">ПУЭ</span>
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex flex-col items-center justify-center h-full"
          >
            <span className="flex h-9 w-11 items-center justify-center rounded-xl bg-[#1025A8]">
              <Plus className="h-5 w-5 text-white" />
            </span>
          </button>
          <button
            type="button"
            onClick={() => setActiveNav('profile')}
            className={`flex flex-col items-center justify-center h-full ${
              activeNav === 'profile' ? 'text-[#1025A8]' : 'text-slate-400'
            }`}
          >
            <User className="h-5 w-5" />
            <span className="text-[10px] font-semibold mt-0.5">Профиль</span>
          </button>
        </div>
      </nav>

      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#060D2E]/55 backdrop-blur-sm p-0 sm:p-4">
          <form
            onSubmit={handleCreateObject}
            className="w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-white text-[#0B1230] p-5 space-y-3.5 border border-slate-200 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#0B1230]">Новый объект</h2>
              <button type="button" onClick={() => setShowCreateModal(false)} className="text-sm text-slate-500 px-2 py-1 hover:text-[#0B1230]">
                Закрыть
              </button>
            </div>
            {master.canCreateObject === false && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
                {master.writeLockReason || ADMIN_SUPPORT_HINT}
              </div>
            )}
            <input
              required
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Название (напр. Двушка на Ленина 15) *"
              className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <select
                value={newWorkType}
                onChange={(e) => setNewWorkType(e.target.value as Specialty)}
                className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
              >
                {SPECIALTY_LIST.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
              <input
                required
                type="date"
                value={newCompletedAt}
                onChange={(e) => setNewCompletedAt(e.target.value)}
                className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
              />
            </div>
            <input
              required
              type="text"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              placeholder="Адрес *"
              className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={newClientName}
                onChange={(e) => setNewClientName(e.target.value)}
                placeholder="Имя клиента"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <input
                type="tel"
                value={newClientPhone}
                onChange={(e) => setNewClientPhone(e.target.value)}
                placeholder="Телефон клиента"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
            </div>
            {createError && <div className="text-xs text-rose-600">{createError}</div>}
            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white font-bold text-sm"
            >
              {creating ? 'Создаём...' : 'Создать паспорт объекта'}
            </button>
          </form>
        </div>
      )}

      {qrModalObject && (
        <QrStickerModal
          shortSlug={qrModalObject.shortSlug}
          objectTitle={qrModalObject.title}
          address={qrModalObject.address}
          completedAt={qrModalObject.completedAt}
          workType={qrModalObject.workType}
          masterName={master.name}
          masterPhone={master.phone}
          initialStyle={qrModalObject.qrStyle}
          onSaveStyle={async (qrStyle: QrStyleConfig) => {
            await apiFetch(`/api/master/objects/${qrModalObject.id}`, {
              method: 'PATCH',
              body: JSON.stringify({ qrStyle }),
            });
            await loadObjects();
          }}
          onClose={() => setQrModalObject(null)}
        />
      )}
    </div>
  );
};

/* ============================================================================
 * Object Detail View (Media + Panel Builder + Materials & Structured Receipts + Info)
 * ============================================================================ */

interface ObjectDetailViewProps {
  objectId: number;
  master: MasterProfile;
  onBack: () => void;
}

const ObjectDetailView: React.FC<ObjectDetailViewProps> = ({ objectId, master, onBack }) => {
  const [detail, setDetail] = useState<ObjectDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'media' | 'shield' | 'materials' | 'info'>('media');
  const [showQrModal, setShowQrModal] = useState(false);

  const [selectedRoomTag, setSelectedRoomTag] = useState('');
  const [customRoomTag, setCustomRoomTag] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoUrlInput, setVideoUrlInput] = useState('');
  const [annotatorIndex, setAnnotatorIndex] = useState<number | null>(null);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  // Materials state
  const [matName, setMatName] = useState('');
  const [matQty, setMatQty] = useState('1');
  const [matUnit, setMatUnit] = useState('шт');
  const [matPrice, setMatPrice] = useState('');
  const [addingMat, setAddingMat] = useState(false);

  // Structured Receipt state
  const [recStore, setRecStore] = useState('');
  const [recNumber, setRecNumber] = useState('');
  const [recDate, setRecDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [recAmount, setRecAmount] = useState('');
  const [recComment, setRecComment] = useState('');
  const [recFile, setRecFile] = useState<File | null>(null);
  const [addingRec, setAddingRec] = useState(false);

  const [infoForm, setInfoForm] = useState({
    title: '',
    workType: 'electrician' as Specialty,
    address: '',
    clientName: '',
    clientPhone: '',
    completedAt: '',
    notes: '',
  });
  const [infoSaved, setInfoSaved] = useState(false);

  const loadDetail = async () => {
    setLoading(true);
    try {
      const res = await apiFetch<ObjectDetailResponse>(`/api/master/objects/${objectId}`);
      setDetail(res);
      setInfoForm({
        title: res.object.title,
        workType: res.object.workType,
        address: res.object.address,
        clientName: res.object.clientName,
        clientPhone: res.object.clientPhone,
        completedAt: res.object.completedAt,
        notes: res.object.notes,
      });
      const presets = SPECIALTIES[res.object.workType]?.roomTags || [];
      if (!selectedRoomTag && presets.length > 0) {
        setSelectedRoomTag(presets[0]);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [objectId]);

  const photos = useMemo(() => (detail?.media || []).filter((m) => m.kind === 'photo'), [detail]);
  const videos = useMemo(() => (detail?.media || []).filter((m) => m.kind === 'video'), [detail]);

  const materialsTotal = useMemo(
    () => (detail?.materials || []).reduce((s, m) => s + Number(m.totalPrice || 0), 0),
    [detail]
  );
  const receiptsTotal = useMemo(
    () => (detail?.receipts || []).reduce((s, r) => s + Number(r.amount || 0), 0),
    [detail]
  );

  const effectiveRoomTag = customRoomTag.trim() || selectedRoomTag;

  const handleUploadImages = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploadStatus(`Сжимаем ${files.length} фото...`);
    setUploadingPhotos(true);
    try {
      const formData = new FormData();
      formData.append('kind', 'photo');
      formData.append('roomTag', effectiveRoomTag);
      for (const file of Array.from(files)) {
        const compressed = await compressImageFile(file, 1600, 0.8);
        formData.append('files', compressed);
      }
      await apiFetch(`/api/master/objects/${objectId}/media`, { method: 'POST', body: formData });
      setUploadStatus('Загружено');
      setTimeout(() => setUploadStatus(null), 2000);
      await loadDetail();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки');
      setUploadStatus(null);
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleUploadVideoFile = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploadStatus('Загружаем видео...');
    setUploadingPhotos(true);
    try {
      const formData = new FormData();
      formData.append('kind', 'video');
      formData.append('roomTag', effectiveRoomTag || 'Обзор');
      formData.append('files', files[0]);
      await apiFetch(`/api/master/objects/${objectId}/media`, { method: 'POST', body: formData });
      setUploadStatus(null);
      await loadDetail();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Ошибка загрузки видео');
      setUploadStatus(null);
    } finally {
      setUploadingPhotos(false);
    }
  };

  const handleAddVideoLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrlInput.trim()) return;
    await apiFetch(`/api/master/objects/${objectId}/video-link`, {
      method: 'POST',
      body: JSON.stringify({
        roomTag: effectiveRoomTag || 'Обзор',
        caption: 'Видеообзор скрытых работ',
        videoExternalUrl: videoUrlInput.trim(),
      }),
    });
    setVideoUrlInput('');
    await loadDetail();
  };

  const handleSavePanelSchema = async (panelSchema: PanelSchema) => {
    await apiFetch(`/api/master/objects/${objectId}`, {
      method: 'PATCH',
      body: JSON.stringify({ panelSchema }),
    });
    await loadDetail();
  };

  const handleImportPanelBom = async (
    items: Array<{ name: string; quantity: number; unit: string; unitPrice: number }>
  ) => {
    for (const item of items) {
      await apiFetch(`/api/master/objects/${objectId}/materials`, {
        method: 'POST',
        body: JSON.stringify(item),
      });
    }
    await loadDetail();
  };

  const handleAddMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingMat(true);
    try {
      await apiFetch(`/api/master/objects/${objectId}/materials`, {
        method: 'POST',
        body: JSON.stringify({
          name: matName,
          quantity: Number(matQty) || 1,
          unit: matUnit,
          unitPrice: Number(matPrice) || 0,
        }),
      });
      setMatName('');
      setMatQty('1');
      setMatPrice('');
      await loadDetail();
    } finally {
      setAddingMat(false);
    }
  };

  const handleAddReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingRec(true);
    try {
      const fd = new FormData();
      fd.append('storeName', recStore);
      fd.append('receiptNumber', recNumber);
      fd.append('receiptDate', recDate);
      fd.append('amount', String(Number(recAmount) || 0));
      fd.append('comment', recComment);
      if (recFile) {
        const compressed = await compressImageFile(recFile, 1600, 0.8);
        fd.append('file', compressed);
      }
      await apiFetch(`/api/master/objects/${objectId}/receipts`, { method: 'POST', body: fd });
      setRecStore('');
      setRecNumber('');
      setRecAmount('');
      setRecComment('');
      setRecFile(null);
      await loadDetail();
    } finally {
      setAddingRec(false);
    }
  };

  if (loading || !detail) {
    return (
      <div className="min-h-screen vm-light-canvas flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-[#1025A8] border-t-transparent animate-spin" />
      </div>
    );
  }

  const roomPresets = SPECIALTIES[detail.object.workType]?.roomTags || [];

  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230] pb-14">
      <header className="sticky top-0 z-30 vm-light-bar border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 px-3 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-800 shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Назад</span>
          </button>
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="font-display text-sm sm:text-base font-bold text-[#0B1230] truncate">{detail.object.title}</h1>
          </div>
          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="min-h-[38px] rounded-full bg-[#1025A8] hover:bg-[#1632CC] px-4 text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0"
          >
            <QrCode className="h-4 w-4" />
            <span>QR и наклейка</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 space-y-4">
        {!detail.canWrite && detail.writeLockReason && (
          <div className="rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div>{detail.writeLockReason}</div>
          </div>
        )}

        {/* 4 Object Tabs */}
        <div className="grid grid-cols-4 gap-1 rounded-2xl bg-white border border-slate-200 p-1 shadow-sm max-w-2xl">
          <button
            type="button"
            onClick={() => setTab('media')}
            className={`min-h-[42px] rounded-xl px-1.5 text-xs sm:text-sm font-bold transition-colors ${
              tab === 'media' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Фото ({photos.length + videos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('shield')}
            className={`min-h-[42px] rounded-xl px-1.5 text-xs sm:text-sm font-bold transition-colors inline-flex items-center justify-center gap-1 ${
              tab === 'shield' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Cpu className="h-3.5 w-3.5 hidden sm:inline" />
            Щит
          </button>
          <button
            type="button"
            onClick={() => setTab('materials')}
            className={`min-h-[42px] rounded-xl px-1.5 text-xs sm:text-sm font-bold transition-colors ${
              tab === 'materials' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Смета и чеки
          </button>
          <button
            type="button"
            onClick={() => setTab('info')}
            className={`min-h-[42px] rounded-xl px-1.5 text-xs sm:text-sm font-bold transition-colors ${
              tab === 'info' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Инфо
          </button>
        </div>

        {/* TAB 1: PHOTOS & VIDEOS */}
        {tab === 'media' && (
          <div className="space-y-4">
            <div className="vm-card rounded-3xl p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-wrap gap-1.5">
                {roomPresets.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => {
                      setSelectedRoomTag(tag);
                      setCustomRoomTag('');
                    }}
                    className={`min-h-[36px] px-3 rounded-full text-xs font-semibold ${
                      selectedRoomTag === tag && !customRoomTag
                        ? 'bg-[#0B1B8E] text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
                <input
                  type="text"
                  value={customRoomTag}
                  onChange={(e) => setCustomRoomTag(e.target.value)}
                  placeholder="+ Своя зона"
                  className="vm-input-light min-h-[36px] w-28 rounded-xl px-2.5 text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  ref={photoInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    handleUploadImages(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={!detail.canWrite || uploadingPhotos}
                  onClick={() => photoInputRef.current?.click()}
                  className="min-h-[48px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white px-4 text-xs sm:text-sm font-bold flex items-center justify-center gap-2"
                >
                  <Camera className="h-4 w-4" />
                  <span>Загрузить фото (сжатие авто)</span>
                </button>
                <input
                  ref={videoInputRef}
                  type="file"
                  accept="video/mp4,video/quicktime,video/webm"
                  className="hidden"
                  onChange={(e) => {
                    handleUploadVideoFile(e.target.files);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={!detail.canWrite || uploadingPhotos}
                  onClick={() => videoInputRef.current?.click()}
                  className="min-h-[48px] rounded-xl border border-slate-200 bg-slate-50 text-[#0B1230] px-4 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-100"
                >
                  <Video className="h-4 w-4 text-[#1025A8]" />
                  <span>Загрузить видео (до 50 МБ)</span>
                </button>
              </div>

              <form onSubmit={handleAddVideoLink} className="flex gap-2">
                <input
                  type="url"
                  value={videoUrlInput}
                  onChange={(e) => setVideoUrlInput(e.target.value)}
                  placeholder="Ссылка на видеообзор (VK Видео, RuTube...)"
                  className="vm-input-light flex-1 min-h-[40px] rounded-xl px-3 text-xs"
                />
                <button
                  type="submit"
                  disabled={!detail.canWrite || !videoUrlInput.trim()}
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 text-[#0B1230] px-3.5 text-xs font-semibold hover:bg-slate-100"
                >
                  Добавить
                </button>
              </form>

              {uploadStatus && <div className="text-xs font-semibold text-[#1025A8]">{uploadStatus}</div>}
              {uploadError && <div className="text-xs text-rose-600">{uploadError}</div>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {photos.map((item, idx) => (
                <div key={item.id} className="vm-card rounded-2xl overflow-hidden flex flex-col">
                  <button
                    type="button"
                    onClick={() => setAnnotatorIndex(idx)}
                    className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden text-left group"
                  >
                    <img src={item.url} alt={item.caption || item.roomTag} className="h-full w-full object-cover" />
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
                      <span className="text-xs font-semibold text-white">{item.roomTag || 'Без зоны'}</span>
                      <span className="text-[11px] font-semibold text-blue-100">Стрелки →</span>
                    </div>
                  </button>
                  <div className="p-3 flex items-center justify-between gap-2">
                    <div className="text-xs text-slate-600 line-clamp-2 flex-1">
                      {item.caption || 'Нажмите на фото для подписи или стрелки'}
                    </div>
                    <button
                      type="button"
                      onClick={() => apiFetch(`/api/master/media/${item.id}`, { method: 'DELETE' }).then(loadDetail)}
                      className="p-2 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {videos.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {videos.map((v) => (
                  <div key={v.id} className="vm-card rounded-2xl p-3.5 space-y-2">
                    {v.url ? (
                      <video controls playsInline preload="metadata" src={v.url} className="w-full rounded-xl max-h-60 bg-black" />
                    ) : (
                      <a href={v.videoExternalUrl} target="_blank" rel="noreferrer" className="text-xs font-semibold text-[#1025A8] break-all">
                        {v.videoExternalUrl}
                      </a>
                    )}
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>{v.roomTag} · {v.caption}</span>
                      <button
                        type="button"
                        onClick={() => apiFetch(`/api/master/media/${v.id}`, { method: 'DELETE' }).then(loadDetail)}
                        className="text-slate-400 hover:text-rose-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: INTERACTIVE DIN-RAIL SHIELD BUILDER */}
        {tab === 'shield' && (
          <PanelBuilder
            initialSchema={detail.object.panelSchema}
            editable={detail.canWrite}
            onSave={handleSavePanelSchema}
            onImportToMaterials={handleImportPanelBom}
          />
        )}

        {/* TAB 3: MATERIALS & STRUCTURED RECEIPTS */}
        {tab === 'materials' && (
          <div className="space-y-5">
            <div className="vm-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={async () => {
                  await apiFetch(`/api/master/objects/${objectId}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ showMaterials: !detail.object.showMaterials }),
                  });
                  await loadDetail();
                }}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-2 ${
                  detail.object.showMaterials
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                {detail.object.showMaterials ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                {detail.object.showMaterials ? 'Смета и чеки видны клиенту по QR' : 'Смета скрыта от клиента'}
              </button>

              <button
                type="button"
                onClick={() =>
                  printMaterialsInvoicePdf({
                    objectTitle: detail.object.title,
                    address: detail.object.address,
                    clientName: detail.object.clientName,
                    completedAt: detail.object.completedAt,
                    workType: detail.object.workType,
                    masterName: master.name,
                    masterPhone: master.phone,
                    materials: detail.materials,
                  })
                }
                className="min-h-[40px] rounded-full bg-[#1025A8] hover:bg-[#1632CC] px-4 text-xs font-bold text-white inline-flex items-center gap-2"
              >
                <FileDown className="h-4 w-4" />
                Накладная PDF
              </button>
            </div>

            <form onSubmit={handleAddMaterial} className="vm-card rounded-2xl p-4 space-y-2.5">
              <div className="text-xs font-bold text-slate-700">Добавить позицию в накладную</div>
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <div className="sm:col-span-5">
                  <input
                    required
                    list="master-material-suggestions"
                    type="text"
                    value={matName}
                    onChange={(e) => setMatName(e.target.value)}
                    placeholder="Наименование (с автоподсказкой)"
                    className="vm-input-light w-full min-h-[42px] rounded-xl px-3 text-sm"
                  />
                  <datalist id="master-material-suggestions">
                    {detail.materialSuggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
                <div className="grid grid-cols-2 sm:col-span-3 gap-2">
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={matQty}
                    onChange={(e) => setMatQty(e.target.value)}
                    className="vm-input-light min-h-[42px] rounded-xl px-2.5 text-sm tabular-nums"
                  />
                  <select
                    value={matUnit}
                    onChange={(e) => setMatUnit(e.target.value)}
                    className="vm-input-light min-h-[42px] rounded-xl px-2 text-sm"
                  >
                    {MATERIAL_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="0"
                  value={matPrice}
                  onChange={(e) => setMatPrice(e.target.value)}
                  placeholder="Цена ₽"
                  className="vm-input-light sm:col-span-2 min-h-[42px] rounded-xl px-3 text-sm tabular-nums"
                />
                <button
                  type="submit"
                  disabled={!detail.canWrite || addingMat}
                  className="sm:col-span-2 min-h-[42px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold"
                >
                  Добавить
                </button>
              </div>
            </form>

            <div className="vm-card rounded-2xl overflow-hidden divide-y divide-slate-100">
              {detail.materials.map((item, idx) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B1230]">
                      <span className="font-mono text-xs text-slate-400 mr-2">{idx + 1}.</span>
                      {item.name}
                    </div>
                    <div className="text-xs text-slate-500 tabular-nums">
                      {item.quantity} {item.unit} × {formatRub(item.unitPrice)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-mono text-sm font-bold text-[#0B1230] tabular-nums">{formatRub(item.totalPrice)}</span>
                    <button
                      type="button"
                      onClick={() => apiFetch(`/api/master/materials/${item.id}`, { method: 'DELETE' }).then(loadDetail)}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
              <div className="px-4 py-3.5 bg-[#F3F6FD] flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700">Итого по накладной</span>
                <span className="font-display text-lg font-bold text-[#1025A8] tabular-nums">
                  {formatRub(materialsTotal)}
                </span>
              </div>
            </div>

            <div className="vm-card rounded-2xl p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display text-base font-bold text-[#0B1230]">
                  <Receipt className="h-5 w-5 text-[#1025A8]" />
                  <span>Учёт чеков из магазинов ({detail.receipts.length})</span>
                </div>
                <div className="text-xs text-slate-600 tabular-nums">
                  По чекам: <strong className="text-[#0B1230]">{formatRub(receiptsTotal)}</strong>
                  {materialsTotal > 0 && (
                    <span className="ml-2 text-slate-500">
                      (разница со сметой: {formatRub(materialsTotal - receiptsTotal)})
                    </span>
                  )}
                </div>
              </div>

              <form onSubmit={handleAddReceipt} className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <input
                    required
                    type="text"
                    value={recStore}
                    onChange={(e) => setRecStore(e.target.value)}
                    placeholder="Магазин (ЭТМ, Лемана ПРО) *"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <input
                    type="text"
                    value={recNumber}
                    onChange={(e) => setRecNumber(e.target.value)}
                    placeholder="Номер чека"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <input
                    required
                    type="date"
                    value={recDate}
                    onChange={(e) => setRecDate(e.target.value)}
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <input
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    placeholder="Сумма чека ₽ *"
                    className="vm-input-light min-h-[40px] rounded-xl px-3 text-xs tabular-nums"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={recComment}
                    onChange={(e) => setRecComment(e.target.value)}
                    placeholder="Что куплено (напр. кабель, подрозетники)"
                    className="vm-input-light flex-1 min-h-[40px] rounded-xl px-3 text-xs"
                  />
                  <label className="min-h-[40px] px-3 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-[#0B1230] inline-flex items-center gap-1.5 cursor-pointer">
                    <Camera className="h-3.5 w-3.5 text-[#1025A8]" />
                    <span>{recFile ? recFile.name.slice(0, 14) : 'Фото чека'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setRecFile(e.target.files?.[0] || null)}
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={!detail.canWrite || addingRec}
                    className="min-h-[40px] px-4 rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-xs font-bold"
                  >
                    {addingRec ? 'Сохраняем...' : 'Сохранить чек'}
                  </button>
                </div>
              </form>

              {detail.receipts.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {detail.receipts.map((rc) => (
                    <div
                      key={rc.id}
                      className="rounded-xl bg-slate-50 border border-slate-200 p-3 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {rc.imageUrl ? (
                          <a href={rc.imageUrl} target="_blank" rel="noreferrer" className="shrink-0">
                            <img
                              src={rc.imageUrl}
                              alt={rc.storeName}
                              className="h-16 w-12 rounded-lg object-cover border border-slate-200"
                            />
                          </a>
                        ) : (
                          <div className="h-16 w-12 rounded-lg bg-slate-200 flex items-center justify-center shrink-0">
                            <Receipt className="h-5 w-5 text-slate-500" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[#0B1230] truncate">{rc.storeName}</div>
                          <div className="text-[11px] text-slate-500">
                            {formatDateRu(rc.receiptDate)} {rc.receiptNumber ? `· ${rc.receiptNumber}` : ''}
                          </div>
                          {rc.comment && <div className="text-xs text-slate-600 mt-0.5 line-clamp-1">{rc.comment}</div>}
                          <button
                            type="button"
                            onClick={() =>
                              apiFetch(`/api/master/receipts/${rc.id}/to-material`, { method: 'POST' }).then(
                                loadDetail
                              )
                            }
                            className="mt-1.5 text-[11px] font-semibold text-[#1025A8] hover:underline"
                          >
                            + Перенести сумму в накладную
                          </button>
                        </div>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <div className="font-mono text-sm font-bold text-[#0B1230] tabular-nums">
                          {formatRub(rc.amount)}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            apiFetch(`/api/master/receipts/${rc.id}`, { method: 'DELETE' }).then(loadDetail)
                          }
                          className="text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5 ml-auto" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: OBJECT INFO */}
        {tab === 'info' && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setInfoSaved(false);
              await apiFetch(`/api/master/objects/${objectId}`, {
                method: 'PATCH',
                body: JSON.stringify(infoForm),
              });
              await loadDetail();
              setInfoSaved(true);
              setTimeout(() => setInfoSaved(false), 2000);
            }}
            className="vm-card rounded-3xl p-5 space-y-3.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                required
                type="text"
                value={infoForm.title}
                onChange={(e) => setInfoForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Название объекта"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <select
                value={infoForm.workType}
                onChange={(e) => setInfoForm((f) => ({ ...f, workType: e.target.value as Specialty }))}
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              >
                {SPECIALTY_LIST.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
              <input
                required
                type="text"
                value={infoForm.address}
                onChange={(e) => setInfoForm((f) => ({ ...f, address: e.target.value }))}
                placeholder="Адрес"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <input
                required
                type="date"
                value={infoForm.completedAt}
                onChange={(e) => setInfoForm((f) => ({ ...f, completedAt: e.target.value }))}
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <input
                type="text"
                value={infoForm.clientName}
                onChange={(e) => setInfoForm((f) => ({ ...f, clientName: e.target.value }))}
                placeholder="Имя клиента"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <input
                type="tel"
                value={infoForm.clientPhone}
                onChange={(e) => setInfoForm((f) => ({ ...f, clientPhone: e.target.value }))}
                placeholder="Телефон клиента"
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              />
            </div>
            <textarea
              rows={3}
              value={infoForm.notes}
              onChange={(e) => setInfoForm((f) => ({ ...f, notes: e.target.value }))}
              placeholder="Примечание по объекту"
              className="vm-input-light w-full rounded-xl p-3.5 text-sm"
            />
            {infoSaved && <div className="text-xs font-semibold text-emerald-700 flex items-center gap-1"><Check className="h-4 w-4" /> Сохранено</div>}
            <div className="flex items-center justify-between">
              <button type="submit" className="min-h-[44px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] px-5 text-sm font-bold text-white">
                Сохранить
              </button>
              <button
                type="button"
                onClick={() => apiFetch(`/api/master/objects/${objectId}`, { method: 'DELETE' }).then(onBack)}
                className="min-h-[44px] rounded-xl border border-rose-200 px-4 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                Удалить объект
              </button>
            </div>
          </form>
        )}
      </main>

      {annotatorIndex !== null && (
        <PhotoAnnotatorModal
          items={photos}
          initialIndex={annotatorIndex}
          editable={detail.canWrite}
          roomPresets={roomPresets}
          onClose={() => setAnnotatorIndex(null)}
          onSave={async (mediaId, payload) => {
            await apiFetch(`/api/master/media/${mediaId}`, {
              method: 'PATCH',
              body: JSON.stringify(payload),
            });
            await loadDetail();
          }}
        />
      )}

      {showQrModal && (
        <QrStickerModal
          shortSlug={detail.object.shortSlug}
          objectTitle={detail.object.title}
          address={detail.object.address}
          completedAt={detail.object.completedAt}
          workType={detail.object.workType}
          masterName={master.name}
          masterPhone={master.phone}
          initialStyle={detail.object.qrStyle}
          onSaveStyle={async (qrStyle) => {
            await apiFetch(`/api/master/objects/${objectId}`, {
              method: 'PATCH',
              body: JSON.stringify({ qrStyle }),
            });
            await loadDetail();
          }}
          onClose={() => setShowQrModal(false)}
        />
      )}
    </div>
  );
};
