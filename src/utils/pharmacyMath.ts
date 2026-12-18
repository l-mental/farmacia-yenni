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

export function evaluateExpiry(fecVenc: string, referenceDate?: Date): ExpiryEvaluation {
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

  if (days <= 90) {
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
