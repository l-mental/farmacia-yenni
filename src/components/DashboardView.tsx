import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  PackagePlus,
  Receipt,
  TrendingUp,
} from 'lucide-react';
import {
  ActiveModule,
  InventoryItem,
  PharmacyConfig,
  ProductEntry,
  PublicUser,
  SaleRecord,
} from '../types/pharmacy';
import { canAccessModule } from '../utils/auth';
import {
  evaluateExpiry,
  formatDateES,
  formatDateTimeES,
  formatMoney,
} from '../utils/pharmacyMath';

interface DashboardViewProps {
  config: PharmacyConfig;
  currentUser: PublicUser;
  inventory: InventoryItem[];
  entries: ProductEntry[];
  sales: SaleRecord[];
  onNavigate: (module: ActiveModule) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  currentUser,
  inventory,
  entries,
  sales,
  onNavigate,
}) => {
  const stats = useMemo(() => {
    const totalSalesRevenue = sales.reduce((acc, s) => acc + s.total, 0);
    const uniqueInvoices = new Set(sales.map((s) => s.numFactura)).size;
    const avgTicket = uniqueInvoices > 0 ? totalSalesRevenue / uniqueInvoices : 0;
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

    // Sales grouped by date for chart
    const byDate = new Map<string, { date: string; total: number; invoices: Set<number> }>();
    for (const row of sales) {
      const dateKey = row.fecha.split('T')[0];
      const existing = byDate.get(dateKey);
      if (existing) {
        existing.total += row.total;
        existing.invoices.add(row.numFactura);
      } else {
        byDate.set(dateKey, {
          date: dateKey,
          total: row.total,
          invoices: new Set([row.numFactura]),
        });
      }
    }
    const salesByDate = Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-7)
      .map((d) => ({
        date: d.date,
        label: formatDateES(d.date).slice(0, 5),
        total: d.total,
        invoicesCount: d.invoices.size,
      }));
    const maxDailyTotal = Math.max(...salesByDate.map((d) => d.total), 1);

    // Top products by revenue
    const byProduct = new Map<
      string,
      { codigo: string; nombre: string; qty: number; total: number }
    >();
    for (const row of sales) {
      const existing = byProduct.get(row.codigo);
      if (existing) {
        existing.qty += row.cantidad;
        existing.total += row.total;
      } else {
        byProduct.set(row.codigo, {
          codigo: row.codigo,
          nombre: row.nombreComercial,
          qty: row.cantidad,
          total: row.total,
        });
      }
    }
    const topProducts = Array.from(byProduct.values())
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
    const maxProductTotal = Math.max(...topProducts.map((p) => p.total), 1);

    return {
      totalSalesRevenue,
      uniqueInvoices,
      avgTicket,
      totalUnitsAvailable,
      inventoryValue,
      lowStockItems,
      expiryAlerts,
      salesByDate,
      maxDailyTotal,
      topProducts,
      maxProductTotal,
    };
  }, [inventory, sales]);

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
      .slice(0, 5);
  }, [sales]);

  const canEnterProducts = canAccessModule(currentUser.role, 'entries');

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Action Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-teal-700">
            Hola, {currentUser.fullName} · {config.direccion}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
            Panel de Control — {config.nombre}
          </h2>
          <p className="text-sm text-slate-600 max-w-2xl">
            Resumen en vivo de facturación, rotación de inventario, vencimientos críticos y rendimiento por producto.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {canEnterProducts && (
            <button
              type="button"
              onClick={() => onNavigate('entries')}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <PackagePlus className="w-4 h-4 text-teal-700" />
              Registrar Ingreso
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Receipt className="w-4 h-4" />
            Nueva Factura
          </button>
        </div>
      </div>

      {/* 4-Column Balanced KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Ventas Totales</p>
          <p className="mt-2.5 text-2xl font-bold font-mono text-slate-900">
            {formatMoney(stats.totalSalesRevenue, config.moneda)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono">
            {stats.uniqueInvoices} facturas · Prom. {formatMoney(stats.avgTicket, config.moneda)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Valor en Inventario</p>
          <p className="mt-2.5 text-2xl font-bold font-mono text-slate-900">
            {formatMoney(stats.inventoryValue, config.moneda)}
          </p>
          <p className="mt-1.5 text-xs text-slate-500 font-mono">
            {inventory.length} ítems · {stats.totalUnitsAvailable.toLocaleString('es-BO')} unds
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Alertas de Vencimiento</p>
          <p
            className={`mt-2.5 text-2xl font-bold font-mono ${
              stats.expiryAlerts.length > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {stats.expiryAlerts.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Con stock y vencimiento ≤ 90 días
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col justify-between">
          <p className="text-xs font-medium text-slate-500">Stock Crítico / Agotado</p>
          <p
            className={`mt-2.5 text-2xl font-bold font-mono ${
              stats.lowStockItems.length > 0 ? 'text-amber-600' : 'text-emerald-700'
            }`}
          >
            {stats.lowStockItems.length}
          </p>
          <p className="mt-1.5 text-xs text-slate-500">
            Bajo mínimo o en 0 unidades · {entries.length} ingresos
          </p>
        </div>
      </div>

      {/* Analytics Row: Sales by Date + Top Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Daily Sales Trend Chart */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                Ventas por Fecha Registrada
              </h3>
            </div>
            <span className="text-xs text-slate-500 font-mono">
              Últimas {stats.salesByDate.length} fechas
            </span>
          </div>

          {stats.salesByDate.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-400">
              Aún no hay datos de ventas para graficar.
            </div>
          ) : (
            <div className="flex items-end justify-around gap-3 sm:gap-6 h-52 pt-4 border-b border-slate-200 px-2">
              {stats.salesByDate.map((day) => {
                const heightPct = Math.max(12, Math.round((day.total / stats.maxDailyTotal) * 100));
                return (
                  <div
                    key={day.date}
                    className="flex-1 max-w-[96px] h-full flex flex-col items-center justify-end group"
                  >
                    <div className="mb-1.5 text-center opacity-85 group-hover:opacity-100 transition-opacity">
                      <span className="block font-mono text-[11px] font-semibold text-slate-800 whitespace-nowrap">
                        {formatMoney(day.total, config.moneda)}
                      </span>
                      <span className="block text-[10px] text-slate-400 font-mono">
                        {day.invoicesCount} fac.
                      </span>
                    </div>
                    <div
                      className="w-full rounded-t-lg bg-[#3f967f] group-hover:bg-teal-600 transition-colors"
                      style={{ height: `${heightPct}%` }}
                      title={`${formatDateES(day.date)}: ${formatMoney(day.total, config.moneda)} (${day.invoicesCount} facturas)`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {stats.salesByDate.length > 0 && (
            <div className="flex items-center justify-around gap-3 sm:gap-6 px-2 pt-2.5">
              {stats.salesByDate.map((day) => (
                <div
                  key={`${day.date}-lbl`}
                  className="flex-1 max-w-[96px] text-center font-mono text-xs text-slate-500"
                >
                  {day.label}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Products Breakdown */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h3 className="text-sm font-bold text-slate-900">
              Productos con Mayor Venta
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-900"
            >
              Detalle <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-center">
            {stats.topProducts.map((product) => {
              const widthPct = Math.max(8, Math.round((product.total / stats.maxProductTotal) * 100));
              return (
                <div key={product.codigo} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0 truncate">
                      <span className="font-mono text-[11px] font-semibold text-teal-800 mr-2">
                        {product.codigo}
                      </span>
                      <span className="text-xs font-medium text-slate-800">
                        {product.nombre}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-bold text-slate-900 shrink-0">
                      {formatMoney(product.total, config.moneda)}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#3f967f] rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono">
                    {product.qty} unidades vendidas
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Two-Column Actionable Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Expiry Alerts */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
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
                Todo el inventario con stock se encuentra vigente.
              </div>
            ) : (
              stats.expiryAlerts.slice(0, 6).map(({ item, expiry }) => (
                <div
                  key={item.codigo}
                  className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-teal-800 font-semibold">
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
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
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
                className="px-6 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-slate-900">
                      Factura #{inv.numFactura}
                    </span>
                    <span className="text-xs text-slate-500">
                      · {inv.itemsCount} ítems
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
