import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FilePlus2,
  GripVertical,
  Minus,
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
  formatNumber,
  round2,
} from '../utils/pharmacyMath';
import { DraggableScrollArea } from './DraggableScrollArea';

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
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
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
    return list.slice(0, 80);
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

  const handleRowDrop = (targetIdx: number) => {
    if (draggedIdx === null || draggedIdx === targetIdx) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    onUpdateDraft((prev) => {
      const copy = [...prev.items];
      const [moved] = copy.splice(draggedIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...prev, items: copy };
    });
    setDraggedIdx(null);
    setDragOverIdx(null);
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

  return (
    <div className="flex flex-col gap-3">
      {/* Top Action Bar matching classic pharmacy workflow */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-[#edf6f2] border border-[#b8d3c9] px-3 py-2">
        <div className="flex items-center gap-2 flex-1 min-w-[240px] max-w-md relative bg-white border border-[#9fc4b7] px-2.5 py-1.5">
          <Search className="w-3.5 h-3.5 text-[#3f967f] shrink-0" />
          <input
            type="text"
            value={quickQuery}
            onChange={(e) => setQuickQuery(e.target.value)}
            placeholder="Agregar rápido por código o producto..."
            className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
          />
          {quickSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-[#3f967f] shadow-xl z-40 divide-y divide-[#d4e7df] max-h-72 overflow-y-auto sheet-scroll">
              {quickSuggestions.map((item) => (
                <button
                  key={item.codigo}
                  type="button"
                  onClick={() => {
                    addProductToCart(item);
                    setQuickQuery('');
                  }}
                  className="w-full px-3 py-2 text-left hover:bg-[#e3f2ec] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-white bg-[#3f967f] px-1.5 py-0.5">
                        {item.codigo}
                      </span>
                      <span className="text-[12px] font-bold text-slate-900 truncate">
                        {item.nombreComercial}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {item.laboratorio} · Disp:{' '}
                      <strong
                        className={
                          item.disponible <= 0 ? 'text-red-600' : 'text-slate-800'
                        }
                      >
                        {item.disponible}
                      </strong>
                    </p>
                  </div>
                  <span className="text-[12px] font-bold text-slate-900 shrink-0">
                    {formatMoney(item.precioVenta, config.moneda)}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#1f5e4d] bg-white hover:bg-[#dff1ea] border border-[#9fc4b7] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            Imprimir
          </button>
          <button
            type="button"
            onClick={onNewInvoice}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#1f5e4d] bg-white hover:bg-[#dff1ea] border border-[#9fc4b7] cursor-pointer whitespace-nowrap"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            Nueva factura
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12px] font-bold text-white bg-[#2f7a66] hover:bg-[#236151] border border-[#236151] cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Guardar venta
          </button>
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-[12px] font-bold uppercase text-white bg-[#3f967f] hover:bg-[#2f7a66] border border-[#2f7a66] shadow-sm cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Agregar Productos
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`no-print flex items-center justify-between gap-3 px-3.5 py-2 border text-[13px] ${
            feedback.type === 'success'
              ? 'bg-[#e3f5e8] border-[#6ec837] text-[#1a5228]'
              : 'bg-red-50 border-red-400 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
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
            className="p-0.5 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Printable Invoice Sheet Matching Screenshot 2 */}
      <div className="print-container bg-white border border-[#9fc4b7] p-4 sm:p-5 space-y-3">
        {/* Top Metadata Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-5 text-[#2c7a64] space-y-0.5 text-[13px] font-bold">
            <p>C. Dirección: {config.direccion}</p>
            <p>Teléfono: {config.telefono}</p>
            <p>NIT: {config.nit}</p>
          </div>

          <div className="lg:col-span-7">
            <table className="excel-table w-full text-[13px] border-collapse">
              <tbody>
                <tr>
                  <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-2.5 py-1 w-32">
                    FACTURA Nº:
                  </td>
                  <td className="px-2.5 py-1 bg-white font-bold text-slate-900">
                    <span className="text-slate-400 font-normal mr-4">
                      {draft.serie}
                    </span>
                    <span className="text-[15px]">{draft.numFactura}</span>
                  </td>
                  <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-2.5 py-1 w-20">
                    FECHA:
                  </td>
                  <td className="px-2 py-0.5 bg-white w-44">
                    <input
                      type="datetime-local"
                      value={draft.fecha}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          fecha: e.target.value,
                        }))
                      }
                      className="w-full text-[12px] font-bold text-slate-900 text-right bg-transparent focus:outline-none"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-2.5 py-1">
                    Cliente:
                  </td>
                  <td colSpan={3} className="px-2.5 py-0.5 bg-white">
                    <input
                      type="text"
                      value={draft.cliente}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          cliente: e.target.value,
                        }))
                      }
                      placeholder="Nombre del cliente / S/N"
                      className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
                    />
                  </td>
                </tr>
                <tr>
                  <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-2.5 py-1">
                    C.I./Nit:
                  </td>
                  <td className="px-2.5 py-0.5 bg-white">
                    <input
                      type="text"
                      value={draft.ciNit}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          ciNit: e.target.value,
                        }))
                      }
                      placeholder="0"
                      className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
                    />
                  </td>
                  <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-2.5 py-1">
                    Tel.:
                  </td>
                  <td className="px-2.5 py-0.5 bg-white">
                    <input
                      type="text"
                      value={draft.telefono}
                      onChange={(e) =>
                        onUpdateDraft((prev) => ({
                          ...prev,
                          telefono: e.target.value,
                        }))
                      }
                      placeholder="Opcional"
                      className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
                    />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Classic Emerald Control Strip */}
        <div className="bg-[#3f967f] h-3 w-full" />
        <table className="excel-table w-full text-[13px] border-collapse">
          <tbody>
            <tr>
              <td className="bg-[#e3f2ec] px-2.5 py-1 text-right font-bold text-slate-800 w-24">
                <div className="flex items-center justify-end gap-1">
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
                    className="w-12 text-right bg-white border border-[#9fc4b7] px-1 py-0.5 text-[12px]"
                  />
                  <span>%</span>
                </div>
              </td>
              <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-3 py-1 w-32">
                Forma Pago:
              </td>
              <td className="bg-white px-2.5 py-1">
                <select
                  value={draft.formaPago}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      formaPago: e.target.value as PaymentMethod,
                    }))
                  }
                  className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                >
                  {PAYMENT_METHODS.map((method) => (
                    <option key={method} value={method}>
                      {method}
                    </option>
                  ))}
                </select>
              </td>
              <td className="bg-[#e3f2ec] font-bold text-[#1f5e4d] px-3 py-1 w-24">
                Personal:
              </td>
              <td className="bg-white px-2.5 py-1 w-56">
                <select
                  value={draft.personal}
                  onChange={(e) =>
                    onUpdateDraft((prev) => ({
                      ...prev,
                      personal: e.target.value,
                    }))
                  }
                  className="w-full bg-transparent text-[13px] text-slate-900 focus:outline-none"
                >
                  {Array.from(new Set([draft.personal, ...config.personalList]))
                    .filter(Boolean)
                    .map((person) => (
                      <option key={person} value={person}>
                        {person}
                      </option>
                    ))}
                </select>
              </td>
            </tr>
          </tbody>
        </table>

        {/* Invoice Items Spreadsheet with Drag-to-Reorder */}
        <DraggableScrollArea maxHeightClass="max-h-[460px]">
          <table className="excel-table w-full text-left border-collapse text-[13px]">
            <thead className="sticky top-0 z-10">
              <tr className="bg-[#3f967f] text-white font-bold text-[12px]">
                <th className="py-1.5 px-1.5 w-12 text-center">#</th>
                <th className="py-1.5 px-2 w-20 text-center">Código</th>
                <th className="py-1.5 px-3 min-w-[260px]">Producto</th>
                <th className="py-1.5 px-2 w-32 text-right">Cantidad</th>
                <th className="py-1.5 px-2 w-28 text-right">Precio Unid.</th>
                <th className="py-1.5 px-2 w-28 text-right">total Producto</th>
                <th className="py-1.5 px-2 w-24 text-right bg-[#111827] text-white border-[#111827]">
                  SOBRANTE
                </th>
                <th className="no-print py-1.5 px-1.5 w-10 text-center">×</th>
              </tr>
            </thead>
            <tbody>
              {draft.items.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="py-12 text-center text-sm text-slate-500 bg-white"
                  >
                    Factura vacía. Use <strong>Agregar Productos</strong> o el buscador superior.
                  </td>
                </tr>
              ) : (
                draft.items.map((item, idx) => {
                  const inv = inventoryMap.get(item.codigo);
                  const currentStock = inv?.disponible ?? 0;
                  const sobrante = currentStock - item.cantidad;
                  const lineTotal = round2(item.cantidad * item.precUnit);
                  const isOverStock = sobrante < 0;
                  const isDragTarget = dragOverIdx === idx && draggedIdx !== idx;

                  return (
                    <tr
                      key={item.codigo}
                      draggable
                      onDragStart={() => setDraggedIdx(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setDragOverIdx(idx);
                      }}
                      onDrop={() => handleRowDrop(idx)}
                      onDragEnd={() => {
                        setDraggedIdx(null);
                        setDragOverIdx(null);
                      }}
                      className={`bg-white hover:bg-[#f1f9f6] ${
                        isDragTarget ? 'outline-2 outline-[#3f967f]' : ''
                      } ${draggedIdx === idx ? 'opacity-50' : ''}`}
                    >
                      <td
                        className="py-1 px-1.5 text-center text-slate-500 cursor-grab active:cursor-grabbing whitespace-nowrap"
                        title="Arrastrar para reordenar fila"
                      >
                        <span className="inline-flex items-center gap-0.5">
                          <GripVertical className="no-print w-3.5 h-3.5 text-slate-400" />
                          <span>{idx + 1}</span>
                        </span>
                      </td>
                      <td className="py-1 px-2 text-center text-slate-900 font-bold">
                        {item.codigo}
                      </td>
                      <td className="py-1 px-3 text-slate-900">
                        <span>{item.nombreComercial}</span>
                        {isOverStock && (
                          <span className="ml-2 text-[11px] font-bold text-red-600">
                            (Stock disp: {currentStock})
                          </span>
                        )}
                      </td>
                      <td className="py-1 px-1.5 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQty(item.codigo, item.cantidad - 1)
                            }
                            className="no-print w-6 h-6 flex items-center justify-center border border-[#9fc4b7] bg-[#edf6f2] hover:bg-[#d2eae0] text-[#1f5e4d] cursor-pointer"
                            aria-label="Restar"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.cantidad}
                            onChange={(e) =>
                              updateItemQty(item.codigo, Number(e.target.value))
                            }
                            className={`w-14 px-1 py-0.5 text-right border text-[13px] ${
                              isOverStock
                                ? 'border-red-500 bg-red-50 text-red-700 font-bold'
                                : 'border-[#b8d3c9] bg-white text-slate-900'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQty(item.codigo, item.cantidad + 1)
                            }
                            className="no-print w-6 h-6 flex items-center justify-center border border-[#9fc4b7] bg-[#edf6f2] hover:bg-[#d2eae0] text-[#1f5e4d] cursor-pointer"
                            aria-label="Sumar"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                      <td className="py-1 px-1.5 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.1"
                          value={item.precUnit}
                          onChange={(e) =>
                            updateItemPrice(item.codigo, Number(e.target.value))
                          }
                          className="w-20 px-1.5 py-0.5 text-right border border-[#b8d3c9] bg-white text-[13px]"
                        />
                      </td>
                      <td className="py-1 px-2 text-right text-slate-900 font-bold">
                        {formatNumber(lineTotal, lineTotal % 1 === 0 ? 0 : 2)}
                      </td>
                      <td
                        className={`py-1 px-2 text-right font-bold ${
                          isOverStock
                            ? 'bg-[#ff1a1a] text-white'
                            : 'bg-[#ffff66] text-slate-900'
                        }`}
                      >
                        {sobrante}
                      </td>
                      <td className="no-print py-1 px-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeItem(item.codigo)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Quitar"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </DraggableScrollArea>

        {/* Bottom Classic Totals Block */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pt-1">
          <div className="text-[12px] text-slate-600 space-y-0.5">
            <p className="font-bold text-[#2c7a64]">
              Emisión: {formatDateTimeES(draft.fecha)} · Personal: {draft.personal}
            </p>
            <p>
              Ítems: <strong>{draft.items.length}</strong> · Unidades:{' '}
              <strong>
                {draft.items.reduce((acc, i) => acc + i.cantidad, 0)}
              </strong>{' '}
              · Arrastre el ícono ⋮⋮ para reordenar filas.
            </p>
          </div>

          <table className="excel-table w-full sm:w-72 border-collapse text-[13px]">
            <tbody>
              <tr>
                <td className="bg-[#3f967f] text-white font-bold px-3 py-1.5 w-32">
                  SUB. TOTAL
                </td>
                <td className="bg-white text-right font-bold text-slate-900 px-3 py-1.5">
                  {formatNumber(subtotal, subtotal % 1 === 0 ? 0 : 2)}
                </td>
              </tr>
              <tr>
                <td className="bg-[#3f967f] text-white font-bold px-3 py-1.5">
                  D%:
                </td>
                <td className="bg-white text-right font-bold text-slate-900 px-3 py-1.5">
                  {formatNumber(discountAmount, discountAmount % 1 === 0 ? 0 : 2)}
                </td>
              </tr>
              <tr>
                <td className="bg-[#3f967f] text-white font-bold px-3 py-1.5">
                  TOTAL:
                </td>
                <td className="bg-[#c9e8dc] text-right font-bold text-slate-900 text-[15px] px-3 py-1.5">
                  {formatNumber(total, 1)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* Product Picker Modal */}
      {pickerOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-[#9fc4b7] w-full max-w-4xl max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-3 bg-[#3f967f] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase">
                Agregar Productos — Factura Nº {draft.numFactura}
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 border-b border-[#b8d3c9] bg-[#edf6f2]">
              <div className="flex items-center gap-2 bg-white border border-[#9fc4b7] px-3 py-1.5">
                <Search className="w-4 h-4 text-[#3f967f]" />
                <input
                  type="text"
                  autoFocus
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Buscar por código, nombre comercial, genérico o laboratorio..."
                  className="w-full text-[13px] text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <DraggableScrollArea maxHeightClass="flex-1 min-h-0">
              <table className="excel-table w-full text-left border-collapse text-[12px]">
                <thead className="sticky top-0 z-10 bg-[#3f967f] text-white font-bold uppercase text-[11px]">
                  <tr>
                    <th className="py-2 px-2 text-center">Código</th>
                    <th className="py-2 px-2.5">Nombre Comercial</th>
                    <th className="py-2 px-2">Laboratorio</th>
                    <th className="py-2 px-2 text-right">Disp.</th>
                    <th className="py-2 px-2 text-center">Vencimiento</th>
                    <th className="py-2 px-2 text-right">Precio</th>
                    <th className="py-2 px-2 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCatalog.map((item) => {
                    const expiry = evaluateExpiry(item.fecVenc);
                    const inCart = draft.items.find((c) => c.codigo === item.codigo);
                    return (
                      <tr key={item.codigo} className="bg-white hover:bg-[#f1f9f6]">
                        <td className="py-1.5 px-2 text-center font-bold text-white bg-[#3f967f]">
                          {item.codigo}
                        </td>
                        <td className="py-1.5 px-2.5 text-slate-900">
                          {item.nombreComercial}
                        </td>
                        <td className="py-1.5 px-2 text-slate-700">
                          {item.laboratorio}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold bg-[#ffc000] text-slate-900">
                          {item.disponible}
                        </td>
                        <td
                          className={`py-1.5 px-2 text-center font-bold text-[11px] ${
                            expiry.status === 'expired' || expiry.status === 'no_date'
                              ? 'bg-[#ff1a1a] text-white'
                              : expiry.status === 'expiring_soon'
                              ? 'bg-[#ffe600] text-slate-900'
                              : 'bg-[#73cf38] text-slate-900'
                          }`}
                        >
                          {expiry.label}
                        </td>
                        <td className="py-1.5 px-2 text-right font-bold bg-[#ffff7a] text-slate-900">
                          {formatNumber(item.precioVenta, item.precioVenta % 1 === 0 ? 0 : 2)}
                        </td>
                        <td className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            disabled={item.disponible <= 0}
                            onClick={() => addProductToCart(item)}
                            className={`px-3 py-1 text-[11px] font-bold whitespace-nowrap ${
                              item.disponible <= 0
                                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                                : 'bg-[#3f967f] text-white hover:bg-[#2f7a66] cursor-pointer'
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
            </DraggableScrollArea>
          </div>
        </div>
      )}
    </div>
  );
};
