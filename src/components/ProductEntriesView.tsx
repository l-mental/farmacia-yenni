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
    <div className="flex flex-col h-full min-h-0 gap-3">
      {/* Compact Toolbar + Totals */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 bg-[#edf6f2] border border-[#b8d3c9] px-3 py-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[260px]">
          <div className="flex items-center gap-2 border border-[#9fc4b7] bg-white px-2.5 py-1.5 flex-1 min-w-[200px] max-w-sm">
            <Search className="w-3.5 h-3.5 text-[#3f967f] shrink-0" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar código, producto, proveedor o Nº factura..."
              className="w-full text-[13px] text-slate-900 bg-transparent focus:outline-none"
            />
          </div>

          <select
            value={providerFilter}
            onChange={(e) => setProviderFilter(e.target.value)}
            className="px-2.5 py-1.5 text-[13px] border border-[#9fc4b7] bg-white text-slate-800 focus:outline-none"
          >
            <option value="ALL">Todos los proveedores</option>
            {providers.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <div className="hidden lg:flex items-center gap-3 text-[12px] text-slate-700 pl-2">
            <span>
              Neto:{' '}
              <strong className="text-[#1f5e4d]">
                {formatMoney(summary.netTotal, config.moneda)}
              </strong>
            </span>
            <span>·</span>
            <span>
              Unds: <strong>{summary.totalUnits}</strong>
            </span>
            <span>·</span>
            <span>
              Desc:{' '}
              <strong className="text-emerald-800">
                {formatMoney(summary.totalDiscount, config.moneda)}
              </strong>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#225849] bg-white hover:bg-[#e3f2ec] border border-[#9fc4b7] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar CSV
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-white bg-[#3f967f] hover:bg-[#2f7a66] border border-[#2f7a66] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Registrar Ingreso
          </button>
        </div>
      </div>

      {/* Spreadsheet Grid Table with Grab-to-Drag Panning */}
      <div className="flex-1 min-h-0 border border-[#b8d3c9] bg-white overflow-hidden">
        <DraggableScrollArea maxHeightClass="h-full">
          <table className="excel-table w-full text-left border-collapse text-[11.5px] leading-tight whitespace-nowrap">
            <thead className="sticky top-0 z-20">
              <tr className="bg-[#3f967f] text-white font-bold uppercase text-[10.5px] tracking-wide">
                <th className="py-2 px-2 sticky left-0 z-30 bg-[#3f967f] text-center">
                  Código
                </th>
                <th className="py-2 px-2">Laboratorio</th>
                <th className="py-2 px-2.5 min-w-[260px]">Nombre Comercial</th>
                <th className="py-2 px-2">Nombre Genérico</th>
                <th className="py-2 px-2">Presentación</th>
                <th className="py-2 px-2 text-center">Fec. Ingre.</th>
                <th className="py-2 px-2">Proveedor</th>
                <th className="py-2 px-2 text-center">Nº Fac. Prov</th>
                <th className="py-2 px-2">Lote</th>
                <th className="py-2 px-2 text-center">Fec. Venc.</th>
                <th className="py-2 px-2 text-center">Venc.</th>
                <th className="py-2 px-2 text-right">Cant</th>
                <th className="py-2 px-2 text-right">Prec. Unit</th>
                <th className="py-2 px-2 text-right">Precio</th>
                <th className="py-2 px-2 text-right">%Dcto</th>
                <th className="py-2 px-2 text-right">Total Desc</th>
                <th className="py-2 px-2 text-right">Total Neto</th>
                <th className="py-2 px-2 text-right">Increm.</th>
                <th className="py-2 px-2 text-right">Prec/Venta</th>
                <th className="py-2 px-2 text-right">Prec. Fact</th>
                <th className="py-2 px-2 text-right">Ganancia</th>
                <th className="py-2 px-2 text-center">Reg. Fac</th>
              </tr>
            </thead>
            <tbody>
              {filteredEntries.map((entry) => {
                const exp = evaluateExpiry(entry.fecVenc);
                const isExpired = exp.status === 'expired';
                return (
                  <tr
                    key={entry.id}
                    className="group bg-white hover:bg-[#f1f9f6]"
                  >
                    <td className="py-1 px-2 text-center font-bold text-white bg-[#3f967f] group-hover:bg-[#358570] sticky left-0 z-10">
                      {entry.codigo}
                    </td>
                    <td className="py-1 px-2 text-slate-800">{entry.laboratorio}</td>
                    <td
                      className="py-1 px-2.5 text-slate-900 max-w-[300px] truncate"
                      title={entry.nombreComercial}
                    >
                      {entry.nombreComercial}
                    </td>
                    <td className="py-1 px-2 text-slate-700 text-center">
                      {entry.nombreGenerico || '0'}
                    </td>
                    <td className="py-1 px-2 text-slate-700 text-center">
                      {entry.presentacion}
                    </td>
                    <td className="py-1 px-2 text-center text-slate-800">
                      {formatDateES(entry.fecIngreso)}
                    </td>
                    <td className="py-1 px-2 text-slate-800 text-center">
                      {entry.proveedor}
                    </td>
                    <td className="py-1 px-2 text-center text-slate-800">
                      {entry.numFacProv}
                    </td>
                    <td className="py-1 px-2 text-center text-slate-700">
                      {entry.lote || ''}
                    </td>
                    <td className="py-1 px-2 text-center text-slate-800">
                      {formatDateES(entry.fecVenc)}
                    </td>
                    <td
                      className={`py-1 px-2 text-center font-bold ${
                        isExpired
                          ? 'bg-white text-slate-900'
                          : 'bg-[#73cf38] text-slate-900'
                      }`}
                    >
                      {exp.daysRemaining !== null && exp.daysRemaining > 0
                        ? exp.daysRemaining
                        : 'VENCIDO'}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-900">
                      {entry.cantidad}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-900">
                      {formatNumber(entry.precUnit, entry.precUnit % 1 === 0 ? 0 : 2)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-900">
                      {formatNumber(entry.subtotal, entry.subtotal % 1 === 0 ? 0 : 1)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-800">
                      {entry.porcDcto > 0 ? `${entry.porcDcto}%` : ''}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-800">
                      {formatNumber(entry.totalDesc, 1)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-900 font-bold">
                      {formatNumber(entry.totalNeto, 1)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-800">
                      {entry.porcIncrem}%
                    </td>
                    <td className="py-1 px-2 text-right font-bold text-slate-900 bg-[#cde2f5]">
                      {formatNumber(entry.precVenta, 2)}
                    </td>
                    <td className="py-1 px-2 text-right text-slate-900">
                      {formatNumber(entry.precFact, 2)}
                    </td>
                    <td className="py-1 px-2 text-right font-bold text-slate-900 bg-[#ffff66]">
                      {formatNumber(entry.ganancia, 2)}
                    </td>
                    <td className="py-1 px-2 text-center font-bold text-slate-900 bg-[#c9e8dc]">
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#9fc4b7] w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
          >
            <div className="px-5 py-3 bg-[#3f967f] text-white flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase">
                Registrar Ingreso de Producto
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto sheet-scroll space-y-4 text-[13px]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Código *
                  </label>
                  <input
                    type="text"
                    required
                    list="catalog-codes"
                    value={form.codigo}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    placeholder="Ej. 00330"
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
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
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Laboratorio *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.laboratorio}
                    onChange={(e) =>
                      setForm({ ...form, laboratorio: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Presentación
                  </label>
                  <input
                    type="text"
                    value={form.presentacion}
                    onChange={(e) =>
                      setForm({ ...form, presentacion: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombre Comercial *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nombreComercial}
                    onChange={(e) =>
                      setForm({ ...form, nombreComercial: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nombre Genérico
                  </label>
                  <input
                    type="text"
                    value={form.nombreGenerico}
                    onChange={(e) =>
                      setForm({ ...form, nombreGenerico: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
              </div>

              <div className="border-t border-[#d4e7df] pt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Proveedor *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.proveedor}
                    onChange={(e) =>
                      setForm({ ...form, proveedor: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Nº Fac. Proveedor
                  </label>
                  <input
                    type="text"
                    value={form.numFacProv}
                    onChange={(e) =>
                      setForm({ ...form, numFacProv: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Lote
                  </label>
                  <input
                    type="text"
                    value={form.lote}
                    onChange={(e) => setForm({ ...form, lote: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fecha de Ingreso
                  </label>
                  <input
                    type="date"
                    value={form.fecIngreso}
                    onChange={(e) =>
                      setForm({ ...form, fecIngreso: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Fecha de Vencimiento *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.fecVenc}
                    onChange={(e) => setForm({ ...form, fecVenc: e.target.value })}
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
              </div>

              <div className="border-t border-[#d4e7df] pt-3 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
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
                    className="w-full px-2.5 py-1.5 border border-[#b8d3c9]"
                  />
                </div>
              </div>

              <div className="border border-[#b8d3c9] grid grid-cols-2 sm:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-[#b8d3c9] text-xs">
                <div className="p-2.5 bg-white">
                  <span className="text-slate-600 block">Subtotal</span>
                  <strong className="text-sm">
                    {formatMoney(previewFinancials.subtotal, config.moneda)}
                  </strong>
                </div>
                <div className="p-2.5 bg-white">
                  <span className="text-slate-600 block">Total Neto</span>
                  <strong className="text-sm">
                    {formatMoney(previewFinancials.totalNeto, config.moneda)}
                  </strong>
                </div>
                <div className="p-2.5 bg-white">
                  <span className="text-slate-600 block">Prec. Fact</span>
                  <strong className="text-sm">
                    {formatMoney(previewFinancials.precFact, config.moneda)}
                  </strong>
                </div>
                <div className="p-2.5 bg-[#cde2f5]">
                  <span className="text-slate-800 block font-bold">Prec/Venta</span>
                  <strong className="text-sm">
                    {formatMoney(previewFinancials.precVenta, config.moneda)}
                  </strong>
                </div>
                <div className="p-2.5 bg-[#ffff66]">
                  <span className="text-slate-800 block font-bold">Ganancia</span>
                  <strong className="text-sm">
                    {formatMoney(previewFinancials.ganancia, config.moneda)}
                  </strong>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#b8d3c9] bg-[#edf6f2] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-1.5 text-xs font-bold text-slate-700 bg-white border border-[#9fc4b7] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-1.5 text-xs font-bold text-white bg-[#3f967f] hover:bg-[#2f7a66] cursor-pointer"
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
