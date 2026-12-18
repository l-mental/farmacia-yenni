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

interface SalesRegistryViewProps {
  config: PharmacyConfig;
  sales: SaleRecord[];
}

export const SalesRegistryView: React.FC<SalesRegistryViewProps> = ({
  config,
  sales,
}) => {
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
        String(row.numFactura).includes(q)
      );
    });
  }, [sales, search, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const totalRevenue = filteredSales.reduce((acc, r) => acc + r.total, 0);
    const totalUnits = filteredSales.reduce((acc, r) => acc + r.cantidad, 0);
    const invoicesCount = new Set(filteredSales.map((r) => r.numFactura)).size;
    return { totalRevenue, totalUnits, invoicesCount };
  }, [filteredSales]);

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
    ]);
    downloadCSV('registro_de_ventas.csv', headers, rows);
  };

  return (
    <div className="space-y-5">
      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Filtrado</p>
          <p className="mt-1 text-xl font-bold font-mono text-teal-800">
            {formatMoney(summary.totalRevenue, config.moneda)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Facturas</p>
          <p className="mt-1 text-xl font-bold font-mono text-slate-900">
            {summary.invoicesCount}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Unidades Vendidas</p>
          <p className="mt-1 text-xl font-bold font-mono text-slate-900">
            {summary.totalUnits}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar Nº factura, código o producto..."
              className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span>Desde:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-slate-800"
            />
            <span>Hasta:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono text-slate-800"
            />
            {(dateFrom || dateTo || search) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setDateFrom('');
                  setDateTo('');
                }}
                className="text-xs font-medium text-teal-700 hover:underline ml-1"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-4 h-4" />
          Exportar CSV
        </button>
      </div>

      {/* Sales Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-teal-800 text-white text-xs font-semibold">
                <th className="py-2.5 px-3">Fecha</th>
                <th className="py-2.5 px-3">Código</th>
                <th className="py-2.5 px-3">Nombre Comercial</th>
                <th className="py-2.5 px-3">Presentación</th>
                <th className="py-2.5 px-3 text-center">Nº De Factura</th>
                <th className="py-2.5 px-3 text-right">Cantidad</th>
                <th className="py-2.5 px-3 text-right">Prec. Und</th>
                <th className="py-2.5 px-3 text-right">Total</th>
                <th className="py-2.5 px-3 text-center">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-sm text-slate-500">
                    No existen ventas registradas para los criterios elegidos.
                  </td>
                </tr>
              ) : (
                filteredSales.map((row) => (
                  <tr
                    key={row.id}
                    className="hover:bg-slate-50/80 transition-colors"
                  >
                    <td className="py-2 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTimeES(row.fecha)}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs font-semibold text-teal-800">
                      {row.codigo}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      {row.nombreComercial}
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600">
                      {row.presentacion}
                    </td>
                    <td className="py-2 px-3 text-center font-mono font-semibold text-slate-800">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceNum(row.numFactura)}
                        className="hover:text-teal-700 hover:underline"
                      >
                        {row.numFactura}
                      </button>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-800">
                      {row.cantidad}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-700">
                      {formatNumber(row.precUnit)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                      {formatNumber(row.total)}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedInvoiceNum(row.numFactura)}
                        className="p-1.5 text-slate-400 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                        title="Ver factura completa"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Detail Modal */}
      {selectedInvoiceNum !== null && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="print-container bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl">
            <div className="no-print px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Detalle de Factura #{selectedInvoiceNum}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
                >
                  <Printer className="w-4 h-4" />
                  Imprimir
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedInvoiceNum(null)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="flex flex-wrap justify-between gap-4 text-xs text-slate-600 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-sm font-bold text-slate-900">{config.nombre}</p>
                  <p>{config.direccion}</p>
                  <p>
                    Tel: {config.telefono} · NIT: {config.nit}
                  </p>
                </div>
                <div className="text-right font-mono">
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

              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-2">Código</th>
                    <th className="py-2">Producto</th>
                    <th className="py-2 text-right">Cant</th>
                    <th className="py-2 text-right">P/U</th>
                    <th className="py-2 text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {selectedInvoiceRows.map((item) => (
                    <tr key={item.id}>
                      <td className="py-2 font-mono text-xs text-teal-800">
                        {item.codigo}
                      </td>
                      <td className="py-2">
                        <span className="font-medium text-slate-900">
                          {item.nombreComercial}
                        </span>
                        <span className="block text-xs text-slate-500">
                          {item.presentacion}
                        </span>
                      </td>
                      <td className="py-2 text-right font-mono">{item.cantidad}</td>
                      <td className="py-2 text-right font-mono">
                        {formatNumber(item.precUnit)}
                      </td>
                      <td className="py-2 text-right font-mono font-semibold text-slate-900">
                        {formatNumber(item.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="border-t border-slate-200 pt-3 flex justify-end">
                <div className="text-right">
                  <span className="text-xs text-slate-500 mr-3">TOTAL FACTURA:</span>
                  <span className="font-mono text-lg font-bold text-teal-800">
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
