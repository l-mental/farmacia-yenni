import React from 'react';
import { PharmacyConfig, SaleRecord } from '../types/pharmacy';
import { formatDateTimeES, formatMoney, formatNumber, round2 } from '../utils/pharmacyMath';

export type PrintFormat = 'ticket80' | 'ticket58' | 'a4';

interface InvoicePrintDocumentProps {
  config: PharmacyConfig;
  invoiceNumber: number;
  rows: SaleRecord[];
  format: PrintFormat;
  isPreview?: boolean;
}

export const InvoicePrintDocument: React.FC<InvoicePrintDocumentProps> = ({
  config,
  invoiceNumber,
  rows,
  format,
  isPreview = false,
}) => {
  if (rows.length === 0) return null;

  const first = rows[0];
  const discountPct = Math.min(100, Math.max(0, first.descuentoPorc ?? 0));
  const rawSubtotal = round2(rows.reduce((acc, r) => acc + r.cantidad * r.precUnit, 0));
  const finalTotal = round2(rows.reduce((acc, r) => acc + r.total, 0));
  const discountAmount = round2(Math.max(0, rawSubtotal - finalTotal));
  const totalUnits = rows.reduce((acc, r) => acc + r.cantidad, 0);

  if (format === 'a4') {
    return (
      <div
        className={`bg-white text-slate-900 font-sans ${
          isPreview
            ? 'rounded-lg border border-slate-200 shadow-sm p-6 sm:p-8 max-w-[740px] mx-auto'
            : 'print-page-a4 p-2'
        }`}
      >
        {/* Header */}
        <div className="pdf-avoid-break border-b-2 border-[#0d9488] pb-4 mb-5 flex items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-lg bg-[#0d9488] text-white flex items-center justify-center font-bold text-2xl shrink-0">
              +
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 leading-tight">
                {config.nombre}
              </h1>
              <p className="text-[11px] text-slate-600 mt-0.5">{config.direccion}</p>
              <p className="text-[11px] text-slate-600 tabular-nums">
                Tel: {config.telefono} · NIT: {config.nit}
              </p>
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#0f766e]">
              Comprobante de Venta
            </p>
            <p className="text-lg font-bold text-slate-900 tabular-nums">
              Nº {invoiceNumber}
            </p>
            <p className="text-[11px] text-slate-600 tabular-nums">
              {formatDateTimeES(first.fecha)}
            </p>
          </div>
        </div>

        {/* Metadata */}
        <div className="pdf-avoid-break grid grid-cols-2 gap-3 mb-5 text-xs bg-slate-50 border border-slate-200 rounded-lg p-3.5">
          <div>
            <p className="text-slate-500 text-[10px] uppercase font-bold">Cliente</p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {first.cliente || 'Público General (S/N)'}
            </p>
            {first.ciNit && (
              <p className="text-slate-600 text-[11px] tabular-nums">
                CI/NIT: {first.ciNit}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-slate-500 text-[10px] uppercase font-bold">
              Atención y Pago
            </p>
            <p className="font-semibold text-slate-900 mt-0.5">
              {first.formaPago || 'Sin Factura'}
            </p>
            <p className="text-slate-600 text-[11px]">
              Atendido por: {first.personal || config.defaultPersonal}
            </p>
          </div>
        </div>

        {/* Items Table */}
        <table className="w-full border-collapse text-xs tabular-nums mb-5">
          <thead>
            <tr className="bg-[#0f766e] text-white uppercase text-[10px]">
              <th className="py-2 px-2.5 text-center border border-[#0f766e] w-16">Código</th>
              <th className="py-2 px-2.5 text-left border border-[#0f766e]">Descripción</th>
              <th className="py-2 px-2.5 text-right border border-[#0f766e] w-16">Cant.</th>
              <th className="py-2 px-2.5 text-right border border-[#0f766e] w-24">P. Unit</th>
              <th className="py-2 px-2.5 text-right border border-[#0f766e] w-24">Importe</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((item, idx) => (
              <tr
                key={item.id}
                className={idx % 2 === 0 ? 'bg-white' : 'bg-slate-50'}
              >
                <td className="py-2 px-2.5 text-center border border-slate-200 font-semibold">
                  {item.codigo}
                </td>
                <td className="py-2 px-2.5 border border-slate-200">
                  <span className="font-medium text-slate-900">{item.nombreComercial}</span>
                  {item.presentacion && (
                    <span className="text-slate-500 text-[11px]"> · {item.presentacion}</span>
                  )}
                </td>
                <td className="py-2 px-2.5 text-right border border-slate-200">
                  {item.cantidad}
                </td>
                <td className="py-2 px-2.5 text-right border border-slate-200">
                  {formatMoney(item.precUnit, config.moneda)}
                </td>
                <td className="py-2 px-2.5 text-right border border-slate-200 font-bold">
                  {formatMoney(round2(item.cantidad * item.precUnit), config.moneda)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Totals */}
        <div className="pdf-avoid-break flex items-start justify-between gap-6">
          <p className="text-[11px] text-slate-500">
            Total ítems: <strong>{rows.length}</strong> · Total unidades:{' '}
            <strong>{totalUnits}</strong>
          </p>

          <div className="w-64 border border-slate-300 rounded-lg overflow-hidden text-xs tabular-nums">
            <div className="flex justify-between px-3 py-1.5 border-b border-slate-200">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold">{formatMoney(rawSubtotal, config.moneda)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between px-3 py-1.5 border-b border-slate-200 text-amber-800">
                <span>Descuento ({discountPct}%)</span>
                <span>-{formatMoney(discountAmount, config.moneda)}</span>
              </div>
            )}
            <div className="flex justify-between px-3 py-2 bg-[#0f766e] text-white font-bold text-sm">
              <span>TOTAL</span>
              <span>{formatMoney(finalTotal, config.moneda)}</span>
            </div>
          </div>
        </div>

        <p className="mt-8 pt-3 border-t border-slate-200 text-center text-[10px] text-slate-500">
          Gracias por su preferencia — {config.nombre}
        </p>
      </div>
    );
  }

  // Authentic Thermal Receipt (80mm or 58mm)
  const is58 = format === 'ticket58';

  return (
    <div
      className={`bg-white text-black font-sans tabular-nums ${
        isPreview
          ? `mx-auto rounded-md border border-dashed border-slate-400 shadow-lg ${
              is58 ? 'w-[240px] px-3 py-4 text-[10px]' : 'w-[310px] px-4 py-5 text-[11px]'
            }`
          : `${
              is58
                ? 'print-page-ticket58 text-[9px] leading-tight px-1 py-1'
                : 'print-page-ticket80 text-[10.5px] leading-snug px-1.5 py-2'
            }`
      }`}
    >
      {/* Ticket Header */}
      <div className="text-center border-b border-dashed border-black pb-2 mb-2">
        <p className={`font-bold uppercase tracking-wide ${is58 ? 'text-[12px]' : 'text-[14px]'}`}>
          {config.nombre}
        </p>
        <p className="mt-0.5 leading-tight">{config.direccion}</p>
        <p className="mt-0.5">Tel: {config.telefono}</p>
        <p className="font-bold">NIT: {config.nit}</p>
      </div>

      {/* Receipt Metadata */}
      <div className="border-b border-dashed border-black pb-2 mb-2 space-y-0.5">
        <div className="flex justify-between font-bold">
          <span>TICKET / VENTA:</span>
          <span>#{invoiceNumber}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Fecha:</span>
          <span className="text-right">{formatDateTimeES(first.fecha)}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Cliente:</span>
          <span className="text-right truncate max-w-[65%]">
            {first.cliente || 'Público General'}
          </span>
        </div>
        {first.ciNit && (
          <div className="flex justify-between gap-2">
            <span>CI/NIT:</span>
            <span>{first.ciNit}</span>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <span>Pago:</span>
          <span>{first.formaPago || 'Sin Factura'}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span>Atendió:</span>
          <span className="text-right truncate max-w-[65%]">
            {first.personal || config.defaultPersonal}
          </span>
        </div>
      </div>

      {/* Items */}
      <div className="border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between font-bold border-b border-black pb-1 mb-1">
          <span className="flex-1">CANT · PRODUCTO</span>
          <span className="text-right">IMPORTE</span>
        </div>
        <div className="space-y-1.5">
          {rows.map((item) => {
            const lineSubtotal = round2(item.cantidad * item.precUnit);
            return (
              <div key={item.id}>
                <div className="flex justify-between gap-2 items-start">
                  <span className="font-bold flex-1 leading-tight">
                    {item.nombreComercial}
                  </span>
                  <span className="font-bold shrink-0">
                    {formatNumber(lineSubtotal, 2)}
                  </span>
                </div>
                <div className="flex justify-between text-[0.9em] opacity-85">
                  <span>
                    {item.cantidad} x {formatNumber(item.precUnit, 2)} ({item.codigo})
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Totals */}
      <div className="space-y-0.5 border-b border-dashed border-black pb-2 mb-2">
        <div className="flex justify-between">
          <span>SUBTOTAL ({totalUnits} u.):</span>
          <span>{formatMoney(rawSubtotal, config.moneda)}</span>
        </div>
        {discountAmount > 0 && (
          <div className="flex justify-between">
            <span>DESCUENTO ({discountPct}%):</span>
            <span>-{formatMoney(discountAmount, config.moneda)}</span>
          </div>
        )}
        <div
          className={`flex justify-between font-bold pt-1 border-t border-black ${
            is58 ? 'text-[12px]' : 'text-[14px]'
          }`}
        >
          <span>TOTAL:</span>
          <span>{formatMoney(finalTotal, config.moneda)}</span>
        </div>
      </div>

      {/* Footer */}
      <div className="text-center space-y-0.5 pt-1">
        <p className="font-bold">¡Gracias por su compra!</p>
        <p className="text-[0.85em]">
          Conserve este ticket para cualquier cambio o reclamo.
        </p>
        <p className="text-[0.8em] opacity-75 pt-1">
          — {config.nombre} —
        </p>
      </div>
    </div>
  );
};
