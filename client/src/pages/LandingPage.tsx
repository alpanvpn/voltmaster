import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  Camera,
  CheckCircle2,
  Cpu,
  FileText,
  QrCode,
  Receipt,
  ShieldCheck,
  Smartphone,
  Wrench,
} from 'lucide-react';
import { SPECIALTY_LIST, type Specialty } from '../../../shared/constants.ts';
import { apiFetch } from '../utils/api.ts';
import { VoltLogo } from '../components/VoltLogo.tsx';
import { InteractiveVoltLogo } from '../components/InteractiveVoltLogo.tsx';
import { PWAInstallButton } from '../components/PWAInstallButton.tsx';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

interface ServiceFeature {
  id: string;
  index: string;
  shortTitle: string;
  shortDesc: string;
  title: string;
  description: string;
  points: string[];
  image: string;
  imageAlt: string;
  imageCaption: string;
  actionLabel: string;
  actionPath: string;
  icon: React.FC<{ className?: string }>;
}

const SERVICE_FEATURES: ServiceFeature[] = [
  {
    id: 'panel',
    index: '01.',
    shortTitle: 'Сборка щита и схема ГОСТ',
    shortDesc: 'Автоматы ABB, DEKraft, IEK, УЗДП, УЗИП и автопроверка схемы по ПУЭ.',
    title: 'Сборка электрощита и готовая схема ГОСТ',
    description:
      'Соберите комплектацию щита прямо в телефоне: выберите бренды автоматов, УЗО, реле напряжения, УЗДП и УЗИП. Приложение проверит соответствие номинала сечению кабеля и автоматически нарисует однолинейную схему для печати.',
    points: [
      'Конструктор на 12–72 модуля с маркировкой групп',
      'Автоматический аудит перегрузки линий по ПУЭ-7',
      'Выгрузка спецификации и схемы в PDF',
    ],
    image: '/assets/aistudio/Scanning_sticker_on_electric_meter_ff5fe046_b1c32df1.jpg',
    imageAlt: 'Смартфон сканирует QR-наклейку паспорта электрики на дверце уличного электрощита',
    imageCaption: 'Наведите камеру на наклейку щита — схема ГОСТ, фото трасс и контакты откроются сразу',
    actionLabel: 'Смотреть готовый щиток',
    actionPath: '/o/vm7k92qx',
    icon: Cpu,
  },
  {
    id: 'wiring',
    index: '02.',
    shortTitle: 'Фото скрытых трасс',
    shortDesc: 'Кабели и трубы с метками до штукатурки — клиент не пробьёт провод.',
    title: 'Фотоархив скрытых работ с точными привязками',
    description:
      'Сохраняйте фото трасс, распаечных коробок и коллекторов по комнатам до закрытия стен. Отмечайте важные точки и размеры прямо на снимке — через пять лет заказчик точно знает, где проходит каждый кабель.',
    points: [
      'Сортировка фото и видео по зонам и комнатам',
      'Цветные маркеры и подписи прямо поверх снимка',
      'Мгновенный доступ с телефона без переписки в чатах',
    ],
    image: '/src/assets/images/wiring_clean_modern_1797685866530.jpg',
    imageAlt: 'Ровные параллельные кабели в гофре на бетонной стене с лазерным уровнем до штукатурки',
    imageCaption: 'Каждая линия зафиксирована с размерами до отделки',
    actionLabel: 'Открыть пример объекта',
    actionPath: '/o/vm7k92qx',
    icon: Camera,
  },
  {
    id: 'qr',
    index: '03.',
    shortTitle: 'QR-паспорт на дверце',
    shortDesc: 'Наклейка с контактами мастера, чеками, схемой и гарантией.',
    title: 'Аккуратная QR-наклейка вместо бумажек в щитке',
    description:
      'Сформируйте постоянную ссылку на объект и распечатайте стильную наклейку под термопринтер 58×40, квадрат 50×50 или карточку А4. Заказчик наводит камеру — сразу видит ваши контакты, схему, чеки и гарантию.',
    points: [
      'Настройка цвета, формы точек и логотипа в центре QR',
      'Готовые макеты под печать в один клик',
      'Работает в РФ без VPN и обязательной регистрации клиента',
    ],
    image: '/src/assets/images/qr_door_clean_1797685866328.jpg',
    imageAlt: 'Смартфон сканирует алюминиевую синюю QR-табличку паспорта на чистой белой дверце электрощита',
    imageCaption: 'Доступ к паспорту объекта по одному наведению камеры',
    actionLabel: 'Посмотреть публичный паспорт',
    actionPath: '/o/vm7k92qx',
    icon: QrCode,
  },
  {
    id: 'tools',
    index: '04.',
    shortTitle: 'Калькуляторы ПУЭ-7',
    shortDesc: 'Сечение кабеля, автомат, падение напряжения и заполнение гофры.',
    title: 'Полевые калькуляторы электрика прямо на объекте',
    description:
      'Рассчитывайте сечение жилы и номинал автомата с учётом длины линии и падения напряжения, проверяйте наполнение гофры по норме 40% и отмечайте пункты приёмки объекта — всё работает без интернета.',
    points: [
      'Подбор кабеля и автомата по ПУЭ табл. 1.3.4 / 1.3.5',
      'Расчёт заполнения гофры Ø16–50 мм (норма ≤ 40%)',
      'Чек-лист замеров и сдачи с сохранением на телефоне',
    ],
    image: '/src/assets/images/feature_pue_tools_1797682205104.jpg',
    imageAlt: 'Инструменты электрика: токовые клещи, диэлектрическая отвёртка, стриппер и срез медного кабеля',
    imageCaption: 'Расчёты под рукой без справочников и таблиц в Excel',
    actionLabel: 'Открыть калькуляторы',
    actionPath: '/tools',
    icon: Calculator,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate }) => {
  const [activeFeatureId, setActiveFeatureId] = useState<string>(SERVICE_FEATURES[0].id);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [specialty, setSpecialty] = useState<Specialty>('electrician');
  const [messenger, setMessenger] = useState('');
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [leadError, setLeadError] = useState<string | null>(null);
  const [leadSuccess, setLeadSuccess] = useState<string | null>(null);

  const activeFeature =
    SERVICE_FEATURES.find((f) => f.id === activeFeatureId) || SERVICE_FEATURES[0];

  const scrollToAbout = () => {
    const el = document.getElementById('about');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLeadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLeadError(null);
    setLeadSuccess(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/public/leads', {
        method: 'POST',
        body: JSON.stringify({ name, phone, city, specialty, messenger, comment }),
      });
      setLeadSuccess(res.message);
      setName('');
      setPhone('');
      setCity('');
      setMessenger('');
      setComment('');
    } catch (err) {
      setLeadError(err instanceof Error ? err.message : 'Не удалось отправить заявку');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230] overflow-x-hidden">
      {/* CLEAN AIRY ARCHITECTURAL GRID HERO (Inspired by reference posters) */}
      <section className="vm-ref-hero text-[#0B1230] overflow-hidden">
        {/* Soft diagonal electric-blue ambient glow fields */}
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.72, scale: 0.94, x: -20 }}
          animate={{ opacity: [0.7, 0.96, 0.7], scale: [0.95, 1.07, 0.95], x: [-22, 24, -22] }}
          transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -top-28 -left-16 h-[380px] w-[480px] rounded-full blur-[84px]"
          style={{
            background:
              'radial-gradient(circle, rgba(31, 108, 255, 0.28) 0%, rgba(114, 178, 255, 0.14) 50%, transparent 78%)',
          }}
        />
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 0.78, scale: 0.96, x: 24 }}
          animate={{ opacity: [0.76, 1, 0.76], scale: [1.04, 0.94, 1.04], x: [24, -24, 24] }}
          transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute -bottom-24 -right-12 h-[440px] w-[580px] rounded-full blur-[90px]"
          style={{
            background:
              'radial-gradient(circle, rgba(37, 107, 255, 0.36) 0%, rgba(118, 178, 255, 0.2) 52%, transparent 80%)',
          }}
        />

        {/* Ultra-fine 64px architectural square grid */}
        <div className="pointer-events-none absolute inset-0 vm-ref-grid z-[1]" />

        {/* Stepped frosted translucent glass mosaic tiles (bottom-right staircase echo) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-0 z-[2] hidden sm:grid grid-cols-6 gap-0 opacity-90"
        >
          {[
            0, 0, 0, 0, 1, 1,
            0, 0, 0, 1, 1, 1,
            0, 0, 1, 1, 1, 1,
            0, 1, 1, 1, 1, 1,
            1, 1, 1, 1, 1, 1,
          ].map((visible, idx) =>
            visible ? (
              <motion.span
                key={idx}
                initial={{ opacity: 0, scale: 0.86 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.04 + (idx % 6) * 0.04, duration: 0.5, ease: 'easeOut' }}
                className="vm-mosaic-tile block h-[52px] w-[52px] md:h-[64px] md:w-[64px]"
              />
            ) : (
              <span key={idx} className="block h-[52px] w-[52px] md:h-[64px] md:w-[64px]" />
            )
          )}
        </div>

        {/* Subtle smaller frosted glass mosaic accent (bottom-left) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 z-[2] grid grid-cols-3 gap-0 opacity-70"
        >
          {[
            1, 0, 0,
            1, 1, 0,
            1, 1, 1,
          ].map((visible, idx) =>
            visible ? (
              <span
                key={idx}
                className="vm-mosaic-tile block h-[40px] w-[40px] sm:h-[52px] sm:w-[52px] md:h-[64px] md:w-[64px]"
              />
            ) : (
              <span key={idx} className="block h-[40px] w-[40px] sm:h-[52px] sm:w-[52px] md:h-[64px] md:w-[64px]" />
            )
          )}
        </div>

        {/* Clean 3-Zone Top Bar */}
        <header className="relative z-20 mx-auto flex max-w-6xl items-center justify-between gap-3 sm:gap-6 md:gap-8 px-4 sm:px-6 py-3 sm:py-4">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="whitespace-nowrap shrink-0"
          >
            <VoltLogo size={30} lightText={false} showWordmark />
          </a>

          <nav className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-semibold text-[#172554]/85">
            <a
              href="#about"
              className="hover:text-[#1025A8] transition-colors whitespace-nowrap shrink-0"
            >
              О сервисе
            </a>
            <button
              type="button"
              onClick={() => onNavigate('/tools')}
              className="hover:text-[#1025A8] transition-colors whitespace-nowrap shrink-0"
            >
              Калькуляторы ПУЭ
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/o/vm7k92qx')}
              className="hover:text-[#1025A8] transition-colors whitespace-nowrap shrink-0"
            >
              Пример паспорта
            </button>
            <a
              href="#lead-form"
              className="hover:text-[#1025A8] transition-colors whitespace-nowrap shrink-0"
            >
              Подключение
            </a>
          </nav>

          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={() => onNavigate('/app')}
            className="vm-btn-primary min-h-[38px] sm:min-h-[42px] rounded-full px-4 sm:px-6 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0"
          >
            Войти
          </motion.button>
        </header>

        {/* Hero Centerpiece: Animated Triple-Lightning Cleanly Above Wide Title */}
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 pt-1 sm:pt-2 pb-8 sm:pb-12 flex flex-col items-center text-center">
          {/* Transparent halftone LED triple-lightning emblem cleanly above headline */}
          <div className="relative z-20 mb-0.5 sm:mb-1 flex items-center justify-center">
            <InteractiveVoltLogo />
          </div>

          {/* Dimensional SF Pro Display gradient wordmark (no flat fill, no white shadows) */}
          <motion.h1
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: 'spring', stiffness: 150, damping: 20, delay: 0.08 }}
            className="relative z-10 font-bold tracking-[-0.04em] leading-[1.03] whitespace-nowrap vm-text-gradient-blue"
            style={{
              fontFamily: 'var(--font-hero)',
              fontSize: 'clamp(2.15rem, 6.4vw, 4.8rem)',
            }}
          >
            ВольтМастер
          </motion.h1>

          {/* Subtle dimensional subtitle directly underneath */}
          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22, delay: 0.16 }}
            className="relative z-10 mt-2 sm:mt-2.5 font-semibold tracking-[-0.015em] leading-tight vm-subtitle-gradient"
            style={{
              fontFamily: 'var(--font-narrow)',
              fontSize: 'clamp(1.16rem, 2.3vw, 1.65rem)',
            }}
          >
            Цифровой паспорт объекта и схема щита
          </motion.p>

          {/* Detailed description line beneath subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22, delay: 0.22 }}
            className="relative z-10 mt-2.5 sm:mt-3 max-w-[340px] sm:max-w-xl text-[13.5px] sm:text-[15.5px] font-normal sm:font-medium text-[#28457D] leading-relaxed"
          >
            Фото скрытых трасс, сборка щитка по ПУЭ, сметы и постоянный QR-код на дверцу. Работает прямо в телефоне — без VPN и лишних переписок.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 160, damping: 22, delay: 0.28 }}
            className="relative z-10 mt-6 sm:mt-7 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto max-w-[340px] sm:max-w-none"
          >
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={() => onNavigate('/app')}
              className="vm-btn-primary w-full sm:w-auto min-h-[48px] sm:min-h-[52px] inline-flex items-center justify-center gap-3 rounded-full pl-6 sm:pl-7 pr-3.5 sm:pr-4 py-2.5 text-sm sm:text-base font-bold whitespace-nowrap"
            >
              <span>Войти в кабинет</span>
              <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-white text-[#1025A8] shadow-sm">
                <ArrowRight className="h-4 w-4" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: 'spring', stiffness: 420, damping: 24 }}
              onClick={scrollToAbout}
              className="vm-btn-glass-light w-full sm:w-auto min-h-[48px] sm:min-h-[52px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold whitespace-nowrap"
            >
              <span>Узнать, что мы делаем</span>
              <ArrowDown className="h-4 w-4 text-[#1025A8]" />
            </motion.button>
          </motion.div>

          {/* 3-card preview composition — full intact cards lifted cleanly above bottom transition */}
          <div className="relative z-20 mt-8 sm:mt-11 w-full max-w-5xl grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 items-center">
            {/* Left crisp sculpted white summary card */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.16 }}
              className="hidden md:flex md:col-span-4 flex-col"
            >
              <div className="vm-card rounded-3xl p-5 text-left text-[#0B1230]">
                <div className="text-xs font-semibold text-slate-500">Объект · Казань</div>
                <div className="mt-1 font-display text-3xl font-bold text-[#1025A8] tabular-nums">
                  10 модулей
                </div>
                <div className="mt-0.5 text-xs text-slate-500">
                  Ввод, РКН, УЗО и группы линий проверены
                </div>
                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span className="inline-flex items-center gap-1.5">
                    <Receipt className="h-4 w-4 text-[#1632CC]" />
                    Накладная и чеки в PDF
                  </span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => onNavigate('/o/vm7k92qx')}
                    className="h-8 w-8 rounded-full bg-slate-100 hover:bg-[#1025A8] hover:text-white flex items-center justify-center transition-colors shadow-xs"
                    aria-label="Открыть пример паспорта"
                  >
                    <ArrowRight className="h-3.5 w-3.5" />
                  </motion.button>
                </div>
              </div>
            </motion.div>

            {/* Center intact showcase card with full rounded corners & unclipped panel photograph */}
            <motion.div
              initial={{ opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.1 }}
              className="md:col-span-4 mx-auto w-full max-w-[350px] vm-card rounded-[28px] p-4 sm:p-5 text-left text-[#0B1230]"
            >
              <div className="text-center text-xs font-semibold text-slate-500">
                Паспорт электрики
              </div>
              <div className="mt-1 text-center font-display text-xl font-bold text-[#0B1230] leading-tight">
                Щит на Ленина, 15
              </div>
              <div className="mt-2 flex items-center justify-center gap-2 text-xs text-slate-600">
                <span className="font-mono font-bold text-[#1025A8] tabular-nums">ПУЭ-7</span>
                <span aria-hidden="true">·</span>
                <span>Схема ГОСТ</span>
                <span aria-hidden="true">·</span>
                <span>Фото трасс</span>
              </div>
              <div className="mt-3.5 overflow-hidden rounded-2xl aspect-[4/3] bg-slate-100 shadow-inner">
                <img
                  src="/src/assets/images/panel_modern_clean_1797685867571.jpg"
                  alt="Симметричный современный электрощит с реле напряжения 231В и ровной разводкой"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center"
                />
              </div>
            </motion.div>

            {/* Right frosted sky-glass card */}
            <motion.div
              initial={{ opacity: 0, y: 22 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.22 }}
              className="hidden md:flex md:col-span-4 flex-col"
            >
              <div className="vm-sky-glass-card rounded-3xl p-5 text-left text-[#0B1230]">
                <div className="text-xs font-semibold text-[#1025A8]">Постоянная ссылка</div>
                <div className="mt-2 font-mono text-lg font-bold tracking-tight text-[#07133B]">
                  /o/vm7k92qx
                </div>
                <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">
                  Клиент сканирует QR-наклейку на дверце щита и сразу видит схему, фото скрытых линий и телефон мастера.
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0B1230]">Октай Асланбегов</span>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.92 }}
                    onClick={() => onNavigate('/o/vm7k92qx')}
                    className="vm-btn-primary h-9 w-9 rounded-full flex items-center justify-center"
                    aria-label="Открыть QR-паспорт"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </motion.button>
                </div>
              </div>
            </motion.div>

            {/* Compact mobile 2-column summary strip mirroring the side desktop cards */}
            <div className="grid grid-cols-2 gap-3 md:hidden max-w-[350px] mx-auto w-full">
              <button
                type="button"
                onClick={() => onNavigate('/o/vm7k92qx')}
                className="vm-card rounded-2xl p-3.5 text-left active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-medium text-slate-500">Схема щита</div>
                <div className="mt-0.5 font-display text-lg font-bold text-[#1025A8] tabular-nums">
                  10 модулей
                </div>
                <div className="mt-1 text-[11px] font-semibold text-slate-600">Чеки и PDF →</div>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/o/vm7k92qx')}
                className="vm-sky-glass-card rounded-2xl p-3.5 text-left active:scale-[0.98] transition-transform"
              >
                <div className="text-[11px] font-semibold text-[#1025A8]">QR-ссылка</div>
                <div className="mt-0.5 font-mono text-[13px] font-bold text-[#07133B] truncate">
                  /o/vm7k92qx
                </div>
                <div className="mt-1 text-[11px] font-semibold text-slate-600">Открыть →</div>
              </button>
            </div>
          </div>
        </div>

        {/* Gentle smooth transition curve cleanly below the cards */}
        <div className="relative z-10 w-full leading-none overflow-hidden -mt-px">
          <svg
            viewBox="0 0 1440 48"
            preserveAspectRatio="none"
            className="block w-full h-8 sm:h-12"
            aria-hidden="true"
          >
            <path d="M0 14C360 48 1080 48 1440 14V48H0V14Z" fill="#F3F5FA" />
          </svg>
        </div>
      </section>

      {/* COMPLETELY REDESIGNED #about SECTION: Editorial Showcase with Smooth Right-Side Photo Transition + Reference 4-Card Grid */}
      <section id="about" className="mx-auto max-w-6xl px-4 sm:px-6 pt-10 sm:pt-14 pb-12 sm:pb-16 space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-2.5">
          <div className="text-xs font-semibold text-[#1632CC]">
            Для чего нужен ВольтМастер
          </div>
          <h2
            className="font-display text-2xl sm:text-4xl font-bold text-[#0B1230] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Порядок на каждом объекте — без потерянных фото и записок
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Один аккуратный сервис заменяет разрозненные снимки в мессенджерах, бумажные схемы в щитке и таблицы в Excel. Выберите раздел ниже, чтобы посмотреть, как это работает.
          </p>
        </div>

        {/* Main Interactive Split Card with Smooth Right-Side Photo Transition */}
        <div className="vm-card rounded-[24px] sm:rounded-[28px] overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[380px] lg:min-h-[460px]">
          {/* Left Copy Column */}
          <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 relative z-10 bg-white">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeFeature.id}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                className="space-y-3.5 sm:space-y-4"
              >
                <div className="text-xs font-mono font-semibold text-[#1632CC] tabular-nums">
                  {activeFeature.index} Возможности сервиса
                </div>
                <h3
                  className="font-display text-xl sm:text-[1.75rem] font-bold text-[#0B1230] leading-snug tracking-tight"
                  style={{ textWrap: 'balance' }}
                >
                  {activeFeature.title}
                </h3>
                <p className="text-sm sm:text-[15px] text-slate-600 leading-relaxed">
                  {activeFeature.description}
                </p>

                <ul className="space-y-2.5 pt-1">
                  {activeFeature.points.map((pt) => (
                    <li
                      key={pt}
                      className="flex items-start gap-2.5 text-[13.5px] sm:text-sm text-slate-700 font-medium"
                    >
                      <CheckCircle2 className="h-4.5 w-4.5 text-[#1632CC] shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </motion.div>
            </AnimatePresence>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate(activeFeature.actionPath)}
                className="vm-btn-primary min-h-[46px] inline-flex items-center gap-2 rounded-full px-5 sm:px-6 text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <span>{activeFeature.actionLabel}</span>
                <ArrowRight className="h-4 w-4" />
              </motion.button>

              <span className="text-xs font-mono text-slate-400 tabular-nums">
                {activeFeature.index.replace('.', '')} / 0{SERVICE_FEATURES.length}
              </span>
            </div>
          </div>

          {/* Right Smooth-Transitioning Editorial Photograph */}
          <div className="lg:col-span-6 relative aspect-[4/3] sm:aspect-[16/10] lg:aspect-auto lg:min-h-[460px] bg-gradient-to-br from-slate-100 to-blue-50 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeFeature.id}
                initial={{ opacity: 0, x: 26, scale: 1.03 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -18, scale: 0.99 }}
                transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                className="absolute inset-0"
              >
                <img
                  src={activeFeature.image}
                  alt={activeFeature.imageAlt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover object-center lg:vm-photo-blend-left"
                />
                {/* Soft bottom scrim for crisp caption legibility */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#060D2E]/82 via-[#060D2E]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
                  <p className="text-xs sm:text-sm font-medium text-white leading-snug">
                    {activeFeature.imageCaption}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* 4-Column Feature Selector Grid (Signature Cobalt Active Card + Clean White Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {SERVICE_FEATURES.map((feat) => {
            const Icon = feat.icon;
            const isActive = feat.id === activeFeatureId;
            return (
              <button
                key={feat.id}
                type="button"
                onClick={() => setActiveFeatureId(feat.id)}
                className={`text-left rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between gap-3.5 sm:gap-4 min-h-[156px] sm:min-h-[184px] ${
                  isActive
                    ? 'vm-card-cobalt -translate-y-0.5'
                    : 'vm-card hover:border-blue-200 hover:-translate-y-0.5'
                }`}
              >
                <div className="space-y-3">
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
                      isActive
                        ? 'bg-white/18 text-white'
                        : 'bg-[#EEF2FF] text-[#1025A8]'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </span>

                  <div>
                    <h3
                      className={`font-display text-base font-bold leading-snug ${
                        isActive ? 'text-white' : 'text-[#0B1230]'
                      }`}
                    >
                      {feat.shortTitle}
                    </h3>
                    <p
                      className={`mt-1.5 text-xs leading-relaxed ${
                        isActive ? 'text-blue-100/90' : 'text-slate-600'
                      }`}
                    >
                      {feat.shortDesc}
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                    isActive ? 'text-white' : 'text-[#1025A8]'
                  }`}
                >
                  <span>{isActive ? 'Показано справа' : 'Посмотреть'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </button>
            );
          })}
        </div>

        {/* Clean Offline PUE Tools Callout */}
        <div className="rounded-[24px] sm:rounded-3xl bg-gradient-to-r from-[#0B1B8E] to-[#1D3FE0] p-5 sm:p-8 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-5 shadow-xl shadow-blue-950/15">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-200">
              <Wrench className="h-4 w-4 shrink-0" />
              <span>Открыто без регистрации · Работает офлайн на объекте</span>
            </div>
            <h3 className="font-display text-lg sm:text-2xl font-bold text-white">
              Полевые калькуляторы электрика по ПУЭ-7
            </h3>
            <p className="text-xs sm:text-sm text-blue-100/90 leading-relaxed">
              Расчёт сечения кабеля и автомата с падением напряжения, заполнение гофры (≤ 40%), таблица токов 1.3.4 и чек-лист приёмки объекта.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('/tools')}
              className="vm-btn-white min-h-[48px] inline-flex items-center justify-center gap-2 rounded-full px-6 text-sm font-bold whitespace-nowrap"
            >
              <span>Открыть калькуляторы</span>
              <ArrowRight className="h-4 w-4" />
            </motion.button>
            <PWAInstallButton variant="dark" />
          </div>
        </div>
      </section>

      {/* Lead Capture Form (Clean White Surface) */}
      <section id="lead-form" className="mx-auto max-w-6xl px-4 sm:px-6 pb-12 sm:pb-16">
        <div className="vm-card rounded-[24px] sm:rounded-[28px] p-5 sm:p-8 lg:p-9 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-7 items-start">
          <div className="lg:col-span-5 space-y-4">
            <h2
              className="font-display text-2xl sm:text-3xl font-bold text-[#0B1230] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Подключить кабинет мастера
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Первые 2 объекта бесплатно. Оставьте заявку — выдадим кодовое слово для входа без паролей и SMS.
            </p>

            <div className="rounded-2xl bg-[#F3F6FD] border border-blue-100 p-4 space-y-2.5">
              <div className="text-xs font-bold flex items-center gap-2 text-[#1025A8]">
                <Smartphone className="h-4 w-4" />
                <span>Демонстрационный кабинет</span>
              </div>
              <p className="text-xs text-slate-600">
                Мастер: <strong className="text-[#0B1230]">Октай Асланбегов</strong> ·{' '}
                <span className="font-mono text-[#1025A8] font-semibold">+7907777777</span>
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('/app')}
                  className="vm-btn-primary min-h-[44px] flex-1 rounded-xl font-semibold text-xs sm:text-sm whitespace-nowrap"
                >
                  Войти в кабинет
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/o/vm7k92qx')}
                  className="vm-btn-white min-h-[44px] px-4 rounded-xl font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <QrCode className="h-4 w-4 text-[#1025A8]" />
                  <span>Паспорт</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <Receipt className="h-3.5 w-3.5 text-[#1025A8]" /> Чеки
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <FileText className="h-3.5 w-3.5 text-[#1025A8]" /> Накладная PDF
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#1025A8]" /> РФ без VPN
              </span>
            </div>
          </div>

          <form onSubmit={handleLeadSubmit} className="lg:col-span-7 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Ваше имя *</label>
                <input
                  required
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Октай Асланбегов"
                  className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Телефон *</label>
                <input
                  required
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+7 907 777-77-77"
                  className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Специализация</label>
                <select
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value as Specialty)}
                  className="vm-input-light w-full min-h-[44px] rounded-xl px-3 text-sm"
                >
                  {SPECIALTY_LIST.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Город</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Казань, Москва..."
                  className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Telegram / WhatsApp</label>
                <input
                  type="text"
                  value={messenger}
                  onChange={(e) => setMessenger(e.target.value)}
                  placeholder="@username"
                  className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Комментарий</label>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Сколько объектов в месяц ведёте или нужна ли бригада"
                className="vm-input-light w-full min-h-[44px] rounded-xl px-3.5 text-sm"
              />
            </div>

            {leadError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs sm:text-sm text-rose-700">
                {leadError}
              </div>
            )}

            {leadSuccess && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs sm:text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>{leadSuccess}</span>
              </div>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={submitting}
              className="vm-btn-primary w-full min-h-[50px] rounded-xl text-sm font-bold disabled:opacity-60"
            >
              {submitting ? 'Отправляем...' : 'Отправить заявку на подключение'}
            </motion.button>
          </form>
        </div>
      </section>

      {/* Clean Light Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3.5 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-2">
            <VoltLogo size={24} lightText={false} showWordmark />
            <span>· Цифровой паспорт объекта</span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 font-semibold text-slate-600">
            <button type="button" onClick={() => onNavigate('/tools')} className="hover:text-[#1025A8] transition-colors">
              Калькуляторы ПУЭ
            </button>
            <button type="button" onClick={() => onNavigate('/o/vm7k92qx')} className="hover:text-[#1025A8] transition-colors">
              Пример паспорта
            </button>
            <button type="button" onClick={() => onNavigate('/app')} className="hover:text-[#1025A8] transition-colors">
              Войти
            </button>
            <button type="button" onClick={() => onNavigate('/admin')} className="hover:text-[#1025A8] transition-colors">
              Админ-панель
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
