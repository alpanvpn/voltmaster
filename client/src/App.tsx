import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { LandingPage } from './pages/LandingPage.tsx';
import { MasterWorkspacePage } from './pages/MasterWorkspacePage.tsx';
import { PublicPassportPage } from './pages/PublicPassportPage.tsx';
import { ToolsPage } from './pages/ToolsPage.tsx';

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Ошибка отображения страницы' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen vm-light-canvas text-[#0B1230] flex items-center justify-center p-6">
          <div className="max-w-md w-full vm-card p-6 text-center space-y-3">
            <h1 className="font-display text-xl font-bold text-[#0B1230]">Не удалось загрузить экран</h1>
            <p className="text-xs text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] w-full rounded-xl bg-[#1025A8] hover:bg-[#1632CC] text-white text-sm font-bold transition-colors"
            >
              Обновить страницу
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const [pathname, setPathname] = useState(() => window.location.pathname || '/');

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (nextPath: string) => {
    if (nextPath === pathname) return;
    window.history.pushState({}, '', nextPath);
    setPathname(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  let view: React.ReactNode;
  let routeKey = pathname;

  if (pathname.startsWith('/o/')) {
    const slug = pathname.slice(3).split('/')[0];
    routeKey = `passport:${slug}`;
    view = <PublicPassportPage slug={slug} onNavigate={navigate} />;
  } else if (pathname.startsWith('/app/objects/')) {
    const idNum = Number(pathname.slice('/app/objects/'.length).split('/')[0]);
    routeKey = `app-obj:${idNum}`;
    view = (
      <MasterWorkspacePage
        initialObjectId={Number.isInteger(idNum) && idNum > 0 ? idNum : null}
        onNavigate={navigate}
      />
    );
  } else if (pathname === '/app' || pathname.startsWith('/app/')) {
    routeKey = 'app';
    view = <MasterWorkspacePage initialObjectId={null} onNavigate={navigate} />;
  } else if (pathname === '/tools' || pathname.startsWith('/tools/')) {
    routeKey = 'tools';
    view = <ToolsPage onNavigate={navigate} />;
  } else if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    routeKey = 'admin';
    view = <AdminPage onNavigate={navigate} />;
  } else {
    routeKey = 'landing';
    view = <LandingPage onNavigate={navigate} />;
  }

  return (
    <AppErrorBoundary>
      <AnimatePresence mode="wait">
        <motion.div
          key={routeKey}
          initial={{ opacity: 0.9, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className="min-h-screen"
        >
          {view}
        </motion.div>
      </AnimatePresence>
      <OfflineIndicator />
    </AppErrorBoundary>
  );
}
