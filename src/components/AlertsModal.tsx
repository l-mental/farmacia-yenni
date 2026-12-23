import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  FileText,
  PackageX,
  Printer,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { AlertSettings, PharmacyConfig, PublicUser } from '../types/pharmacy';
import {
  InventoryAlertSummary,
  formatDateES,
  formatMoney,
} from '../utils/pharmacyMath';
import { AlertsPrintReport } from './AlertsPrintReport';

interface AlertsModalProps {
  open: boolean;
  config: PharmacyConfig;
  currentUser: PublicUser;
  alerts: InventoryAlertSummary;
  generatedAt: string;
  isAdmin: boolean;
  nextAlertSeconds: number;
  onClose: () => void;
  onSaveSettings: (settings: AlertSettings) => void;
  onPrintPdf: () => void;
  onGoToInventory: () => void;
}

type AlertTab = 'all' | 'stock' | 'expiry' | 'preview' | 'settings';

const INTERVAL_PRESETS = [
  { value: 1, label: '1 min (prueba)' },
  { value: 5, label: '5 min' },
  { value: 15, label: '15 min' },
  { value: 30, label: '30 min' },
  { value: 60, label: '1 hora' },
  { value: 120, label: '2 horas' },
  { value: 240, label: '4 horas' },
];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AlertsModal: React.FC<AlertsModalProps> = ({
  open,
  config,
  currentUser,
  alerts,
  generatedAt,
  isAdmin,
  nextAlertSeconds,
  onClose,
  onSaveSettings,
  onPrintPdf,
  onGoToInventory,
}) => {
  const [tab, setTab] = useState<AlertTab>('all');
  const [draftSettings, setDraftSettings] = useState<AlertSettings>(config.alertSettings);
  const [savedFlag, setSavedFlag] = useState(false);

  if (!open) return null;

  const showStock = tab === 'all' || tab === 'stock';
  const showExpiry = tab === 'all' || tab === 'expiry';

  const handleOpenSettings = () => {
    setDraftSettings(config.alertSettings);
    setSavedFlag(false);
    setTab('settings');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...draftSettings,
      intervalMinutes: Math.max(1, Math.min(1440, Math.round(draftSettings.intervalMinutes || 30))),
      expiryDaysThreshold: Math.max(
        7,
        Math.min(365, Math.round(draftSettings.expiryDaysThreshold || 90))
      ),
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2200);
  };

  const expiryValueAtRisk = [...alerts.expired, ...alerts.expiringSoon].reduce(
    (sum, x) => sum + x.item.disponible * x.item.precioVenta,
    0
  );

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5">
      <div className="w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                Alertas de Stock Bajo y Vencimientos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {config.alertSettings.enabled ? (
                  <span className="tabular-nums">
                    Aviso automático cada {config.alertSettings.intervalMinutes} min · Próximo en{' '}
                    <strong className="text-amber-600 dark:text-amber-400">
                      {formatCountdown(nextAlertSeconds)}
                    </strong>
                  </span>
                ) : (
                  <span>Avisos automáticos desactivados por el administrador</span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onPrintPdf}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-bold rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1e2d45] cursor-pointer"
              aria-label="Cerrar alertas"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="px-5 py-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 border-b border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#0c1422] shrink-0">
          <div className="rounded-lg p-3 border border-red-200 dark:border-red-500/25 bg-red-50/80 dark:bg-red-500/10">
            <p className="text-[11px] font-semibold text-red-700 dark:text-red-300">Agotados</p>
            <p className="text-xl font-bold text-red-800 dark:text-red-200 tabular-nums mt-0.5">
              {alerts.outOfStock.length}
            </p>
          </div>
          <div className="rounded-lg p-3 border border-amber-200 dark:border-amber-500/25 bg-amber-50/80 dark:bg-amber-500/10">
            <p className="text-[11px] font-semibold text-amber-800 dark:text-amber-300">
              Stock Bajo
            </p>
            <p className="text-xl font-bold text-amber-900 dark:text-amber-200 tabular-nums mt-0.5">
              {alerts.lowStock.length}
            </p>
          </div>
          <div className="rounded-lg p-3 border border-rose-200 dark:border-rose-500/25 bg-rose-50/80 dark:bg-rose-500/10">
            <p className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">Vencidos</p>
            <p className="text-xl font-bold text-rose-800 dark:text-rose-200 tabular-nums mt-0.5">
              {alerts.expired.length}
            </p>
          </div>
          <div className="rounded-lg p-3 border border-teal-200 dark:border-teal-500/25 bg-teal-50/80 dark:bg-teal-500/10">
            <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
              Por Vencer (≤{config.alertSettings.expiryDaysThreshold}d)
            </p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="text-xl font-bold text-teal-900 dark:text-teal-200 tabular-nums">
                {alerts.expiringSoon.length}
              </span>
              <span className="text-[11px] text-teal-700 dark:text-teal-300 tabular-nums truncate">
                {formatMoney(expiryValueAtRisk, config.moneda)}
              </span>
            </div>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="px-5 py-2.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#111b2b] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="inline-flex flex-wrap items-center gap-1">
            {(
              [
                { id: 'all', label: `Todas (${alerts.totalCount})` },
                { id: 'stock', label: `Stock (${alerts.stockAlertsCount})` },
                { id: 'expiry', label: `Vencimientos (${alerts.expiryAlertsCount})` },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-[#0d9488] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1b2940]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'preview'
                  ? 'bg-[#0d9488] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1b2940]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Vista previa PDF
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={handleOpenSettings}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                tab === 'settings'
                  ? 'bg-[#0d9488] text-white'
                  : 'text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-[#2a3c58] hover:bg-slate-200/60 dark:hover:bg-[#1b2940]'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Programar frecuencia
            </button>
          )}
        </div>

        {/* Scrollable Content */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto sheet-scroll p-4 sm:p-5 space-y-5 ${
            tab === 'preview'
              ? 'bg-slate-200/70 dark:bg-[#08101c]'
              : 'bg-white dark:bg-[#0c1422]'
          }`}
        >
          {tab === 'preview' ? (
            <AlertsPrintReport
              config={config}
              currentUser={currentUser}
              alerts={alerts}
              generatedAt={generatedAt}
              isPreview
            />
          ) : tab === 'settings' && isAdmin ? (
            <form onSubmit={handleSaveSettings} className="max-w-2xl space-y-5 text-sm">
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-[#22344f] bg-slate-50 dark:bg-[#131e30]">
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    Alertas automáticas emergentes
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Muestra este panel automáticamente cada intervalo configurado mientras haya productos en alerta.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={draftSettings.enabled}
                    onChange={(e) =>
                      setDraftSettings({ ...draftSettings, enabled: e.target.checked })
                    }
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-[#0d9488] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Mostrar alerta cada (minutos)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={1440}
                    value={draftSettings.intervalMinutes}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        intervalMinutes: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {INTERVAL_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() =>
                          setDraftSettings({ ...draftSettings, intervalMinutes: preset.value })
                        }
                        className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                          draftSettings.intervalMinutes === preset.value
                            ? 'bg-[#0d9488] border-[#0d9488] text-white'
                            : 'border-slate-300 dark:border-[#2a3c58] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1b2940]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                    Anticipación para &quot;Por vencer&quot; (días)
                  </label>
                  <input
                    type="number"
                    min={7}
                    max={365}
                    value={draftSettings.expiryDaysThreshold}
                    onChange={(e) =>
                      setDraftSettings({
                        ...draftSettings,
                        expiryDaysThreshold: Math.max(7, Number(e.target.value) || 30),
                      })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[30, 60, 90, 120, 180].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setDraftSettings({ ...draftSettings, expiryDaysThreshold: days })
                        }
                        className={`px-2 py-1 text-[11px] font-semibold rounded border cursor-pointer ${
                          draftSettings.expiryDaysThreshold === days
                            ? 'bg-[#0d9488] border-[#0d9488] text-white'
                            : 'border-slate-300 dark:border-[#2a3c58] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1b2940]'
                        }`}
                      >
                        {days} días
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  Categorías incluidas en la alerta y el reporte PDF
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {(
                    [
                      { key: 'includeOutOfStock', label: 'Productos agotados (stock = 0)' },
                      { key: 'includeLowStock', label: 'Stock bajo (disponible ≤ mínimo)' },
                      { key: 'includeExpired', label: 'Productos vencidos con stock' },
                      { key: 'includeExpiringSoon', label: 'Próximos a vencer con stock' },
                    ] as const
                  ).map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-[#22344f] bg-slate-50 dark:bg-[#131e30] cursor-pointer text-slate-800 dark:text-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={draftSettings[opt.key]}
                        onChange={(e) =>
                          setDraftSettings({ ...draftSettings, [opt.key]: e.target.checked })
                        }
                        className="accent-[#0d9488] w-4 h-4"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2 rounded-lg text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer"
                >
                  Guardar programación
                </button>
                {savedFlag && (
                  <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    Configuración guardada y temporizador reiniciado.
                  </span>
                )}
              </div>
            </form>
          ) : (
            <>
              {alerts.totalCount === 0 && (
                <div className="py-12 text-center space-y-2">
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    Todo el inventario está en orden.
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    No hay productos bajo stock ni próximos a vencer según los criterios actuales.
                  </p>
                </div>
              )}

              {/* Stock Section */}
              {showStock && alerts.stockAlertsCount > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <PackageX className="w-4 h-4 text-amber-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Productos Agotados y Bajo de Stock ({alerts.stockAlertsCount})
                    </h3>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#22344f]">
                    <table className="w-full text-left border-collapse text-xs tabular-nums">
                      <thead className="bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-2 px-3">Código</th>
                          <th className="py-2 px-3">Producto</th>
                          <th className="py-2 px-3">Laboratorio</th>
                          <th className="py-2 px-3 text-right">Disp.</th>
                          <th className="py-2 px-3 text-right">Mín.</th>
                          <th className="py-2 px-3 text-right">Sugerido</th>
                          <th className="py-2 px-3">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-[#1e2d45]">
                        {[
                          ...alerts.outOfStock.map((item) => ({ item, isOut: true })),
                          ...alerts.lowStock.map((item) => ({ item, isOut: false })),
                        ].map(({ item, isOut }) => {
                          const suggested =
                            item.min > 0 ? Math.max(item.min - item.disponible, 1) : 10;
                          return (
                            <tr
                              key={`stk-${item.codigo}`}
                              className="hover:bg-slate-50 dark:hover:bg-[#142033]/70"
                            >
                              <td className="py-2 px-3 font-bold text-teal-700 dark:text-teal-400">
                                {item.codigo}
                              </td>
                              <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                                {item.nombreComercial}
                              </td>
                              <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                                {item.laboratorio || '—'}
                              </td>
                              <td
                                className={`py-2 px-3 text-right font-bold ${
                                  isOut
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {item.disponible}
                              </td>
                              <td className="py-2 px-3 text-right text-slate-600 dark:text-slate-400">
                                {item.min}
                              </td>
                              <td className="py-2 px-3 text-right font-bold text-teal-700 dark:text-teal-400">
                                +{suggested}
                              </td>
                              <td
                                className={`py-2 px-3 font-bold ${
                                  isOut
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-amber-600 dark:text-amber-400'
                                }`}
                              >
                                {isOut ? 'Agotado' : 'Stock bajo'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              {/* Expiry Section */}
              {showExpiry && alerts.expiryAlertsCount > 0 && (
                <section className="space-y-2.5">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500" />
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      Productos Vencidos y Por Vencer ({alerts.expiryAlertsCount})
                    </h3>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-[#22344f]">
                    <table className="w-full text-left border-collapse text-xs tabular-nums">
                      <thead className="bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300">
                        <tr>
                          <th className="py-2 px-3">Código</th>
                          <th className="py-2 px-3">Producto</th>
                          <th className="py-2 px-3">Laboratorio</th>
                          <th className="py-2 px-3 text-right">Stock</th>
                          <th className="py-2 px-3 text-center">Vence</th>
                          <th className="py-2 px-3 text-right">Valor riesgo</th>
                          <th className="py-2 px-3">Estado</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 dark:divide-[#1e2d45]">
                        {[
                          ...alerts.expired.map((x) => ({ ...x, isExp: true })),
                          ...alerts.expiringSoon.map((x) => ({ ...x, isExp: false })),
                        ].map(({ item, expiry, isExp }) => (
                          <tr
                            key={`exp-${item.codigo}`}
                            className="hover:bg-slate-50 dark:hover:bg-[#142033]/70"
                          >
                            <td className="py-2 px-3 font-bold text-teal-700 dark:text-teal-400">
                              {item.codigo}
                            </td>
                            <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                              {item.nombreComercial}
                            </td>
                            <td className="py-2 px-3 text-slate-600 dark:text-slate-400">
                              {item.laboratorio || '—'}
                            </td>
                            <td className="py-2 px-3 text-right font-bold text-slate-900 dark:text-slate-100">
                              {item.disponible}
                            </td>
                            <td className="py-2 px-3 text-center text-slate-700 dark:text-slate-300">
                              {formatDateES(item.fecVenc)}
                            </td>
                            <td className="py-2 px-3 text-right text-slate-700 dark:text-slate-300">
                              {formatMoney(item.disponible * item.precioVenta, config.moneda)}
                            </td>
                            <td
                              className={`py-2 px-3 font-bold whitespace-nowrap ${
                                isExp
                                  ? 'text-red-600 dark:text-red-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {expiry.label}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToInventory();
            }}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline cursor-pointer py-1"
          >
            Ir a Inventario Médico
            <ArrowRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[38px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer whitespace-nowrap"
            >
              Recordar en {config.alertSettings.intervalMinutes} min
            </button>
            <button
              type="button"
              onClick={onPrintPdf}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] text-xs font-bold rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              Imprimir PDF
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
