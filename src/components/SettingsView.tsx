import React, { useRef, useState } from 'react';
import {
  Bell,
  Check,
  Clock,
  Download,
  Printer,
  RotateCcw,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { AlertSettings, PharmacyConfig } from '../types/pharmacy';

interface SettingsViewProps {
  config: PharmacyConfig;
  isAdmin: boolean;
  nextAlertSeconds: number;
  onSaveConfig: (config: PharmacyConfig) => void;
  onSaveAlertSettings: (settings: AlertSettings) => void;
  onTestAlertNow: () => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onResetDemo: () => void;
}

const INTERVAL_OPTIONS = [1, 5, 15, 30, 60, 120, 240];

function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  isAdmin,
  nextAlertSeconds,
  onSaveConfig,
  onSaveAlertSettings,
  onTestAlertNow,
  onExportBackup,
  onImportBackup,
  onResetDemo,
}) => {
  const [form, setForm] = useState<PharmacyConfig>(config);
  const [alertDraft, setAlertDraft] = useState<AlertSettings>(config.alertSettings);
  const [newStaff, setNewStaff] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [alertSavedNotice, setAlertSavedNotice] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({ ...form, alertSettings: alertDraft });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  const handleSaveAlerts = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned: AlertSettings = {
      ...alertDraft,
      intervalMinutes: Math.max(1, Math.min(1440, Math.round(alertDraft.intervalMinutes || 30))),
      expiryDaysThreshold: Math.max(
        7,
        Math.min(365, Math.round(alertDraft.expiryDaysThreshold || 90))
      ),
    };
    setAlertDraft(cleaned);
    onSaveAlertSettings(cleaned);
    setAlertSavedNotice(true);
    setTimeout(() => setAlertSavedNotice(false), 2500);
  };

  const addStaffMember = () => {
    const clean = newStaff.trim();
    if (!clean || form.personalList.includes(clean)) return;
    setForm({ ...form, personalList: [...form.personalList, clean] });
    setNewStaff('');
  };

  const removeStaffMember = (name: string) => {
    if (form.personalList.length <= 1) return;
    const nextList = form.personalList.filter((p) => p !== name);
    setForm({
      ...form,
      personalList: nextList,
      defaultPersonal:
        form.defaultPersonal === name ? nextList[0] : form.defaultPersonal,
    });
  };

  const handleDownloadBackup = () => {
    const json = onExportBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `respaldo_farmacia_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const ok = onImportBackup(content);
      setBackupNotice(
        ok ? 'Respaldo restaurado correctamente.' : 'Archivo de respaldo inválido.'
      );
      setTimeout(() => setBackupNotice(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Scheduled Alerts Configuration Card */}
      <form
        onSubmit={handleSaveAlerts}
        className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 dark:border-[#1c2b42] pb-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Alertas Automáticas de Stock y Vencimientos
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5 tabular-nums">
                <Clock className="w-3.5 h-3.5" />
                {alertDraft.enabled
                  ? `Próxima alerta emergente en ${formatCountdown(nextAlertSeconds)}`
                  : 'Alertas automáticas pausadas'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            {alertSavedNotice && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <Check className="w-4 h-4 shrink-0" /> Guardado
              </span>
            )}
            <button
              type="button"
              onClick={onTestAlertNow}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5 shrink-0" />
              Ver alerta / Imprimir PDF
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 p-4 rounded-xl border border-slate-200 dark:border-[#22344f] bg-slate-50 dark:bg-[#131e30]">
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Activar aviso emergente periódico
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              El panel aparecerá automáticamente según el intervalo elegido por el administrador.
            </p>
          </div>
          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              disabled={!isAdmin}
              checked={alertDraft.enabled}
              onChange={(e) =>
                setAlertDraft({ ...alertDraft, enabled: e.target.checked })
              }
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 dark:bg-slate-700 rounded-full peer peer-checked:bg-[#0d9488] transition-colors after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-5" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Frecuencia de aparición (minutos)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              disabled={!isAdmin}
              value={alertDraft.intervalMinutes}
              onChange={(e) =>
                setAlertDraft({
                  ...alertDraft,
                  intervalMinutes: Math.max(1, Number(e.target.value) || 1),
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
            />
            <div className="flex flex-wrap gap-1.5">
              {INTERVAL_OPTIONS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => setAlertDraft({ ...alertDraft, intervalMinutes: m })}
                  className={`px-2.5 py-1.5 min-h-[32px] rounded-md text-[11px] font-semibold border cursor-pointer disabled:opacity-60 ${
                    alertDraft.intervalMinutes === m
                      ? 'bg-[#0d9488] border-[#0d9488] text-white'
                      : 'border-slate-300 dark:border-[#2a3c58] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1b2940]'
                  }`}
                >
                  {m >= 60 ? `${m / 60} h` : `${m} min`}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block font-bold text-slate-700 dark:text-slate-300">
              Umbral de aviso &quot;Por vencer&quot; (días antes)
            </label>
            <input
              type="number"
              min={7}
              max={365}
              disabled={!isAdmin}
              value={alertDraft.expiryDaysThreshold}
              onChange={(e) =>
                setAlertDraft({
                  ...alertDraft,
                  expiryDaysThreshold: Math.max(7, Number(e.target.value) || 30),
                })
              }
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
            />
            <div className="flex flex-wrap gap-1.5">
              {[30, 60, 90, 120, 180].map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={!isAdmin}
                  onClick={() =>
                    setAlertDraft({ ...alertDraft, expiryDaysThreshold: d })
                  }
                  className={`px-2.5 py-1.5 min-h-[32px] rounded-md text-[11px] font-semibold border cursor-pointer disabled:opacity-60 ${
                    alertDraft.expiryDaysThreshold === d
                      ? 'bg-[#0d9488] border-[#0d9488] text-white'
                      : 'border-slate-300 dark:border-[#2a3c58] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1b2940]'
                  }`}
                >
                  {d} d
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
          {(
            [
              { key: 'includeOutOfStock', label: 'Incluir productos agotados (0 u.)' },
              { key: 'includeLowStock', label: 'Incluir productos bajo mínimo' },
              { key: 'includeExpired', label: 'Incluir productos vencidos con stock' },
              { key: 'includeExpiringSoon', label: 'Incluir próximos a vencer con stock' },
            ] as const
          ).map((opt) => (
            <label
              key={opt.key}
              className="flex items-center gap-2.5 p-3 rounded-lg border border-slate-200 dark:border-[#22344f] bg-slate-50 dark:bg-[#131e30] cursor-pointer text-slate-800 dark:text-slate-200"
            >
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={alertDraft[opt.key]}
                onChange={(e) =>
                  setAlertDraft({ ...alertDraft, [opt.key]: e.target.checked })
                }
                className="accent-[#0d9488] w-4 h-4"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>

        {isAdmin && (
          <div className="flex justify-end">
            <button
              type="submit"
              className="w-full sm:w-auto px-5 py-2.5 min-h-[40px] rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer"
            >
              Guardar Programación de Alertas
            </button>
          </div>
        )}
      </form>

      {/* Pharmacy Info */}
      <form
        onSubmit={handleSave}
        className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1c2b42] pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Datos de la Farmacia y Facturación
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Esta información aparece en tickets, facturas y reportes PDF.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="w-4 h-4" /> Guardado
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Nombre Comercial
            </label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              NIT
            </label>
            <input
              type="text"
              value={form.nit}
              onChange={(e) => setForm({ ...form, nit: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Dirección
            </label>
            <input
              type="text"
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Teléfono
            </label>
            <input
              type="text"
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100 tabular-nums"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Símbolo de Moneda
            </label>
            <input
              type="text"
              value={form.moneda}
              onChange={(e) => setForm({ ...form, moneda: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Staff */}
        <div className="border-t border-slate-200 dark:border-[#1c2b42] pt-4 space-y-3">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Personal / Cajeros Habilitados
          </label>
          <div className="flex flex-wrap gap-2">
            {form.personalList.map((person) => (
              <div
                key={person}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 dark:border-[#24354f] rounded-lg bg-slate-50 dark:bg-[#131e30] text-xs"
              >
                <button
                  type="button"
                  onClick={() => setForm({ ...form, defaultPersonal: person })}
                  className={`cursor-pointer ${
                    form.defaultPersonal === person
                      ? 'text-[#0f766e] dark:text-[#2dd4bf] font-bold'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {person}
                  {form.defaultPersonal === person ? ' (Principal)' : ''}
                </button>
                {form.personalList.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStaffMember(person)}
                    className="text-slate-400 hover:text-red-500 cursor-pointer"
                    title="Quitar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 max-w-sm">
            <input
              type="text"
              value={newStaff}
              onChange={(e) => setNewStaff(e.target.value)}
              placeholder="Agregar nombre de personal..."
              className="flex-1 px-3 py-2 min-h-[38px] text-xs border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] rounded-lg"
            />
            <button
              type="button"
              onClick={addStaffMember}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf] bg-[#0d9488]/10 border border-[#0d9488]/30 rounded-lg hover:bg-[#0d9488]/20 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              Agregar
            </button>
          </div>
        </div>

        <div className="pt-1 flex justify-end">
          <button
            type="submit"
            className="w-full sm:w-auto px-5 py-2.5 min-h-[40px] text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] rounded-lg cursor-pointer"
          >
            Guardar Configuración
          </button>
        </div>
      </form>

      {/* Backup & Restore */}
      <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 sm:p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">
            Respaldo y Restauración Local
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Sus datos se guardan automáticamente en este navegador. Exporte una copia JSON periódicamente.
          </p>
        </div>

        {backupNotice && (
          <p className="text-xs font-semibold text-[#0f766e] dark:text-[#2dd4bf]">
            {backupNotice}
          </p>
        )}

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#131e30] border border-slate-200 dark:border-[#24354f] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4 shrink-0" />
            Descargar Respaldo JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-[#131e30] border border-slate-200 dark:border-[#24354f] rounded-lg hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4 shrink-0" />
            Restaurar desde JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            onChange={handleImportFile}
            className="hidden"
          />

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] text-xs font-semibold text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 rounded-lg hover:bg-red-100 dark:hover:bg-red-500/20 sm:ml-auto cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              Restaurar Datos Iniciales
            </button>
          ) : (
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2 sm:ml-auto">
              <span className="text-xs text-red-600 dark:text-red-400 font-medium">
                ¿Confirmar reinicio?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                  setBackupNotice('Catálogo inicial restaurado.');
                }}
                className="px-3 py-1.5 min-h-[36px] text-xs font-bold text-white bg-red-600 rounded-lg hover:bg-red-700 cursor-pointer"
              >
                Sí, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 min-h-[36px] text-xs font-semibold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-[#1b2940] rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
