import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Boxes,
  Home,
  LogOut,
  Menu,
  Moon,
  PackagePlus,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { AlertsModal } from './components/AlertsModal';
import { AlertsPrintReport } from './components/AlertsPrintReport';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { InvoicePrintDocument, PrintFormat } from './components/InvoicePrintDocument';
import { LoginView } from './components/LoginView';
import { PosInvoiceView } from './components/PosInvoiceView';
import { ProductEntriesView } from './components/ProductEntriesView';
import { SalesRegistryView } from './components/SalesRegistryView';
import { SettingsView } from './components/SettingsView';
import { TicketPreviewModal } from './components/TicketPreviewModal';
import { UsersView } from './components/UsersView';
import { usePharmacyStore } from './hooks/usePharmacyStore';
import { ActiveModule, SalesPeriod } from './types/pharmacy';
import { canAccessModule, canEditInventory, ROLE_LABELS } from './utils/auth';
import {
  computeInventoryAlerts,
  filterSalesByPeriod,
  formatMoney,
} from './utils/pharmacyMath';
import { printElementDirectly } from './utils/printHelper';

interface NavItem {
  id: ActiveModule;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'pos', label: 'Punto de Venta', title: 'Punto de Venta', icon: ShoppingCart },
  { id: 'sales', label: 'Facturas y Cobros', title: 'Facturas y Cobros', icon: Receipt },
  { id: 'inventory', label: 'Inventario Médico', title: 'Inventario Médico', icon: Boxes },
  { id: 'entries', label: 'Compras / Ingresos', title: 'Compras e Ingresos', icon: PackagePlus },
  { id: 'dashboard', label: 'Resumen General', title: 'Resumen General', icon: Home },
  { id: 'users', label: 'Usuarios', title: 'Usuarios y Permisos', icon: Users },
  {
    id: 'settings',
    label: 'Acceso, Roles y Ajustes',
    title: 'Acceso, Roles y Ajustes',
    icon: Settings,
  },
];

const SALES_PERIODS: Array<{ id: SalesPeriod; label: string }> = [
  { id: 'diaria', label: 'Diaria' },
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'bimestral', label: 'Bimestral' },
  { id: 'trimestral', label: 'Trimestral' },
  { id: 'semestral', label: 'Semestral' },
  { id: 'anual', label: 'Anual' },
];

type ActivePrintJob =
  | { kind: 'alerts'; generatedAt: string }
  | { kind: 'invoice'; invoiceNumber: number; format: PrintFormat };

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [salesPeriod, setSalesPeriod] = useState<SalesPeriod>('mensual');
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [reportGeneratedAt, setReportGeneratedAt] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );

  // Centralized Print State — rendered strictly OUTSIDE `.no-print`
  const [printJob, setPrintJob] = useState<ActivePrintJob>({
    kind: 'alerts',
    generatedAt: new Date().toISOString().slice(0, 16),
  });
  const printRootRef = useRef<HTMLDivElement>(null);

  // Centralized Ticket Preview Modal (for POS & Sales Registry)
  const [ticketModal, setTicketModal] = useState<{
    open: boolean;
    invoiceNumber: number;
    format: PrintFormat;
    bannerText?: string;
  }>({
    open: false,
    invoiceNumber: 0,
    format: 'ticket80',
  });

  const store = usePharmacyStore();
  const intervalMinutes = Math.max(1, store.config.alertSettings.intervalMinutes || 30);
  const [nextAlertSeconds, setNextAlertSeconds] = useState(intervalMinutes * 60);

  const alertsSummary = useMemo(
    () => computeInventoryAlerts(store.inventory, store.config.alertSettings),
    [store.inventory, store.config.alertSettings]
  );

  const alertsRef = useRef(alertsSummary);
  alertsRef.current = alertsSummary;
  const alertsOpenRef = useRef(alertsOpen);
  alertsOpenRef.current = alertsOpen;

  // Reset countdown whenever admin changes interval or enables alerts
  useEffect(() => {
    setNextAlertSeconds(intervalMinutes * 60);
  }, [intervalMinutes, store.config.alertSettings.enabled]);

  // Scheduled periodic alert popup timer
  useEffect(() => {
    if (!store.currentUser || !store.config.alertSettings.enabled) return;

    const tick = window.setInterval(() => {
      setNextAlertSeconds((prev) => {
        if (prev <= 1) {
          if (alertsRef.current.totalCount > 0 && !alertsOpenRef.current) {
            setReportGeneratedAt(new Date().toISOString().slice(0, 16));
            setAlertsOpen(true);
          }
          return intervalMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(tick);
  }, [store.currentUser, store.config.alertSettings.enabled, intervalMinutes]);

  const periodStats = useMemo(() => {
    const filtered = filterSalesByPeriod(store.sales, salesPeriod);
    const total = filtered.reduce((acc, s) => acc + s.total, 0);
    const invoicesCount = new Set(filtered.map((s) => s.numFactura)).size;
    return { total, invoicesCount };
  }, [store.sales, salesPeriod]);

  const todayStats = useMemo(() => {
    const filtered = filterSalesByPeriod(store.sales, 'diaria');
    return filtered.reduce((acc, s) => acc + s.total, 0);
  }, [store.sales]);

  const triggerPrint = useCallback(
    (job: ActivePrintJob) => {
      setPrintJob(job);
      // Wait for React to commit the active print document, then print its exact node in a clean iframe
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const targetNode = printRootRef.current?.firstElementChild as HTMLElement | null;
          const format = job.kind === 'alerts' ? 'a4' : job.format;
          const title =
            job.kind === 'alerts'
              ? `Reporte_Alertas_${store.config.nombre}`
              : `Comprobante_${job.invoiceNumber}_${format}`;
          printElementDirectly(targetNode, format, title);
        });
      });
    },
    [store.config.nombre]
  );

  const handleOpenInvoiceTicket = useCallback(
    (invoiceNumber: number, format: PrintFormat = 'ticket80', bannerText?: string) => {
      setTicketModal({ open: true, invoiceNumber, format, bannerText });
    },
    []
  );

  const activePrintInvoiceRows = useMemo(() => {
    if (printJob.kind !== 'invoice') return [];
    return store.sales.filter((s) => s.numFactura === printJob.invoiceNumber);
  }, [printJob, store.sales]);

  const ticketModalRows = useMemo(() => {
    if (!ticketModal.open) return [];
    return store.sales.filter((s) => s.numFactura === ticketModal.invoiceNumber);
  }, [ticketModal.open, ticketModal.invoiceNumber, store.sales]);

  // Gate application behind authentication screen
  if (!store.currentUser) {
    return <LoginView config={store.config} onLogin={store.login} />;
  }

  const currentUser = store.currentUser;
  const isAdmin = currentUser.role === 'admin';
  const visibleNav = NAV_ITEMS.filter((item) =>
    canAccessModule(currentUser.role, item.id)
  );
  const effectiveModule: ActiveModule = canAccessModule(currentUser.role, activeModule)
    ? activeModule
    : 'pos';
  const currentNav = visibleNav.find((n) => n.id === effectiveModule) ?? visibleNav[0];

  const handleSelectModule = (mod: ActiveModule) => {
    if (!canAccessModule(currentUser.role, mod)) return;
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    setAlertsOpen(false);
    setTicketModal((prev) => ({ ...prev, open: false }));
    setActiveModule('pos');
    store.logout();
  };

  const handleOpenAlerts = () => {
    const now = new Date().toISOString().slice(0, 16);
    setReportGeneratedAt(now);
    setAlertsOpen(true);
  };

  const handleCloseAlerts = () => {
    setAlertsOpen(false);
    setNextAlertSeconds(intervalMinutes * 60);
  };

  const handlePrintAlertsPdf = () => {
    const now = new Date().toISOString().slice(0, 16);
    setReportGeneratedAt(now);
    triggerPrint({ kind: 'alerts', generatedAt: now });
  };

  const isFullHeightView =
    effectiveModule === 'pos' ||
    effectiveModule === 'inventory' ||
    effectiveModule === 'entries' ||
    effectiveModule === 'sales';

  const renderSidebarNav = () => (
    <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-3 py-4 space-y-1">
      {visibleNav.map((item) => {
        const Icon = item.icon;
        const isActive = effectiveModule === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => handleSelectModule(item.id)}
            className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-[13px] transition-colors whitespace-nowrap cursor-pointer min-h-[40px] ${
              isActive
                ? 'bg-[#0d9488]/15 text-[#0f766e] dark:text-[#2dd4bf] font-semibold'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162235] font-medium'
            }`}
          >
            <span className="flex items-center gap-3 min-w-0">
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive
                    ? 'text-[#0d9488] dark:text-[#2dd4bf]'
                    : 'text-slate-400 dark:text-slate-400'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </span>
            {item.id === 'inventory' && alertsSummary.totalCount > 0 && (
              <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                {alertsSummary.totalCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );

  const renderSidebarFooter = () => (
    <div className="shrink-0 border-t border-slate-200 dark:border-[#1c2b42] bg-slate-50/70 dark:bg-[#0b1320] p-3.5 space-y-3">
      <div className="px-1">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Ventas de hoy (Total)
        </p>
        <p className="text-[18px] font-bold text-slate-900 dark:text-white tabular-nums leading-tight mt-0.5">
          {formatMoney(todayStats, store.config.moneda)}
        </p>
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#1c2b42]">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-full bg-[#0d9488]/15 text-[#0f766e] dark:text-[#2dd4bf] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
              {currentUser.fullName}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {ROLE_LABELS[currentUser.role]}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="p-2 rounded-lg text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 hover:bg-slate-200/70 dark:hover:bg-[#19263b] transition-colors cursor-pointer shrink-0 min-h-[36px] min-w-[36px] flex items-center justify-center"
          title="Cerrar sesión"
          aria-label="Cerrar sesión"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <>
      <div className="no-print h-screen w-screen overflow-hidden flex bg-[#f4f7f9] dark:bg-[#070e18] text-slate-900 dark:text-slate-100">
        {/* Desktop Sidebar — Independent scroll container isolated from modules */}
        <aside className="hidden lg:flex lg:flex-col w-60 h-full shrink-0 bg-white dark:bg-[#0c1422] border-r border-slate-200 dark:border-[#1c2b42]">
          <div className="px-4 h-16 border-b border-slate-200 dark:border-[#1c2b42] flex items-center gap-3 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#0d9488]/15 border border-[#0d9488]/30 text-[#0d9488] dark:text-[#2dd4bf] flex items-center justify-center font-bold text-xl shrink-0">
              +
            </div>
            <div className="min-w-0">
              <p className="font-bold text-[14px] text-slate-900 dark:text-white truncate leading-tight">
                {store.config.nombre}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                Sucursal Única · Bolivia
              </p>
            </div>
          </div>

          {renderSidebarNav()}
          {renderSidebarFooter()}
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-950/60"
              onClick={() => setMobileMenuOpen(false)}
            />
            <aside className="relative w-64 max-w-[82vw] h-full bg-white dark:bg-[#0c1422] border-r border-slate-200 dark:border-[#1c2b42] flex flex-col z-10">
              <div className="px-4 h-16 border-b border-slate-200 dark:border-[#1c2b42] flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#0d9488]/15 text-[#0d9488] dark:text-[#2dd4bf] flex items-center justify-center font-bold text-lg shrink-0">
                    +
                  </div>
                  <span className="font-bold text-[14px] truncate">
                    {store.config.nombre}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
                  aria-label="Cerrar menú"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderSidebarNav()}
              {renderSidebarFooter()}
            </aside>
          </div>
        )}

        {/* Right Column — Top Header + Module Viewport */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
          <header className="h-16 bg-white dark:bg-[#0c1422] border-b border-slate-200 dark:border-[#1c2b42] px-3 sm:px-5 flex items-center justify-between gap-3 shrink-0">
            {/* Left: Menu trigger + Page title */}
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden -ml-1 h-10 w-10 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#162235] transition-colors cursor-pointer flex items-center justify-center shrink-0"
                aria-label="Abrir menú"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-[15px] sm:text-[17px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                  {currentNav.title}
                </h1>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate hidden sm:block leading-tight mt-0.5">
                  {currentUser.fullName} · {ROLE_LABELS[currentUser.role]}
                </p>
              </div>
            </div>

            {/* Center: Period Filter inline on 2xl+ where there is generous breathing room */}
            <div className="hidden 2xl:flex items-center gap-2.5 bg-slate-100 dark:bg-[#111c2d] border border-slate-200 dark:border-[#20304a] rounded-xl p-1 shrink-0">
              <div className="flex items-center gap-0.5">
                {SALES_PERIODS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSalesPeriod(p.id)}
                    className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      salesPeriod === p.id
                        ? 'bg-[#0d9488] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-[#1a2940]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="h-5 w-px bg-slate-300 dark:bg-[#243652]" />
              <div className="flex items-baseline gap-1.5 px-2 whitespace-nowrap tabular-nums">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Total:
                </span>
                <span className="text-[13px] font-bold text-[#0f766e] dark:text-[#2dd4bf]">
                  {formatMoney(periodStats.total, store.config.moneda)}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  ({periodStats.invoicesCount})
                </span>
              </div>
            </div>

            {/* Right: Actions — balanced heights, zero clipping on mobile */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              <button
                type="button"
                onClick={handleOpenAlerts}
                className={`inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-lg text-xs font-bold border transition-colors whitespace-nowrap cursor-pointer ${
                  alertsSummary.totalCount > 0
                    ? 'bg-amber-50 dark:bg-amber-500/10 border-amber-300 dark:border-amber-500/40 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20'
                    : 'bg-slate-100 dark:bg-[#131e30] border-slate-200 dark:border-[#24354f] text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#1b2940]'
                }`}
                title="Alertas de inventario y vencimientos"
              >
                <Bell className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Alertas</span>
                <span className="tabular-nums">({alertsSummary.totalCount})</span>
              </button>

              <button
                type="button"
                onClick={store.toggleTheme}
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:h-10 sm:px-3.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-100 dark:bg-[#131e30] text-slate-700 dark:text-amber-300 hover:bg-slate-200/70 dark:hover:bg-[#1b2940] transition-colors whitespace-nowrap cursor-pointer"
                title={store.theme === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                aria-label={store.theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
              >
                {store.theme === 'dark' ? (
                  <>
                    <Sun className="w-4 h-4 shrink-0" />
                    <span className="hidden md:inline">Modo Claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 shrink-0 text-slate-700" />
                    <span className="hidden md:inline">Modo Oscuro</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:h-10 sm:px-3.5 rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-100 dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:text-red-600 dark:hover:text-red-400 hover:border-red-300 dark:hover:border-red-500/40 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors whitespace-nowrap cursor-pointer"
                title="Cerrar sesión"
                aria-label="Salir"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                <span className="hidden md:inline">Salir</span>
              </button>
            </div>
          </header>

          {/* Clean Sub-bar Period Filter for < 2xl (mobile, tablet, 1280px–1440px laptops) */}
          <div className="2xl:hidden bg-slate-50/90 dark:bg-[#0a121e] border-b border-slate-200 dark:border-[#1c2b42] px-3 sm:px-5 py-2 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-1 overflow-x-auto sheet-scroll min-w-0 py-0.5">
              {SALES_PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSalesPeriod(p.id)}
                  className={`px-3 py-1.5 min-h-[32px] rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    salesPeriod === p.id
                      ? 'bg-[#0d9488] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#162337]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <div className="flex items-baseline gap-1.5 pl-3 border-l border-slate-200 dark:border-[#20304a] whitespace-nowrap tabular-nums shrink-0 text-xs">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                Total:
              </span>
              <span className="font-bold text-[#0f766e] dark:text-[#2dd4bf] text-[13px]">
                {formatMoney(periodStats.total, store.config.moneda)}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                ({periodStats.invoicesCount})
              </span>
            </div>
          </div>

          {/* Independent Module Viewport */}
          <main
            className={`flex-1 min-h-0 min-w-0 ${
              isFullHeightView
                ? 'overflow-hidden p-2.5 sm:p-4 flex flex-col'
                : 'overflow-y-auto sheet-scroll p-3 sm:p-5'
            }`}
          >
            {effectiveModule === 'pos' && (
              <PosInvoiceView
                config={store.config}
                currentUser={currentUser}
                inventory={store.inventory}
                draft={store.invoiceDraft}
                heldInvoices={store.heldInvoices}
                onUpdateDraft={store.updateInvoiceDraft}
                onNewInvoice={store.createNewInvoice}
                onSaveSale={store.saveInvoiceSale}
                onHoldInvoice={store.holdCurrentInvoice}
                onRestoreHeld={store.restoreHeldInvoice}
                onDeleteHeld={store.deleteHeldInvoice}
                onAddQuickProduct={store.addInventoryItem}
                onOpenTicketPreview={handleOpenInvoiceTicket}
                onGoToSales={() => handleSelectModule('sales')}
              />
            )}

            {effectiveModule === 'dashboard' && (
              <DashboardView
                config={store.config}
                currentUser={currentUser}
                inventory={store.inventory}
                entries={store.entries}
                sales={store.sales}
                onNavigate={handleSelectModule}
                onOpenAlerts={handleOpenAlerts}
              />
            )}

            {effectiveModule === 'inventory' && (
              <InventoryView
                config={store.config}
                inventory={store.inventory}
                canEdit={canEditInventory(currentUser.role)}
                onUpdateItem={store.updateInventoryItem}
                onAddItem={store.addInventoryItem}
                onOpenAlerts={handleOpenAlerts}
              />
            )}

            {effectiveModule === 'entries' && (
              <ProductEntriesView
                config={store.config}
                defaultPersonal={currentUser.fullName}
                entries={store.entries}
                inventory={store.inventory}
                nextRegFac={store.nextRegFac}
                onAddEntry={store.addProductEntry}
              />
            )}

            {effectiveModule === 'sales' && (
              <SalesRegistryView
                config={store.config}
                sales={store.sales}
                onOpenTicketPreview={handleOpenInvoiceTicket}
              />
            )}

            {effectiveModule === 'users' && (
              <UsersView
                users={store.users}
                currentUser={currentUser}
                onCreateUser={store.createUser}
                onUpdateUser={store.updateUser}
                onResetPassword={store.resetUserPassword}
                onDeleteUser={store.deleteUser}
              />
            )}

            {effectiveModule === 'settings' && (
              <SettingsView
                config={store.config}
                isAdmin={isAdmin}
                nextAlertSeconds={nextAlertSeconds}
                onSaveConfig={store.updateConfig}
                onSaveAlertSettings={store.updateAlertSettings}
                onTestAlertNow={handleOpenAlerts}
                onExportBackup={store.exportBackupJSON}
                onImportBackup={store.importBackupJSON}
                onResetDemo={store.resetDemoData}
              />
            )}
          </main>
        </div>
      </div>

      {/* Scheduled Alerts Modal */}
      <AlertsModal
        open={alertsOpen}
        config={store.config}
        currentUser={currentUser}
        alerts={alertsSummary}
        generatedAt={reportGeneratedAt}
        isAdmin={isAdmin}
        nextAlertSeconds={nextAlertSeconds}
        onClose={handleCloseAlerts}
        onSaveSettings={(settings) => {
          store.updateAlertSettings(settings);
          setNextAlertSeconds(Math.max(1, settings.intervalMinutes) * 60);
        }}
        onPrintPdf={handlePrintAlertsPdf}
        onGoToInventory={() => handleSelectModule('inventory')}
      />

      {/* Unified Thermal Ticket / A4 Invoice Preview Modal */}
      <TicketPreviewModal
        open={ticketModal.open}
        config={store.config}
        invoiceNumber={ticketModal.invoiceNumber}
        rows={ticketModalRows}
        format={ticketModal.format}
        bannerText={ticketModal.bannerText}
        onChangeFormat={(fmt) =>
          setTicketModal((prev) => ({ ...prev, format: fmt }))
        }
        onPrint={() =>
          triggerPrint({
            kind: 'invoice',
            invoiceNumber: ticketModal.invoiceNumber,
            format: ticketModal.format,
          })
        }
        onClose={() => setTicketModal((prev) => ({ ...prev, open: false }))}
      />

      {/* Dedicated Print-Only Root (cloned cleanly into isolated iframe — zero blank pages) */}
      <div ref={printRootRef} className="print-only-root" aria-hidden="true">
        {printJob.kind === 'alerts' && (
          <AlertsPrintReport
            config={store.config}
            currentUser={currentUser}
            alerts={alertsSummary}
            generatedAt={printJob.generatedAt}
          />
        )}
        {printJob.kind === 'invoice' && (
          <InvoicePrintDocument
            config={store.config}
            invoiceNumber={printJob.invoiceNumber}
            rows={activePrintInvoiceRows}
            format={printJob.format}
          />
        )}
      </div>
    </>
  );
}
