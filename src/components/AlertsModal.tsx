import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  BellRing,
  CalendarClock,
  CheckCircle2,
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
type SeverityFocus = 'all' | 'out' | 'low' | 'expired' | 'soon';

const INTERVAL_PRESETS = [
  { value: 1, label: '1 min' },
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
  const [focus, setFocus] = useState<SeverityFocus>('all');
  const [draftSettings, setDraftSettings] = useState<AlertSettings>(config.alertSettings);
  const [savedFlag, setSavedFlag] = useState(false);

  if (!open) return null;

  const isListView = tab === 'all' || tab === 'stock' || tab === 'expiry';

  const handleSelectFocus = (next: SeverityFocus) => {
    const toggled = focus === next ? 'all' : next;
    setFocus(toggled);
    if (toggled === 'out' || toggled === 'low') setTab('stock');
    else if (toggled === 'expired' || toggled === 'soon') setTab('expiry');
    else setTab('all');
  };

  const handleSelectTab = (next: AlertTab) => {
    setTab(next);
    if (next === 'all') setFocus('all');
    if (next === 'stock' && (focus === 'expired' || focus === 'soon')) setFocus('all');
    if (next === 'expiry' && (focus === 'out' || focus === 'low')) setFocus('all');
  };

  const handleOpenSettings = () => {
    setDraftSettings(config.alertSettings);
    setSavedFlag(false);
    setTab('settings');
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      ...draftSettings,
      intervalMinutes: Math.max(
        1,
        Math.min(1440, Math.round(draftSettings.intervalMinutes || 30))
      ),
      expiryDaysThreshold: Math.max(
        7,
        Math.min(365, Math.round(draftSettings.expiryDaysThreshold || 90))
      ),
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2200);
  };

  const visibleStockRows = [
    ...(focus === 'low' ? [] : alerts.outOfStock.map((item) => ({ item, isOut: true }))),
    ...(focus === 'out' ? [] : alerts.lowStock.map((item) => ({ item, isOut: false }))),
  ];

  const visibleExpiryRows = [
    ...(focus === 'soon' ? [] : alerts.expired.map((x) => ({ ...x, isExp: true }))),
    ...(focus === 'expired' ? [] : alerts.expiringSoon.map((x) => ({ ...x, isExp: false }))),
  ];

  const showStockSection =
    (tab === 'all' || tab === 'stock') && visibleStockRows.length > 0;
  const showExpirySection =
    (tab === 'all' || tab === 'expiry') && visibleExpiryRows.length > 0;

  const totalSuggestedUnits = visibleStockRows.reduce(
    (sum, { item }) => sum + (item.min > 0 ? Math.max(item.min - item.disponible, 1) : 10),
    0
  );

  const expiryValueAtRisk = [...alerts.expired, ...alerts.expiringSoon].reduce(
    (sum, x) => sum + x.item.disponible * x.item.precioVenta,
    0
  );

  const visibleRiskValue = visibleExpiryRows.reduce(
    (sum, x) => sum + x.item.disponible * x.item.precioVenta,
    0
  );

  const hasCritical = alerts.outOfStock.length > 0 || alerts.expired.length > 0;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[3px] flex items-center justify-center p-2.5 sm:p-5">
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl">
        {/* Top Urgency Accent Line */}
        <div
          className={`h-1 w-full shrink-0 ${
            hasCritical
              ? 'bg-gradient-to-r from-red-500 via-amber-500 to-teal-500'
              : alerts.totalCount > 0
              ? 'bg-gradient-to-r from-amber-500 to-teal-500'
              : 'bg-emerald-500'
          }`}
        />

        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50/90 dark:bg-[#121d2f] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                hasCritical
                  ? 'bg-red-500/15 border-red-500/35 text-red-600 dark:text-red-400'
                  : 'bg-amber-500/15 border-amber-500/35 text-amber-600 dark:text-amber-400'
              }`}
            >
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white leading-tight">
                  Centro de Alertas de Inventario
                </h2>
                {alerts.totalCount > 0 && (
                  <span className="text-xs font-bold tabular-nums text-red-700 dark:text-red-300 bg-red-100 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 px-2 py-0.5 rounded-md">
                    {alerts.totalCount} pendientes
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 shrink-0" />
                  {config.alertSettings.enabled ? (
                    <span className="tabular-nums">
                      Recordatorio cada {config.alertSettings.intervalMinutes} min · próximo en{' '}
                      <strong className="text-slate-800 dark:text-slate-200">
                        {formatCountdown(nextAlertSeconds)}
                      </strong>
                    </span>
                  ) : (
                    'Recordatorios automáticos en pausa'
                  )}
                </span>
                <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-600">
                  ·
                </span>
                <span className="hidden sm:inline">
                  Umbral vencimiento: ≤ {config.alertSettings.expiryDaysThreshold} días
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onPrintPdf}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-bold rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              className="h-10 w-10 flex items-center justify-center rounded-xl border border-slate-200 dark:border-[#24354f] text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1e2d45] cursor-pointer shrink-0"
              aria-label="Cerrar alertas"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Interactive Clickable Severity Summary Strip */}
        <div className="px-4 sm:px-6 py-3.5 grid grid-cols-2 lg:grid-cols-4 gap-2.5 border-b border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#0b1320] shrink-0">
          <button
            type="button"
            onClick={() => handleSelectFocus('out')}
            className={`text-left rounded-xl p-3 border-l-4 border transition-all cursor-pointer ${
              focus === 'out'
                ? 'border-l-red-500 border-red-400 dark:border-red-500/60 bg-red-50 dark:bg-red-500/15 ring-1 ring-red-400/50'
                : 'border-l-red-500 border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#111b2c] hover:bg-red-50/60 dark:hover:bg-red-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-red-700 dark:text-red-300">
                Agotados
              </span>
              <PackageX className="w-4 h-4 text-red-500 shrink-0" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 leading-none">
              {alerts.outOfStock.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Sin stock · Reponer hoy
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFocus('low')}
            className={`text-left rounded-xl p-3 border-l-4 border transition-all cursor-pointer ${
              focus === 'low'
                ? 'border-l-amber-500 border-amber-400 dark:border-amber-500/60 bg-amber-50 dark:bg-amber-500/15 ring-1 ring-amber-400/50'
                : 'border-l-amber-500 border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#111b2c] hover:bg-amber-50/60 dark:hover:bg-amber-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-300">
                Stock Bajo
              </span>
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 leading-none">
              {alerts.lowStock.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Igual o bajo el mínimo
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFocus('expired')}
            className={`text-left rounded-xl p-3 border-l-4 border transition-all cursor-pointer ${
              focus === 'expired'
                ? 'border-l-rose-600 border-rose-400 dark:border-rose-500/60 bg-rose-50 dark:bg-rose-500/15 ring-1 ring-rose-400/50'
                : 'border-l-rose-600 border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#111b2c] hover:bg-rose-50/60 dark:hover:bg-rose-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-rose-700 dark:text-rose-300">
                Vencidos
              </span>
              <AlertOctagon className="w-4 h-4 text-rose-500 shrink-0" />
            </div>
            <p className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums mt-1 leading-none">
              {alerts.expired.length}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Con stock · Retirar venta
            </p>
          </button>

          <button
            type="button"
            onClick={() => handleSelectFocus('soon')}
            className={`text-left rounded-xl p-3 border-l-4 border transition-all cursor-pointer ${
              focus === 'soon'
                ? 'border-l-teal-500 border-teal-400 dark:border-teal-500/60 bg-teal-50 dark:bg-teal-500/15 ring-1 ring-teal-400/50'
                : 'border-l-teal-500 border-slate-200 dark:border-[#1e2d45] bg-slate-50/70 dark:bg-[#111b2c] hover:bg-teal-50/60 dark:hover:bg-teal-500/10'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                Por Vencer
              </span>
              <CalendarClock className="w-4 h-4 text-teal-500 shrink-0" />
            </div>
            <div className="flex items-baseline justify-between gap-2 mt-1">
              <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums leading-none">
                {alerts.expiringSoon.length}
              </span>
              <span className="text-[11px] font-bold text-teal-700 dark:text-teal-300 tabular-nums truncate">
                {formatMoney(expiryValueAtRisk, config.moneda)}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
              Dentro de {config.alertSettings.expiryDaysThreshold} días
            </p>
          </button>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="px-4 sm:px-6 py-2.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50/80 dark:bg-[#101a2a] flex items-center justify-between gap-2 overflow-x-auto sheet-scroll shrink-0">
          <div className="flex items-center gap-1 shrink-0">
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
                onClick={() => handleSelectTab(item.id)}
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
              <FileText className="w-3.5 h-3.5 shrink-0" />
              Vista previa PDF
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isListView && focus !== 'all' && (
              <button
                type="button"
                onClick={() => {
                  setFocus('all');
                  setTab('all');
                }}
                className="text-[11px] font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline whitespace-nowrap cursor-pointer"
              >
                Quitar filtro
              </button>
            )}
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
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                Frecuencia
              </button>
            )}
          </div>
        </div>

        {/* Main Scrollable Content */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto sheet-scroll p-4 sm:p-6 space-y-5 ${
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
            <form onSubmit={handleSaveSettings} className="max-w-2xl mx-auto space-y-5 text-sm">
              <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-[#22344f] bg-slate-50 dark:bg-[#131e30]">
                <div>
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    Alertas automáticas emergentes
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Muestra este aviso automáticamente cada intervalo mientras existan alertas activas.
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
                    className="w-full px-3 py-2 min-h-[38px] rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {INTERVAL_PRESETS.map((preset) => (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() =>
                          setDraftSettings({ ...draftSettings, intervalMinutes: preset.value })
                        }
                        className={`px-2.5 py-1.5 min-h-[32px] text-[11px] font-semibold rounded-md border cursor-pointer ${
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
                    className="w-full px-3 py-2 min-h-[38px] rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {[30, 60, 90, 120, 180].map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() =>
                          setDraftSettings({ ...draftSettings, expiryDaysThreshold: days })
                        }
                        className={`px-2.5 py-1.5 min-h-[32px] text-[11px] font-semibold rounded-md border cursor-pointer ${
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

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="submit"
                  className="px-5 py-2.5 min-h-[40px] rounded-xl text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer"
                >
                  Guardar programación
                </button>
                {savedFlag && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" />
                    Guardado y temporizador reiniciado.
                  </span>
                )}
              </div>
            </form>
          ) : (
            <>
              {!showStockSection && !showExpirySection && (
                <div className="py-14 text-center space-y-2">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-slate-900 dark:text-white">
                    {alerts.totalCount === 0
                      ? 'Todo el inventario está en orden'
                      : 'Sin elementos en esta categoría'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    {alerts.totalCount === 0
                      ? 'No hay productos agotados, bajos de stock ni próximos a vencer con los criterios actuales.'
                      : 'Seleccione otro filtro o pulse "Todas" para ver el resto de las alertas.'}
                  </p>
                </div>
              )}

              {/* Stock Section — Left-bordered severity rows with stock level progress bar */}
              {showStockSection && (
                <section className="rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-[#131e30] border-b border-slate-200 dark:border-[#1e2d45] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PackageX className="w-4 h-4 text-amber-500 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        Reposición Requerida — Agotados y Stock Bajo ({visibleStockRows.length})
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-teal-700 dark:text-teal-300 tabular-nums">
                      Sugerido total: +{totalSuggestedUnits} u.
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-[#1a283e]">
                    {visibleStockRows.map(({ item, isOut }) => {
                      const suggested =
                        item.min > 0 ? Math.max(item.min - item.disponible, 1) : 10;
                      const pct =
                        item.min > 0
                          ? Math.min(100, Math.round((item.disponible / item.min) * 100))
                          : isOut
                          ? 0
                          : 35;

                      return (
                        <div
                          key={`stk-${item.codigo}`}
                          className={`border-l-4 ${
                            isOut ? 'border-l-red-500' : 'border-l-amber-500'
                          } px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-[#121e31] transition-colors`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#0f766e] dark:text-[#2dd4bf] tabular-nums">
                                {item.codigo}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                                  isOut
                                    ? 'bg-red-100 dark:bg-red-500/20 text-red-700 dark:text-red-300'
                                    : 'bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                }`}
                              >
                                {isOut ? 'Agotado' : 'Stock bajo'}
                              </span>
                              <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                                {item.nombreComercial}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.laboratorio || 'Sin laboratorio'}
                              {item.presentacion ? ` · ${item.presentacion}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0 tabular-nums">
                            {/* Mini visual stock meter */}
                            <div className="w-28 space-y-1">
                              <div className="flex justify-between text-[11px]">
                                <span
                                  className={`font-bold ${
                                    isOut
                                      ? 'text-red-600 dark:text-red-400'
                                      : 'text-amber-600 dark:text-amber-400'
                                  }`}
                                >
                                  {item.disponible} u.
                                </span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  mín. {item.min}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1e2d45] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    isOut ? 'bg-red-500' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.max(isOut ? 4 : 10, pct)}%` }}
                                />
                              </div>
                            </div>

                            <div className="text-right min-w-[74px]">
                              <p className="text-[10px] uppercase font-semibold text-slate-400">
                                Pedir
                              </p>
                              <p className="text-xs font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                                +{suggested} u.
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}

              {/* Expiry Section — Left-bordered severity rows with risk value */}
              {showExpirySection && (
                <section className="rounded-xl border border-slate-200 dark:border-[#1e2d45] overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 dark:bg-[#131e30] border-b border-slate-200 dark:border-[#1e2d45] flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-rose-500 shrink-0" />
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                        Control de Caducidad — Vencidos y Por Vencer ({visibleExpiryRows.length})
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                      Valor en riesgo: {formatMoney(visibleRiskValue, config.moneda)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200 dark:divide-[#1a283e]">
                    {visibleExpiryRows.map(({ item, expiry, isExp }) => {
                      const riskVal = item.disponible * item.precioVenta;
                      return (
                        <div
                          key={`exp-${item.codigo}`}
                          className={`border-l-4 ${
                            isExp ? 'border-l-rose-600' : 'border-l-teal-500'
                          } px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/80 dark:hover:bg-[#121e31] transition-colors`}
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold text-[#0f766e] dark:text-[#2dd4bf] tabular-nums">
                                {item.codigo}
                              </span>
                              <span
                                className={`text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded ${
                                  isExp
                                    ? 'bg-rose-100 dark:bg-rose-500/20 text-rose-700 dark:text-rose-300'
                                    : 'bg-teal-100 dark:bg-teal-500/20 text-teal-800 dark:text-teal-300'
                                }`}
                              >
                                {isExp ? 'Retirar' : 'Priorizar venta'}
                              </span>
                              <span className="text-[13px] font-bold text-slate-900 dark:text-white truncate">
                                {item.nombreComercial}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {item.laboratorio || 'Sin laboratorio'} · Stock actual:{' '}
                              <strong className="text-slate-700 dark:text-slate-200">
                                {item.disponible} u.
                              </strong>
                            </p>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-5 shrink-0 tabular-nums text-xs">
                            <div className="text-left sm:text-right">
                              <p className="text-[10px] uppercase font-semibold text-slate-400">
                                Vencimiento
                              </p>
                              <p className="font-bold text-slate-800 dark:text-slate-200">
                                {formatDateES(item.fecVenc)}
                              </p>
                            </div>

                            <div className="text-right min-w-[78px]">
                              <p className="text-[10px] uppercase font-semibold text-slate-400">
                                Riesgo
                              </p>
                              <p className="font-bold text-slate-900 dark:text-white">
                                {formatMoney(riskVal, config.moneda)}
                              </p>
                            </div>

                            <div
                              className={`text-right min-w-[96px] font-bold text-xs ${
                                isExp
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {expiry.label}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#121d2f] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              onClose();
              onGoToInventory();
            }}
            className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline cursor-pointer py-1"
          >
            Ir a Inventario Médico
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-xl border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer whitespace-nowrap"
            >
              Recordar en {config.alertSettings.intervalMinutes} min
            </button>
            <button
              type="button"
              onClick={onPrintPdf}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-bold rounded-xl bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Imprimir PDF directo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
