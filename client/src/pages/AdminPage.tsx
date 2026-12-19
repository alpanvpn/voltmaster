import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Gift,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { SPECIALTIES, SPECIALTY_LIST, type Specialty } from '../../../shared/constants.ts';
import type { LeadItem, MasterProfile, PartnerOffer } from '../../../shared/types.ts';
import { apiFetch, formatDateRu } from '../utils/api.ts';
import { VoltLogo } from '../components/VoltLogo.tsx';

interface AdminPageProps {
  onNavigate: (path: string) => void;
}

interface AdminOverview {
  stats: {
    totalMasters: number;
    totalObjects: number;
    totalMedia: number;
    newLeads: number;
  };
  masters: MasterProfile[];
  leads: LeadItem[];
  offers: PartnerOffer[];
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate }) => {
  const [statusLoading, setStatusLoading] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [setupMode, setSetupMode] = useState<'env' | 'claimed' | 'unclaimed'>('env');
  const [adminKeyInput, setAdminKeyInput] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [tab, setTab] = useState<'masters' | 'leads' | 'offers'>('masters');
  const [masterSearch, setMasterSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('all');

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newSpec, setNewSpec] = useState<Specialty>('electrician');
  const [newMessenger, setNewMessenger] = useState('');
  const [newDays, setNewDays] = useState('30');
  const [newLimit, setNewLimit] = useState('2');
  const [createdBanner, setCreatedBanner] = useState<{ phone: string; code: string; name: string } | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);

  const [offerTitle, setOfferTitle] = useState('');
  const [offerDesc, setOfferDesc] = useState('');
  const [offerPromo, setOfferPromo] = useState('');
  const [offerDiscount, setOfferDiscount] = useState('');
  const [offerUrl, setOfferUrl] = useState('');
  const [offerSpec, setOfferSpec] = useState('all');

  const checkAdminStatus = async () => {
    setStatusLoading(true);
    try {
      const st = await apiFetch<{ authenticated: boolean; setupMode: 'env' | 'claimed' | 'unclaimed' }>(
        '/api/admin/status'
      );
      setAuthenticated(st.authenticated);
      setSetupMode(st.setupMode);
      if (st.authenticated) {
        await loadOverview();
      }
    } finally {
      setStatusLoading(false);
    }
  };

  const loadOverview = async () => {
    const res = await apiFetch<AdminOverview>('/api/admin/overview');
    setOverview(res);
  };

  useEffect(() => {
    checkAdminStatus();
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const endpoint = setupMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
      await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ key: adminKeyInput }),
      });
      setAdminKeyInput('');
      setAuthenticated(true);
      await loadOverview();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Ошибка входа');
    }
  };

  const handleLogout = async () => {
    await apiFetch('/api/admin/logout', { method: 'POST' });
    setAuthenticated(false);
    setOverview(null);
  };

  const handleCreateMaster = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    setCreatedBanner(null);
    try {
      const res = await apiFetch<{ master: MasterProfile; generatedAccessCode: string }>('/api/admin/masters', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          phone: newPhone,
          city: newCity,
          specialty: newSpec,
          messengerContact: newMessenger,
          subscriptionDays: Number(newDays) || 0,
          freeObjectsLimit: Number(newLimit) || 2,
          featureOffersEnabled: false,
        }),
      });
      setCreatedBanner({
        name: res.master.name,
        phone: res.master.phone,
        code: res.generatedAccessCode,
      });
      setNewName('');
      setNewPhone('');
      setNewCity('');
      setNewMessenger('');
      await loadOverview();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Не удалось создать мастера');
    }
  };

  const handleSubAction = async (
    masterId: number,
    action: 'add_30d' | 'add_90d' | 'add_365d' | 'block' | 'unblock' | 'toggle_offers'
  ) => {
    await apiFetch(`/api/admin/masters/${masterId}/subscription`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await loadOverview();
  };

  const handleResetCode = async (m: MasterProfile) => {
    const res = await apiFetch<{ generatedAccessCode: string }>(`/api/admin/masters/${m.id}/reset-code`, {
      method: 'POST',
    });
    setCreatedBanner({
      name: m.name,
      phone: m.phone,
      code: res.generatedAccessCode,
    });
  };

  const handleLeadStatus = async (leadId: number, status: LeadItem['status']) => {
    await apiFetch(`/api/admin/leads/${leadId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadOverview();
  };

  const handlePrefillMasterFromLead = (lead: LeadItem) => {
    setNewName(lead.name);
    setNewPhone(lead.phone);
    setNewCity(lead.city);
    setNewSpec(lead.specialty);
    setNewMessenger(lead.messenger);
    setTab('masters');
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/admin/offers', {
      method: 'POST',
      body: JSON.stringify({
        title: offerTitle,
        description: offerDesc,
        promoCode: offerPromo,
        discountLabel: offerDiscount,
        partnerUrl: offerUrl,
        specialtyFilter: offerSpec,
        cityFilter: '',
        isActive: true,
      }),
    });
    setOfferTitle('');
    setOfferDesc('');
    setOfferPromo('');
    setOfferDiscount('');
    setOfferUrl('');
    await loadOverview();
  };

  const filteredMasters = useMemo(() => {
    if (!overview) return [];
    const q = masterSearch.trim().toLowerCase();
    return overview.masters.filter((m) => {
      if (specFilter !== 'all' && m.specialty !== specFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.phone.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q)
      );
    });
  }, [overview, masterSearch, specFilter]);

  if (statusLoading) {
    return (
      <div className="min-h-screen vm-light-canvas flex items-center justify-center">
        <div className="h-8 w-8 rounded-full border-2 border-[#1025A8] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="min-h-screen vm-cobalt-hero text-white flex flex-col justify-between p-6 overflow-hidden">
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
            <VoltLogo lightText showWordmark />
          </div>
        </header>

        <main className="relative z-10 mx-auto w-full max-w-md my-auto">
          <form onSubmit={handleAuthSubmit} className="rounded-3xl bg-white text-[#0B1230] p-7 space-y-5 shadow-2xl shadow-blue-950/35">
            <div className="flex items-center gap-3">
              <div className="h-11 w-11 rounded-2xl bg-[#EEF2FF] flex items-center justify-center text-[#1025A8]">
                <Shield className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-bold">
                  {setupMode === 'unclaimed' ? 'Первичная настройка админ-ключа' : 'Супер-Админка ВольтМастер'}
                </h1>
                <p className="text-xs text-slate-500">
                  {setupMode === 'unclaimed'
                    ? 'Переменная ADMIN_MASTER_KEY не задана. Задайте мастер-ключ сейчас.'
                    : 'Введите секретный мастер-ключ администратора'}
                </p>
              </div>
            </div>

            <input
              required
              type="password"
              value={adminKeyInput}
              onChange={(e) => setAdminKeyInput(e.target.value)}
              placeholder="Мастер-ключ (минимум 6 символов)"
              className="vm-input-light w-full min-h-[48px] rounded-xl px-4 text-sm"
            />

            {authError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {authError}
              </div>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white font-bold text-sm transition-colors"
            >
              {setupMode === 'unclaimed' ? 'Сохранить ключ и войти' : 'Войти в панель'}
            </button>
          </form>
        </main>
        <div />
      </div>
    );
  }

  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230] pb-16">
      <header className="sticky top-0 z-30 vm-light-bar border-b">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 px-3 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">На главную</span>
            </button>
            <VoltLogo lightText={false} showWordmark />
            <span className="text-xs text-slate-500 hidden md:inline">Панель администратора</span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="min-h-[38px] rounded-xl bg-slate-100 hover:bg-slate-200 px-3.5 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5"
          >
            <LogOut className="h-4 w-4" />
            Выйти
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-6 space-y-6">
        {/* Global KPI Row */}
        {overview && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Мастеров', val: overview.stats.totalMasters },
              { label: 'Объектов / QR', val: overview.stats.totalObjects },
              { label: 'Медиафайлов', val: overview.stats.totalMedia },
              { label: 'Новых заявок', val: overview.stats.newLeads },
            ].map((k) => (
              <div key={k.label} className="vm-card rounded-2xl p-4">
                <div className="text-xs text-slate-500">{k.label}</div>
                <div className="font-display text-2xl font-bold text-[#0B1230] mt-1 tabular-nums">{k.val}</div>
              </div>
            ))}
          </div>
        )}

        {/* Access Code Banner */}
        {createdBanner && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-sm text-emerald-950">
              <div className="font-bold flex items-center gap-2">
                <Check className="h-4 w-4 text-emerald-600" />
                Доступ для {createdBanner.name} готов
              </div>
              <div className="font-mono text-xs mt-1">
                Телефон: <strong>{createdBanner.phone}</strong> · Кодовое слово:{' '}
                <strong className="text-emerald-900">{createdBanner.code}</strong>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard.writeText(
                  `Вход в ВольтМастер (${window.location.origin}/app)\nТелефон: ${createdBanner.phone}\nКодовое слово: ${createdBanner.code}`
                )
              }
              className="min-h-[40px] rounded-xl bg-emerald-700 text-white px-4 text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
            >
              <Copy className="h-3.5 w-3.5" />
              Скопировать для отправки
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="flex items-center gap-1 rounded-2xl bg-white border border-slate-200 p-1 shadow-sm max-w-lg">
          <button
            type="button"
            onClick={() => setTab('masters')}
            className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              tab === 'masters' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Мастера ({overview?.masters.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('leads')}
            className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              tab === 'leads' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Заявки ({overview?.leads.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('offers')}
            className={`flex-1 min-h-[42px] rounded-xl text-xs sm:text-sm font-bold transition-colors ${
              tab === 'offers' ? 'bg-[#1025A8] text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Офферы ({overview?.offers.length || 0})
          </button>
        </div>

        {/* Masters Tab */}
        {tab === 'masters' && overview && (
          <div className="space-y-6">
            <form onSubmit={handleCreateMaster} className="vm-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#0B1230]">
                <UserPlus className="h-5 w-5 text-[#1025A8]" />
                <span>Выдать доступ новому мастеру (автогенерация кодового слова)</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Имя мастера *"
                  className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                />
                <input
                  required
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Телефон *"
                  className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                />
                <input
                  type="text"
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Город"
                  className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                />
                <select
                  value={newSpec}
                  onChange={(e) => setNewSpec(e.target.value as Specialty)}
                  className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                >
                  {SPECIALTY_LIST.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newMessenger}
                  onChange={(e) => setNewMessenger(e.target.value)}
                  placeholder="TG / WhatsApp"
                  className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                />
                <div className="flex gap-2">
                  <input
                    type="number"
                    min="0"
                    value={newDays}
                    onChange={(e) => setNewDays(e.target.value)}
                    title="Дней подписки"
                    placeholder="Дней"
                    className="vm-input-light w-20 min-h-[44px] rounded-xl px-2.5 text-sm tabular-nums"
                  />
                  <button
                    type="submit"
                    className="flex-1 min-h-[44px] rounded-xl bg-[#1025A8] text-white text-xs font-bold hover:bg-[#1632CC] inline-flex items-center justify-center gap-1"
                  >
                    <Plus className="h-4 w-4" />
                    Создать
                  </button>
                </div>
              </div>
              {createError && <div className="text-xs text-rose-600">{createError}</div>}
            </form>

            {/* Filter Masters */}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={masterSearch}
                  onChange={(e) => setMasterSearch(e.target.value)}
                  placeholder="Поиск мастера по имени, телефону или городу..."
                  className="vm-input-light w-full min-h-[44px] rounded-xl pl-10 pr-4 text-sm"
                />
              </div>
              <select
                value={specFilter}
                onChange={(e) => setSpecFilter(e.target.value)}
                className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
              >
                <option value="all">Все специализации</option>
                {SPECIALTY_LIST.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Masters List */}
            <div className="space-y-3">
              {filteredMasters.map((m) => {
                const subActive = Boolean(m.subscriptionUntil && new Date(m.subscriptionUntil) > new Date());
                return (
                  <div
                    key={m.id}
                    className="vm-card rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{SPECIALTIES[m.specialty]?.label}</span>
                        {m.city && <span>· г. {m.city}</span>}
                        <span>· Объектов: <strong className="text-[#0B1230] tabular-nums">{m.objectsCount ?? 0}</strong></span>
                        <span>· Фото: <strong className="text-[#0B1230] tabular-nums">{m.photosCount ?? 0}</strong></span>
                      </div>
                      <div className="font-display text-lg font-bold text-[#0B1230]">
                        {m.name} <span className="font-mono text-sm font-normal text-[#1025A8]">· {m.phone}</span>
                      </div>
                      <div className="text-xs">
                        {m.isBlocked ? (
                          <span className="font-semibold text-rose-600">Заблокирован (QR клиентов работают)</span>
                        ) : subActive ? (
                          <span className="font-semibold text-emerald-700">
                            Подписка активна до {formatDateRu(m.subscriptionUntil)}
                          </span>
                        ) : (
                          <span className="font-semibold text-amber-700">
                            Подписка истекла · Бесплатный лимит: {m.freeObjectsLimit}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSubAction(m.id, 'add_30d')}
                        className="min-h-[38px] px-3 rounded-xl bg-blue-50 border border-blue-200 text-[#1025A8] text-xs font-semibold hover:bg-blue-100"
                      >
                        +1 мес
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSubAction(m.id, 'add_90d')}
                        className="min-h-[38px] px-3 rounded-xl bg-blue-50 border border-blue-200 text-[#1025A8] text-xs font-semibold hover:bg-blue-100"
                      >
                        +3 мес
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSubAction(m.id, 'add_365d')}
                        className="min-h-[38px] px-3 rounded-xl bg-blue-50 border border-blue-200 text-[#1025A8] text-xs font-semibold hover:bg-blue-100"
                      >
                        +1 год
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResetCode(m)}
                        className="min-h-[38px] px-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 text-xs font-semibold hover:bg-slate-100 inline-flex items-center gap-1"
                      >
                        <KeyRound className="h-3.5 w-3.5" />
                        Новый код
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSubAction(m.id, 'toggle_offers')}
                        className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold ${
                          m.featureOffersEnabled
                            ? 'border-blue-300 bg-blue-50 text-[#1025A8]'
                            : 'border-slate-200 text-slate-500'
                        }`}
                      >
                        Офферы: {m.featureOffersEnabled ? 'Вкл' : 'Выкл'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSubAction(m.id, m.isBlocked ? 'unblock' : 'block')}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold ${
                          m.isBlocked
                            ? 'bg-emerald-600 text-white'
                            : 'border border-rose-200 text-rose-600 hover:bg-rose-50'
                        }`}
                      >
                        {m.isBlocked ? 'Разблокировать' : 'Заблокировать'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Leads Tab */}
        {tab === 'leads' && overview && (
          <div className="space-y-3">
            {overview.leads.length === 0 ? (
              <div className="vm-card rounded-3xl p-8 text-center text-sm text-slate-500">
                Заявок с лендинга пока нет.
              </div>
            ) : (
              overview.leads.map((lead) => (
                <div
                  key={lead.id}
                  className="vm-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="text-xs text-slate-500">
                      {formatDateRu(lead.createdAt)} · {SPECIALTIES[lead.specialty]?.label} {lead.city ? `· г. ${lead.city}` : ''}
                    </div>
                    <div className="font-display text-base font-bold text-[#0B1230]">
                      {lead.name} <span className="font-mono text-sm font-normal text-[#1025A8]">· {lead.phone}</span>
                    </div>
                    {lead.messenger && <div className="text-xs text-[#1025A8]">Мессенджер: {lead.messenger}</div>}
                    {lead.comment && <p className="text-xs text-slate-600">{lead.comment}</p>}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={lead.status}
                      onChange={(e) => handleLeadStatus(lead.id, e.target.value as LeadItem['status'])}
                      className="vm-input-light min-h-[38px] rounded-xl px-3 text-xs font-semibold"
                    >
                      <option value="new">Новая</option>
                      <option value="contacted">Связались</option>
                      <option value="approved">Выдан доступ</option>
                      <option value="rejected">Отказ</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => handlePrefillMasterFromLead(lead)}
                      className="min-h-[38px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] px-3.5 text-xs font-bold text-white"
                    >
                      Создать мастера →
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Partner Offers Tab */}
        {tab === 'offers' && overview && (
          <div className="space-y-6">
            <form onSubmit={handleCreateOffer} className="vm-card rounded-3xl p-5 space-y-3">
              <div className="flex items-center gap-2 font-display text-base font-bold text-[#0B1230]">
                <Gift className="h-5 w-5 text-[#1025A8]" />
                <span>Офферы для мастеров (черновик / задел под партнёрку)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  required
                  type="text"
                  value={offerTitle}
                  onChange={(e) => setOfferTitle(e.target.value)}
                  placeholder="Заголовок (напр. Скидка 12% на кабель в ЭТМ)"
                  className="vm-input-light min-h-[44px] rounded-xl px-3.5 text-sm"
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={offerDiscount}
                    onChange={(e) => setOfferDiscount(e.target.value)}
                    placeholder="-12%"
                    className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                  />
                  <input
                    type="text"
                    value={offerPromo}
                    onChange={(e) => setOfferPromo(e.target.value)}
                    placeholder="Промокод"
                    className="vm-input-light min-h-[44px] rounded-xl px-3 text-sm"
                  />
                  <select
                    value={offerSpec}
                    onChange={(e) => setOfferSpec(e.target.value)}
                    className="vm-input-light min-h-[44px] rounded-xl px-2 text-xs"
                  >
                    <option value="all">Всем</option>
                    {SPECIALTY_LIST.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <input
                required
                type="text"
                value={offerDesc}
                onChange={(e) => setOfferDesc(e.target.value)}
                placeholder="Описание условий предложения"
                className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="url"
                  value={offerUrl}
                  onChange={(e) => setOfferUrl(e.target.value)}
                  placeholder="Ссылка партнёра (https://...)"
                  className="vm-input-light flex-1 min-h-[44px] rounded-xl px-3.5 text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] rounded-xl bg-[#1025A8] hover:bg-[#1632CC] px-5 text-xs font-bold text-white"
                >
                  Добавить оффер
                </button>
              </div>
            </form>

            <div className="space-y-3">
              {overview.offers.map((off) => (
                <div
                  key={off.id}
                  className="vm-card rounded-2xl p-4 flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-semibold text-sm text-[#0B1230]">
                      {off.title} {off.discountLabel ? `(${off.discountLabel})` : ''}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">{off.description}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        apiFetch(`/api/admin/offers/${off.id}`, { method: 'PATCH' }).then(loadOverview)
                      }
                      className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1 ${
                        off.isActive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {off.isActive ? 'Активен' : 'Скрыт'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        apiFetch(`/api/admin/offers/${off.id}`, { method: 'DELETE' }).then(loadOverview)
                      }
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
