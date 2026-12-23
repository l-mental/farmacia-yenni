import React from 'react';
import { CheckCircle2, FileText, Printer, Receipt, X } from 'lucide-react';
import { PharmacyConfig, SaleRecord } from '../types/pharmacy';
import { InvoicePrintDocument, PrintFormat } from './InvoicePrintDocument';

interface TicketPreviewModalProps {
  open: boolean;
  config: PharmacyConfig;
  invoiceNumber: number;
  rows: SaleRecord[];
  format: PrintFormat;
  bannerText?: string;
  onChangeFormat: (fmt: PrintFormat) => void;
  onPrint: () => void;
  onClose: () => void;
}

const FORMAT_OPTIONS: Array<{
  id: PrintFormat;
  label: string;
  short: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ticket80', label: 'Ticket 80mm', short: '80mm', icon: Receipt },
  { id: 'ticket58', label: 'Ticket 58mm', short: '58mm', icon: Receipt },
  { id: 'a4', label: 'Hoja A4', short: 'A4', icon: FileText },
];

export const TicketPreviewModal: React.FC<TicketPreviewModalProps> = ({
  open,
  config,
  invoiceNumber,
  rows,
  format,
  bannerText,
  onChangeFormat,
  onPrint,
  onClose,
}) => {
  if (!open || rows.length === 0) return null;

  return (
    <div className="no-print fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-[2px] flex items-center justify-center p-2.5 sm:p-5">
      <div className="w-full max-w-3xl max-h-[92vh] flex flex-col rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
              Imprimir Comprobante — Venta #{invoiceNumber}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Elija ticket térmico (80mm / 58mm) o formato completo A4
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-[#1e2d45] cursor-pointer"
            aria-label="Cerrar vista previa"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Optional Sale Success Banner */}
        {bannerText && (
          <div className="px-4 sm:px-5 py-2.5 bg-emerald-50 dark:bg-emerald-500/10 border-b border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2 shrink-0">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{bannerText}</span>
          </div>
        )}

        {/* Format Switcher Bar */}
        <div className="px-4 sm:px-5 py-2.5 border-b border-slate-200 dark:border-[#1e2d45] bg-white dark:bg-[#0c1422] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex w-full sm:w-auto items-center gap-1 bg-slate-100 dark:bg-[#142033] p-1 rounded-lg border border-slate-200 dark:border-[#22344f]">
            {FORMAT_OPTIONS.map((opt) => {
              const Icon = opt.icon;
              const active = format === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChangeFormat(opt.id)}
                  className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[36px] rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0d9488] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden sm:inline">{opt.label}</span>
                  <span className="sm:hidden">{opt.short}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onPrint}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap min-h-[38px]"
          >
            <Printer className="w-4 h-4 shrink-0" />
            Imprimir {format === 'a4' ? 'A4' : format === 'ticket80' ? 'Ticket 80mm' : 'Ticket 58mm'}
          </button>
        </div>

        {/* Live Document Preview Area */}
        <div className="flex-1 min-h-0 overflow-y-auto sheet-scroll p-4 sm:p-6 bg-slate-200/70 dark:bg-[#08101c]">
          <InvoicePrintDocument
            config={config}
            invoiceNumber={invoiceNumber}
            rows={rows}
            format={format}
            isPreview
          />
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer min-h-[40px]"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer min-h-[40px]"
          >
            <Printer className="w-4 h-4 shrink-0" />
            Imprimir ahora
          </button>
        </div>
      </div>
    </div>
  );
};
