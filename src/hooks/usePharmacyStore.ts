import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_PHARMACY_CONFIG,
  INITIAL_ENTRIES,
  INITIAL_INVENTORY,
  INITIAL_INVOICE_DRAFT,
  INITIAL_SALES,
} from '../data/seedData';
import {
  AlertSettings,
  AppUser,
  HeldInvoice,
  InventoryItem,
  InvoiceDraft,
  PharmacyConfig,
  ProductEntry,
  PublicUser,
  SaleRecord,
  ThemeMode,
  UserRole,
} from '../types/pharmacy';
import {
  generateSaltHex,
  hashPassword,
  normalizeUsername,
  verifyPassword,
} from '../utils/auth';
import { calculateEntryFinancials, round2 } from '../utils/pharmacyMath';

const STORAGE_KEY = 'farmacia_franco_valle_store_v1';

interface PharmacyPersistedState {
  config: PharmacyConfig;
  inventory: InventoryItem[];
  entries: ProductEntry[];
  sales: SaleRecord[];
  invoiceDraft: InvoiceDraft;
  heldInvoices: HeldInvoice[];
  nextInvoiceNumber: number;
  nextRegFac: number;
  users: AppUser[];
  theme: ThemeMode;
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

function toPublicUser(user: AppUser): PublicUser {
  const { salt: _s, passwordHash: _p, ...rest } = user;
  return rest;
}

function loadInitialState(): PharmacyPersistedState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PharmacyPersistedState>;
      if (parsed.inventory && parsed.entries && parsed.sales && parsed.config) {
        const invCodes = new Set(parsed.inventory.map((i) => i.codigo));
        const missingInv = INITIAL_INVENTORY.filter((i) => !invCodes.has(i.codigo));

        const entryIds = new Set(parsed.entries.map((e) => e.id));
        const missingEntries = INITIAL_ENTRIES.filter((e) => !entryIds.has(e.id));

        const saleIds = new Set(parsed.sales.map((s) => s.id));
        const missingSales = INITIAL_SALES.filter((s) => !saleIds.has(s.id));

        const mergedConfig: PharmacyConfig = {
          ...DEFAULT_PHARMACY_CONFIG,
          ...parsed.config,
          alertSettings: {
            ...DEFAULT_PHARMACY_CONFIG.alertSettings,
            ...(parsed.config.alertSettings ?? {}),
          },
        };

        return {
          config: mergedConfig,
          inventory: [...parsed.inventory, ...missingInv],
          entries: [...parsed.entries, ...missingEntries],
          sales: [...parsed.sales, ...missingSales],
          invoiceDraft: parsed.invoiceDraft
            ? {
                ...parsed.invoiceDraft,
                formaPago:
                  (parsed.invoiceDraft.formaPago as string) === 'Tarjeta'
                    ? 'Efectivo'
                    : parsed.invoiceDraft.formaPago,
              }
            : INITIAL_INVOICE_DRAFT,
          heldInvoices: Array.isArray(parsed.heldInvoices) ? parsed.heldInvoices : [],
          nextInvoiceNumber: parsed.nextInvoiceNumber ?? 1908,
          nextRegFac: parsed.nextRegFac ?? 1478,
          users: Array.isArray(parsed.users) ? parsed.users : [],
          theme: parsed.theme === 'light' ? 'light' : 'dark',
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
    heldInvoices: [],
    nextInvoiceNumber: 1908,
    nextRegFac: 1478,
    users: [],
    theme: 'dark',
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

export interface CreateUserPayload {
  username: string;
  fullName: string;
  role: UserRole;
  password: string;
}

export interface UpdateUserPayload {
  id: string;
  fullName: string;
  role: UserRole;
  active: boolean;
}

export interface ActionResult {
  ok: boolean;
  error?: string;
}

export function usePharmacyStore() {
  const [state, setState] = useState<PharmacyPersistedState>(loadInitialState);
  // Active authenticated session lives strictly in memory (never stored in localStorage)
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [state]);

  // Sync Tailwind v4 class-based dark mode with <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const currentUser: PublicUser | null = currentUserId
    ? (() => {
        const found = state.users.find((u) => u.id === currentUserId && u.active);
        return found ? toPublicUser(found) : null;
      })()
    : null;

  const publicUsers: PublicUser[] = state.users.map(toPublicUser);

  // Ensure default admin account exists when storage has no users yet
  useEffect(() => {
    if (state.users.length > 0) return;
    let cancelled = false;
    (async () => {
      const salt = generateSaltHex(16);
      const passwordHash = await hashPassword('admin123', salt);
      if (cancelled) return;
      const defaultAdmin: AppUser = {
        id: 'usr-admin-default',
        username: 'admin',
        fullName: state.config.defaultPersonal || 'Administrador',
        role: 'admin',
        active: true,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };
      setState((prev) =>
        prev.users.length > 0 ? prev : { ...prev, users: [defaultAdmin] }
      );
    })();
    return () => {
      cancelled = true;
    };
  }, [state.config.defaultPersonal, state.users.length]);

  const login = useCallback(
    async (rawUsername: string, password: string): Promise<ActionResult> => {
      const username = normalizeUsername(rawUsername);
      if (!username || !password) {
        return { ok: false, error: 'Ingrese su usuario y contraseña.' };
      }

      // Handle instant login even before the async initial seed effect finishes
      if (state.users.length === 0) {
        if (username === 'admin' && password === 'admin123') {
          const salt = generateSaltHex(16);
          const passwordHash = await hashPassword('admin123', salt);
          const nowIso = new Date().toISOString();
          const defaultAdmin: AppUser = {
            id: 'usr-admin-default',
            username: 'admin',
            fullName: state.config.defaultPersonal || 'Administrador',
            role: 'admin',
            active: true,
            salt,
            passwordHash,
            createdAt: nowIso,
            lastLogin: nowIso,
          };
          setState((prev) => ({
            ...prev,
            users: prev.users.length > 0 ? prev.users : [defaultAdmin],
            invoiceDraft: {
              ...prev.invoiceDraft,
              personal: defaultAdmin.fullName,
            },
          }));
          setCurrentUserId(defaultAdmin.id);
          return { ok: true };
        }
        return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      }

      const target = state.users.find((u) => u.username === username);
      if (!target) {
        return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      }
      if (!target.active) {
        return {
          ok: false,
          error: 'Esta cuenta está desactivada. Contacte al administrador.',
        };
      }

      const isValid = await verifyPassword(password, target.salt, target.passwordHash);
      if (!isValid) {
        return { ok: false, error: 'Usuario o contraseña incorrectos.' };
      }

      const nowIso = new Date().toISOString();
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === target.id ? { ...u, lastLogin: nowIso } : u
        ),
        invoiceDraft: {
          ...prev.invoiceDraft,
          personal: target.fullName,
        },
      }));
      setCurrentUserId(target.id);
      return { ok: true };
    },
    [state.config.defaultPersonal, state.users]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
  }, []);

  const createUser = useCallback(
    async (payload: CreateUserPayload): Promise<ActionResult> => {
      const actor = state.users.find((u) => u.id === currentUserId && u.active);
      if (!actor || actor.role !== 'admin') {
        return { ok: false, error: 'Solo un administrador puede crear usuarios.' };
      }

      const username = normalizeUsername(payload.username);
      const fullName = payload.fullName.trim();

      if (fullName.length < 2) {
        return { ok: false, error: 'Ingrese un nombre completo válido.' };
      }
      if (username.length < 3) {
        return {
          ok: false,
          error: 'El usuario debe tener al menos 3 caracteres válidos.',
        };
      }
      if (state.users.some((u) => u.username === username)) {
        return { ok: false, error: `El usuario "${username}" ya existe.` };
      }
      if (payload.password.length < 6) {
        return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
      }

      const salt = generateSaltHex(16);
      const passwordHash = await hashPassword(payload.password, salt);

      const newUser: AppUser = {
        id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        username,
        fullName,
        role: payload.role,
        active: true,
        salt,
        passwordHash,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => {
        const staffSet = new Set([...prev.config.personalList, fullName]);
        return {
          ...prev,
          users: [...prev.users, newUser],
          config: {
            ...prev.config,
            personalList: Array.from(staffSet),
          },
        };
      });

      return { ok: true };
    },
    [currentUserId, state.users]
  );

  const updateUser = useCallback(
    (payload: UpdateUserPayload): ActionResult => {
      const actor = state.users.find((u) => u.id === currentUserId && u.active);
      if (!actor || actor.role !== 'admin') {
        return { ok: false, error: 'Solo un administrador puede editar usuarios.' };
      }

      const target = state.users.find((u) => u.id === payload.id);
      if (!target) {
        return { ok: false, error: 'Usuario no encontrado.' };
      }

      const activeAdmins = state.users.filter((u) => u.role === 'admin' && u.active);
      const isRemovingLastAdmin =
        target.role === 'admin' &&
        target.active &&
        (payload.role !== 'admin' || !payload.active) &&
        activeAdmins.length <= 1;

      if (isRemovingLastAdmin) {
        return {
          ok: false,
          error: 'Debe permanecer al menos un administrador activo en el sistema.',
        };
      }

      if (payload.id === currentUserId && !payload.active) {
        return { ok: false, error: 'No puede desactivar su propia cuenta activa.' };
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === payload.id
            ? {
                ...u,
                fullName: payload.fullName.trim() || u.fullName,
                role: payload.role,
                active: payload.active,
              }
            : u
        ),
      }));

      return { ok: true };
    },
    [currentUserId, state.users]
  );

  const resetUserPassword = useCallback(
    async (userId: string, newPassword: string): Promise<ActionResult> => {
      const actor = state.users.find((u) => u.id === currentUserId && u.active);
      if (!actor || actor.role !== 'admin') {
        return {
          ok: false,
          error: 'Solo un administrador puede restablecer contraseñas.',
        };
      }
      if (newPassword.length < 6) {
        return { ok: false, error: 'La contraseña debe tener al menos 6 caracteres.' };
      }

      const salt = generateSaltHex(16);
      const passwordHash = await hashPassword(newPassword, salt);

      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId ? { ...u, salt, passwordHash } : u
        ),
      }));

      return { ok: true };
    },
    [currentUserId, state.users]
  );

  const deleteUser = useCallback(
    (userId: string): ActionResult => {
      const actor = state.users.find((u) => u.id === currentUserId && u.active);
      if (!actor || actor.role !== 'admin') {
        return { ok: false, error: 'Solo un administrador puede eliminar usuarios.' };
      }
      if (userId === currentUserId) {
        return { ok: false, error: 'No puede eliminar su propia sesión activa.' };
      }

      const target = state.users.find((u) => u.id === userId);
      if (!target) {
        return { ok: false, error: 'Usuario no encontrado.' };
      }

      const activeAdmins = state.users.filter((u) => u.role === 'admin' && u.active);
      if (target.role === 'admin' && target.active && activeAdmins.length <= 1) {
        return {
          ok: false,
          error: 'Debe permanecer al menos un administrador activo.',
        };
      }

      setState((prev) => ({
        ...prev,
        users: prev.users.filter((u) => u.id !== userId),
      }));

      return { ok: true };
    },
    [currentUserId, state.users]
  );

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
    setState((prev) => {
      const activeUser = prev.users.find((u) => u.id === currentUserId);
      return {
        ...prev,
        invoiceDraft: {
          numFactura: prev.nextInvoiceNumber,
          serie: prev.invoiceDraft.serie || '2',
          fecha: getCurrentLocalDateTimeInput(),
          cliente: '',
          ciNit: '',
          telefono: '',
          formaPago: 'Sin Factura',
          personal: activeUser?.fullName || prev.config.defaultPersonal,
          descuentoPorc: 0,
          items: [],
        },
      };
    });
  }, [currentUserId]);

  const saveInvoiceSale = useCallback((): {
    ok: boolean;
    error?: string;
    invoiceNumber?: number;
  } => {
    const draft = state.invoiceDraft;
    if (draft.items.length === 0) {
      return { ok: false, error: 'Agregue al menos un producto antes de guardar la venta.' };
    }

    for (const item of draft.items) {
      if (item.cantidad <= 0) {
        return {
          ok: false,
          error: `La cantidad de "${item.nombreComercial}" debe ser mayor a 0.`,
        };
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
    const activeUser = state.users.find((u) => u.id === currentUserId);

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
      personal: draft.personal || activeUser?.fullName || state.config.defaultPersonal,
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
        personal: activeUser?.fullName || prev.config.defaultPersonal,
        descuentoPorc: 0,
        items: [],
      },
    }));

    return { ok: true, invoiceNumber: draft.numFactura };
  }, [currentUserId, state.config.defaultPersonal, state.inventory, state.invoiceDraft, state.nextInvoiceNumber, state.users]);

  const addProductEntry = useCallback(
    (payload: NewEntryPayload) => {
      const cleanCode = payload.codigo.trim().padStart(5, '0');
      const financials = calculateEntryFinancials(
        payload.cantidad,
        payload.precUnit,
        payload.porcDcto,
        payload.porcIncrem
      );

      setState((prev) => {
        const activeUser = prev.users.find((u) => u.id === currentUserId);
        const regFac = payload.regFac ?? prev.nextRegFac;
        const newEntry: ProductEntry = {
          id: `ent-${Date.now()}`,
          codigo: cleanCode,
          laboratorio: payload.laboratorio.trim().toUpperCase(),
          nombreComercial: payload.nombreComercial.trim().toUpperCase(),
          nombreGenerico: payload.nombreGenerico.trim(),
          presentacion: payload.presentacion.trim(),
          personal:
            payload.personal.trim() || activeUser?.fullName || prev.config.defaultPersonal,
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
                  precioVenta:
                    financials.precVenta > 0 ? financials.precVenta : item.precioVenta,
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
    },
    [currentUserId]
  );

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
    setState((prev) => ({
      ...prev,
      config: {
        ...config,
        alertSettings: {
          ...DEFAULT_PHARMACY_CONFIG.alertSettings,
          ...(config.alertSettings ?? prev.config.alertSettings),
        },
      },
    }));
  }, []);

  const updateAlertSettings = useCallback((alertSettings: AlertSettings) => {
    setState((prev) => ({
      ...prev,
      config: {
        ...prev.config,
        alertSettings: {
          ...prev.config.alertSettings,
          ...alertSettings,
        },
      },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setState((prev) => ({
      ...prev,
      theme: prev.theme === 'dark' ? 'light' : 'dark',
    }));
  }, []);

  const holdCurrentInvoice = useCallback((): ActionResult => {
    if (state.invoiceDraft.items.length === 0) {
      return { ok: false, error: 'El carrito está vacío; no hay nada para poner en espera.' };
    }
    setState((prev) => {
      const activeUser = prev.users.find((u) => u.id === currentUserId);
      const held: HeldInvoice = {
        id: `hold-${Date.now()}`,
        savedAt: getCurrentLocalDateTimeInput(),
        draft: prev.invoiceDraft,
      };
      return {
        ...prev,
        heldInvoices: [held, ...prev.heldInvoices],
        invoiceDraft: {
          numFactura: prev.nextInvoiceNumber,
          serie: prev.invoiceDraft.serie || '2',
          fecha: getCurrentLocalDateTimeInput(),
          cliente: '',
          ciNit: '',
          telefono: '',
          formaPago: 'Efectivo',
          personal: activeUser?.fullName || prev.config.defaultPersonal,
          descuentoPorc: 0,
          items: [],
        },
      };
    });
    return { ok: true };
  }, [currentUserId, state.invoiceDraft.items.length]);

  const restoreHeldInvoice = useCallback((holdId: string) => {
    setState((prev) => {
      const target = prev.heldInvoices.find((h) => h.id === holdId);
      if (!target) return prev;
      const remaining = prev.heldInvoices.filter((h) => h.id !== holdId);
      const extraHold: HeldInvoice[] =
        prev.invoiceDraft.items.length > 0
          ? [
              {
                id: `hold-${Date.now()}`,
                savedAt: getCurrentLocalDateTimeInput(),
                draft: prev.invoiceDraft,
              },
            ]
          : [];
      return {
        ...prev,
        invoiceDraft: target.draft,
        heldInvoices: [...extraHold, ...remaining],
      };
    });
  }, []);

  const deleteHeldInvoice = useCallback((holdId: string) => {
    setState((prev) => ({
      ...prev,
      heldInvoices: prev.heldInvoices.filter((h) => h.id !== holdId),
    }));
  }, []);

  const exportBackupJSON = useCallback(() => {
    // Exclude user password hashes/salts from exported business backup
    const safeBackup = {
      config: state.config,
      inventory: state.inventory,
      entries: state.entries,
      sales: state.sales,
      invoiceDraft: state.invoiceDraft,
      heldInvoices: state.heldInvoices,
      nextInvoiceNumber: state.nextInvoiceNumber,
      nextRegFac: state.nextRegFac,
    };
    return JSON.stringify(safeBackup, null, 2);
  }, [state]);

  const importBackupJSON = useCallback((rawJson: string): boolean => {
    try {
      const parsed = JSON.parse(rawJson) as Partial<PharmacyPersistedState>;
      if (
        !Array.isArray(parsed.inventory) ||
        !Array.isArray(parsed.entries) ||
        !Array.isArray(parsed.sales) ||
        !parsed.config
      ) {
        return false;
      }
      setState((prev) => ({
        config: {
          ...DEFAULT_PHARMACY_CONFIG,
          ...parsed.config!,
          alertSettings: {
            ...DEFAULT_PHARMACY_CONFIG.alertSettings,
            ...(parsed.config!.alertSettings ?? prev.config.alertSettings),
          },
        },
        inventory: parsed.inventory!,
        entries: parsed.entries!,
        sales: parsed.sales!,
        invoiceDraft: parsed.invoiceDraft ?? prev.invoiceDraft,
        heldInvoices: Array.isArray(parsed.heldInvoices) ? parsed.heldInvoices : prev.heldInvoices,
        nextInvoiceNumber: parsed.nextInvoiceNumber ?? prev.nextInvoiceNumber,
        nextRegFac: parsed.nextRegFac ?? prev.nextRegFac,
        // Preserve existing local accounts instead of overwriting with untrusted backup JSON
        users: prev.users,
        theme: prev.theme,
      }));
      return true;
    } catch {
      return false;
    }
  }, []);

  const resetDemoData = useCallback(() => {
    setState((prev) => ({
      config: DEFAULT_PHARMACY_CONFIG,
      inventory: INITIAL_INVENTORY,
      entries: INITIAL_ENTRIES,
      sales: INITIAL_SALES,
      invoiceDraft: INITIAL_INVOICE_DRAFT,
      heldInvoices: [],
      nextInvoiceNumber: 1908,
      nextRegFac: 1478,
      users: prev.users,
      theme: prev.theme,
    }));
  }, []);

  return {
    config: state.config,
    inventory: state.inventory,
    entries: state.entries,
    sales: state.sales,
    invoiceDraft: state.invoiceDraft,
    heldInvoices: state.heldInvoices,
    nextInvoiceNumber: state.nextInvoiceNumber,
    nextRegFac: state.nextRegFac,
    theme: state.theme,
    users: publicUsers,
    currentUser,
    login,
    logout,
    createUser,
    updateUser,
    resetUserPassword,
    deleteUser,
    updateInvoiceDraft,
    createNewInvoice,
    saveInvoiceSale,
    holdCurrentInvoice,
    restoreHeldInvoice,
    deleteHeldInvoice,
    addProductEntry,
    updateInventoryItem,
    addInventoryItem,
    updateConfig,
    updateAlertSettings,
    toggleTheme,
    exportBackupJSON,
    importBackupJSON,
    resetDemoData,
  };
}
