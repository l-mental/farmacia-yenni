import React, { useMemo, useState } from 'react';
import { Download, Eye, Printer, Search, X } from 'lucide-react';
import { PharmacyConfig, SaleRecord } from '../types/pharmacy';
import {
  downloadCSV,
  formatDateES,
  formatDateTimeES,
  formatMoney,
  formatNumber,
} from '../utils/pharmacyMath';
import { DraggableScrollArea } from './DraggableScrollArea';

interface SalesRegistryViewProps {
  config: PharmacyConfig;
  sales: SaleRecord[];
}

type ViewMode = 'items' | 'invoices';

export const SalesRegistryView: React.FC<SalesRegistryViewProps> = ({
  config,
  sales,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('items');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [selectedInvoiceNum, setSelectedInvoiceNum] = useState<number | null>(null);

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

  const summary = useMemo(() => {
    const totalRevenue = filteredSales.reduce((acc, r) => acc + r.total, 0);
    const totalUnits = filteredSales.reduce((acc, r) => acc + r.cantidad, 0);
    const invoicesCount = groupedInvoices.length;
    return { totalRevenue, totalUnits, invoicesCount };
  }, [filteredSales, groupedInvoices.length]);

  const selectedInvoiceRows = useMemo(() => {
    if (selectedInvoiceNum === null) return [];
    return sales.filter((s) => s.numFactura === selectedInvoiceNum);
  }, [sales, selectedInvoiceNum]);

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
      {/* Compact Toolbar + Totals */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#edf6f2] border border-[#b8d3c9] px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2 border border-[#9fc4b7] bg-white px-2.5 py-1.5 flex-1 min-w-[200px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#3f967f] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar factura, código o producto..."
              className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 text-[12px] text-slate-700">
            <span>Desde:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2 py-1 border border-[#9fc4b7] bg-white text-[12px]"
            />
            <span>Hasta:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2 py-1 border border-[#9fc4b7] bg-white text-[12px]"
            />
            {(dateFrom || dateTo || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-[12px] font-bold text-[#2f7a66] hover:underline ml-1 cursor-pointer"
              >
                Limpiar
              </button>
            )}
          </div>

          <div className="inline-flex items-center border border-[#9fc4b7] bg-white divide-x divide-[#b8d3c9]">
            <button
              type="button"
              onClick={() => setViewMode('items')}
              className={`px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                viewMode === 'items'
                  ? 'bg-[#3f967f] text-white'
                  : 'text-slate-700 hover:bg-[#e3f2ec]'
              }`}
            >
              Por Producto
            </button>
            <button
              type="button"
              onClick={() => setViewMode('invoices')}
              className={`px-2.5 py-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer ${
                viewMode === 'invoices'
                  ? 'bg-[#3f967f] text-white'
                  : 'text-slate-700 hover:bg-[#e3f2ec]'
              }`}
            >
              Por Factura
            </button>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[12px]">
          <span className="hidden lg:inline text-slate-700">
            Total:{' '}
            <strong className="text-[#1f5e4d]">
              {formatMoney(summary.totalRevenue, config.moneda)}
            </strong>{' '}
            · {summary.invoicesCount} fac. · {summary.totalUnits} unds
          </span>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#225849] bg-white hover:bg-[#e3f2ec] border border-[#9fc4b7] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Spreadsheet Grid Table */}
      <div className="flex-1 min-h-0 border border-[#b8d3c9] bg-white overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          {viewMode === 'items' ? (
            <table className="excel-table w-full text-left border-collapse text-[12px] leading-tight whitespace-nowrap">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#3f967f] text-white font-bold uppercase text-[11px]">
                  <th className="py-2 px-2.5 text-center">Fecha</th>
                  <th className="py-2 px-2 text-center sticky left-0 z-30 bg-[#3f967f]">
                    Código
                  </th>
                  <th className="py-2 px-2.5 min-w-[260px]">Nombre Comercial</th>
                  <th className="py-2 px-2 text-center">Presentación</th>
                  <th className="py-2 px-2 text-center">Nº De Factura</th>
                  <th className="py-2 px-2 text-right">Cantidad</th>
                  <th className="py-2 px-2 text-right">Prec.Und</th>
                  <th className="py-2 px-2 text-right">Total</th>
                  <th className="py-2 px-2 text-center">Fecha</th>
                  <th className="py-2 px-2 text-center">Ver</th>
                </tr>
              </thead>
              <tbody>
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-12 text-center text-sm text-slate-500">
                      No existen ventas registradas para los criterios elegidos.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((row) => (
                    <tr
                      key={row.id}
                      className="bg-white hover:bg-[#f1f9f6]"
                    >
                      <td className="py-1 px-2.5 text-center text-slate-800">
                        {formatDateTimeES(row.fecha)}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-900 font-bold sticky left-0 z-10 bg-white">
                        {row.codigo}
                      </td>
                      <td className="py-1 px-2.5 text-slate-900">
                        {row.nombreComercial}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-700">
                        {row.presentacion}
                      </td>
                      <td className="py-1 px-2 text-center font-bold text-slate-900">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceNum(row.numFactura)}
                          className="hover:text-[#2f7a66] hover:underline cursor-pointer"
                        >
                          {row.numFactura}
                        </button>
                      </td>
                      <td className="py-1 px-2 text-right text-slate-900">
                        {row.cantidad}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-900">
                        {formatNumber(row.precUnit, row.precUnit % 1 === 0 ? 0 : 1)}
                      </td>
                      <td className="py-1 px-2 text-right font-bold text-slate-900">
                        {formatNumber(row.total, row.total % 1 === 0 ? 0 : 1)}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-700">
                        {formatDateES(row.fecha)}
                      </td>
                      <td className="py-1 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedInvoiceNum(row.numFactura)}
                          className="p-0.5 text-[#2f7a66] hover:bg-[#d8eee6] rounded cursor-pointer"
                          title="Ver factura completa"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="excel-table w-full text-left border-collapse text-[12px] whitespace-nowrap">
              <thead className="sticky top-0 z-20">
                <tr className="bg-[#3f967f] text-white font-bold uppercase text-[11px]">
                  <th className="py-2 px-3 text-center">Nº Factura</th>
                  <th className="py-2 px-3 text-center">Fecha y Hora</th>
                  <th className="py-2 px-3">Atendido por</th>
                  <th className="py-2 px-3">Forma de Pago</th>
                  <th className="py-2 px-3 text-right">Ítems</th>
                  <th className="py-2 px-3 text-right">Unidades</th>
                  <th className="py-2 px-3 text-right">Total Factura</th>
                  <th className="py-2 px-3 text-center">Ver</th>
                </tr>
              </thead>
              <tbody>
                {groupedInvoices.map((inv) => (
                  <tr key={inv.numFactura} className="bg-white hover:bg-[#f1f9f6]">
                    <td className="py-1.5 px-3 text-center font-bold text-[#1f5e4d]">
                      #{inv.numFactura}
                    </td>
                    <td className="py-1.5 px-3 text-center text-slate-800">
                      {formatDateTimeES(inv.fecha)}
                    </td>
                    <td className="py-1.5 px-3 text-slate-900">{inv.personal}</td>
                    <td className="py-1.5 px-3 text-slate-700">{inv.formaPago}</td>
                    <td className="py-1.5 px-3 text-right">{inv.itemsCount}</td>
                    <td className="py-1.5 px-3 text-right">{inv.units}</td>
                    <td className="py-1.5 px-3 text-right font-bold bg-[#c9e8dc]">
                      {formatMoney(inv.total, config.moneda)}
                    </td>
                    <td className="py-1.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceNum(inv.numFactura)}
                        className="p-0.5 text-[#2f7a66] hover:bg-[#d8eee6] rounded cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </DraggableScrollArea>
      </div>

      {/* Invoice Detail Modal */}
      {selectedInvoiceNum !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="print-container bg-white border border-[#9fc4b7] w-full max-w-2xl overflow-hidden shadow-2xl">
            <div className="no-print px-5 py-3 bg-[#3f967f] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase">
                Detalle de Factura Nº {selectedInvoiceNum}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-bold text-[#1f5e4d] bg-white hover:bg-[#e3f2ec] cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceNum(null)}
                  className="p-1 text-white/80 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap justify-between gap-4 text-[12px] text-slate-700 border-b border-[#b8d3c9] pb-3">
                <div>
                  <p className="text-sm font-bold text-[#2c7a64]">{config.nombre}</p>
                  <p>{config.direccion}</p>
                  <p>
                    Tel: {config.telefono} · NIT: {config.nit}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-slate-900">
                    FACTURA Nº {selectedInvoiceNum}
                  </p>
                  {selectedInvoiceRows[0] && (
                    <>
                      <p>{formatDateTimeES(selectedInvoiceRows[0].fecha)}</p>
                      <p>
                        {selectedInvoiceRows[0].formaPago || 'Sin Factura'} ·{' '}
                        {selectedInvoiceRows[0].personal || config.defaultPersonal}
                      </p>
                    </>
                  )}
                </div>
              </div>

              <table className="excel-table w-full text-left border-collapse text-[12px]">
                <thead>
                  <tr className="bg-[#3f967f] text-white font-bold">
                    <th className="py-1.5 px-2 text-center">Código</th>
                    <th className="py-1.5 px-2">Producto</th>
                    <th className="py-1.5 px-2 text-right">Cant</th>
                    <th className="py-1.5 px-2 text-right">P/U</th>
                    <th className="py-1.5 px-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoiceRows.map((item) => (
                    <tr key={item.id}>
                      <td className="py-1.5 px-2 text-center font-bold">
                        {item.codigo}
                      </td>
                      <td className="py-1.5 px-2">{item.nombreComercial}</td>
                      <td className="py-1.5 px-2 text-right">{item.cantidad}</td>
                      <td className="py-1.5 px-2 text-right">
                        {formatNumber(item.precUnit, item.precUnit % 1 === 0 ? 0 : 1)}
                      </td>
                      <td className="py-1.5 px-2 text-right font-bold">
                        {formatNumber(item.total, item.total % 1 === 0 ? 0 : 1)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="border border-[#b8d3c9] flex items-center text-sm">
                  <span className="bg-[#3f967f] text-white font-bold px-4 py-1.5">
                    TOTAL:
                  </span>
                  <span className="bg-[#c9e8dc] font-bold text-slate-900 px-4 py-1.5">
                    {formatMoney(
                      selectedInvoiceRows.reduce((acc, r) => acc + r.total, 0),
                      config.moneda
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
