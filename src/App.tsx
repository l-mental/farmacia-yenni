import React, { useState } from 'react';
import {
  ClipboardList,
  Home,
  Menu,
  Package,
  PackagePlus,
  Receipt,
  Settings,
  ShoppingCart,
  X,
} from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { PosInvoiceView } from './components/PosInvoiceView';
import { ProductEntriesView } from './components/ProductEntriesView';
import { SalesRegistryView } from './components/SalesRegistryView';
import { SettingsView } from './components/SettingsView';
import { usePharmacyStore } from './hooks/usePharmacyStore';
import { ActiveModule } from './types/pharmacy';

interface NavItem {
  id: ActiveModule;
  label: string;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Inicio', title: 'Panel General', icon: Home },
  { id: 'pos', label: 'Factura', title: 'Facturación y Punto de Venta', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventario', title: 'Control de Inventario', icon: Package },
  {
    id: 'entries',
    label: 'Ingreso Productos',
    title: 'Ingreso de Productos',
    icon: PackagePlus,
  },
  {
    id: 'sales',
    label: 'Registro Ventas',
    title: 'Registro de Ventas',
    icon: ClipboardList,
  },
  {
    id: 'settings',
    label: 'Configuración',
    title: 'Configuración y Respaldo',
    icon: Settings,
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('pos');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const store = usePharmacyStore();
  const currentNav = NAV_ITEMS.find((n) => n.id === activeModule) ?? NAV_ITEMS[0];

  const todayFormatted = new Date().toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const handleSelectModule = (mod: ActiveModule) => {
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col w-64 bg-teal-900 text-teal-50 shrink-0 border-r border-teal-950/30">
        <div className="px-5 py-5 border-b border-teal-800/80">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-teal-700 flex items-center justify-center text-white font-bold text-sm shrink-0">
              +
            </div>
            <span className="font-display font-bold text-base text-white truncate">
              {store.config.nombre}
            </span>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeModule === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectModule(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-teal-700 text-white shadow-sm'
                    : 'text-teal-100/80 hover:bg-teal-800/70 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-teal-800/80 text-xs text-teal-200/80 space-y-1">
          <p className="font-medium text-teal-50 truncate">
            {store.config.defaultPersonal}
          </p>
          <p className="font-mono text-[11px]">NIT {store.config.nit}</p>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-teal-900 text-teal-50 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-teal-800 flex items-center justify-between">
              <span className="font-display font-bold text-base text-white truncate">
                {store.config.nombre}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-teal-200 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectModule(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'text-teal-100/80 hover:bg-teal-800/70 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Workspace Header */}
        <header className="no-print bg-white border-b border-slate-200 px-4 sm:px-6 h-16 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 whitespace-nowrap">
                {store.config.nombre}
              </span>
              <span className="hidden sm:inline text-slate-300">/</span>
              <h1 className="font-display font-bold text-slate-900 text-base sm:text-lg truncate">
                {currentNav.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden md:inline font-mono text-xs text-slate-500 whitespace-nowrap">
              Fecha: {todayFormatted}
            </span>
            {activeModule !== 'pos' && (
              <button
                type="button"
                onClick={() => setActiveModule('pos')}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Receipt className="w-4 h-4" />
                Ir a Factura
              </button>
            )}
          </div>
        </header>

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1600px] w-full mx-auto">
          {activeModule === 'dashboard' && (
            <DashboardView
              config={store.config}
              inventory={store.inventory}
              entries={store.entries}
              sales={store.sales}
              onNavigate={setActiveModule}
            />
          )}

          {activeModule === 'pos' && (
            <PosInvoiceView
              config={store.config}
              inventory={store.inventory}
              draft={store.invoiceDraft}
              onUpdateDraft={store.updateInvoiceDraft}
              onNewInvoice={store.createNewInvoice}
              onSaveSale={store.saveInvoiceSale}
            />
          )}

          {activeModule === 'inventory' && (
            <InventoryView
              config={store.config}
              inventory={store.inventory}
              onUpdateItem={store.updateInventoryItem}
              onAddItem={store.addInventoryItem}
            />
          )}

          {activeModule === 'entries' && (
            <ProductEntriesView
              config={store.config}
              entries={store.entries}
              inventory={store.inventory}
              nextRegFac={store.nextRegFac}
              onAddEntry={store.addProductEntry}
            />
          )}

          {activeModule === 'sales' && (
            <SalesRegistryView config={store.config} sales={store.sales} />
          )}

          {activeModule === 'settings' && (
            <SettingsView
              config={store.config}
              onSaveConfig={store.updateConfig}
              onExportBackup={store.exportBackupJSON}
              onImportBackup={store.importBackupJSON}
              onResetDemo={store.resetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
