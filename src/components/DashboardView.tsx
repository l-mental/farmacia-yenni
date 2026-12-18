import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  PackagePlus,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  ActiveModule,
  InventoryItem,
  PharmacyConfig,
  ProductEntry,
  SaleRecord,
} from '../types/pharmacy';
import {
  evaluateExpiry,
  formatDateTimeES,
  formatMoney,
} from '../utils/pharmacyMath';

interface DashboardViewProps {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  entries: ProductEntry[];
  sales: SaleRecord[];
  onNavigate: (module: ActiveModule) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  inventory,
  entries,
  sales,
  onNavigate,
}) => {
  const stats = useMemo(() => {
    const totalSalesRevenue = sales.reduce((acc, s) => acc + s.total, 0);
    const uniqueInvoices = new Set(sales.map((s) => s.numFactura)).size;
    const totalUnitsAvailable = inventory.reduce((acc, i) => acc + i.disponible, 0);
    const inventoryValue = inventory.reduce(
      (acc, i) => acc + i.disponible * i.precioVenta,
      0
    );

    const lowStockItems = inventory.filter(
      (i) => i.disponible === 0 || (i.min > 0 && i.disponible <= i.min)
    );

    const expiryAlerts = inventory
      .map((item) => ({ item, expiry: evaluateExpiry(item.fecVenc) }))
      .filter(
        ({ item, expiry }) =>
          item.disponible > 0 &&
          (expiry.status === 'expired' || expiry.status === 'expiring_soon')
      )
      .sort(
        (a, b) => (a.expiry.daysRemaining ?? 9999) - (b.expiry.daysRemaining ?? 9999)
      );

    const totalInvestedEntries = entries.reduce((acc, e) => acc + e.totalNeto, 0);

    return {
      totalSalesRevenue,
      uniqueInvoices,
      totalUnitsAvailable,
      inventoryValue,
      lowStockItems,
      expiryAlerts,
      totalInvestedEntries,
    };
  }, [inventory, entries, sales]);

  const recentInvoices = useMemo(() => {
    const grouped = new Map<
      number,
      { numFactura: number; fecha: string; itemsCount: number; total: number; personal?: string }
    >();
    for (const row of sales) {
      const curr = grouped.get(row.numFactura);
      if (curr) {
        curr.itemsCount += 1;
        curr.total += row.total;
      } else {
        grouped.set(row.numFactura, {
          numFactura: row.numFactura,
          fecha: row.fecha,
          itemsCount: 1,
          total: row.total,
          personal: row.personal,
        });
      }
    }
    return Array.from(grouped.values())
      .sort((a, b) => b.numFactura - a.numFactura)
      .slice(0, 6);
  }, [sales]);

  return (
    <div className="space-y-8">
      {/* Quick Action Hero Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            {config.direccion} · NIT {config.nit}
          </p>
          <h2 className="text-2xl font-bold text-slate-900">
            Resumen Operativo — {config.nombre}
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Control unificado de facturación en caja, disponibilidad de stock, alertas de vencimiento y registro de compras a proveedores.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('entries')}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <PackagePlus className="w-4 h-4 text-teal-700" />
            Registrar Ingreso
          </button>
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Receipt className="w-4 h-4" />
            Ir a Facturación
          </button>
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Ventas Registradas</p>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {formatMoney(stats.totalSalesRevenue, config.moneda)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.uniqueInvoices} facturas emitidas · {sales.length} líneas
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Valor de Inventario</p>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900">
            {formatMoney(stats.inventoryValue, config.moneda)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {inventory.length} productos · {stats.totalUnitsAvailable.toLocaleString('es-BO')} unidades
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Alertas de Vencimiento</p>
          <p className="mt-2 text-2xl font-bold font-mono text-red-600">
            {stats.expiryAlerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Productos vencidos o próximos (≤ 90 días)
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Stock Crítico / Agotado</p>
          <p className="mt-2 text-2xl font-bold font-mono text-amber-600">
            {stats.lowStockItems.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Bajo mínimo configurado o en 0 unidades
          </p>
        </div>
      </div>

      {/* Two-Column Actionable Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Expiry & Stock Alerts */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Vencimientos Prioritarios con Stock
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('inventory')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              Ver Inventario <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {stats.expiryAlerts.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No hay productos con stock próximos a vencer.
              </div>
            ) : (
              stats.expiryAlerts.slice(0, 7).map(({ item, expiry }) => (
                <div
                  key={item.codigo}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-teal-800 font-medium">
                        {item.codigo}
                      </span>
                      <span className="text-sm font-medium text-slate-900 truncate">
                        {item.nombreComercial}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {item.laboratorio} · Disponible:{' '}
                      <span className="font-mono font-semibold text-slate-700">
                        {item.disponible}
                      </span>
                    </p>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold whitespace-nowrap ${
                      expiry.status === 'expired'
                        ? 'text-red-600'
                        : 'text-amber-700'
                    }`}
                  >
                    {expiry.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Invoices */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Últimas Facturas Emitidas
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              Ver Registro <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <div className="divide-y divide-slate-100 flex-1">
            {recentInvoices.map((inv) => (
              <div
                key={inv.numFactura}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      Factura #{inv.numFactura}
                    </span>
                    <span className="text-xs text-slate-500">
                      · {inv.itemsCount} productos
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono">
                    {formatDateTimeES(inv.fecha)}
                    {inv.personal ? ` · ${inv.personal}` : ''}
                  </p>
                </div>
                <span className="font-mono text-sm font-bold text-teal-800">
                  {formatMoney(inv.total, config.moneda)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
