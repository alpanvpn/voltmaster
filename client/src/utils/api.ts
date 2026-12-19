export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  headers.set('X-Requested-With', 'VoltMaster');
  if (!(options.body instanceof FormData) && !headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    throw new ApiError(data?.error || `Ошибка запроса (${res.status})`, res.status);
  }
  return data as T;
}

export function formatRub(amount: number): string {
  return new Intl.NumberFormat('ru-RU', {
    style: 'currency',
    currency: 'RUB',
    maximumFractionDigits: 0,
  }).format(amount || 0);
}

export function formatDateRu(isoOrYmd: string | null | undefined): string {
  if (!isoOrYmd) return '—';
  const d = new Date(isoOrYmd);
  if (Number.isNaN(d.getTime())) return isoOrYmd;
  return d.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

export function formatMessengerHref(raw: string): { label: string; href: string; type: 'tg' | 'wa' | 'link' } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('@')) {
    return { label: `Telegram ${trimmed}`, href: `https://t.me/${trimmed.slice(1)}`, type: 'tg' };
  }
  if (trimmed.startsWith('https://t.me/') || trimmed.startsWith('https://wa.me/')) {
    return {
      label: trimmed.includes('t.me') ? 'Telegram' : 'WhatsApp',
      href: trimmed,
      type: trimmed.includes('t.me') ? 'tg' : 'wa',
    };
  }
  const digits = trimmed.replace(/\D/g, '');
  if (digits.length >= 10) {
    return { label: 'WhatsApp', href: `https://wa.me/${digits}`, type: 'wa' };
  }
  return { label: trimmed, href: `https://t.me/${trimmed}`, type: 'tg' };
}
