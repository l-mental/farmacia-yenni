import React, { useMemo, useState } from 'react';
import {
  Bell,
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
  formatMoney,
} from '../utils/pharmacyMath';
import { DraggableScrollArea } from './DraggableScrollArea';

interface InventoryViewProps {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  canEdit: boolean;
  onUpdateItem: (item: InventoryItem) => void;
  onAddItem: (item: InventoryItem) => void;
  onOpenAlerts: () => void;
}

type InventoryFilter = 'all' | 'low_stock' | 'out_of_stock' | 'expiring' | 'expired';

export const InventoryView: React.FC<InventoryViewProps> = ({
  config,
  inventory,
  canEdit,
  onUpdateItem,
  onAddItem,
  onOpenAlerts,
}) => {
  const [search, setSearch] = useState('');
  const [labFilter, setLabFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState<InventoryFilter>('all');
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);

  const thresholdDays = config.alertSettings.expiryDaysThreshold || 90;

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
      const exp = evaluateExpiry(item.fecVenc, undefined, thresholdDays);
      if (exp.status === 'expiring_soon') expiring += 1;
      if (exp.status === 'expired') expired += 1;
    }
    return { total: inventory.length, low, out, expiring, expired };
  }, [inventory, thresholdDays]);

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

      const expiry = evaluateExpiry(item.fecVenc, undefined, thresholdDays);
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
  }, [inventory, search, labFilter, statusFilter, thresholdDays]);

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
      const expiry = evaluateExpiry(item.fecVenc, undefined, thresholdDays);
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
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] px-3.5 py-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] rounded-lg px-3 py-2 flex-1 min-w-[180px] sm:max-w-sm min-h-[38px]">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, nombre comercial o genérico..."
              className="w-full text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-transparent focus:outline-none"
            />
          </div>

          <select
            value={labFilter}
            onChange={(e) => setLabFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 min-h-[38px] text-xs rounded-lg border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-800 dark:text-slate-200 focus:outline-none"
          >
            <option value="ALL">Todos los laboratorios</option>
            {laboratories.map((lab) => (
              <option key={lab} value={lab}>
                {lab}
              </option>
            ))}
          </select>

          <div className="flex flex-wrap items-center gap-1.5 w-full xl:w-auto">
            {(
              [
                { id: 'all', label: `Todos (${counts.total})` },
                { id: 'low_stock', label: `Bajo (${counts.low})` },
                { id: 'out_of_stock', label: `Agotado (${counts.out})` },
                { id: 'expiring', label: `≤${thresholdDays}d (${counts.expiring})` },
                { id: 'expired', label: `Vencido (${counts.expired})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-2.5 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-[#0d9488] text-white'
                    : 'bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-[#22344f] hover:bg-slate-200/70 dark:hover:bg-[#1d2d45]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenAlerts}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            Alertas PDF
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            CSV
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={openNewProductModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              Nuevo Producto
            </button>
          )}
        </div>
      </div>

      {/* Table with Grab-to-Drag Scroll */}
      <div className="flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-[#1c2b42] bg-white dark:bg-[#0c1422] overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          <table className="w-full text-left border-collapse text-xs tabular-nums whitespace-nowrap">
            <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
              <tr className="border-b border-slate-200 dark:border-[#22344f]">
                <th className="py-2.5 px-3 sticky left-0 z-30 bg-slate-100 dark:bg-[#142033] text-center w-20">
                  Código
                </th>
                <th className="py-2.5 px-3 min-w-[120px]">Laboratorio</th>
                <th className="py-2.5 px-3 min-w-[260px]">Nombre Comercial</th>
                <th className="py-2.5 px-3 text-right">Entradas</th>
                <th className="py-2.5 px-3 text-right">Disponible</th>
                <th className="py-2.5 px-3 text-right">Mín</th>
                <th className="py-2.5 px-3 text-right">Máx</th>
                <th className="py-2.5 px-3 text-right">Precio</th>
                <th className="py-2.5 px-3 text-center">Fec. Venc.</th>
                <th className="py-2.5 px-3 text-center min-w-[140px]">Estado</th>
                <th className="py-2.5 px-3 text-right">Días</th>
                {canEdit && <th className="py-2.5 px-3 text-center">Editar</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1a283e]">
              {filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan={canEdit ? 12 : 11}
                    className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
                  >
                    No se encontraron productos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const expiry = evaluateExpiry(item.fecVenc, undefined, thresholdDays);
                  const isOut = item.disponible === 0;
                  const isLow = !isOut && item.min > 0 && item.disponible <= item.min;

                  return (
                    <tr
                      key={item.codigo}
                      className="group hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                    >
                      <td className="py-2 px-3 text-center font-bold text-[#0f766e] dark:text-[#2dd4bf] bg-white dark:bg-[#0c1422] group-hover:bg-slate-50 dark:group-hover:bg-[#131f33] sticky left-0 z-10">
                        {item.codigo}
                      </td>
                      <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                        {item.laboratorio}
                      </td>
                      <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                        {item.nombreComercial}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                        {item.entradas}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-bold ${
                          isOut
                            ? 'text-red-600 dark:text-red-400'
                            : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {item.disponible}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                        {item.min}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                        {item.max ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-white">
                        {formatMoney(item.precioVenta, config.moneda)}
                      </td>
                      <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-300">
                        {item.fecVenc ? formatDateES(item.fecVenc) : '—'}
                      </td>
                      <td
                        className={`py-2 px-3 text-center font-semibold ${
                          expiry.status === 'expired'
                            ? 'text-red-600 dark:text-red-400'
                            : expiry.status === 'expiring_soon'
                            ? 'text-amber-600 dark:text-amber-400'
                            : expiry.status === 'no_date'
                            ? 'text-slate-400 dark:text-slate-500'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {expiry.label}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                        {expiry.daysRemaining !== null ? expiry.daysRemaining : '—'}
                      </td>
                      {canEdit && (
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setIsCreating(false);
                              setEditingItem({ ...item });
                            }}
                            className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#0d9488] dark:hover:text-[#2dd4bf] hover:bg-slate-200/60 dark:hover:bg-[#1e2d45] cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4">
          <form
            onSubmit={handleSaveModal}
            className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between shrink-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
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
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1e2d45] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto sheet-scroll grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] disabled:opacity-60"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Laboratorio
                </label>
                <input
                  type="text"
                  value={editingItem.laboratorio}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, laboratorio: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Fecha de Vencimiento
                </label>
                <input
                  type="date"
                  value={editingItem.fecVenc}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, fecVenc: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsCreating(false);
                }}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[40px] text-xs font-bold rounded-lg text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer"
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
