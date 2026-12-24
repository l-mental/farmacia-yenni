import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Box,
  CheckCircle2,
  ChevronDown,
  Clock,
  Droplets,
  Filter,
  GripVertical,
  Minus,
  PauseCircle,
  Pill,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingBag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  HeldInvoice,
  InventoryItem,
  InvoiceDraft,
  PaymentMethod,
  PharmacyConfig,
  PublicUser,
} from '../types/pharmacy';
import {
  evaluateExpiry,
  formatDateES,
  formatDateTimeES,
  formatMoney,
  round2,
} from '../utils/pharmacyMath';
import { PrintFormat } from './InvoicePrintDocument';

interface PosInvoiceViewProps {
  config: PharmacyConfig;
  currentUser: PublicUser;
  inventory: InventoryItem[];
  draft: InvoiceDraft;
  heldInvoices: HeldInvoice[];
  onUpdateDraft: (updater: (prev: InvoiceDraft) => InvoiceDraft) => void;
  onNewInvoice: () => void;
  onSaveSale: () => { ok: boolean; error?: string; invoiceNumber?: number };
  onHoldInvoice: () => { ok: boolean; error?: string };
  onRestoreHeld: (holdId: string) => void;
  onDeleteHeld: (holdId: string) => void;
  onAddQuickProduct: (item: InventoryItem) => void;
  onOpenTicketPreview: (invoiceNumber: number, format?: PrintFormat, bannerText?: string) => void;
  onGoToSales: () => void;
}

const DISCOUNT_PRESETS = [0, 5, 10, 15];

function classifyPresentation(presentacion: string): string {
  const p = (presentacion || '').toLowerCase();
  if (p.includes('comp') || p.includes('tab')) return 'Comprimidos';
  if (p.includes('cap')) return 'Cápsulas';
  if (p.includes('jarabe') || p.includes('susp') || p.includes('soluc')) return 'Jarabes y Líquidos';
  if (p.includes('crema') || p.includes('gel') || p.includes('pomada') || p.includes('ung'))
    return 'Crema / Gel';
  if (p.includes('gota') || p.includes('colir')) return 'Gotas';
  if (p.includes('sobre') || p.includes('polvo')) return 'Sobres';
  if (p.includes('amp') || p.includes('iny') || p.includes('vial')) return 'Inyectables';
  if (p.includes('shamp') || p.includes('jabon') || p.includes('dent') || p.includes('bucal'))
    return 'Higiene';
  return 'Otros';
}

function getCategoryIcon(category: string) {
  switch (category) {
    case 'Comprimidos':
    case 'Cápsulas':
      return Pill;
    case 'Gotas':
    case 'Jarabes y Líquidos':
      return Droplets;
    default:
      return Box;
  }
}

export const PosInvoiceView: React.FC<PosInvoiceViewProps> = ({
  config,
  currentUser,
  inventory,
  draft,
  heldInvoices,
  onUpdateDraft,
  onNewInvoice,
  onSaveSale,
  onHoldInvoice,
  onRestoreHeld,
  onDeleteHeld,
  onAddQuickProduct,
  onOpenTicketPreview,
  onGoToSales,
}) => {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Todas');
  const [showNewClientFields, setShowNewClientFields] = useState(false);
  const [showHeldDrawer, setShowHeldDrawer] = useState(false);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);
  const [dragOverIdx, setDragOverIdx] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    invoiceNumber?: number;
  } | null>(null);
  const [lastSavedInvoiceNum, setLastSavedInvoiceNum] = useState<number | null>(null);

  const [quickForm, setQuickForm] = useState({
    codigo: '',
    laboratorio: '',
    nombreComercial: '',
    nombreGenerico: '',
    presentacion: 'Comprimidos',
    disponible: 10,
    min: 5,
    precioVenta: 0,
    fecVenc: '',
  });

  // F2 keyboard shortcut to focus product search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const inventoryMap = useMemo(() => {
    const map = new Map<string, InventoryItem>();
    for (const item of inventory) {
      map.set(item.codigo, item);
    }
    return map;
  }, [inventory]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const item of inventory) {
      const cat = classifyPresentation(item.presentacion);
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    const sorted = Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
    return [{ name: 'Todas', count: inventory.length }, ...sorted];
  }, [inventory]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inventory.filter((item) => {
      if (category !== 'Todas' && classifyPresentation(item.presentacion) !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.codigo.toLowerCase().includes(q) ||
        item.nombreComercial.toLowerCase().includes(q) ||
        item.nombreGenerico.toLowerCase().includes(q) ||
        item.laboratorio.toLowerCase().includes(q)
      );
    });
  }, [inventory, search, category]);

  const subtotal = useMemo(
    () =>
      round2(
        draft.items.reduce((acc, item) => acc + item.cantidad * item.precUnit, 0)
      ),
    [draft.items]
  );

  const discountPct = Math.min(100, Math.max(0, draft.descuentoPorc || 0));
  const discountAmount = useMemo(
    () => round2(subtotal * (discountPct / 100)),
    [subtotal, discountPct]
  );
  const total = useMemo(() => round2(subtotal - discountAmount), [subtotal, discountAmount]);

  const addProductToCart = (product: InventoryItem, qty = 1) => {
    setFeedback(null);
    onUpdateDraft((prev) => {
      const existingIdx = prev.items.findIndex((i) => i.codigo === product.codigo);
      if (existingIdx >= 0) {
        const updatedItems = prev.items.map((item, idx) =>
          idx === existingIdx ? { ...item, cantidad: item.cantidad + qty } : item
        );
        return { ...prev, items: updatedItems };
      }
      return {
        ...prev,
        items: [
          ...prev.items,
          {
            codigo: product.codigo,
            nombreComercial: product.nombreComercial,
            presentacion: product.presentacion,
            cantidad: qty,
            precUnit: product.precioVenta,
          },
        ],
      };
    });
  };

  const updateItemQty = (codigo: string, newQty: number) => {
    const safeQty = Number.isNaN(newQty) ? 1 : Math.max(1, Math.floor(newQty));
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.map((item) =>
        item.codigo === codigo ? { ...item, cantidad: safeQty } : item
      ),
    }));
  };

  const removeItem = (codigo: string) => {
    onUpdateDraft((prev) => ({
      ...prev,
      items: prev.items.filter((item) => item.codigo !== codigo),
    }));
  };

  const handleRowDrop = (targetIdx: number) => {
    if (draggedIdx === null || draggedIdx === targetIdx) {
      setDraggedIdx(null);
      setDragOverIdx(null);
      return;
    }
    onUpdateDraft((prev) => {
      const copy = [...prev.items];
      const [moved] = copy.splice(draggedIdx, 1);
      copy.splice(targetIdx, 0, moved);
      return { ...prev, items: copy };
    });
    setDraggedIdx(null);
    setDragOverIdx(null);
  };

  const handleCheckout = (openPreview: boolean) => {
    const res = onSaveSale();
    if (res.ok && res.invoiceNumber) {
      const msg = `Venta #${res.invoiceNumber} registrada correctamente.`;
      setLastSavedInvoiceNum(res.invoiceNumber);
      setFeedback({
        type: 'success',
        text: msg,
        invoiceNumber: res.invoiceNumber,
      });
      if (openPreview) {
        onOpenTicketPreview(res.invoiceNumber, 'ticket80', msg);
      }
    } else {
      setFeedback({
        type: 'error',
        text: res.error || 'No se pudo procesar la venta.',
      });
    }
  };

  const handleHold = () => {
    const res = onHoldInvoice();
    if (res.ok) {
      setFeedback({ type: 'success', text: 'Venta puesta en espera correctamente.' });
    } else {
      setFeedback({ type: 'error', text: res.error || 'No se pudo poner en espera.' });
    }
  };

  const handleCreateQuickProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickForm.codigo.trim() || !quickForm.nombreComercial.trim()) return;
    const item: InventoryItem = {
      codigo: quickForm.codigo.trim().padStart(5, '0'),
      laboratorio: quickForm.laboratorio.trim().toUpperCase() || 'VARIOS',
      nombreComercial: quickForm.nombreComercial.trim().toUpperCase(),
      nombreGenerico: quickForm.nombreGenerico.trim(),
      presentacion: quickForm.presentacion.trim() || 'Unidad',
      entradas: Math.max(0, quickForm.disponible),
      disponible: Math.max(0, quickForm.disponible),
      min: Math.max(0, quickForm.min),
      max: null,
      precioVenta: Math.max(0, quickForm.precioVenta),
      fecVenc: quickForm.fecVenc,
    };
    onAddQuickProduct(item);
    addProductToCart(item, 1);
    setQuickModalOpen(false);
    setQuickForm({
      codigo: '',
      laboratorio: '',
      nombreComercial: '',
      nombreGenerico: '',
      presentacion: 'Comprimidos',
      disponible: 10,
      min: 5,
      precioVenta: 0,
      fecVenc: '',
    });
    setFeedback({
      type: 'success',
      text: `Producto "${item.nombreComercial}" creado y agregado al carrito.`,
    });
  };

  const primaryPayments: Array<{
    id: PaymentMethod;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'Efectivo', label: 'Efectivo', icon: Banknote },
    { id: 'QR / Transferencia', label: 'QR / Transf.', icon: QrCode },
  ];

  return (
    <div className="flex flex-col lg:flex-row gap-4 h-full min-h-0 overflow-hidden">
      {/* Left / Center Catalog Panel */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] overflow-hidden">
        {/* Search & Category Dropdown Header */}
        <div className="p-3.5 sm:p-4 border-b border-slate-200 dark:border-[#1c2b42] shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex items-center gap-2.5 flex-1 min-w-0 bg-slate-100 dark:bg-[#131e30] border border-slate-200 dark:border-[#24354f] rounded-xl px-3.5 min-h-[42px] focus-within:border-[#0d9488] transition-colors">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar producto, código o escanear barras (F2)..."
                className="w-full py-2 text-sm bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer shrink-0"
                  aria-label="Limpiar búsqueda"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="relative flex-1 sm:flex-none sm:w-52">
                <Filter className="w-4 h-4 text-[#0d9488] dark:text-[#2dd4bf] pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  aria-label="Filtrar por categoría"
                  className="w-full appearance-none pl-9 pr-8 py-2 min-h-[42px] rounded-xl text-xs font-semibold bg-slate-100 dark:bg-[#131e30] border border-slate-200 dark:border-[#24354f] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#0d9488] transition-colors cursor-pointer"
                >
                  {categories.map((cat) => (
                    <option key={cat.name} value={cat.name}>
                      {cat.name} ({cat.count})
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
              </div>

              <button
                type="button"
                onClick={() => setQuickModalOpen(true)}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 sm:px-4 py-2 min-h-[42px] rounded-xl text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span className="hidden sm:inline">Producto Rápido</span>
                <span className="sm:hidden">Rápido</span>
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable Product Grid */}
        <div className="flex-1 min-h-0 overflow-y-auto sheet-scroll p-3.5 sm:p-4">
          {filteredProducts.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center py-14 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                No se encontraron medicamentos con esa búsqueda.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('Todas');
                }}
                className="text-xs font-bold text-[#0d9488] dark:text-[#2dd4bf] hover:underline cursor-pointer"
              >
                Mostrar todo el catálogo
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {filteredProducts.map((product) => {
                const cat = classifyPresentation(product.presentacion);
                const CatIcon = getCategoryIcon(cat);
                const expiry = evaluateExpiry(
                  product.fecVenc,
                  undefined,
                  config.alertSettings.expiryDaysThreshold
                );
                const inCart = draft.items.find((i) => i.codigo === product.codigo);
                const isOut = product.disponible <= 0;
                const isLow =
                  !isOut && product.min > 0 && product.disponible <= product.min;
                const remaining = product.disponible - (inCart?.cantidad ?? 0);

                return (
                  <article
                    key={product.codigo}
                    className={`rounded-xl p-3.5 flex flex-col justify-between gap-3 border transition-colors ${
                      inCart
                        ? 'bg-teal-50/40 dark:bg-[#102430] border-[#0d9488]/60'
                        : 'bg-slate-50/70 dark:bg-[#131e30] border-slate-200 dark:border-[#22344f] hover:border-slate-300 dark:hover:border-[#30486c]'
                    }`}
                  >
                    {/* Top Row */}
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-slate-200/70 dark:bg-[#1a283f] border border-slate-300/60 dark:border-[#283c5c] text-slate-500 dark:text-slate-300 flex items-center justify-center shrink-0">
                        <CatIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums truncate">
                          <span>{product.codigo}</span>
                          <span aria-hidden="true"> · </span>
                          <span className="text-[#0f766e] dark:text-[#2dd4bf]">
                            {product.presentacion || cat}
                          </span>
                        </p>
                        <h3 className="text-[13px] font-bold text-slate-900 dark:text-white leading-snug line-clamp-2 mt-0.5">
                          {product.nombreComercial}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {product.nombreGenerico || product.laboratorio}
                          {product.laboratorio ? ` · ${product.laboratorio}` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Stock & Expiry Info */}
                    <div className="space-y-0.5 text-[11px] tabular-nums">
                      <p
                        className={`font-semibold ${
                          isOut
                            ? 'text-red-600 dark:text-red-400'
                            : isLow
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {isOut
                          ? 'Sin stock disponible'
                          : isLow
                          ? `Stock bajo: ${product.disponible} u.`
                          : `Stock: ${product.disponible} u.`}
                        {inCart && (
                          <span className="text-slate-500 dark:text-slate-400 font-normal">
                            {' '}
                            · Sobrante: {remaining}
                          </span>
                        )}
                      </p>
                      <p
                        className={`${
                          expiry.status === 'expired'
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : expiry.status === 'expiring_soon'
                            ? 'text-amber-600 dark:text-amber-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {product.fecVenc
                          ? `Vence: ${formatDateES(product.fecVenc)}`
                          : 'Sin fecha de vencimiento'}
                        {expiry.status === 'expired' && ' · Vencido'}
                        {expiry.status === 'expiring_soon' && ` · ${expiry.daysRemaining}d`}
                      </p>
                    </div>

                    {/* Bottom Action Row */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[15px] font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                        {formatMoney(product.precioVenta, config.moneda)}
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!isOut && (
                          <button
                            type="button"
                            onClick={() => addProductToCart(product, 5)}
                            className="px-2.5 py-2 min-h-[36px] rounded-lg text-[11px] font-bold bg-slate-200/80 dark:bg-[#1e2d45] text-slate-700 dark:text-slate-200 hover:bg-slate-300/80 dark:hover:bg-[#2a3d5c] transition-colors cursor-pointer whitespace-nowrap"
                            title="Agregar 5 unidades"
                          >
                            +5
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => addProductToCart(product, 1)}
                          className={`inline-flex items-center justify-center gap-1 px-3 py-2 min-h-[36px] rounded-lg text-xs font-bold transition-colors whitespace-nowrap ${
                            isOut
                              ? 'bg-slate-200 dark:bg-[#1a2538] text-slate-400 cursor-not-allowed'
                              : 'bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                          {inCart ? `Agregar (${inCart.cantidad})` : 'Agregar'}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Right Cart & Checkout Sidebar Panel */}
      <aside className="w-full lg:w-[355px] xl:w-[385px] shrink-0 max-h-[55vh] lg:max-h-none flex flex-col rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] overflow-hidden">
        {/* Client Header */}
        <div className="p-3.5 border-b border-slate-200 dark:border-[#1c2b42] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
              Cliente · Factura #{draft.numFactura}
            </span>
            <button
              type="button"
              onClick={() => setShowNewClientFields((prev) => !prev)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0d9488] dark:text-[#2dd4bf] hover:underline cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {showNewClientFields ? 'Ocultar datos' : 'Nuevo cliente'}
            </button>
          </div>

          <input
            type="text"
            value={draft.cliente}
            onChange={(e) =>
              onUpdateDraft((prev) => ({ ...prev, cliente: e.target.value }))
            }
            placeholder="Público General (Sin registro)"
            className="w-full px-3 py-2 rounded-lg text-xs border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#0d9488]"
          />

          {showNewClientFields && (
            <div className="grid grid-cols-2 gap-2 pt-0.5">
              <input
                type="text"
                value={draft.ciNit}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, ciNit: e.target.value }))
                }
                placeholder="C.I. / NIT"
                className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d9488]"
              />
              <input
                type="text"
                value={draft.telefono}
                onChange={(e) =>
                  onUpdateDraft((prev) => ({ ...prev, telefono: e.target.value }))
                }
                placeholder="Teléfono"
                className="px-2.5 py-1.5 rounded-lg text-xs border border-slate-200 dark:border-[#24354f] bg-slate-50 dark:bg-[#131e30] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#0d9488]"
              />
            </div>
          )}

          {heldInvoices.length > 0 && (
            <div className="pt-0.5">
              <button
                type="button"
                onClick={() => setShowHeldDrawer((prev) => !prev)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300 cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  Ventas en espera ({heldInvoices.length})
                </span>
                <span>{showHeldDrawer ? 'Ocultar' : 'Ver'}</span>
              </button>

              {showHeldDrawer && (
                <div className="mt-1.5 space-y-1 max-h-28 overflow-y-auto sheet-scroll">
                  {heldInvoices.map((held) => (
                    <div
                      key={held.id}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#131e30] border border-slate-200 dark:border-[#22344f] text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onRestoreHeld(held.id);
                          setShowHeldDrawer(false);
                        }}
                        className="text-left min-w-0 flex-1 hover:text-[#0d9488] cursor-pointer"
                      >
                        <p className="font-semibold truncate">
                          #{held.draft.numFactura} ·{' '}
                          {held.draft.cliente || 'Público General'}
                        </p>
                        <p className="text-slate-500 dark:text-slate-400">
                          {held.draft.items.length} ítems · {formatDateTimeES(held.savedAt)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteHeld(held.id)}
                        className="p-1 text-slate-400 hover:text-red-500 cursor-pointer"
                        title="Descartar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Feedback Notification with instant Thermal Ticket actions */}
        {feedback && (
          <div
            className={`mx-3 mt-2.5 px-3 py-2.5 rounded-lg text-xs border space-y-2 shrink-0 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )}
                <span className="font-medium">{feedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer"
                aria-label="Cerrar aviso"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            {feedback.type === 'success' && lastSavedInvoiceNum && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onOpenTicketPreview(lastSavedInvoiceNum, 'ticket80')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-bold bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3 h-3" />
                  Imprimir Ticket 80mm
                </button>
                <button
                  type="button"
                  onClick={() => onOpenTicketPreview(lastSavedInvoiceNum, 'ticket58')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-[11px] font-semibold border border-emerald-400/50 hover:bg-emerald-100/60 dark:hover:bg-emerald-500/20 cursor-pointer whitespace-nowrap"
                >
                  Ticket 58mm
                </button>
                <button
                  type="button"
                  onClick={onGoToSales}
                  className="text-[11px] font-semibold underline hover:opacity-80 cursor-pointer ml-auto"
                >
                  Ver en Ventas
                </button>
              </div>
            )}
          </div>
        )}

        {/* Cart Items Scroll Area */}
        <div className="flex-1 min-h-0 overflow-y-auto sheet-scroll p-3 space-y-2">
          {draft.items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-8 px-4">
              <ShoppingBag className="w-9 h-9 text-slate-300 dark:text-slate-600 mb-2.5" />
              <p className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                Carrito de venta vacío
              </p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                Elige &quot;+ Agregar&quot; en cualquier medicamento del catálogo.
              </p>
            </div>
          ) : (
            draft.items.map((item, idx) => {
              const inv = inventoryMap.get(item.codigo);
              const stock = inv?.disponible ?? 0;
              const sobrante = stock - item.cantidad;
              const isOver = sobrante < 0;
              const lineTotal = round2(item.cantidad * item.precUnit);
              const isDragTarget = dragOverIdx === idx && draggedIdx !== idx;

              return (
                <div
                  key={item.codigo}
                  draggable
                  onDragStart={() => setDraggedIdx(idx)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverIdx(idx);
                  }}
                  onDrop={() => handleRowDrop(idx)}
                  onDragEnd={() => {
                    setDraggedIdx(null);
                    setDragOverIdx(null);
                  }}
                  className={`rounded-lg p-2.5 border transition-colors ${
                    isOver
                      ? 'bg-red-50/70 dark:bg-red-500/10 border-red-300 dark:border-red-500/40'
                      : 'bg-slate-50 dark:bg-[#131e30] border-slate-200 dark:border-[#22344f]'
                  } ${isDragTarget ? 'ring-2 ring-[#0d9488]' : ''} ${
                    draggedIdx === idx ? 'opacity-50' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-1.5 min-w-0">
                      <GripVertical className="w-3.5 h-3.5 text-slate-400 mt-0.5 cursor-grab shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {item.nombreComercial}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {item.codigo} · {formatMoney(item.precUnit, config.moneda)} c/u
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeItem(item.codigo)}
                      className="p-1 text-slate-400 hover:text-red-500 cursor-pointer shrink-0"
                      title="Quitar"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => updateItemQty(item.codigo, item.cantidad - 1)}
                        className="w-7 h-7 rounded-md border border-slate-200 dark:border-[#2a3c58] bg-white dark:bg-[#0f1726] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer"
                        aria-label="Restar"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <input
                        type="number"
                        min={1}
                        value={item.cantidad}
                        onChange={(e) =>
                          updateItemQty(item.codigo, Number(e.target.value))
                        }
                        className="w-12 h-7 text-center rounded-md border border-slate-200 dark:border-[#2a3c58] bg-white dark:bg-[#0f1726] text-xs font-bold tabular-nums focus:outline-none focus:border-[#0d9488]"
                      />
                      <button
                        type="button"
                        onClick={() => updateItemQty(item.codigo, item.cantidad + 1)}
                        className="w-7 h-7 rounded-md border border-slate-200 dark:border-[#2a3c58] bg-white dark:bg-[#0f1726] flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] cursor-pointer"
                        aria-label="Sumar"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {formatMoney(lineTotal, config.moneda)}
                      </p>
                      <p
                        className={`text-[10px] font-semibold ${
                          isOver
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        Sobrante: {sobrante}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Checkout Summary */}
        <div className="p-3.5 border-t border-slate-200 dark:border-[#1c2b42] bg-slate-50/70 dark:bg-[#0b1220] space-y-3 shrink-0">
          {/* Discount selector */}
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Descuento (%)
            </span>
            <div className="flex items-center gap-1">
              {DISCOUNT_PRESETS.map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() =>
                    onUpdateDraft((prev) => ({ ...prev, descuentoPorc: pct }))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold tabular-nums transition-colors cursor-pointer ${
                    discountPct === pct
                      ? 'bg-[#0d9488] text-white'
                      : 'bg-white dark:bg-[#142033] border border-slate-200 dark:border-[#24354f] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1d2c44]'
                  }`}
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>

          {/* Payment Method buttons */}
          <div className="grid grid-cols-2 gap-2">
            {primaryPayments.map(({ id, label, icon: Icon }) => {
              const active = draft.formaPago === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() =>
                    onUpdateDraft((prev) => ({ ...prev, formaPago: id }))
                  }
                  className={`flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[40px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#0d9488]/15 border-[#0d9488] text-[#0f766e] dark:text-[#2dd4bf]'
                      : 'bg-white dark:bg-[#131e30] border-slate-200 dark:border-[#24354f] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1b2940]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{label}</span>
                </button>
              );
            })}
          </div>

          {/* Totals */}
          <div className="space-y-1 text-xs tabular-nums pt-0.5">
            <div className="flex justify-between text-slate-500 dark:text-slate-400">
              <span>Subtotal</span>
              <span>{formatMoney(subtotal, config.moneda)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-amber-600 dark:text-amber-400">
                <span>Descuento ({discountPct}%)</span>
                <span>-{formatMoney(discountAmount, config.moneda)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-1.5 border-t border-slate-200 dark:border-[#1c2b42]">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                Total a cobrar
              </span>
              <span className="text-[22px] font-bold text-slate-900 dark:text-white leading-none">
                {formatMoney(total, config.moneda)}
              </span>
            </div>
          </div>

          {/* Checkout Actions — cleanly responsive */}
          <div className="flex flex-col sm:grid sm:grid-cols-12 gap-2">
            <button
              type="button"
              onClick={handleHold}
              disabled={draft.items.length === 0}
              className="sm:col-span-5 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-lg text-xs font-semibold border border-slate-200 dark:border-[#24354f] bg-white dark:bg-[#131e30] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1c2b43] disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              <PauseCircle className="w-3.5 h-3.5 shrink-0" />
              En espera
            </button>
            <button
              type="button"
              onClick={() => handleCheckout(true)}
              disabled={draft.items.length === 0}
              className="sm:col-span-7 inline-flex items-center justify-center gap-1.5 py-2.5 px-3 min-h-[42px] rounded-lg text-xs font-bold bg-[#0d9488] hover:bg-[#0f766e] disabled:bg-slate-300 dark:disabled:bg-[#1e2d45] disabled:text-slate-500 text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4 shrink-0" />
              Cobrar y Ticket
            </button>
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
            <span>
              Operador:{' '}
              <strong className="text-slate-700 dark:text-slate-200">
                {currentUser.fullName}
              </strong>
            </span>
            {draft.items.length > 0 && (
              <button
                type="button"
                onClick={onNewInvoice}
                className="text-slate-500 hover:text-red-500 dark:hover:text-red-400 cursor-pointer"
              >
                Limpiar carrito
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Quick Add Product Modal */}
      {quickModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateQuickProduct}
            className="w-full max-w-lg rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Producto Rápido — Crear y Agregar
              </h3>
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Código *
                </label>
                <input
                  type="text"
                  required
                  value={quickForm.codigo}
                  onChange={(e) => setQuickForm({ ...quickForm, codigo: e.target.value })}
                  placeholder="Ej. 02900"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Laboratorio
                </label>
                <input
                  type="text"
                  value={quickForm.laboratorio}
                  onChange={(e) =>
                    setQuickForm({ ...quickForm, laboratorio: e.target.value })
                  }
                  placeholder="Ej. BAGO"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre Comercial *
                </label>
                <input
                  type="text"
                  required
                  value={quickForm.nombreComercial}
                  onChange={(e) =>
                    setQuickForm({ ...quickForm, nombreComercial: e.target.value })
                  }
                  placeholder="Ej. PARACETAMOL 500mg x 20"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Precio Venta ({config.moneda}) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  required
                  value={quickForm.precioVenta}
                  onChange={(e) =>
                    setQuickForm({
                      ...quickForm,
                      precioVenta: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Stock Inicial
                </label>
                <input
                  type="number"
                  min={0}
                  value={quickForm.disponible}
                  onChange={(e) =>
                    setQuickForm({
                      ...quickForm,
                      disponible: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30] tabular-nums"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Presentación
                </label>
                <input
                  type="text"
                  value={quickForm.presentacion}
                  onChange={(e) =>
                    setQuickForm({ ...quickForm, presentacion: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Vencimiento
                </label>
                <input
                  type="date"
                  value={quickForm.fecVenc}
                  onChange={(e) => setQuickForm({ ...quickForm, fecVenc: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setQuickModalOpen(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] text-xs font-bold rounded-lg bg-[#0d9488] hover:bg-[#0f766e] text-white cursor-pointer"
              >
                Guardar y Agregar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
