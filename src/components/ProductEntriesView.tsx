import React, { useMemo, useState } from 'react';
import { Download, Plus, Search, X } from 'lucide-react';
import { NewEntryPayload } from '../hooks/usePharmacyStore';
import { InventoryItem, PharmacyConfig, ProductEntry } from '../types/pharmacy';
import {
  calculateEntryFinancials,
  downloadCSV,
  evaluateExpiry,
  formatDateES,
  formatMoney,
  formatNumber,
} from '../utils/pharmacyMath';

interface ProductEntriesViewProps {
  config: PharmacyConfig;
  entries: ProductEntry[];
  inventory: InventoryItem[];
  nextRegFac: number;
  onAddEntry: (payload: NewEntryPayload) => void;
}

export const ProductEntriesView: React.FC<ProductEntriesViewProps> = ({
  config,
  entries,
  inventory,
  nextRegFac,
  onAddEntry,
}) => {
  const [search, setSearch] = useState('');
  const [providerFilter, setProviderFilter] = useState('ALL');
  const [modalOpen, setModalOpen] = useState(false);

  const todayISO = new Date().toISOString().split('T')[0];

  const [form, setForm] = useState<NewEntryPayload>({
    codigo: '',
    laboratorio: '',
    nombreComercial: '',
    nombreGenerico: '',
    presentacion: 'Comprimidos',
    personal: config.defaultPersonal,
    fecIngreso: todayISO,
    proveedor: '',
    numFacProv: '',
    lote: '',
    fecVenc: '',
    cantidad: 10,
    precUnit: 0,
    porcDcto: 0,
    porcIncrem: 30,
    regFac: nextRegFac,
  });

  const providers = useMemo(() => {
    const set = new Set(entries.map((e) => e.proveedor).filter(Boolean));
    return Array.from(set).sort();
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (providerFilter !== 'ALL' && entry.proveedor !== providerFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.codigo.toLowerCase().includes(q) ||
        entry.nombreComercial.toLowerCase().includes(q) ||
        entry.laboratorio.toLowerCase().includes(q) ||
        entry.proveedor.toLowerCase().includes(q) ||
        entry.numFacProv.toLowerCase().includes(q) ||
        String(entry.regFac).includes(q)
      );
    });
  }, [entries, search, providerFilter]);

  const previewFinancials = useMemo(() => {
    return calculateEntryFinancials(
      form.cantidad,
      form.precUnit,
      form.porcDcto,
      form.porcIncrem
    );
  }, [form.cantidad, form.precUnit, form.porcDcto, form.porcIncrem]);

  const handleCodeChange = (rawCode: string) => {
    const padded = rawCode.trim().padStart(5, '0');
    const existing = inventory.find(
      (i) => i.codigo === rawCode.trim() || i.codigo === padded
    );
    if (existing) {
      setForm((prev) => ({
        ...prev,
        codigo: rawCode,
        laboratorio: existing.laboratorio,
        nombreComercial: existing.nombreComercial,
        nombreGenerico: existing.nombreGenerico,
        presentacion: existing.presentacion,
      }));
    } else {
      setForm((prev) => ({ ...prev, codigo: rawCode }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.codigo.trim() || !form.nombreComercial.trim()) return;
    onAddEntry({
      ...form,
      regFac: form.regFac || nextRegFac,
    });
    setModalOpen(false);
    setForm({
      codigo: '',
      laboratorio: '',
      nombreComercial: '',
      nombreGenerico: '',
      presentacion: 'Comprimidos',
      personal: config.defaultPersonal,
      fecIngreso: todayISO,
      proveedor: '',
      numFacProv: '',
      lote: '',
      fecVenc: '',
      cantidad: 10,
      precUnit: 0,
      porcDcto: 0,
      porcIncrem: 30,
      regFac: nextRegFac + 1,
    });
  };

  const handleExportCSV = () => {
    const headers = [
      'CODIGO',
      'LABORATORIO',
      'NOMBRE COMERCIAL',
      'NOMBRE GENERICO',
      'PRESENTACION',
      'PERSONAL',
      'FEC. INGRESO',
      'PROVEEDOR',
      'Nº FAC. PROV.',
      'LOTE',
      'FEC. VENC.',
      'VENCIMIENTO',
      'CANTIDAD',
      'PREC. UNIT',
      'PRECIO',
      '%DCTO',
      'TOTAL DESC',
      'TOTAL NETO',
      'INCREM.',
      'PREC/VENTA',
      'PREC. FACT',
      'GANANCIA',
      'REG. FAC',
    ];
    const rows = filteredEntries.map((e) => {
      const exp = evaluateExpiry(e.fecVenc);
      return [
        e.codigo,
        e.laboratorio,
        e.nombreComercial,
        e.nombreGenerico,
        e.presentacion,
        e.personal,
        formatDateES(e.fecIngreso),
        e.proveedor,
        e.numFacProv,
        e.lote,
        formatDateES(e.fecVenc),
        exp.daysRemaining !== null && exp.daysRemaining > 0
          ? exp.daysRemaining
          : 'VENCIDO',
        e.cantidad,
        e.precUnit,
        e.subtotal,
        `${e.porcDcto}%`,
        e.totalDesc,
        e.totalNeto,
        `${e.porcIncrem}%`,
        e.precVenta,
        e.precFact,
        e.ganancia,
        e.regFac,
      ];
    });
    downloadCSV('ingreso_de_productos.csv', headers, rows);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 bg-slate-50/70 flex-1 min-w-[220px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, producto, proveedor o Nº factura..."
              className="w-full text-sm text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white text-slate-700 focus:outline-none"
          >
            <option value="ALL">Todos los proveedores</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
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
            onClick={() => {
              setForm((prev) => ({ ...prev, regFac: nextRegFac }));
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Registrar Ingreso
          </button>
        </div>
      </div>

      {/* Entries Spreadsheet Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-teal-800 text-white font-semibold whitespace-nowrap">
                <th className="py-2.5 px-2.5">Código</th>
                <th className="py-2.5 px-2.5">Laboratorio</th>
                <th className="py-2.5 px-2.5">Nombre Comercial</th>
                <th className="py-2.5 px-2.5">Genérico</th>
                <th className="py-2.5 px-2.5">Presentación</th>
                <th className="py-2.5 px-2.5">Fec. Ing.</th>
                <th className="py-2.5 px-2.5">Proveedor</th>
                <th className="py-2.5 px-2.5">Nº Fac. Prov</th>
                <th className="py-2.5 px-2.5">Lote</th>
                <th className="py-2.5 px-2.5">Fec. Venc.</th>
                <th className="py-2.5 px-2.5 text-center">Vencimiento</th>
                <th className="py-2.5 px-2.5 text-right">Cant</th>
                <th className="py-2.5 px-2.5 text-right">Prec. Unit</th>
                <th className="py-2.5 px-2.5 text-right">Precio</th>
                <th className="py-2.5 px-2.5 text-right">%Dcto</th>
                <th className="py-2.5 px-2.5 text-right">Tot. Desc</th>
                <th className="py-2.5 px-2.5 text-right">Total Neto</th>
                <th className="py-2.5 px-2.5 text-right">Increm.</th>
                <th className="py-2.5 px-2.5 text-right bg-sky-800">Prec/Venta</th>
                <th className="py-2.5 px-2.5 text-right">Prec. Fact</th>
                <th className="py-2.5 px-2.5 text-right bg-amber-600">Ganancia</th>
                <th className="py-2.5 px-2.5 text-right">Reg. Fac</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredEntries.map((entry) => {
                const exp = evaluateExpiry(entry.fecVenc);
                const isExpired = exp.status === 'expired';
                return (
                  <tr
                    key={entry.id}
                    className="hover:bg-slate-50/90 transition-colors whitespace-nowrap"
                  >
                    <td className="py-2 px-2.5 font-mono font-semibold text-teal-800">
                      {entry.codigo}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">{entry.laboratorio}</td>
                    <td className="py-2 px-2.5 font-medium text-slate-900 max-w-[260px] truncate" title={entry.nombreComercial}>
                      {entry.nombreComercial}
                    </td>
                    <td className="py-2 px-2.5 text-slate-500">
                      {entry.nombreGenerico || '—'}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">{entry.presentacion}</td>
                    <td className="py-2 px-2.5 font-mono text-slate-600">
                      {formatDateES(entry.fecIngreso)}
                    </td>
                    <td className="py-2 px-2.5 text-slate-700">{entry.proveedor}</td>
                    <td className="py-2 px-2.5 font-mono text-slate-700">
                      {entry.numFacProv}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-500">
                      {entry.lote || '—'}
                    </td>
                    <td className="py-2 px-2.5 font-mono text-slate-700">
                      {formatDateES(entry.fecVenc)}
                    </td>
                    <td
                      className={`py-2 px-2.5 text-center font-mono font-semibold ${
                        isExpired
                          ? 'text-red-700 bg-red-50'
                          : 'text-emerald-700 bg-emerald-50/80'
                      }`}
                    >
                      {exp.daysRemaining !== null && exp.daysRemaining > 0
                        ? exp.daysRemaining
                        : 'VENCIDO'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-900">
                      {entry.cantidad}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                      {formatNumber(entry.precUnit)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                      {formatNumber(entry.subtotal)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-600">
                      {entry.porcDcto > 0 ? `${entry.porcDcto}%` : '—'}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-600">
                      {formatNumber(entry.totalDesc, 1)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-semibold text-slate-900">
                      {formatNumber(entry.totalNeto, 1)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                      {entry.porcIncrem}%
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-sky-900 bg-sky-50/90">
                      {formatNumber(entry.precVenta)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                      {formatNumber(entry.precFact)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono font-bold text-amber-900 bg-amber-50">
                      {formatNumber(entry.ganancia)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono text-slate-700">
                      {entry.regFac}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Product Entry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Nuevo Ingreso de Producto
                </h3>
                <p className="text-xs text-slate-500">
                  Calcula automáticamente costo neto, precio de venta y suma el stock al inventario.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Código *
                  </label>
                  <input
                    type="text"
                    required
                    list="catalog-codes"
                    value={form.codigo}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="Ej. 00330"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                  <datalist id="catalog-codes">
                    {inventory.map((i) => (
                      <option key={i.codigo} value={i.codigo}>
                        {i.nombreComercial}
                      </option>
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Laboratorio *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.laboratorio}
                    onChange={(e) =>
                      setForm({ ...form, laboratorio: e.target.value })
                    }
                    placeholder="Ej. BAGO, BQS, CHICCO"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Presentación
                  </label>
                  <input
                    type="text"
                    value={form.presentacion}
                    onChange={(e) =>
                      setForm({ ...form, presentacion: e.target.value })
                    }
                    placeholder="jarabe, Comprimidos, vial..."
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
                    value={form.nombreComercial}
                    onChange={(e) =>
                      setForm({ ...form, nombreComercial: e.target.value })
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
                    value={form.nombreGenerico}
                    onChange={(e) =>
                      setForm({ ...form, nombreGenerico: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Proveedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.proveedor}
                    onChange={(e) =>
                      setForm({ ...form, proveedor: e.target.value })
                    }
                    placeholder="Ej. CAIMP, TERBOL"
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Nº Factura Proveedor
                  </label>
                  <input
                    type="text"
                    value={form.numFacProv}
                    onChange={(e) =>
                      setForm({ ...form, numFacProv: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Lote
                  </label>
                  <input
                    type="text"
                    value={form.lote}
                    onChange={(e) => setForm({ ...form, lote: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fecha de Ingreso
                  </label>
                  <input
                    type="date"
                    value={form.fecIngreso}
                    onChange={(e) =>
                      setForm({ ...form, fecIngreso: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Fecha de Vencimiento *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.fecVenc}
                    onChange={(e) => setForm({ ...form, fecVenc: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Reg. Fac Interno
                  </label>
                  <input
                    type="number"
                    value={form.regFac}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        regFac: Number(e.target.value) || nextRegFac,
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Financial Inputs */}
              <div className="border-t border-slate-200 pt-4 grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Cantidad *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={form.cantidad}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cantidad: Math.max(1, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Prec. Unit ({config.moneda}) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    required
                    value={form.precUnit}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        precUnit: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    % Descuento
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.1"
                    value={form.porcDcto}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        porcDcto: Math.min(
                          100,
                          Math.max(0, Number(e.target.value) || 0)
                        ),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    % Incremento
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="1"
                    value={form.porcIncrem}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        porcIncrem: Math.max(0, Number(e.target.value) || 0),
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
                  />
                </div>
              </div>

              {/* Calculated Preview Bar */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Subtotal Bruto</span>
                  <span className="font-mono font-semibold text-slate-900 text-sm">
                    {formatMoney(previewFinancials.subtotal, config.moneda)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Total Neto</span>
                  <span className="font-mono font-semibold text-slate-900 text-sm">
                    {formatMoney(previewFinancials.totalNeto, config.moneda)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Prec. Fact (Costo)</span>
                  <span className="font-mono font-semibold text-slate-900 text-sm">
                    {formatMoney(previewFinancials.precFact, config.moneda)}
                  </span>
                </div>
                <div>
                  <span className="text-sky-700 font-semibold block">Prec. Venta</span>
                  <span className="font-mono font-bold text-sky-900 text-sm">
                    {formatMoney(previewFinancials.precVenta, config.moneda)}
                  </span>
                </div>
                <div>
                  <span className="text-amber-700 font-semibold block">Ganancia/Und</span>
                  <span className="font-mono font-bold text-amber-900 text-sm">
                    {formatMoney(previewFinancials.ganancia, config.moneda)}
                  </span>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg"
              >
                Guardar Ingreso y Sumar Stock
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
