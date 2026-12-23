import React, { useRef, useState } from 'react';
import { Check, Download, RotateCcw, Upload, UserPlus, X } from 'lucide-react';
import { PharmacyConfig } from '../types/pharmacy';

interface SettingsViewProps {
  config: PharmacyConfig;
  onSaveConfig: (config: PharmacyConfig) => void;
  onExportBackup: () => string;
  onImportBackup: (json: string) => boolean;
  onResetDemo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  config,
  onSaveConfig,
  onExportBackup,
  onImportBackup,
  onResetDemo,
}) => {
  const [form, setForm] = useState<PharmacyConfig>(config);
  const [newStaff, setNewStaff] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);
  const [backupNotice, setBackupNotice] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig(form);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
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
        ok
          ? 'Respaldo restaurado correctamente.'
          : 'Archivo de respaldo inválido.'
      );
      setTimeout(() => setBackupNotice(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="max-w-4xl space-y-6">
      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Datos de la Farmacia y Facturación
            </h3>
            <p className="text-xs text-slate-500">
              Esta información aparece en el encabezado de cada factura impresa.
            </p>
          </div>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
              <Check className="w-4 h-4" /> Guardado
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Nombre Comercial
            </label>
            <input
              type="text"
              value={form.nombre}
              onChange={(e) => setForm({ ...form, nombre: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              NIT
            </label>
            <input
              type="text"
              value={form.nit}
              onChange={(e) => setForm({ ...form, nit: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Dirección
            </label>
            <input
              type="text"
              value={form.direccion}
              onChange={(e) => setForm({ ...form, direccion: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Teléfono
            </label>
            <input
              type="text"
              value={form.telefono}
              onChange={(e) => setForm({ ...form, telefono: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Símbolo de Moneda
            </label>
            <input
              type="text"
              value={form.moneda}
              onChange={(e) => setForm({ ...form, moneda: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono"
            />
          </div>
        </div>

        {/* Staff management */}
        <div className="border-t border-slate-200 pt-4 space-y-3">
          <label className="block text-xs font-semibold text-slate-600">
            Personal / Cajeros Habilitados
          </label>
          <div className="flex flex-wrap gap-2">
            {form.personalList.map((person) => (
              <div
                key={person}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-slate-200 rounded-lg bg-slate-50 text-xs"
              >
                <button
                  type="button"
                  onClick={() => setForm({ ...form, defaultPersonal: person })}
                  className={`font-medium ${
                    form.defaultPersonal === person
                      ? 'text-teal-800 font-bold'
                      : 'text-slate-700'
                  }`}
                >
                  {person}
                  {form.defaultPersonal === person ? ' (Principal)' : ''}
                </button>
                {form.personalList.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStaffMember(person)}
                    className="text-slate-400 hover:text-red-600"
                    title="Quitar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 max-w-sm">
            <input
              type="text"
              value={newStaff}
              onChange={(e) => setNewStaff(e.target.value)}
              placeholder="Agregar nombre de personal..."
              className="flex-1 px-3 py-1.5 text-sm border border-slate-200 rounded-lg"
            />
            <button
              type="button"
              onClick={addStaffMember}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-800 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Agregar
            </button>
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            className="px-5 py-2 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] rounded-lg"
          >
            Guardar Configuración
          </button>
        </div>
      </form>

      {/* Backup & Restore */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Respaldo y Restauración Local
          </h3>
          <p className="text-xs text-slate-500">
            Sus datos se guardan automáticamente en este navegador. Exporte una copia JSON periódicamente para resguardo.
          </p>
        </div>

        {backupNotice && (
          <p className="text-xs font-semibold text-teal-800">{backupNotice}</p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Download className="w-4 h-4" />
            Descargar Respaldo JSON
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
          >
            <Upload className="w-4 h-4" />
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
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 ml-auto"
            >
              <RotateCcw className="w-4 h-4" />
              Restaurar Datos Iniciales
            </button>
          ) : (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-xs text-red-700 font-medium">
                ¿Confirmar reinicio?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                  setBackupNotice('Catálogo inicial restaurado.');
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Sí, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 rounded-lg"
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
