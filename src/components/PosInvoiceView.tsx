import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  Plus,
  Printer,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  InventoryItem,
  InvoiceDraft,
  PaymentMethod,
  PharmacyConfig,
} from '../types/pharmacy';
import {
  evaluateExpiry,
  formatDateTimeES,
  formatMoney,
  round2,
} from '../utils/pharmacyMath';

interface PosInvoiceViewProps {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  draft: InvoiceDraft;
  onUpdateDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onNewInvoice: () => void;
  onSaveSale: () => { ok: boolean; error?: string; invoiceNumber?: number };
}

const PAYMENT_METHODS: PaymentMethod[] = [
  'Sin Factura',
  'Efectivo',
  'QR / Transferencia',
  'Tarjeta',
  'Con Factura',
];

export const PosInvoiceView: React.FC<PosInvoiceViewProps> = ({
  config,
  inventory,
  draft,
  onUpdateDraft,
  onNewInvoice,
  onSaveSale,
}) => {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [quickQuery, setQuickQuery] = useState('');
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const inventoryMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of inventory) {
      map.set(item.codigo, item);
    }
    return map;
  }, [inventory]);

  const subtotal = useMemo(() => {
    return round2(
      draft.items.reduce((acc, item) => acc + item.cantidad * item.precUnit, 0)
    );
  }, [draft.items]);

  const discountAmount = useMemo(() => {
    const d = Math.min(100, Math.max(0, draft.descuentoPorc || 0));
    return round2(subtotal * (d / 100));
  }, [subtotal, draft.descuentoPorc]);

  const total = useMemo(() => {
    return round2(subtotal - discountAmount);
  }, [subtotal, discountAmount]);

  const filteredCatalog = useMemo(() => {
    const q = pickerSearch.trim().toLowerCase();
    const list = inventory.filter((item) => {
      if (!q) return true;
      return (
        item.codigo.toLowerCase().includes(q) ||
        item.nombreComercial.toLowerCase().includes(q) ||
        item.nombreGenerico.toLowerCase().includes(q) ||
        item.laboratorio.toLowerCase().includes(q)
      );
    });
    return list.slice(0, 60);
  }, [inventory, pickerSearch]);

  const quickSuggestions = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return [];
    return inventory
      .filter(
        (item) =>
          item.codigo.toLowerCase().includes(q) ||
          item.nombreComercial.toLowerCase().includes(q) ||
          item.nombreGenerico.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [inventory, quickQuery]);

  const addProductToCart = (product: InventoryItem) => {
    setFeedback(null);
    onUpdateDraft((prev) => {
      const existingIdx = prev.items.findIndex((i) => i.codigo === product.codigo);
      if (existingIdx >= 0) {
        const updatedItems = prev.items.map((item, idx) =>
          idx === existingIdx
            ? { ...item, cantidad: item.cantidad + 1 }
            : item
        );
        return { ...prev, items: updatedItems };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            codigo: product.codigo,
            nombreComercial: product.nombreComercial,
            presentacion: product.presentacion,
            cantidad: 1,
            precUnit: product.precioVenta,
          },
        ],
      };
    });
  };

  const updateItemQty = (codigo: string, newQty: number) => {
    const safeQty = Number.isNaN(newQty) ? 1 : Math.max(1, Math.floor(newQty));
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.codigo === codigo ? { ...item, cantidad: safeQty } : item
      ),
    }));
  };

  const updateItemPrice = (codigo: string, newPrice: number) => {
    const safePrice = Number.isNaN(newPrice) ? 0 : Math.max(0, newPrice);
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.codigo === codigo ? { ...item, precUnit: safePrice } : item
      ),
    }));
  };

  const removeItem = (codigo: string) => {
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.codigo !== codigo),
    }));
  };

  const handleSave = () => {
    const res = onSaveSale();
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: `Venta #${res.invoiceNumber} guardada correctamente. Inventario actualizado.`,
      });
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'No se pudo guardar la venta.',
      });
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Top Action Toolbar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200 rounded-xl px-5 py-3.5">
        <div className="flex items-center gap-3 flex-1 min-w-[260px] max-w-lg relative">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Agregar rápido por código, nombre comercial o genérico..."
            className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
          />
          {quickSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200 rounded-xl shadow-lg z-30 divide-y divide-slate-100 max-h-72 overflow-y-auto">
              {quickSuggestions.map((item) => {
                const isOut = item.disponible <= 0;
                return (
                  <button
                    key={item.codigo}
                    type="button"
                    onClick={() => {
                      addProductToCart(item);
                      setQuickQuery('');
                    }}
                    className="w-full px-4 py-2.5 text-left hover:bg-teal-50/70 flex items-center justify-between gap-4 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-teal-700">
                          {item.codigo}
                        </span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {item.nombreComercial}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.laboratorio} · {item.presentacion} · Disp:{' '}
                        <span
                          className={
                            isOut
                              ? 'text-red-600 font-medium'
                              : 'text-slate-700 font-medium'
                          }
                        >
                          {item.disponible}
                        </span>
                      </p>
                    </div>
                    <span className="font-mono text-sm font-semibold text-slate-900 shrink-0">
                      {formatMoney(item.precioVenta, config.moneda)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Agregar Productos
          </button>
          <button
            type="button"
            onClick={onNewInvoice}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-4 h-4" />
            Nueva Factura
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Imprimir
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Save className="w-4 h-4" />
            Guardar Venta
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`no-print flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-70"
            aria-label="Cerrar notificación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Printable Invoice Surface */}
      <div className="print-container bg-white border border-slate-200 rounded-xl overflow-hidden">
        {/* Invoice Header */}
        <div className="p-6 border-b border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 space-y-1">
            <h2 className="text-lg font-bold text-slate-900">{config.nombre}</h2>
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Dirección:</span>{' '}
              {config.direccion}
            </p>
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-700">Teléfono:</span>{' '}
              <span className="font-mono">{config.telefono}</span>
            </p>
            <p className="text-xs text-slate-600">
              <span className="font-semibold text-slate-700">NIT:</span>{' '}
              <span className="font-mono">{config.nit}</span>
            </p>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
            <div className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70">
              <span className="text-xs font-semibold text-slate-600">FACTURA Nº</span>
              <div className="flex items-center gap-2 font-mono font-bold text-slate-900">
                <span className="text-xs text-slate-400">Serie {draft.serie}</span>
                <span>{draft.numFactura}</span>
              </div>
            </div>

            <div className="flex items-center justify-between border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70">
              <span className="text-xs font-semibold text-slate-600">FECHA</span>
              <input
                type="datetime-local"
                value={draft.fecha}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, fecha: e.target.value }))
                }
                className="font-mono text-xs font-medium text-slate-900 bg-transparent focus:outline-none text-right"
              />
            </div>

            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5">
              <label className="text-xs font-semibold text-slate-600 shrink-0">
                Cliente:
              </label>
              <input
                type="text"
                value={draft.cliente}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, cliente: e.target.value }))
                }
                placeholder="Nombre del cliente / S/N"
                className="w-full text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5">
              <label className="text-xs font-semibold text-slate-600 shrink-0">
                C.I./NIT:
              </label>
              <input
                type="text"
                value={draft.ciNit}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, ciNit: e.target.value }))
                }
                placeholder="0"
                className="w-full font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5">
              <label className="text-xs font-semibold text-slate-600 shrink-0">
                Forma Pago:
              </label>
              <select
                value={draft.formaPago}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({
                    ...prev,
                    formaPago: e.target.value as PaymentMethod,
                  }))
                }
                className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
              >
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-1.5">
              <label className="text-xs font-semibold text-slate-600 shrink-0">
                Personal:
              </label>
              <select
                value={draft.personal}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, personal: e.target.value }))
                }
                className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
              >
                {config.personalList.map((person) => (
                  <option key={person} value={person}>
                    {person}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Invoice Line Items Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-teal-800 text-white text-xs font-semibold">
                <th className="py-2.5 px-3 w-10 text-center">#</th>
                <th className="py-2.5 px-3 w-24">Código</th>
                <th className="py-2.5 px-3">Producto / Nombre Comercial</th>
                <th className="py-2.5 px-3 w-28 text-right">Cantidad</th>
                <th className="py-2.5 px-3 w-32 text-right">Prec. Unid.</th>
                <th className="py-2.5 px-3 w-32 text-right">Total Producto</th>
                <th className="py-2.5 px-3 w-28 text-right bg-slate-900">
                  Sobrante
                </th>
                <th className="no-print py-2.5 px-3 w-14 text-center">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {draft.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 px-6 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      La factura está vacía
                    </p>
                    <p className="text-xs text-slate-500 mt-1 mb-4">
                      Use el buscador superior o el botón Agregar Productos para añadir medicamentos.
                    </p>
                    <button
                      type="button"
                      onClick={() => setPickerOpen(true)}
                      className="no-print inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Agregar Productos
                    </button>
                  </td>
                </tr>
              ) : (
                draft.items.map((item, idx) => {
                  const inv = inventoryMap.get(item.codigo);
                  const currentStock = inv?.disponible ?? 0;
                  const sobrante = currentStock - item.cantidad;
                  const lineTotal = round2(item.cantidad * item.precUnit);
                  const isOverStock = sobrante < 0;

                  return (
                    <tr
                      key={item.codigo}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2 px-3 text-center font-mono text-xs text-slate-500">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs font-medium text-teal-800">
                        {item.codigo}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900">
                          {item.nombreComercial}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.presentacion}
                          {inv?.laboratorio ? ` · ${inv.laboratorio}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={1}
                          value={item.cantidad}
                          onChange={(e) =>
                            updateItemQty(item.codigo, Number(e.target.value))
                          }
                          className={`w-20 px-2 py-1 text-right font-mono text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-teal-600/20 ${
                            isOverStock
                              ? 'border-red-400 bg-red-50 text-red-700'
                              : 'border-slate-200 bg-white text-slate-900'
                          }`}
                        />
                      </td>
                      <td className="py-2 px-3 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={item.precUnit}
                          onChange={(e) =>
                            updateItemPrice(item.codigo, Number(e.target.value))
                          }
                          className="w-24 px-2 py-1 text-right font-mono text-sm border border-slate-200 rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900">
                        {lineTotal.toLocaleString('es-BO', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono font-semibold ${
                          isOverStock
                            ? 'bg-red-100 text-red-800'
                            : 'bg-amber-100/90 text-slate-900'
                        }`}
                      >
                        {sobrante}
                      </td>
                      <td className="no-print py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(item.codigo)}
                          className="p-1.5 text-slate-400 hover:text-red-600 rounded-md hover:bg-red-50 transition-colors"
                          title="Quitar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Totals Footer */}
        <div className="p-6 border-t border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="text-xs text-slate-500 space-y-1">
            <p>
              Fecha de emisión:{' '}
              <span className="font-mono text-slate-700">
                {formatDateTimeES(draft.fecha)}
              </span>
            </p>
            <p>
              Ítems en factura:{' '}
              <span className="font-mono font-medium text-slate-700">
                {draft.items.length}
              </span>{' '}
              · Unidades totales:{' '}
              <span className="font-mono font-medium text-slate-700">
                {draft.items.reduce((acc, i) => acc + i.cantidad, 0)}
              </span>
            </p>
          </div>

          <div className="w-full sm:w-80 border border-slate-200 rounded-lg overflow-hidden bg-white">
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 text-sm">
              <span className="font-semibold text-slate-600">SUB. TOTAL</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatMoney(subtotal, config.moneda)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2 border-b border-slate-200 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-600">D%</span>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={draft.descuentoPorc}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      descuentoPorc: Math.min(
                        100,
                        Math.max(0, Number(e.target.value) || 0)
                      ),
                    }))
                  }
                  className="w-16 px-2 py-0.5 text-right font-mono text-xs border border-slate-200 rounded bg-slate-50 text-slate-900"
                />
                <span className="text-xs text-slate-500">%</span>
              </div>
              <span className="font-mono text-slate-700">
                -{formatMoney(discountAmount, config.moneda)}
              </span>
            </div>
            <div className="flex items-center justify-between px-4 py-2.5 bg-teal-800 text-white">
              <span className="text-sm font-bold">TOTAL</span>
              <span className="font-mono text-lg font-bold">
                {formatMoney(total, config.moneda)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Product Picker Modal */}
      {pickerOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Agregar Productos a Factura #{draft.numFactura}
                </h3>
                <p className="text-xs text-slate-500">
                  Seleccione un medicamento o insumo del inventario disponible.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2.5 bg-white border border-slate-200 rounded-lg px-3.5 py-2">
                <Search className="w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Buscar por código, nombre comercial, genérico o laboratorio..."
                  className="w-full text-sm text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 bg-slate-100 text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Código</th>
                    <th className="py-2.5 px-4">Nombre Comercial</th>
                    <th className="py-2.5 px-4">Laboratorio</th>
                    <th className="py-2.5 px-4 text-right">Disponible</th>
                    <th className="py-2.5 px-4">Vencimiento</th>
                    <th className="py-2.5 px-4 text-right">Precio</th>
                    <th className="py-2.5 px-4 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredCatalog.map((item) => {
                    const expiry = evaluateExpiry(item.fecVenc);
                    const inCart = draft.items.find((c) => c.codigo === item.codigo);
                    return (
                      <tr
                        key={item.codigo}
                        className="hover:bg-slate-50 transition-colors"
                      >
                        <td className="py-2.5 px-4 font-mono text-xs text-teal-800 font-medium">
                          {item.codigo}
                        </td>
                        <td className="py-2.5 px-4">
                          <div className="font-medium text-slate-900">
                            {item.nombreComercial}
                          </div>
                          <div className="text-xs text-slate-500">
                            {item.nombreGenerico || item.presentacion}
                          </div>
                        </td>
                        <td className="py-2.5 px-4 text-xs text-slate-600">
                          {item.laboratorio}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono font-semibold ${
                            item.disponible <= 0
                              ? 'text-red-600'
                              : item.disponible <= item.min
                              ? 'text-amber-600'
                              : 'text-slate-900'
                          }`}
                        >
                          {item.disponible}
                        </td>
                        <td className="py-2.5 px-4 text-xs">
                          <span
                            className={
                              expiry.status === 'expired'
                                ? 'text-red-600 font-medium'
                                : expiry.status === 'expiring_soon'
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                            }
                          >
                            {expiry.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-slate-900">
                          {formatMoney(item.precioVenta, config.moneda)}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            type="button"
                            disabled={item.disponible <= 0}
                            onClick={() => addProductToCart(item)}
                            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                              item.disponible <= 0
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'bg-teal-700 text-white hover:bg-teal-800'
                            }`}
                          >
                            {inCart ? `+1 (${inCart.cantidad})` : 'Agregar'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
