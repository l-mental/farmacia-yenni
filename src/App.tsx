import React, { useState } from 'react';
import {
  ClipboardList,
  Home,
  LogOut,
  Menu,
  Package,
  PackagePlus,
  Receipt,
  Settings,
  ShoppingCart,
  Users,
  X,
} from 'lucide-react';
import { DashboardView } from './components/DashboardView';
import { InventoryView } from './components/InventoryView';
import { LoginView } from './components/LoginView';
import { PosInvoiceView } from './components/PosInvoiceView';
import { ProductEntriesView } from './components/ProductEntriesView';
import { SalesRegistryView } from './components/SalesRegistryView';
import { SettingsView } from './components/SettingsView';
import { UsersView } from './components/UsersView';
import { usePharmacyStore } from './hooks/usePharmacyStore';
import { ActiveModule } from './types/pharmacy';
import {
  canAccessModule,
  canEditInventory,
  getInitials,
  ROLE_LABELS,
} from './utils/auth';

interface NavItem {
  id: ActiveModule;
  label: string;
  title: string;
  group: 'operacion' | 'gestion';
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Inicio', title: 'PANEL GENERAL', group: 'operacion', icon: Home },
  { id: 'pos', label: 'Factura', title: 'FACTURA', group: 'operacion', icon: ShoppingCart },
  { id: 'inventory', label: 'Inventario', title: 'INVENTARIO', group: 'operacion', icon: Package },
  {
    id: 'entries',
    label: 'Ingreso Productos',
    title: 'INGRESO DE PRODUCTOS',
    group: 'operacion',
    icon: PackagePlus,
  },
  {
    id: 'sales',
    label: 'Registro Ventas',
    title: 'REGISTRO DE VENTAS',
    group: 'operacion',
    icon: ClipboardList,
  },
  {
    id: 'users',
    label: 'Usuarios',
    title: 'USUARIOS Y PERMISOS',
    group: 'gestion',
    icon: Users,
  },
  {
    id: 'settings',
    label: 'Configuración',
    title: 'CONFIGURACIÓN Y RESPALDO',
    group: 'gestion',
    icon: Settings,
  },
];

export default function App() {
  const [activeModule, setActiveModule] = useState<ActiveModule>('inventory');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const store = usePharmacyStore();

  // Gate application behind authentication screen
  if (!store.currentUser) {
    return (
      <LoginView
        config={store.config}
        onLogin={store.login}
      />
    );
  }

  const currentUser = store.currentUser;
  const visibleNav = NAV_ITEMS.filter((item) =>
    canAccessModule(currentUser.role, item.id)
  );
  const effectiveModule: ActiveModule = canAccessModule(currentUser.role, activeModule)
    ? activeModule
    : 'dashboard';

  const currentNav =
    visibleNav.find((n) => n.id === effectiveModule) ?? visibleNav[0];
  const HeaderIcon = currentNav.icon;
  const operationNav = visibleNav.filter((n) => n.group === 'operacion');
  const managementNav = visibleNav.filter((n) => n.group === 'gestion');

  const todayFormatted = new Date().toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });

  const handleSelectModule = (mod: ActiveModule) => {
    if (!canAccessModule(currentUser.role, mod)) return;
    setActiveModule(mod);
    setMobileMenuOpen(false);
  };

  const handleLogout = () => {
    setMobileMenuOpen(false);
    setActiveModule('inventory');
    store.logout();
  };

  const isFullHeightSheet =
    effectiveModule === 'inventory' ||
    effectiveModule === 'entries' ||
    effectiveModule === 'sales';

  const renderNavSection = (label: string, items: NavItem[]) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-1">
        <p className="px-3 pb-1 text-[11px] font-bold text-white/65 uppercase tracking-wide">
          {label}
        </p>
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = effectiveModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectModule(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 text-[13px] transition-colors whitespace-nowrap cursor-pointer border ${
                isActive
                  ? 'bg-white text-[#246655] font-bold border-white shadow-sm'
                  : 'text-white/95 hover:bg-[#317c68] border-transparent font-normal'
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 ${
                  isActive ? 'text-[#246655]' : 'text-[#ffe66d]'
                }`}
              />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </div>
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-white text-slate-900">
      {/* Desktop Sidebar — Independent scroll container isolated from main content */}
      <aside className="no-print hidden lg:flex lg:flex-col w-56 h-full bg-[#3f967f] text-white shrink-0 border-r border-[#2f7a66]">
        <div className="px-4 h-14 border-b border-white/20 flex items-center gap-2.5 shrink-0">
          <div className="w-7 h-7 bg-white text-[#3f967f] flex items-center justify-center font-bold text-base shrink-0">
            +
          </div>
          <span className="font-bold text-[14px] text-white truncate">
            {store.config.nombre}
          </span>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-2.5 py-4 space-y-5">
          {renderNavSection('Operación', operationNav)}
          {renderNavSection('Gestión', managementNav)}
        </nav>

        {/* Active User Footer */}
        <div className="p-2.5 border-t border-white/20 space-y-2 shrink-0 bg-[#358570]">
          <div className="flex items-center gap-2.5 px-1.5 py-1">
            <div className="w-8 h-8 rounded-full bg-white text-[#246655] text-xs font-bold flex items-center justify-center shrink-0">
              {getInitials(currentUser.fullName)}
            </div>
            <div className="min-w-0">
              <p className="text-[12px] font-bold text-white truncate">
                {currentUser.fullName}
              </p>
              <p className="text-[11px] text-white/80 truncate">
                {ROLE_LABELS[currentUser.role]}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[12px] font-bold text-white bg-[#266554] hover:bg-[#1f5345] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-60 max-w-[82vw] h-full bg-[#3f967f] text-white flex flex-col z-10">
            <div className="px-4 h-14 border-b border-white/20 flex items-center justify-between shrink-0">
              <span className="font-bold text-[14px] text-white truncate">
                {store.config.nombre}
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1 text-white/85 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 overflow-y-auto sidebar-scroll px-2.5 py-4 space-y-5">
              {renderNavSection('Operación', operationNav)}
              {renderNavSection('Gestión', managementNav)}
            </nav>
            <div className="p-2.5 border-t border-white/20 space-y-2 shrink-0 bg-[#358570]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[12px] font-bold text-white bg-[#266554]"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cerrar sesión
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Right Column — Independent Header + Scrollable Module Viewport */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Classic Sage-Emerald Module Header Bar */}
        <header className="no-print h-14 bg-[#3f967f] text-white px-4 flex items-center justify-between gap-4 shrink-0 border-b border-[#2f7a66]">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1 text-white hover:bg-[#317c68] cursor-pointer"
              aria-label="Abrir menú"
            >
              <Menu className="w-5 h-5" />
            </button>
            <HeaderIcon className="w-5 h-5 text-white shrink-0 hidden sm:block" />
            <h1 className="font-bold text-[18px] sm:text-[20px] tracking-wide uppercase truncate">
              {currentNav.title}
            </h1>
          </div>

          <div className="flex items-center gap-4 shrink-0">
            <span className="hidden sm:inline text-[12px] font-bold text-white/95 whitespace-nowrap">
              FECHA: {todayFormatted}
            </span>
            {effectiveModule !== 'pos' && (
              <button
                type="button"
                onClick={() => handleSelectModule('pos')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-bold text-[#225849] bg-white hover:bg-[#e3f2ec] cursor-pointer whitespace-nowrap"
              >
                <Receipt className="w-3.5 h-3.5" />
                Ir a Factura
              </button>
            )}
          </div>
        </header>

        {/* Independent Module Scroll Container */}
        <main
          className={`flex-1 min-h-0 min-w-0 bg-white ${
            isFullHeightSheet
              ? 'overflow-hidden p-3 flex flex-col'
              : 'overflow-y-auto sheet-scroll p-3 sm:p-4'
          }`}
        >
          {effectiveModule === 'dashboard' && (
            <DashboardView
              config={store.config}
              currentUser={currentUser}
              inventory={store.inventory}
              entries={store.entries}
              sales={store.sales}
              onNavigate={handleSelectModule}
            />
          )}

          {effectiveModule === 'pos' && (
            <PosInvoiceView
              config={store.config}
              inventory={store.inventory}
              draft={store.invoiceDraft}
              onUpdateDraft={store.updateInvoiceDraft}
              onNewInvoice={store.createNewInvoice}
              onSaveSale={store.saveInvoiceSale}
            />
          )}

          {effectiveModule === 'inventory' && (
            <InventoryView
              config={store.config}
              inventory={store.inventory}
              canEdit={canEditInventory(currentUser.role)}
              onUpdateItem={store.updateInventoryItem}
              onAddItem={store.addInventoryItem}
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
            <SalesRegistryView config={store.config} sales={store.sales} />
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
