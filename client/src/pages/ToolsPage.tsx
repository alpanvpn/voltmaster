import React from 'react';
import { ArrowLeft, Wrench } from 'lucide-react';
import { VoltLogo } from '../components/VoltLogo.tsx';
import { ElectricianTools } from '../components/ElectricianTools.tsx';

interface ToolsPageProps {
  onNavigate: (path: string) => void;
}

export const ToolsPage: React.FC<ToolsPageProps> = ({ onNavigate }) => {
  return (
    <div className="min-h-screen vm-light-canvas text-[#0B1230]">
      <header className="sticky top-0 z-30 vm-light-bar border-b">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 px-3 text-xs font-semibold text-slate-800 whitespace-nowrap shrink-0 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>На главную</span>
            </button>
            <VoltLogo size={28} lightText={false} showWordmark />
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/app')}
            className="min-h-[38px] rounded-full bg-[#1025A8] px-4 text-xs font-bold text-white hover:bg-[#1632CC] whitespace-nowrap shrink-0 transition-colors"
          >
            Войти
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-5">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1632CC]">
            <Wrench className="h-3.5 w-3.5" />
            <span>Бесплатно · Работает офлайн</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0B1230] tracking-tight">
            Инструменты электрика по ПУЭ-7
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl">
            Реальные полевые калькуляторы: подбор сечения и автомата, падение напряжения, заполнение гофры до 40%, шпаргалка таблиц ПУЭ и чек-лист приёмки объекта.
          </p>
        </div>

        <ElectricianTools />
      </main>
    </div>
  );
};
