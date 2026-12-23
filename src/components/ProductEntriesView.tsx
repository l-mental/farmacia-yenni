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
import { DraggableScrollArea } from './DraggableScrollArea';

interface ProductEntriesViewProps {
  config: PharmacyConfig;
  defaultPersonal: string;
  entries: ProductEntry[];
  inventory: InventoryItem[];
  nextRegFac: number;
  onAddEntry: (payload: NewEntryPayload) => void;
}

export const ProductEntriesView: React.FC<ProductEntriesViewProps> = ({
  config,
  defaultPersonal,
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
    personal: defaultPersonal,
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

  const summary = useMemo(() => {
    const netTotal = filteredEntries.reduce((acc, e) => acc + e.totalNeto, 0);
    const totalUnits = filteredEntries.reduce((acc, e) => acc + e.cantidad, 0);
    const totalDiscount = filteredEntries.reduce((acc, e) => acc + e.totalDesc, 0);
    return { netTotal, totalUnits, totalDiscount };
  }, [filteredEntries]);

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
      personal: defaultPersonal,
      regFac: form.regFac || nextRegFac,
    });
    setModalOpen(false);
    setForm({
      codigo: '',
      laboratorio: '',
      nombreComercial: '',
      nombreGenerico: '',
      presentacion: 'Comprimidos',
      personal: defaultPersonal,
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
      const exp = evaluateExpiry(e.fecVenc, undefined, config.alertSettings.expiryDaysThreshold);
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
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] px-3.5 py-3 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] rounded-lg px-3 py-2 min-h-[38px] flex-1 min-w-[180px] sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, producto, proveedor o Nº factura..."
              className="w-full text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 bg-transparent focus:outline-none"
            />
          </div>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-2 min-h-[38px] text-xs rounded-lg border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-800 dark:text-slate-200 focus:outline-none"
          >
            <option value="ALL">Todos los proveedores</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="hidden xl:flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 pl-2 tabular-nums">
            <span>
              Neto:{' '}
              <strong className="text-[#0f766e] dark:text-[#2dd4bf]">
                {formatMoney(summary.netTotal, config.moneda)}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Unds: <strong className="text-slate-900 dark:text-white">{summary.totalUnits}</strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Desc:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatMoney(summary.totalDiscount, config.moneda)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 shrink-0" />
            CSV
          </button>
          <button
            type="button"
            onClick={() => {
              setForm((prev) => ({
                ...prev,
                personal: defaultPersonal,
                regFac: nextRegFac,
              }));
              setModalOpen(true);
            }}
            className="flex-[2] sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            Registrar Ingreso
          </button>
        </div>
      </div>

      {/* Table with Grab-to-Drag Scroll */}
      <div className="flex-1 min-h-0 rounded-xl border border-slate-200 dark:border-[#1c2b42] bg-white dark:bg-[#0c1422] overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          <table className="w-full text-left border-collapse text-xs tabular-nums whitespace-nowrap">
            <thead className="sticky top-0 z-20 bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
              <tr className="border-b border-slate-200 dark:border-[#22344f]">
                <th className="py-2.5 px-3 sticky left-0 z-30 bg-slate-100 dark:bg-[#142033] text-center">
                  Código
                </th>
                <th className="py-2.5 px-3">Laboratorio</th>
                <th className="py-2.5 px-3 min-w-[240px]">Nombre Comercial</th>
                <th className="py-2.5 px-3">Presentación</th>
                <th className="py-2.5 px-3 text-center">Fec. Ingreso</th>
                <th className="py-2.5 px-3">Proveedor</th>
                <th className="py-2.5 px-3 text-center">Nº Fac.</th>
                <th className="py-2.5 px-3 text-center">Fec. Venc.</th>
                <th className="py-2.5 px-3 text-center">Venc.</th>
                <th className="py-2.5 px-3 text-right">Cant</th>
                <th className="py-2.5 px-3 text-right">P. Unit</th>
                <th className="py-2.5 px-3 text-right">%Dcto</th>
                <th className="py-2.5 px-3 text-right">Total Neto</th>
                <th className="py-2.5 px-3 text-right">Increm.</th>
                <th className="py-2.5 px-3 text-right">Prec. Venta</th>
                <th className="py-2.5 px-3 text-right">Ganancia</th>
                <th className="py-2.5 px-3 text-center">Reg. Fac</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1a283e]">
              {filteredEntries.map((entry) => {
                const exp = evaluateExpiry(
                  entry.fecVenc,
                  undefined,
                  config.alertSettings.expiryDaysThreshold
                );
                const isExpired = exp.status === 'expired';
                return (
                  <tr
                    key={entry.id}
                    className="group hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                  >
                    <td className="py-2 px-3 text-center font-bold text-[#0f766e] dark:text-[#2dd4bf] bg-white dark:bg-[#0c1422] group-hover:bg-slate-50 dark:group-hover:bg-[#131f33] sticky left-0 z-10">
                      {entry.codigo}
                    </td>
                    <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                      {entry.laboratorio}
                    </td>
                    <td
                      className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100 max-w-[280px] truncate"
                      title={entry.nombreComercial}
                    >
                      {entry.nombreComercial}
                    </td>
                    <td className="py-2 px-3 text-slate-500 dark:text-slate-400">
                      {entry.presentacion}
                    </td>
                    <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-300">
                      {formatDateES(entry.fecIngreso)}
                    </td>
                    <td className="py-2 px-3 text-slate-700 dark:text-slate-200">
                      {entry.proveedor}
                    </td>
                    <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-300">
                      {entry.numFacProv}
                    </td>
                    <td className="py-2 px-3 text-center text-slate-600 dark:text-slate-300">
                      {formatDateES(entry.fecVenc)}
                    </td>
                    <td
                      className={`py-2 px-3 text-center font-semibold ${
                        isExpired
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {exp.daysRemaining !== null && exp.daysRemaining > 0
                        ? `${exp.daysRemaining} d`
                        : 'Vencido'}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-800 dark:text-slate-200">
                      {entry.cantidad}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-300">
                      {formatNumber(entry.precUnit, entry.precUnit % 1 === 0 ? 0 : 2)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                      {entry.porcDcto > 0 ? `${entry.porcDcto}%` : '—'}
                    </td>
                    <td className="py-2 px-3 text-right font-semibold text-slate-900 dark:text-white">
                      {formatNumber(entry.totalNeto, 1)}
                    </td>
                    <td className="py-2 px-3 text-right text-slate-500 dark:text-slate-400">
                      {entry.porcIncrem}%
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-sky-700 dark:text-sky-300">
                      {formatNumber(entry.precVenta, 2)}
                    </td>
                    <td className="py-2 px-3 text-right font-bold text-amber-600 dark:text-amber-400">
                      {formatNumber(entry.ganancia, 2)}
                    </td>
                    <td className="py-2 px-3 text-center font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                      {entry.regFac}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </DraggableScrollArea>
      </div>

      {/* Register Product Entry Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Registrar Ingreso / Compra de Producto
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto sheet-scroll space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Código *
                  </label>
                  <input
                    type="text"
                    required
                    list="catalog-codes"
                    value={form.codigo}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="Ej. 00330"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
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
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Laboratorio *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.laboratorio}
                    onChange={(e) =>
                      setForm({ ...form, laboratorio: e.target.value })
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
                    value={form.presentacion}
                    onChange={(e) =>
                      setForm({ ...form, presentacion: e.target.value })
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
                    value={form.nombreComercial}
                    onChange={(e) =>
                      setForm({ ...form, nombreComercial: e.target.value })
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
                    value={form.nombreGenerico}
                    onChange={(e) =>
                      setForm({ ...form, nombreGenerico: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-[#1e2d45] pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Proveedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.proveedor}
                    onChange={(e) =>
                      setForm({ ...form, proveedor: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nº Fac. Proveedor
                  </label>
                  <input
                    type="text"
                    value={form.numFacProv}
                    onChange={(e) =>
                      setForm({ ...form, numFacProv: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Lote
                  </label>
                  <input
                    type="text"
                    value={form.lote}
                    onChange={(e) => setForm({ ...form, lote: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha de Ingreso
                  </label>
                  <input
                    type="date"
                    value={form.fecIngreso}
                    onChange={(e) =>
                      setForm({ ...form, fecIngreso: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Fecha de Vencimiento *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.fecVenc}
                    onChange={(e) => setForm({ ...form, fecVenc: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                  />
                </div>
              </div>

              <div className="border-t border-slate-200 dark:border-[#1e2d45] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    % Dcto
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    % Increm.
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
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 dark:border-[#24354f] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 dark:divide-[#24354f] text-xs overflow-hidden tabular-nums">
                <div className="p-3 bg-slate-50 dark:bg-[#131e30]">
                  <span className="text-slate-500 dark:text-slate-400 block">Subtotal</span>
                  <strong className="text-sm text-slate-900 dark:text-white">
                    {formatMoney(previewFinancials.subtotal, config.moneda)}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-[#131e30]">
                  <span className="text-slate-500 dark:text-slate-400 block">Total Neto</span>
                  <strong className="text-sm text-slate-900 dark:text-white">
                    {formatMoney(previewFinancials.totalNeto, config.moneda)}
                  </strong>
                </div>
                <div className="p-3 bg-slate-50 dark:bg-[#131e30]">
                  <span className="text-slate-500 dark:text-slate-400 block">Prec. Fact</span>
                  <strong className="text-sm text-slate-900 dark:text-white">
                    {formatMoney(previewFinancials.precFact, config.moneda)}
                  </strong>
                </div>
                <div className="p-3 bg-sky-50 dark:bg-sky-500/15">
                  <span className="text-sky-700 dark:text-sky-300 block font-semibold">
                    Prec. Venta
                  </span>
                  <strong className="text-sm text-sky-900 dark:text-sky-200">
                    {formatMoney(previewFinancials.precVenta, config.moneda)}
                  </strong>
                </div>
                <div className="p-3 bg-amber-50 dark:bg-amber-500/15">
                  <span className="text-amber-700 dark:text-amber-300 block font-semibold">
                    Ganancia
                  </span>
                  <strong className="text-sm text-amber-900 dark:text-amber-200">
                    {formatMoney(previewFinancials.ganancia, config.moneda)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 min-h-[40px] text-xs font-bold rounded-lg text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer"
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
