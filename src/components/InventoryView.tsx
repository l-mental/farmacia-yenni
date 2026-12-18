import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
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

interface InventoryViewProps {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  onUpdateItem: (item: InventoryItem) => void;
  onAddItem: (item: InventoryItem) => void;
}

type InventoryFilter = 'all' | 'low_stock' | 'out_of_stock' | 'expiring' | 'expired';

export const InventoryView: React.FC<InventoryViewProps> = ({
  config,
  inventory,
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
    if (!editingItem) return;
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
    <div className="space-y-5">
      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
            <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar código, nombre comercial o genérico..."
                className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
              />
            </div>

            <select
              value={labFilter}
              onChange={(e) => setLabFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none"
            >
              <option value="ALL">Todos los laboratorios</option>
              {laboratories.map((lab) => (
                <option key={lab} value={lab}>
                  {lab}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Nuevo Producto
            </button>
          </div>
        </div>

        {/* Segmented Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'low_stock', label: 'Stock Bajo' },
                { id: 'out_of_stock', label: 'Agotados' },
                { id: 'expiring', label: 'Por Vencer (≤90d)' },
                { id: 'expired', label: 'Vencidos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  statusFilter === tab.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs text-slate-500 font-mono">
            Mostrando {filteredItems.length} de {inventory.length} productos
          </span>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-teal-800 text-white text-xs font-semibold">
                <th className="py-2.5 px-3">Código</th>
                <th className="py-2.5 px-3">Laboratorio</th>
                <th className="py-2.5 px-3">Nombre Comercial</th>
                <th className="py-2.5 px-3 text-right">Entradas</th>
                <th className="py-2.5 px-3 text-right bg-amber-600/90">Disponible</th>
                <th className="py-2.5 px-3 text-right">Mín</th>
                <th className="py-2.5 px-3 text-right">Máx</th>
                <th className="py-2.5 px-3 text-right">Precio</th>
                <th className="py-2.5 px-3">Fec. Venc.</th>
                <th className="py-2.5 px-3">Alerta</th>
                <th className="py-2.5 px-3 text-right">Días</th>
                <th className="py-2.5 px-3 text-center">Editar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-sm text-slate-500">
                    No se encontraron productos con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredItems.map((item) => {
                  const expiry = evaluateExpiry(item.fecVenc);
                  const isOut = item.disponible === 0;
                  const isLow = !isOut && item.min > 0 && item.disponible <= item.min;

                  return (
                    <tr
                      key={item.codigo}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-2 px-3 font-mono text-xs font-semibold text-teal-800">
                        {item.codigo}
                      </td>
                      <td className="py-2 px-3 text-xs font-medium text-slate-600 whitespace-nowrap">
                        {item.laboratorio}
                      </td>
                      <td className="py-2 px-3">
                        <div className="font-medium text-slate-900">
                          {item.nombreComercial}
                        </div>
                        <div className="text-xs text-slate-500">
                          {item.presentacion}
                          {item.nombreGenerico ? ` · ${item.nombreGenerico}` : ''}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-slate-600">
                        {item.entradas}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-mono font-bold ${
                          isOut
                            ? 'bg-red-50 text-red-700'
                            : isLow
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-amber-50/70 text-slate-900'
                        }`}
                      >
                        {item.disponible}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs text-slate-600">
                        {item.min}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs text-slate-600">
                        {item.max ?? '—'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold text-slate-900 bg-yellow-50/80 whitespace-nowrap">
                        {formatMoney(item.precioVenta, config.moneda)}
                      </td>
                      <td className="py-2 px-3 font-mono text-xs text-slate-700 whitespace-nowrap">
                        {formatDateES(item.fecVenc)}
                      </td>
                      <td className="py-2 px-3 text-xs whitespace-nowrap">
                        {expiry.status === 'expired' && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-red-700">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {expiry.label}
                          </span>
                        )}
                        {expiry.status === 'expiring_soon' && (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-700">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            {expiry.label}
                          </span>
                        )}
                        {expiry.status === 'valid' && (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            {expiry.label}
                          </span>
                        )}
                        {expiry.status === 'no_date' && (
                          <span className="text-slate-400">{expiry.label}</span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right font-mono text-xs text-slate-600">
                        {expiry.daysRemaining !== null ? expiry.daysRemaining : '—'}
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            setIsCreating(false);
                            setEditingItem({ ...item });
                          }}
                          className="p-1.5 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-md transition-colors"
                          title="Editar producto"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit / New Product Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveModal}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {isCreating
                  ? 'Registrar Nuevo Producto en Catálogo'
                  : `Editar Producto ${editingItem.codigo}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsCreating(false);
                }}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Laboratorio
                </label>
                <input
                  type="text"
                  value={editingItem.laboratorio}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, laboratorio: e.target.value })
                  }
                  placeholder="Ej. BAGO, LCH, TERBOL"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Precio de Venta ({config.moneda})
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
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
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Fecha de Vencimiento
                </label>
                <input
                  type="date"
                  value={editingItem.fecVenc}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, fecVenc: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setIsCreating(false);
                }}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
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
