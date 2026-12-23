import React, { useMemo, useState } from 'react';
import { Download, Eye, Printer, Receipt, Search } from 'lucide-react';
import { PharmacyConfig, SaleRecord } from '../types/pharmacy';
import {
  downloadCSV,
  formatDateES,
  formatDateTimeES,
  formatMoney,
  formatNumber,
} from '../utils/pharmacyMath';
import { DraggableScrollArea } from './DraggableScrollArea';
import { PrintFormat } from './InvoicePrintDocument';

interface SalesRegistryViewProps {
  config: PharmacyConfig;
  sales: SaleRecord[];
  onOpenTicketPreview: (invoiceNumber: number, format?: PrintFormat) => void;
}

type ViewMode = 'items' | 'invoices';

export const SalesRegistryView: React.FC<SalesRegistryViewProps> = ({
  config,
  sales,
  onOpenTicketPreview,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('invoices');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sales.filter((row) => {
      const rowDate = row.fecha.split('T')[0];
      if (dateFrom && rowDate < dateFrom) return false;
      if (dateTo && rowDate > dateTo) return false;
      if (!q) return true;
      return (
        row.codigo.toLowerCase().includes(q) ||
        row.nombreComercial.toLowerCase().includes(q) ||
        row.presentacion.toLowerCase().includes(q) ||
        (row.personal ?? '').toLowerCase().includes(q) ||
        String(row.numFactura).includes(q)
      );
    });
  }, [sales, search, dateFrom, dateTo]);

  const groupedInvoices = useMemo(() => {
    const map = new Map<
      number,
      {
        numFactura: number;
        fecha: string;
        personal: string;
        formaPago: string;
        itemsCount: number;
        units: number;
        total: number;
      }
    >();
    for (const row of filteredSales) {
      const existing = map.get(row.numFactura);
      if (existing) {
        existing.itemsCount += 1;
        existing.units += row.cantidad;
        existing.total += row.total;
      } else {
        map.set(row.numFactura, {
          numFactura: row.numFactura,
          fecha: row.fecha,
          personal: row.personal || config.defaultPersonal,
          formaPago: row.formaPago || 'Sin Factura',
          itemsCount: 1,
          units: row.cantidad,
          total: row.total,
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.numFactura - a.numFactura);
  }, [filteredSales, config.defaultPersonal]);

  const latestInvoice = groupedInvoices[0] ?? null;

  const summary = useMemo(() => {
    const totalRevenue = filteredSales.reduce((acc, r) => acc + r.total, 0);
    const totalUnits = filteredSales.reduce((acc, r) => acc + r.cantidad, 0);
    const invoicesCount = groupedInvoices.length;
    return { totalRevenue, totalUnits, invoicesCount };
  }, [filteredSales, groupedInvoices.length]);

  const handleExportCSV = () => {
    const headers = [
      'FECHA',
      'CODIGO',
      'NOMBRE COMERCIAL',
      'PRESENTACION',
      'Nº DE FACTURA',
      'CANTIDAD',
      'PREC. UND',
      'TOTAL',
      'FECHA SIMPLE',
      'PERSONAL',
      'FORMA PAGO',
    ];
    const rows = filteredSales.map((r) => [
      formatDateTimeES(r.fecha),
      r.codigo,
      r.nombreComercial,
      r.presentacion,
      r.numFactura,
      r.cantidad,
      r.precUnit,
      r.total,
      formatDateES(r.fecha),
      r.personal || '',
      r.formaPago || '',
    ]);
    downloadCSV('registro_de_ventas.csv', headers, rows);
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Quick Thermal Ticket Notification Bar for Latest Sale */}
      {latestInvoice && (
        <div className="rounded-xl bg-teal-50/90 dark:bg-[#0d2229] border border-teal-200 dark:border-[#0d9488]/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#0d9488]/15 text-[#0f766e] dark:text-[#2dd4bf] flex items-center justify-center shrink-0">
              <Receipt className="w-4 h-4" />
            </div>
            <div className="min-w-0 text-xs">
              <p className="font-bold text-slate-900 dark:text-white truncate">
                Última venta lista para imprimir: Factura #{latestInvoice.numFactura} ·{' '}
                <span className="text-[#0f766e] dark:text-[#2dd4bf] tabular-nums">
                  {formatMoney(latestInvoice.total, config.moneda)}
                </span>
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 tabular-nums truncate">
                {formatDateTimeES(latestInvoice.fecha)} · {latestInvoice.itemsCount} ítems ·{' '}
                {latestInvoice.formaPago}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onOpenTicketPreview(latestInvoice.numFactura, 'ticket80')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              Ticket 80mm
            </button>
            <button
              type="button"
              onClick={() => onOpenTicketPreview(latestInvoice.numFactura, 'ticket58')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold border border-[#0d9488]/40 bg-white dark:bg-[#131e30] text-[#0f766e] dark:text-[#2dd4bf] hover:bg-teal-100/60 dark:hover:bg-[#1a2e3a] cursor-pointer whitespace-nowrap"
            >
              Ticket 58mm
            </button>
            <button
              type="button"
              onClick={() => onOpenTicketPreview(latestInvoice.numFactura, 'a4')}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[36px] rounded-lg text-xs font-semibold border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
            >
              Hoja A4
            </button>
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] px-3.5 py-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
          <div className="flex items-center gap-2 border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] rounded-lg px-3 py-2 flex-1 min-w-[190px] max-w-xs min-h-[38px]">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar factura, código o producto..."
              className="w-full text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-600 dark:text-slate-400">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Fecha desde"
              className="px-2.5 py-1.5 min-h-[38px] rounded-lg border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-800 dark:text-slate-200 text-xs"
            />
            <span className="text-slate-400">—</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Fecha hasta"
              className="px-2.5 py-1.5 min-h-[38px] rounded-lg border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-800 dark:text-slate-200 text-xs"
            />
            {(dateFrom || dateTo || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline ml-1 cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-[#142033] p-1 rounded-lg border border-slate-200 dark:border-[#22344f]">
            <button
              type="button"
              onClick={() => setViewMode('invoices')}
              className={`px-3 py-1.5 min-h-[30px] rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'invoices'
                  ? 'bg-[#0d9488] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Por Factura
            </button>
            <button
              type="button"
              onClick={() => setViewMode('items')}
              className={`px-3 py-1.5 min-h-[30px] rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                viewMode === 'items'
                  ? 'bg-[#0d9488] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Por Producto
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 text-xs tabular-nums">
          <span className="hidden xl:inline text-slate-600 dark:text-slate-400">
            Total:{' '}
            <strong className="text-[#0f766e] dark:text-[#2dd4bf]">
              {formatMoney(summary.totalRevenue, config.moneda)}
            </strong>{' '}
            · {summary.invoicesCount} fac. · {summary.totalUnits} u.
          </span>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-[#1c2b42] bg-white dark:bg-[#0c1422] overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          {viewMode === 'items' ? (
            <table className="w-full text-left border-collapse text-xs tabular-nums whitespace-nowrap">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
                <tr className="border-b border-slate-200 dark:border-[#22344f]">
                  <th className="py-2.5 px-3 text-center">Fecha</th>
                  <th className="py-2.5 px-3 text-center sticky left-0 z-30 bg-slate-100 dark:bg-[#142033]">
                    Código
                  </th>
                  <th className="py-2.5 px-3 min-w-[240px]">Nombre Comercial</th>
                  <th className="py-2.5 px-3 text-center">Presentación</th>
                  <th className="py-2.5 px-3 text-center">Nº Factura</th>
                  <th className="py-2.5 px-3 text-right">Cantidad</th>
                  <th className="py-2.5 px-3 text-right">Prec. Und</th>
                  <th className="py-2.5 px-3 text-right">Total</th>
                  <th className="py-2.5 px-3 text-center">Imprimir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1a283e]">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      No existen ventas registradas para los criterios elegidos.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((row) => (
                    <tr
                      key={row.id}
                      className="group hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                    >
                      <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-300">
                        {formatDateTimeES(row.fecha)}
                      </td>
                      <td className="py-2 px-3 text-center font-bold text-[#0f766e] dark:text-[#2dd4bf] sticky left-0 z-10 bg-white dark:bg-[#0c1422] group-hover:bg-slate-50 dark:group-hover:bg-[#131f33]">
                        {row.codigo}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {row.nombreComercial}
                      </td>
                      <td className="py-2 px-3 text-center text-slate-500 dark:text-slate-400">
                        {row.presentacion}
                      </td>
                      <td className="py-2 px-3 text-center font-bold text-slate-800 dark:text-slate-200">
                        <button
                          type="button"
                          onClick={() => onOpenTicketPreview(row.numFactura, 'ticket80')}
                          className="hover:text-[#0d9488] dark:hover:text-[#2dd4bf] hover:underline cursor-pointer"
                        >
                          #{row.numFactura}
                        </button>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-200">
                        {row.cantidad}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                        {formatNumber(row.precUnit, row.precUnit % 1 === 0 ? 0 : 1)}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {formatMoney(row.total, config.moneda)}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => onOpenTicketPreview(row.numFactura, 'ticket80')}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#0d9488]/10 text-[#0f766e] dark:text-[#2dd4bf] hover:bg-[#0d9488]/20 cursor-pointer"
                          title="Imprimir ticket térmico"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          Ticket
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left border-collapse text-xs tabular-nums whitespace-nowrap">
              <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
                <tr className="border-b border-slate-200 dark:border-[#22344f]">
                  <th className="py-2.5 px-4 text-center">Nº Factura</th>
                  <th className="py-2.5 px-4 text-center">Fecha y Hora</th>
                  <th className="py-2.5 px-4">Atendido por</th>
                  <th className="py-2.5 px-4">Forma de Pago</th>
                  <th className="py-2.5 px-4 text-right">Ítems</th>
                  <th className="py-2.5 px-4 text-right">Unidades</th>
                  <th className="py-2.5 px-4 text-right">Total Factura</th>
                  <th className="py-2.5 px-4 text-center">Comprobante / Ticket</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1a283e]">
                {groupedInvoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                    >
                      No existen facturas registradas para los criterios elegidos.
                    </td>
                  </tr>
                ) : (
                  groupedInvoices.map((inv) => (
                    <tr
                      key={inv.numFactura}
                      className="hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                    >
                      <td className="py-2.5 px-4 text-center font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                        #{inv.numFactura}
                      </td>
                      <td className="py-2.5 px-4 text-center text-slate-600 dark:text-slate-300">
                        {formatDateTimeES(inv.fecha)}
                      </td>
                      <td className="py-2.5 px-4 text-slate-900 dark:text-slate-100">
                        {inv.personal}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                        {inv.formaPago}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-700 dark:text-slate-200">
                        {inv.itemsCount}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-700 dark:text-slate-200">
                        {inv.units}
                      </td>
                      <td className="py-2.5 px-4 text-right font-bold text-emerald-700 dark:text-emerald-400">
                        {formatMoney(inv.total, config.moneda)}
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenTicketPreview(inv.numFactura, 'ticket80')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer"
                            title="Imprimir Ticket Térmico 80mm"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            Ticket
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenTicketPreview(inv.numFactura, 'a4')}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1e2d45] cursor-pointer"
                            title="Ver e imprimir hoja A4"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            A4
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </DraggableScrollArea>
      </div>
    </div>
  );
};
