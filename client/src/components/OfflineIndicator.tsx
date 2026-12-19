import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 right-4 sm:left-auto sm:right-6 sm:bottom-6 z-50 flex items-center gap-2.5 rounded-2xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 shadow-xl">
      <WifiOff className="h-4 w-4 shrink-0" />
      <span>Нет сети на объекте — доступны сохранённые страницы</span>
    </div>
  );
};
