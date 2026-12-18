import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PHARMACY_CONFIG,
  INITIAL_ENTRIES,
  INITIAL_INVENTORY,
  INITIAL_INVOICE_DRAFT,
  INITIAL_SALES,
} from '../data/seedData';
import {
  InventoryItem,
  InvoiceDraft,
  PharmacyConfig,
  ProductEntry,
  SaleRecord,
} from '../types/pharmacy';
import { calculateEntryFinancials, round2 } from '../utils/pharmacyMath';

const STORAGE_KEY = 'farmacia_franco_valle_store_v1';

interface PharmacyPersistedState {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  entries: ProductEntry[];
  sales: SaleRecord[];
  invoiceDraft: InvoiceDraft;
  nextInvoiceNumber: number;
  nextRegFac: number;
}

function getCurrentLocalDateTimeInput(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

function loadInitialState(): PharmacyPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PharmacyPersistedState>;
      if (parsed.inventory && parsed.entries && parsed.sales && parsed.config) {
        return {
          config: parsed.config,
          inventory: parsed.inventory,
          entries: parsed.entries,
          sales: parsed.sales,
          invoiceDraft: parsed.invoiceDraft ?? INITIAL_INVOICE_DRAFT,
          nextInvoiceNumber: parsed.nextInvoiceNumber ?? 1908,
          nextRegFac: parsed.nextRegFac ?? 1478,
        };
      }
    }
  } catch {
    // Fallback to initial seed data if localStorage is corrupted
  }

  return {
    config: DEFAULT_PHARMACY_CONFIG,
    inventory: INITIAL_INVENTORY,
    entries: INITIAL_ENTRIES,
    sales: INITIAL_SALES,
    invoiceDraft: INITIAL_INVOICE_DRAFT,
    nextInvoiceNumber: 1908,
    nextRegFac: 1478,
  };
}

export interface NewEntryPayload {
  codigo: string;
  laboratorio: string;
  nombreComercial: string;
  nombreGenerico: string;
  presentacion: string;
  personal: string;
  fecIngreso: string;
  proveedor: string;
  numFacProv: string;
  lote: string;
  fecVenc: string;
  cantidad: number;
  precUnit: number;
  porcDcto: number;
  porcIncrem: number;
  regFac?: number;
  min?: number;
  max?: number | null;
}

export function usePharmacyStore() {
  const [state, setState] = useState<PharmacyPersistedState>(loadInitialState);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [state]);

  const updateInvoiceDraft = useCallback(
    (updater: (prev: InvoiceDraft) => InvoiceDraft) => {
      setState((prev) => ({
        ...prev,
        invoiceDraft: updater(prev.invoiceDraft),
      }));
    },
    []
  );

  const createNewInvoice = useCallback(() => {
    setState((prev) => ({
      ...prev,
      invoiceDraft: {
        numFactura: prev.nextInvoiceNumber,
        serie: prev.invoiceDraft.serie || '2',
        fecha: getCurrentLocalDateTimeInput(),
        cliente: '',
        ciNit: '',
        telefono: '',
        formaPago: 'Sin Factura',
        personal: prev.config.defaultPersonal,
        descuentoPorc: 0,
        items: [],
      },
    }));
  }, []);

  const saveInvoiceSale = useCallback((): { ok: boolean; error?: string; invoiceNumber?: number } => {
    const draft = state.invoiceDraft;
    if (draft.items.length === 0) {
      return { ok: false, error: 'Agregue al menos un producto antes de guardar la venta.' };
    }

    // Verify stock availability
    for (const item of draft.items) {
      if (item.cantidad <= 0) {
        return { ok: false, error: `La cantidad de "${item.nombreComercial}" debe ser mayor a 0.` };
      }
      const inv = state.inventory.find((p) => p.codigo === item.codigo);
      if (inv && item.cantidad > inv.disponible) {
        return {
          ok: false,
          error: `Stock insuficiente para "${item.nombreComercial}" (Disponible: ${inv.disponible}, Solicitado: ${item.cantidad}).`,
        };
      }
    }

    const discountFactor = 1 - Math.min(100, Math.max(0, draft.descuentoPorc)) / 100;
    const timestamp = Date.now();
    const saleTimestamp = draft.fecha || getCurrentLocalDateTimeInput();

    const newSaleRows: SaleRecord[] = draft.items.map((item, idx) => ({
      id: `sal-${timestamp}-${idx}`,
      fecha: saleTimestamp,
      codigo: item.codigo,
      nombreComercial: item.nombreComercial,
      presentacion: item.presentacion,
      numFactura: draft.numFactura,
      cantidad: item.cantidad,
      precUnit: item.precUnit,
      total: round2(item.cantidad * item.precUnit * discountFactor),
      cliente: draft.cliente.trim() || undefined,
      ciNit: draft.ciNit.trim() || undefined,
      formaPago: draft.formaPago,
      personal: draft.personal,
      descuentoPorc: draft.descuentoPorc,
    }));

    const qtyByCode = new Map<string, number>();
    for (const item of draft.items) {
      qtyByCode.set(item.codigo, (qtyByCode.get(item.codigo) ?? 0) + item.cantidad);
    }

    const updatedInventory = state.inventory.map((inv) => {
      const soldQty = qtyByCode.get(inv.codigo);
      if (!soldQty) return inv;
      return {
        ...inv,
        disponible: Math.max(0, inv.disponible - soldQty),
      };
    });

    const nextNum = Math.max(state.nextInvoiceNumber, draft.numFactura) + 1;

    setState((prev) => ({
      ...prev,
      inventory: updatedInventory,
      sales: [...newSaleRows, ...prev.sales],
      nextInvoiceNumber: nextNum,
      invoiceDraft: {
        numFactura: nextNum,
        serie: draft.serie || '2',
        fecha: getCurrentLocalDateTimeInput(),
        cliente: '',
        ciNit: '',
        telefono: '',
        formaPago: 'Sin Factura',
        personal: prev.config.defaultPersonal,
        descuentoPorc: 0,
        items: [],
      },
    }));

    return { ok: true, invoiceNumber: draft.numFactura };
  }, [state.inventory, state.invoiceDraft, state.nextInvoiceNumber]);

  const addProductEntry = useCallback((payload: NewEntryPayload) => {
    const cleanCode = payload.codigo.trim().padStart(5, '0');
    const financials = calculateEntryFinancials(
      payload.cantidad,
      payload.precUnit,
      payload.porcDcto,
      payload.porcIncrem
    );

    setState((prev) => {
      const regFac = payload.regFac ?? prev.nextRegFac;
      const newEntry: ProductEntry = {
        id: `ent-${Date.now()}`,
        codigo: cleanCode,
        laboratorio: payload.laboratorio.trim().toUpperCase(),
        nombreComercial: payload.nombreComercial.trim().toUpperCase(),
        nombreGenerico: payload.nombreGenerico.trim(),
        presentacion: payload.presentacion.trim(),
        personal: payload.personal.trim() || prev.config.defaultPersonal,
        fecIngreso: payload.fecIngreso,
        proveedor: payload.proveedor.trim().toUpperCase(),
        numFacProv: payload.numFacProv.trim(),
        lote: payload.lote.trim(),
        fecVenc: payload.fecVenc,
        cantidad: payload.cantidad,
        precUnit: payload.precUnit,
        subtotal: financials.subtotal,
        porcDcto: payload.porcDcto,
        totalDesc: financials.totalDesc,
        totalNeto: financials.totalNeto,
        porcIncrem: payload.porcIncrem,
        precVenta: financials.precVenta,
        precFact: financials.precFact,
        ganancia: financials.ganancia,
        regFac,
      };

      const existingIdx = prev.inventory.findIndex((item) => item.codigo === cleanCode);
      let updatedInventory: InventoryItem[];

      if (existingIdx >= 0) {
        updatedInventory = prev.inventory.map((item, idx) =>
          idx === existingIdx
            ? {
                ...item,
                laboratorio: newEntry.laboratorio || item.laboratorio,
                nombreComercial: newEntry.nombreComercial || item.nombreComercial,
                nombreGenerico: newEntry.nombreGenerico || item.nombreGenerico,
                presentacion: newEntry.presentacion || item.presentacion,
                entradas: item.entradas + payload.cantidad,
                disponible: item.disponible + payload.cantidad,
                precioVenta: financials.precVenta > 0 ? financials.precVenta : item.precioVenta,
                fecVenc: newEntry.fecVenc || item.fecVenc,
                lote: newEntry.lote || item.lote,
              }
            : item
        );
      } else {
        const createdItem: InventoryItem = {
          codigo: cleanCode,
          laboratorio: newEntry.laboratorio,
          nombreComercial: newEntry.nombreComercial,
          nombreGenerico: newEntry.nombreGenerico,
          presentacion: newEntry.presentacion,
          entradas: payload.cantidad,
          disponible: payload.cantidad,
          min: payload.min ?? 5,
          max: payload.max ?? null,
          precioVenta: financials.precVenta,
          fecVenc: newEntry.fecVenc,
          lote: newEntry.lote,
        };
        updatedInventory = [createdItem, ...prev.inventory];
      }

      return {
        ...prev,
        entries: [newEntry, ...prev.entries],
        inventory: updatedInventory,
        nextRegFac: regFac >= prev.nextRegFac ? regFac + 1 : prev.nextRegFac,
      };
    });
  }, []);

  const updateInventoryItem = useCallback((updated: InventoryItem) => {
    setState((prev) => ({
      ...prev,
      inventory: prev.inventory.map((item) =>
        item.codigo === updated.codigo ? updated : item
      ),
    }));
  }, []);

  const addInventoryItem = useCallback((newItem: InventoryItem) => {
    const cleanCode = newItem.codigo.trim().padStart(5, '0');
    setState((prev) => {
      if (prev.inventory.some((p) => p.codigo === cleanCode)) {
        return prev;
      }
      return {
        ...prev,
        inventory: [{ ...newItem, codigo: cleanCode }, ...prev.inventory],
      };
    });
  }, []);

  const updateConfig = useCallback((config: PharmacyConfig) => {
    setState((prev) => ({ ...prev, config }));
  }, []);

  const exportBackupJSON = useCallback(() => {
    return JSON.stringify(state, null, 2);
  }, [state]);

  const importBackupJSON = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as PharmacyPersistedState;
      if (
        !Array.isArray(parsed.inventory) ||
        !Array.isArray(parsed.entries) ||
        !Array.isArray(parsed.sales) ||
        !parsed.config
      ) {
        return false;
      }
      setState(parsed);
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetDemoData = useCallback(() => {
    const fresh: PharmacyPersistedState = {
      config: DEFAULT_PHARMACY_CONFIG,
      inventory: INITIAL_INVENTORY,
      entries: INITIAL_ENTRIES,
      sales: INITIAL_SALES,
      invoiceDraft: INITIAL_INVOICE_DRAFT,
      nextInvoiceNumber: 1908,
      nextRegFac: 1478,
    };
    setState(fresh);
  }, []);

  return {
    ...state,
    updateInvoiceDraft,
    createNewInvoice,
    saveInvoiceSale,
    addProductEntry,
    updateInventoryItem,
    addInventoryItem,
    updateConfig,
    exportBackupJSON,
    importBackupJSON,
    resetDemoData,
  };
}
