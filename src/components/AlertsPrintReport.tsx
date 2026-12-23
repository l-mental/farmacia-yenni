import React from 'react';
import { PharmacyConfig, PublicUser } from '../types/pharmacy';
import {
  InventoryAlertSummary,
  formatDateES,
  formatDateTimeES,
  formatMoney,
} from '../utils/pharmacyMath';

interface AlertsPrintReportProps {
  config: PharmacyConfig;
  currentUser: PublicUser;
  alerts: InventoryAlertSummary;
  generatedAt: string;
  isPreview?: boolean;
}

export const AlertsPrintReport: React.FC<AlertsPrintReportProps> = ({
  config,
  currentUser,
  alerts,
  generatedAt,
  isPreview = false,
}) => {
  const stockItems = [
    ...alerts.outOfStock.map((item) => ({ item, kind: 'out' as const })),
    ...alerts.lowStock.map((item) => ({ item, kind: 'low' as const })),
  ];

  const expiryItems = [
    ...alerts.expired.map((entry) => ({ ...entry, kind: 'expired' as const })),
    ...alerts.expiringSoon.map((entry) => ({ ...entry, kind: 'soon' as const })),
  ];

  const valueAtRisk = expiryItems.reduce(
    (sum, entry) => sum + entry.item.disponible * entry.item.precioVenta,
    0
  );

  const reportCode = `ALR-${generatedAt.slice(0, 10).replace(/-/g, '')}-${String(
    alerts.totalCount
  ).padStart(3, '0')}`;

  return (
    <div
      className={`font-sans text-slate-900 bg-white ${
        isPreview
          ? 'rounded-lg border border-slate-200 shadow-sm p-5 sm:p-7 max-w-[780px] mx-auto'
          : 'print-page-a4'
      }`}
    >
      {/* Executive Letterhead */}
      <div className="pdf-avoid-break border-b-2 border-[#0d9488] pb-4 mb-5 flex items-start justify-between gap-6">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-lg bg-[#0d9488] text-white flex items-center justify-center font-bold text-2xl shrink-0">
            +
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight leading-tight">
              {config.nombre}
            </h1>
            <p className="text-[11px] text-slate-600 mt-0.5">{config.direccion}</p>
            <p className="text-[11px] text-slate-600">
              Tel: {config.telefono} · NIT: {config.nit}
            </p>
          </div>
        </div>

        <div className="text-right shrink-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0f766e]">
            Reporte de Alertas de Inventario
          </p>
          <p className="text-sm font-bold text-slate-900 mt-0.5 tabular-nums">
            Nº {reportCode}
          </p>
          <p className="text-[11px] text-slate-600 mt-1 tabular-nums">
            Generado: {formatDateTimeES(generatedAt)}
          </p>
          <p className="text-[11px] text-slate-600">
            Responsable: {currentUser.fullName}
          </p>
        </div>
      </div>

      {/* Executive Summary Strip */}
      <div className="pdf-avoid-break grid grid-cols-5 gap-2.5 mb-6">
        <div className="border border-slate-300 rounded-md p-2.5 bg-slate-50">
          <p className="text-[10px] font-bold uppercase text-slate-500">Total Alertas</p>
          <p className="text-lg font-bold text-slate-900 mt-0.5 tabular-nums">
            {alerts.totalCount}
          </p>
          <p className="text-[9px] text-slate-500">Ítems únicos</p>
        </div>
        <div className="border border-red-300 rounded-md p-2.5 bg-red-50">
          <p className="text-[10px] font-bold uppercase text-red-700">Agotados (0)</p>
          <p className="text-lg font-bold text-red-800 mt-0.5 tabular-nums">
            {alerts.outOfStock.length}
          </p>
          <p className="text-[9px] text-red-600">Reposición inmediata</p>
        </div>
        <div className="border border-amber-300 rounded-md p-2.5 bg-amber-50">
          <p className="text-[10px] font-bold uppercase text-amber-800">Stock Bajo</p>
          <p className="text-lg font-bold text-amber-900 mt-0.5 tabular-nums">
            {alerts.lowStock.length}
          </p>
          <p className="text-[9px] text-amber-700">≤ Stock mínimo</p>
        </div>
        <div className="border border-red-300 rounded-md p-2.5 bg-red-50">
          <p className="text-[10px] font-bold uppercase text-red-700">Vencidos</p>
          <p className="text-lg font-bold text-red-800 mt-0.5 tabular-nums">
            {alerts.expired.length}
          </p>
          <p className="text-[9px] text-red-600">Retirar de venta</p>
        </div>
        <div className="border border-teal-300 rounded-md p-2.5 bg-teal-50">
          <p className="text-[10px] font-bold uppercase text-teal-800">
            Por Vencer (≤{config.alertSettings.expiryDaysThreshold}d)
          </p>
          <p className="text-lg font-bold text-teal-900 mt-0.5 tabular-nums">
            {alerts.expiringSoon.length}
          </p>
          <p className="text-[9px] text-teal-700 tabular-nums">
            Riesgo: {formatMoney(valueAtRisk, config.moneda)}
          </p>
        </div>
      </div>

      {/* Section 1: Low Stock & Out of Stock */}
      <div className="pdf-section mb-6">
        <div className="flex items-center justify-between border-b border-slate-300 pb-1.5 mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
            1. Productos Agotados y Bajos de Stock ({stockItems.length})
          </h2>
          <span className="text-[10px] text-slate-500">
            Sugerido = Stock mínimo − Disponible (mín. 10 u. si mínimo es 0)
          </span>
        </div>

        {stockItems.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-3 px-2 border border-dashed border-slate-300 rounded">
            No se registran productos agotados o por debajo del stock mínimo.
          </p>
        ) : (
          <table className="w-full border-collapse text-[10px] tabular-nums">
            <thead>
              <tr className="bg-[#0f766e] text-white uppercase tracking-wide">
                <th className="py-1.5 px-2 text-left border border-[#0f766e] w-16">Código</th>
                <th className="py-1.5 px-2 text-left border border-[#0f766e]">Producto</th>
                <th className="py-1.5 px-2 text-left border border-[#0f766e] w-28">Laboratorio</th>
                <th className="py-1.5 px-2 text-right border border-[#0f766e] w-14">Disp.</th>
                <th className="py-1.5 px-2 text-right border border-[#0f766e] w-14">Mín.</th>
                <th className="py-1.5 px-2 text-right border border-[#0f766e] w-16">Sugerido</th>
                <th className="py-1.5 px-2 text-center border border-[#0f766e] w-24">Estado</th>
              </tr>
            </thead>
            <tbody>
              {stockItems.map(({ item, kind }, idx) => {
                const suggested =
                  item.min > 0 ? Math.max(item.min - item.disponible, 1) : 10;
                return (
                  <tr
                    key={`${kind}-${item.codigo}`}
                    className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                  >
                    <td className="py-1.5 px-2 font-bold border border-slate-200">
                      {item.codigo}
                    </td>
                    <td className="py-1.5 px-2 border border-slate-200">
                      <span className="font-semibold text-slate-900">
                        {item.nombreComercial}
                      </span>
                      {item.presentacion ? (
                        <span className="text-slate-500"> · {item.presentacion}</span>
                      ) : null}
                    </td>
                    <td className="py-1.5 px-2 text-slate-700 border border-slate-200">
                      {item.laboratorio || '—'}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-right font-bold border border-slate-200 ${
                        kind === 'out' ? 'text-red-700' : 'text-amber-800'
                      }`}
                    >
                      {item.disponible}
                    </td>
                    <td className="py-1.5 px-2 text-right text-slate-700 border border-slate-200">
                      {item.min}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold text-[#0f766e] border border-slate-200">
                      +{suggested}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-center font-bold border border-slate-200 ${
                        kind === 'out'
                          ? 'bg-red-50 text-red-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {kind === 'out' ? 'AGOTADO' : 'STOCK BAJO'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Section 2: Expired & Expiring Soon */}
      <div className="pdf-section mb-8">
        <div className="flex items-center justify-between border-b border-slate-300 pb-1.5 mb-2">
          <h2 className="text-xs font-bold uppercase tracking-wide text-slate-900">
            2. Productos Vencidos y Próximos a Vencer ({expiryItems.length})
          </h2>
          <span className="text-[10px] font-semibold text-slate-600 tabular-nums">
            Valor total en riesgo: {formatMoney(valueAtRisk, config.moneda)}
          </span>
        </div>

        {expiryItems.length === 0 ? (
          <p className="text-[11px] text-slate-500 py-3 px-2 border border-dashed border-slate-300 rounded">
            No se registran productos con stock vencidos o próximos a vencer dentro de{' '}
            {config.alertSettings.expiryDaysThreshold} días.
          </p>
        ) : (
          <table className="w-full border-collapse text-[10px] tabular-nums">
            <thead>
              <tr className="bg-slate-800 text-white uppercase tracking-wide">
                <th className="py-1.5 px-2 text-left border border-slate-800 w-16">Código</th>
                <th className="py-1.5 px-2 text-left border border-slate-800">Producto</th>
                <th className="py-1.5 px-2 text-left border border-slate-800 w-24">Laboratorio</th>
                <th className="py-1.5 px-2 text-right border border-slate-800 w-12">Stock</th>
                <th className="py-1.5 px-2 text-center border border-slate-800 w-20">Fec. Venc.</th>
                <th className="py-1.5 px-2 text-right border border-slate-800 w-20">Valor Riesgo</th>
                <th className="py-1.5 px-2 text-center border border-slate-800 w-28">Condición</th>
              </tr>
            </thead>
            <tbody>
              {expiryItems.map(({ item, expiry, kind }, idx) => {
                const riskVal = item.disponible * item.precioVenta;
                return (
                  <tr
                    key={`${kind}-${item.codigo}`}
                    className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
                  >
                    <td className="py-1.5 px-2 font-bold border border-slate-200">
                      {item.codigo}
                    </td>
                    <td className="py-1.5 px-2 border border-slate-200 font-semibold text-slate-900">
                      {item.nombreComercial}
                    </td>
                    <td className="py-1.5 px-2 text-slate-700 border border-slate-200">
                      {item.laboratorio || '—'}
                    </td>
                    <td className="py-1.5 px-2 text-right font-bold border border-slate-200">
                      {item.disponible}
                    </td>
                    <td className="py-1.5 px-2 text-center border border-slate-200">
                      {formatDateES(item.fecVenc)}
                    </td>
                    <td className="py-1.5 px-2 text-right border border-slate-200">
                      {formatMoney(riskVal, config.moneda)}
                    </td>
                    <td
                      className={`py-1.5 px-2 text-center font-bold border border-slate-200 ${
                        kind === 'expired'
                          ? 'bg-red-50 text-red-800'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {expiry.label.toUpperCase()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Audit & Signature Block */}
      <div className="pdf-avoid-break grid grid-cols-2 gap-10 pt-8 mt-6 border-t border-slate-300 text-[10px] text-slate-600">
        <div className="text-center">
          <div className="border-b border-slate-400 h-10 mb-1.5" />
          <p className="font-bold text-slate-800">{currentUser.fullName}</p>
          <p>Responsable de emisión · {formatDateES(generatedAt)}</p>
        </div>
        <div className="text-center">
          <div className="border-b border-slate-400 h-10 mb-1.5" />
          <p className="font-bold text-slate-800">Vº Bº Administración / Compras</p>
          <p>Fecha de revisión y reposición</p>
        </div>
      </div>

      <p className="mt-6 text-center text-[9px] text-slate-400">
        {config.nombre} · Documento interno de control de stock y caducidad · Periodicidad configurada: cada{' '}
        {config.alertSettings.intervalMinutes} min.
      </p>
    </div>
  );
};
