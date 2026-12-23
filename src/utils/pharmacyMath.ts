import { AlertSettings, InventoryItem, SaleRecord, SalesPeriod } from '../types/pharmacy';

export type ExpiryStatus = 'expired' | 'expiring_soon' | 'valid' | 'no_date';

export interface ExpiryEvaluation {
  status: ExpiryStatus;
  daysRemaining: number | null;
  label: string;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

export function formatMoney(value: number, currency = 'Bs.'): string {
  const formatted = value.toLocaleString('es-BO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
}

export function formatNumber(value: number, decimals = 2): string {
  return value.toLocaleString('es-BO', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDateES(isoDate: string): string {
  if (!isoDate) return '—';
  const clean = isoDate.split('T')[0];
  const parts = clean.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatDateTimeES(isoDateTime: string): string {
  if (!isoDateTime) return '—';
  const [datePart, timePart] = isoDateTime.split('T');
  const dateFormatted = formatDateES(datePart);
  if (!timePart) return dateFormatted;
  return `${dateFormatted} ${timePart.slice(0, 5)}`;
}

export function evaluateExpiry(
  fecVenc: string,
  referenceDate?: Date,
  thresholdDays = 90
): ExpiryEvaluation {
  if (!fecVenc || !fecVenc.trim()) {
    return {
      status: 'no_date',
      daysRemaining: null,
      label: 'Sin fecha',
    };
  }

  const target = new Date(`${fecVenc.split('T')[0]}T00:00:00`);
  if (Number.isNaN(target.getTime())) {
    return {
      status: 'no_date',
      daysRemaining: null,
      label: 'Fecha inválida',
    };
  }

  const base = referenceDate ? new Date(referenceDate) : new Date();
  base.setHours(0, 0, 0, 0);

  const diffMs = target.getTime() - base.getTime();
  const days = Math.round(diffMs / (1000 * 60 * 60 * 24));

  if (days <= 0) {
    return {
      status: 'expired',
      daysRemaining: days,
      label: days === 0 ? 'Vence hoy' : `Vencido hace ${Math.abs(days)} d`,
    };
  }

  if (days <= thresholdDays) {
    return {
      status: 'expiring_soon',
      daysRemaining: days,
      label: `Por vencer (${days} d)`,
    };
  }

  return {
    status: 'valid',
    daysRemaining: days,
    label: `Vigente (${days} d)`,
  };
}

export interface InventoryAlertSummary {
  outOfStock: InventoryItem[];
  lowStock: InventoryItem[];
  expired: Array<{ item: InventoryItem; expiry: ExpiryEvaluation }>;
  expiringSoon: Array<{ item: InventoryItem; expiry: ExpiryEvaluation }>;
  stockAlertsCount: number;
  expiryAlertsCount: number;
  totalCount: number;
}

export function computeInventoryAlerts(
  inventory: InventoryItem[],
  settings: AlertSettings
): InventoryAlertSummary {
  const outOfStock: InventoryItem[] = [];
  const lowStock: InventoryItem[] = [];
  const expired: Array<{ item: InventoryItem; expiry: ExpiryEvaluation }> = [];
  const expiringSoon: Array<{ item: InventoryItem; expiry: ExpiryEvaluation }> = [];

  for (const item of inventory) {
    if (settings.includeOutOfStock && item.disponible === 0) {
      outOfStock.push(item);
    } else if (
      settings.includeLowStock &&
      item.disponible > 0 &&
      item.min > 0 &&
      item.disponible <= item.min
    ) {
      lowStock.push(item);
    }

    const expiry = evaluateExpiry(item.fecVenc, undefined, settings.expiryDaysThreshold);
    if (item.disponible > 0) {
      if (settings.includeExpired && expiry.status === 'expired') {
        expired.push({ item, expiry });
      } else if (settings.includeExpiringSoon && expiry.status === 'expiring_soon') {
        expiringSoon.push({ item, expiry });
      }
    }
  }

  outOfStock.sort((a, b) => b.min - a.min || a.nombreComercial.localeCompare(b.nombreComercial));
  lowStock.sort((a, b) => a.disponible - a.min - (b.disponible - b.min));
  expired.sort((a, b) => (a.expiry.daysRemaining ?? 0) - (b.expiry.daysRemaining ?? 0));
  expiringSoon.sort(
    (a, b) => (a.expiry.daysRemaining ?? 9999) - (b.expiry.daysRemaining ?? 9999)
  );

  const stockAlertsCount = outOfStock.length + lowStock.length;
  const expiryAlertsCount = expired.length + expiringSoon.length;

  // Unique count of products with at least one alert
  const uniqueCodes = new Set<string>();
  outOfStock.forEach((i) => uniqueCodes.add(i.codigo));
  lowStock.forEach((i) => uniqueCodes.add(i.codigo));
  expired.forEach((x) => uniqueCodes.add(x.item.codigo));
  expiringSoon.forEach((x) => uniqueCodes.add(x.item.codigo));

  return {
    outOfStock,
    lowStock,
    expired,
    expiringSoon,
    stockAlertsCount,
    expiryAlertsCount,
    totalCount: uniqueCodes.size,
  };
}

export function getPeriodLabel(period: SalesPeriod): string {
  switch (period) {
    case 'diaria':
      return 'Diaria';
    case 'semanal':
      return 'Semanal';
    case 'mensual':
      return 'Mensual';
    case 'bimestral':
      return 'Bimestral';
    case 'trimestral':
      return 'Trimestral';
    case 'semestral':
      return 'Semestral';
    case 'anual':
      return 'Anual';
  }
}

export function filterSalesByPeriod(sales: SaleRecord[], period: SalesPeriod): SaleRecord[] {
  if (sales.length === 0) return [];
  const now = new Date();
  now.setHours(23, 59, 59, 999);

  const start = new Date(now);
  switch (period) {
    case 'diaria':
      start.setHours(0, 0, 0, 0);
      break;
    case 'semanal':
      start.setDate(start.getDate() - 6);
      start.setHours(0, 0, 0, 0);
      break;
    case 'mensual':
      start.setDate(start.getDate() - 29);
      start.setHours(0, 0, 0, 0);
      break;
    case 'bimestral':
      start.setDate(start.getDate() - 59);
      start.setHours(0, 0, 0, 0);
      break;
    case 'trimestral':
      start.setDate(start.getDate() - 89);
      start.setHours(0, 0, 0, 0);
      break;
    case 'semestral':
      start.setDate(start.getDate() - 179);
      start.setHours(0, 0, 0, 0);
      break;
    case 'anual':
      start.setDate(start.getDate() - 364);
      start.setHours(0, 0, 0, 0);
      break;
  }

  return sales.filter((row) => {
    const dt = new Date(row.fecha);
    if (Number.isNaN(dt.getTime())) return false;
    return dt >= start && dt <= now;
  });
}

export function calculateEntryFinancials(
  cantidad: number,
  precUnit: number,
  porcDcto: number,
  porcIncrem: number
) {
  const safeCant = Math.max(0, cantidad);
  const safeUnit = Math.max(0, precUnit);
  const safeDcto = Math.min(100, Math.max(0, porcDcto));
  const safeIncrem = Math.max(0, porcIncrem);

  const subtotal = round2(safeCant * safeUnit);
  const totalDesc = round2(subtotal * (safeDcto / 100));
  const totalNeto = round2(subtotal - totalDesc);
  const precFact = round2(safeUnit * (1 - safeDcto / 100));
  const precVenta = round2(precFact * (1 + safeIncrem / 100));
  const ganancia = round2(precVenta - precFact);

  return {
    subtotal,
    totalDesc,
    totalNeto,
    precFact,
    precVenta,
    ganancia,
  };
}

export function downloadCSV(filename: string, headers: string[], rows: Array<Array<string | number>>) {
  const escapeCell = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((row) => row.map(escapeCell).join(','))].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
