import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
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
  onOpenAlerts: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  config,
  currentUser,
  inventory,
  entries,
  sales,
  onNavigate,
  onOpenAlerts,
}) => {
  const thresholdDays = config.alertSettings.expiryDaysThreshold || 90;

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
      .map((item) => ({
        item,
        expiry: evaluateExpiry(item.fecVenc, undefined, thresholdDays),
      }))
      .filter(
        ({ item, expiry }) =>
          item.disponible > 0 &&
          (expiry.status === 'expired' || expiry.status === 'expiring_soon')
      )
      .sort(
        (a, b) => (a.expiry.daysRemaining ?? 9999) - (b.expiry.daysRemaining ?? 9999)
      );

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
  }, [inventory, sales, thresholdDays]);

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
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Welcome Banner */}
      <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf]">
            {currentUser.fullName} · {config.direccion}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            Resumen Operativo — {config.nombre}
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Supervisión en vivo de facturación, stock crítico, vencimientos y desempeño por producto.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-2 w-full lg:w-auto shrink-0">
          <button
            type="button"
            onClick={onOpenAlerts}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-bold border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 shrink-0" />
            Reporte de Alertas PDF
          </button>
          {canEnterProducts && (
            <button
              type="button"
              onClick={() => onNavigate('entries')}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer whitespace-nowrap"
            >
              <PackagePlus className="w-4 h-4 shrink-0 text-[#0d9488] dark:text-[#2dd4bf]" />
              Registrar Ingreso
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigate('pos')}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[38px] rounded-lg text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] cursor-pointer whitespace-nowrap"
          >
            <Receipt className="w-4 h-4 shrink-0" />
            Ir a Punto de Venta
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 tabular-nums">
        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Ventas Totales
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(stats.totalSalesRevenue, config.moneda)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.uniqueInvoices} facturas · Prom. {formatMoney(stats.avgTicket, config.moneda)}
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Valor en Inventario
          </p>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            {formatMoney(stats.inventoryValue, config.moneda)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {inventory.length} ítems · {stats.totalUnitsAvailable.toLocaleString('es-BO')} u.
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Alertas de Vencimiento
          </p>
          <p
            className={`mt-2 text-2xl font-bold ${
              stats.expiryAlerts.length > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {stats.expiryAlerts.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Con stock y vencimiento ≤ {thresholdDays} días
          </p>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Stock Crítico / Agotado
          </p>
          <p
            className={`mt-2 text-2xl font-bold ${
              stats.lowStockItems.length > 0
                ? 'text-amber-600 dark:text-amber-400'
                : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {stats.lowStockItems.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Bajo mínimo o en 0 u. · {entries.length} compras
          </p>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0d9488] dark:text-[#2dd4bf]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Ventas por Fecha Registrada
              </h3>
            </div>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Últimas {stats.salesByDate.length} fechas
            </span>
          </div>

          {stats.salesByDate.length === 0 ? (
            <div className="flex-1 flex items-center justify-center py-12 text-sm text-slate-400">
              Aún no hay datos de ventas para graficar.
            </div>
          ) : (
            <div className="flex items-end justify-around gap-3 sm:gap-5 h-52 pt-4 border-b border-slate-200 dark:border-[#1e2d45] px-2">
              {stats.salesByDate.map((day) => {
                const heightPct = Math.max(
                  12,
                  Math.round((day.total / stats.maxDailyTotal) * 100)
                );
                return (
                  <div
                    key={day.date}
                    className="flex-1 max-w-[92px] h-full flex flex-col items-center justify-end group"
                  >
                    <div className="mb-1.5 text-center tabular-nums">
                      <span className="block text-[11px] font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                        {formatMoney(day.total, config.moneda)}
                      </span>
                      <span className="block text-[10px] text-slate-400">
                        {day.invoicesCount} fac.
                      </span>
                    </div>
                    <div
                      className="w-full rounded-t-lg bg-[#0d9488] group-hover:bg-[#14b8a6] transition-colors"
                      style={{ height: `${heightPct}%` }}
                      title={`${formatDateES(day.date)}: ${formatMoney(day.total, config.moneda)}`}
                    />
                  </div>
                );
              })}
            </div>
          )}

          {stats.salesByDate.length > 0 && (
            <div className="flex items-center justify-around gap-3 sm:gap-5 px-2 pt-2.5 tabular-nums">
              {stats.salesByDate.map((day) => (
                <div
                  key={`${day.date}-lbl`}
                  className="flex-1 max-w-[92px] text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  {day.label}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Productos con Mayor Venta
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 py-1 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Detalle <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>

          <div className="space-y-4 flex-1 flex flex-col justify-center tabular-nums">
            {stats.topProducts.map((product) => {
              const widthPct = Math.max(
                8,
                Math.round((product.total / stats.maxProductTotal) * 100)
              );
              return (
                <div key={product.codigo} className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="min-w-0 truncate">
                      <span className="text-[11px] font-bold text-[#0f766e] dark:text-[#2dd4bf] mr-2">
                        {product.codigo}
                      </span>
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        {product.nombre}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-slate-900 dark:text-white shrink-0">
                      {formatMoney(product.total, config.moneda)}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 dark:bg-[#1a283e] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0d9488] rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {product.qty} unidades vendidas
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Actionable Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1c2b42] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Vencimientos Prioritarios con Stock
              </h3>
            </div>
            <button
              type="button"
              onClick={onOpenAlerts}
              className="inline-flex items-center gap-1 py-1 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver todas <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1a283e] flex-1">
            {stats.expiryAlerts.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                Todo el inventario con stock se encuentra vigente.
              </div>
            ) : (
              stats.expiryAlerts.slice(0, 6).map(({ item, expiry }) => (
                <div
                  key={item.codigo}
                  className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0f766e] dark:text-[#2dd4bf] tabular-nums">
                        {item.codigo}
                      </span>
                      <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {item.nombreComercial}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.laboratorio} · Disponible: {item.disponible}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-bold whitespace-nowrap tabular-nums ${
                      expiry.status === 'expired'
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-amber-600 dark:text-amber-400'
                    }`}
                  >
                    {expiry.label}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] overflow-hidden flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1c2b42] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0d9488] dark:text-[#2dd4bf]" />
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Últimas Facturas Emitidas
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('sales')}
              className="inline-flex items-center gap-1 py-1 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver Registro <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-[#1a283e] flex-1 tabular-nums">
            {recentInvoices.map((inv) => (
              <div
                key={inv.numFactura}
                className="px-5 py-3 flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Factura #{inv.numFactura}
                    </span>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      · {inv.itemsCount} ítems
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDateTimeES(inv.fecha)}
                    {inv.personal ? ` · ${inv.personal}` : ''}
                  </p>
                </div>
                <span className="text-xs font-bold text-[#0f766e] dark:text-[#2dd4bf]">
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
