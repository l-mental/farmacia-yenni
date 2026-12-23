import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Search,
  X,
} from 'lucide-react';
import { InventoryItem, PharmacyConfig } from '../types/pharmacy';
import {
  downloadCSV,
  evaluateExpiry,
  formatDateES,
  formatNumber,
} from '../utils/pharmacyMath';
import { DraggableScrollArea } from './DraggableScrollArea';

interface InventoryViewProps {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  canEdit: boolean;
  onUpdateItem: (item: InventoryItem) => void;
  onAddItem: (item: InventoryItem) => void;
}

type InventoryFilter = 'all' | 'low_stock' | 'out_of_stock' | 'expiring' | 'expired';

export const InventoryView: React.FC<InventoryViewProps> = ({
  config,
  inventory,
  canEdit,
  onUpdateItem,
  onAddItem,
}) => {
  const [search, setSearch] = useState('');
  const [labFilter, setLabFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<InventoryFilter>('all');
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const laboratories = useMemo(() => {
    const set = new Set(inventory.map((i) => i.laboratorio).filter(Boolean));
    return Array.from(set).sort();
  }, [inventory]);

  const counts = useMemo(() => {
    let low = 0;
    let out = 0;
    let expiring = 0;
    let expired = 0;
    for (const item of inventory) {
      if (item.disponible === 0) out += 1;
      else if (item.min > 0 && item.disponible <= item.min) low += 1;
      const exp = evaluateExpiry(item.fecVenc);
      if (exp.status === 'expiring_soon') expiring += 1;
      if (exp.status === 'expired') expired += 1;
    }
    return { total: inventory.length, low, out, expiring, expired };
  }, [inventory]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (labFilter !== 'ALL' && item.laboratorio !== labFilter) return false;
      if (q) {
        const matches =
          item.codigo.toLowerCase().includes(q) ||
          item.nombreComercial.toLowerCase().includes(q) ||
          item.nombreGenerico.toLowerCase().includes(q) ||
          item.laboratorio.toLowerCase().includes(q);
        if (!matches) return false;
      }

      const expiry = evaluateExpiry(item.fecVenc);
      if (statusFilter === 'low_stock') {
        return item.disponible > 0 && item.min > 0 && item.disponible <= item.min;
      }
      if (statusFilter === 'out_of_stock') {
        return item.disponible === 0;
      }
      if (statusFilter === 'expiring') {
        return expiry.status === 'expiring_soon';
      }
      if (statusFilter === 'expired') {
        return expiry.status === 'expired';
      }
      return true;
    });
  }, [inventory, search, labFilter, statusFilter]);

  const handleExportCSV = () => {
    const headers = [
      'CODIGO',
      'LABORATORIO',
      'NOMBRE COMERCIAL',
      'NOMBRE GENERICO',
      'PRESENTACION',
      'ENTRADAS',
      'DISPONIBLE',
      'MIN',
      'MAX',
      'PRECIO',
      'FEC/VENCI',
      'ALERTA',
      'DIAS',
    ];
    const rows = filteredItems.map((item) => {
      const expiry = evaluateExpiry(item.fecVenc);
      return [
        item.codigo,
        item.laboratorio,
        item.nombreComercial,
        item.nombreGenerico,
        item.presentacion,
        item.entradas,
        item.disponible,
        item.min,
        item.max ?? '',
        item.precioVenta,
        formatDateES(item.fecVenc),
        expiry.label,
        expiry.daysRemaining ?? '',
      ];
    });
    downloadCSV('inventario_farmacia.csv', headers, rows);
  };

  const openNewProductModal = () => {
    setIsCreating(true);
    setEditingItem({
      codigo: '',
      laboratorio: '',
      nombreComercial: '',
      nombreGenerico: '',
      presentacion: 'Comprimidos',
      entradas: 0,
      disponible: 0,
      min: 5,
      max: null,
      precioVenta: 0,
      fecVenc: '',
    });
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem || !canEdit) return;
    if (!editingItem.codigo.trim() || !editingItem.nombreComercial.trim()) return;

    const normalized: InventoryItem = {
      ...editingItem,
      codigo: editingItem.codigo.trim().padStart(5, '0'),
      laboratorio: editingItem.laboratorio.trim().toUpperCase(),
      nombreComercial: editingItem.nombreComercial.trim().toUpperCase(),
    };

    if (isCreating) {
      onAddItem(normalized);
    } else {
      onUpdateItem(normalized);
    }
    setEditingItem(null);
    setIsCreating(false);
  };

  return (
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Compact Toolbar Matching Spreadsheet Aesthetic */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#edf6f2] border border-[#b8d3c9] px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2 border border-[#9fc4b7] bg-white px-2.5 py-1.5 flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#3f967f] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, nombre comercial o genérico..."
              className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          <select
            value={labFilter}
            onChange={(e) => setLabFilter(e.target.value)}
            className="px-2.5 py-1.5 text-[13px] border border-[#9fc4b7] bg-white text-slate-800 focus:outline-none"
          >
            <option value="ALL">Todos los laboratorios</option>
            {laboratories.map((lab) => (
              <option key={lab} value={lab}>
                {lab}
              </option>
            ))}
          </select>

          <div className="inline-flex flex-wrap items-center border border-[#9fc4b7] bg-white divide-x divide-[#b8d3c9]">
            {(
              [
                { id: 'all', label: `Todos (${counts.total})` },
                { id: 'low_stock', label: `Bajo (${counts.low})` },
                { id: 'out_of_stock', label: `Agotado (${counts.out})` },
                { id: 'expiring', label: `≤90d (${counts.expiring})` },
                { id: 'expired', label: `Vencido (${counts.expired})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1.5 text-[12px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#3f967f] text-white'
                    : 'text-slate-700 hover:bg-[#e3f2ec]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden xl:inline text-[12px] text-slate-600 mr-1">
            Arrastre para desplazar · {filteredItems.length} filas
          </span>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#225849] bg-white hover:bg-[#e3f2ec] border border-[#9fc4b7] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-white bg-[#3f967f] hover:bg-[#2f7a66] border border-[#2f7a66] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nuevo Producto
            </button>
          )}
        </div>
      </div>

      {/* Spreadsheet Grid Table with Grab-to-Drag Scroll */}
      <div className="flex-1 min-h-0 border border-[#b8d3c9] bg-white overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          <table className="excel-table w-full text-left border-collapse text-[12px] leading-tight">
            <thead className="sticky top-0 z-20">
              <tr className="bg-[#3f967f] text-white font-bold uppercase text-[11px] tracking-wide whitespace-nowrap">
                <th className="py-2 px-2 sticky left-0 z-30 bg-[#3f967f] w-16 text-center">
                  Código
                </th>
                <th className="py-2 px-2.5 min-w-[115px]">Laboratorio</th>
                <th className="py-2 px-2.5 min-w-[270px]">Nombre Comercial</th>
                <th className="py-2 px-2 text-right w-20">Entradas</th>
                <th className="py-2 px-2 text-right w-20">Disp.</th>
                <th className="py-2 px-2 text-right w-14">Mín</th>
                <th className="py-2 px-2 text-right w-14">Máx</th>
                <th className="py-2 px-2 text-right w-20">Precio</th>
                <th className="py-2 px-2.5 text-center w-24">Fec/Venci</th>
                <th className="py-2 px-2.5 text-center min-w-[145px]">Alerta</th>
                <th className="py-2 px-2 text-right w-16">Días</th>
                {canEdit && (
                  <th className="py-2 px-2 text-center w-14">Editar</th>
                )}
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 12 : 11}
                    className="py-12 text-center text-sm text-slate-500 bg-white"
                  >
                    No se encontraron productos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const expiry = evaluateExpiry(item.fecVenc);
                  const isExpiredOrEmpty =
                    expiry.status === 'expired' || expiry.status === 'no_date';
                  const isSoon = expiry.status === 'expiring_soon';
                  const alertText =
                    expiry.status === 'valid'
                      ? `FALTAN ${expiry.daysRemaining} DIAS`
                      : expiry.status === 'expiring_soon'
                      ? `FALTAN ${expiry.daysRemaining} DIAS`
                      : expiry.status === 'expired'
                      ? expiry.daysRemaining === 0
                        ? 'VENCE HOY'
                        : `VENCIDO HACE ${Math.abs(expiry.daysRemaining ?? 0)} D`
                      : 'SIN FECHA';

                  return (
                    <tr
                      key={item.codigo}
                      className="group bg-white hover:bg-[#f1f9f6]"
                    >
                      <td className="py-1 px-2 text-center font-bold text-white bg-[#3f967f] group-hover:bg-[#358570] sticky left-0 z-10 whitespace-nowrap">
                        {item.codigo}
                      </td>
                      <td className="py-1 px-2.5 text-slate-800 whitespace-nowrap">
                        {item.laboratorio}
                      </td>
                      <td className="py-1 px-2.5 font-normal text-slate-900 whitespace-nowrap">
                        {item.nombreComercial}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-900 whitespace-nowrap">
                        {item.entradas}
                      </td>
                      <td
                        className={`py-1 px-2 text-right font-bold whitespace-nowrap ${
                          item.disponible === 0
                            ? 'bg-[#ffc000] text-slate-900'
                            : item.min > 0 && item.disponible <= item.min
                            ? 'bg-[#ff9900] text-slate-900'
                            : 'bg-[#ffc000] text-slate-900'
                        }`}
                      >
                        {item.disponible}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-800 whitespace-nowrap">
                        {item.min}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-800 whitespace-nowrap">
                        {item.max ?? ''}
                      </td>
                      <td className="py-1 px-2 text-right font-bold text-slate-900 bg-[#ffff7a] whitespace-nowrap">
                        {formatNumber(item.precioVenta, item.precioVenta % 1 === 0 ? 0 : 2)}
                      </td>
                      <td className="py-1 px-2 text-center text-slate-800 whitespace-nowrap">
                        {item.fecVenc ? formatDateES(item.fecVenc) : ''}
                      </td>
                      <td
                        className={`py-1 px-2 text-center font-bold text-[11px] whitespace-nowrap ${
                          isExpiredOrEmpty
                            ? 'bg-[#ff1a1a] text-white'
                            : isSoon
                            ? 'bg-[#ffe600] text-slate-900'
                            : 'bg-[#73cf38] text-slate-900'
                        }`}
                      >
                        {alertText}
                      </td>
                      <td className="py-1 px-2 text-right text-slate-800 whitespace-nowrap">
                        {expiry.daysRemaining !== null ? expiry.daysRemaining : '—'}
                      </td>
                      {canEdit && (
                        <td className="py-1 px-2 text-center whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCreating(false);
                              setEditingItem({ ...item });
                            }}
                            className="p-1 text-[#2f7a66] hover:bg-[#d8eee6] rounded cursor-pointer"
                            title="Editar producto"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </DraggableScrollArea>
      </div>

      {/* Edit / New Product Modal */}
      {editingItem && canEdit && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-[#9fc4b7] w-full max-w-2xl overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3 bg-[#3f967f] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase">
                {isCreating
                  ? 'Registrar Nuevo Producto en Inventario'
                  : `Editar Producto ${editingItem.codigo}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsCreating(false);
                }}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-[13px]">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Código *
                </label>
                <input
                  type="text"
                  required
                  disabled={!isCreating}
                  value={editingItem.codigo}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, codigo: e.target.value })
                  }
                  placeholder="Ej. 02801"
                  className="w-full px-3 py-1.5 border border-[#b8d3c9] disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Laboratorio
                </label>
                <input
                  type="text"
                  value={editingItem.laboratorio}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, laboratorio: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre Comercial *
                </label>
                <input
                  type="text"
                  required
                  value={editingItem.nombreComercial}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      nombreComercial: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Nombre Genérico
                </label>
                <input
                  type="text"
                  value={editingItem.nombreGenerico}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      nombreGenerico: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={editingItem.presentacion}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      presentacion: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Stock Disponible
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingItem.disponible}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      disponible: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Precio Venta ({config.moneda})
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={editingItem.precioVenta}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      precioVenta: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9] bg-[#ffffd6]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Stock Mínimo
                </label>
                <input
                  type="number"
                  min={0}
                  value={editingItem.min}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      min: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Fecha de Vencimiento
                </label>
                <input
                  type="date"
                  value={editingItem.fecVenc}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, fecVenc: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border border-[#b8d3c9]"
                />
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#b8d3c9] bg-[#edf6f2] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsCreating(false);
                }}
                className="px-4 py-1.5 text-xs font-bold text-slate-700 bg-white border border-[#9fc4b7] hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 text-xs font-bold text-white bg-[#3f967f] hover:bg-[#2f7a66] cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
