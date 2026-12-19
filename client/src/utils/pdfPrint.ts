import type { MaterialItem } from '../../../shared/types.ts';
import { SPECIALTIES, type Specialty } from '../../../shared/constants.ts';
import { formatDateRu, formatRub } from './api.ts';

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function printMaterialsInvoicePdf(params: {
  objectTitle: string;
  address: string;
  clientName: string;
  completedAt: string;
  workType: Specialty;
  masterName: string;
  masterPhone: string;
  materials: MaterialItem[];
}): void {
  const total = params.materials.reduce((s, m) => s + Number(m.totalPrice || 0), 0);
  const specLabel = SPECIALTIES[params.workType]?.label || 'Инженерные работы';

  const rowsHtml = params.materials
    .map(
      (item, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(item.name)}</td>
        <td style="text-align:right; font-variant-numeric: tabular-nums;">${item.quantity} ${escapeHtml(item.unit)}</td>
        <td style="text-align:right; font-variant-numeric: tabular-nums;">${formatRub(item.unitPrice)}</td>
        <td style="text-align:right; font-weight:600; font-variant-numeric: tabular-nums;">${formatRub(item.totalPrice)}</td>
      </tr>
    `
    )
    .join('');

  const html = `<!doctype html>
  <html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Накладная — ${escapeHtml(params.objectTitle)}</title>
    <style>
      @page { size: A4; margin: 16mm; }
      body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; font-size: 13px; line-height: 1.45; }
      .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0f172a; padding-bottom: 14px; margin-bottom: 18px; }
      .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.02em; }
      .sub { color: #475569; font-size: 12px; margin-top: 2px; }
      .meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 24px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 16px; margin-bottom: 18px; }
      .meta-label { font-size: 11px; color: #64748b; }
      .meta-val { font-size: 13px; font-weight: 600; color: #0f172a; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; }
      th { background: #0f172a; color: #fff; text-align: left; padding: 8px 10px; font-size: 12px; font-weight: 600; }
      td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; }
      .total-box { margin-top: 16px; display: flex; justify-content: flex-end; }
      .total-inner { background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 18px; text-align: right; }
      .total-amount { font-size: 20px; font-weight: 800; margin-top: 2px; }
      .sign-row { margin-top: 36px; display: flex; justify-content: space-between; gap: 32px; font-size: 12px; color: #334155; }
      .sign-line { border-top: 1px solid #94a3b8; padding-top: 6px; min-width: 220px; }
    </style>
  </head>
  <body>
    <div class="header">
      <div>
        <div class="brand">Накладная на материалы</div>
        <div class="sub">Цифровой паспорт объекта ВольтМастер · ${escapeHtml(specLabel)}</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:700;">Дата: ${escapeHtml(formatDateRu(params.completedAt))}</div>
        <div class="sub">Сформировано автоматически</div>
      </div>
    </div>

    <div class="meta-grid">
      <div>
        <div class="meta-label">Объект</div>
        <div class="meta-val">${escapeHtml(params.objectTitle)}</div>
      </div>
      <div>
        <div class="meta-label">Исполнитель (мастер)</div>
        <div class="meta-val">${escapeHtml(params.masterName)} · ${escapeHtml(params.masterPhone)}</div>
      </div>
      <div>
        <div class="meta-label">Адрес объекта</div>
        <div class="meta-val">${escapeHtml(params.address)}</div>
      </div>
      <div>
        <div class="meta-label">Заказчик</div>
        <div class="meta-val">${escapeHtml(params.clientName || 'Частный заказчик')}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="width:42px; text-align:center;">№</th>
          <th>Наименование материала / оборудования</th>
          <th style="width:95px; text-align:right;">Кол-во</th>
          <th style="width:110px; text-align:right;">Цена за ед.</th>
          <th style="width:120px; text-align:right;">Сумма</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml || '<tr><td colspan="5" style="text-align:center; color:#64748b;">Список материалов пуст</td></tr>'}
      </tbody>
    </table>

    <div class="total-box">
      <div class="total-inner">
        <div class="meta-label">Итого по накладной</div>
        <div class="total-amount">${formatRub(total)}</div>
      </div>
    </div>

    <div class="sign-row">
      <div class="sign-line">Мастер: ${escapeHtml(params.masterName)} (${escapeHtml(params.masterPhone)})</div>
      <div class="sign-line">Заказчик: ${escapeHtml(params.clientName || '____________________')}</div>
    </div>
  </body>
  </html>`;

  printHtmlInHiddenFrame(html);
}

export function printStickerPdf(dataUrl: string, title: string, format: '58x40' | '50x50' | 'a4'): void {
  const pageRule =
    format === '58x40'
      ? '@page { size: 58mm 40mm; margin: 0; } img { width: 58mm; height: 40mm; object-fit: contain; }'
      : format === '50x50'
        ? '@page { size: 50mm 50mm; margin: 0; } img { width: 50mm; height: 50mm; object-fit: contain; }'
        : '@page { size: A4; margin: 18mm; } img { width: 105mm; height: auto; border: 1px dashed #cbd5e1; border-radius: 12px; }';

  const html = `<!doctype html>
  <html lang="ru">
  <head>
    <meta charset="utf-8" />
    <title>Наклейка — ${escapeHtml(title)}</title>
    <style>
      ${pageRule}
      body { margin: 0; display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #fff; }
    </style>
  </head>
  <body>
    <img src="${dataUrl}" alt="QR-наклейка" />
  </body>
  </html>`;

  printHtmlInHiddenFrame(html);
}

function printHtmlInHiddenFrame(html: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }
  doc.open();
  doc.write(html);
  doc.close();

  setTimeout(() => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  }, 300);
}
