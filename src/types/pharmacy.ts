export type ActiveModule =
  | 'dashboard'
  | 'pos'
  | 'inventory'
  | 'entries'
  | 'sales'
  | 'users'
  | 'settings';

export type UserRole = 'admin' | 'farmaceutico' | 'cajero';

export interface AppUser {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  active: boolean;
  salt: string;
  passwordHash: string;
  createdAt: string;
  lastLogin?: string;
}

export type PublicUser = Omit<AppUser, 'salt' | 'passwordHash'>;

export type PaymentMethod =
  | 'Sin Factura'
  | 'Efectivo'
  | 'QR / Transferencia'
  | 'Tarjeta'
  | 'Con Factura';

export interface InventoryItem {
  codigo: string;
  laboratorio: string;
  nombreComercial: string;
  nombreGenerico: string;
  presentacion: string;
  entradas: number;
  disponible: number;
  min: number;
  max: number | null;
  precioVenta: number;
  fecVenc: string; // YYYY-MM-DD or ''
  lote?: string;
}

export interface ProductEntry {
  id: string;
  codigo: string;
  laboratorio: string;
  nombreComercial: string;
  nombreGenerico: string;
  presentacion: string;
  personal: string;
  fecIngreso: string; // YYYY-MM-DD
  proveedor: string;
  numFacProv: string;
  lote: string;
  fecVenc: string; // YYYY-MM-DD
  cantidad: number;
  precUnit: number;
  subtotal: number;
  porcDcto: number;
  totalDesc: number;
  totalNeto: number;
  porcIncrem: number;
  precVenta: number;
  precFact: number;
  ganancia: number;
  regFac: number;
}

export interface SaleRecord {
  id: string;
  fecha: string; // YYYY-MM-DDTHH:mm
  codigo: string;
  nombreComercial: string;
  presentacion: string;
  numFactura: number;
  cantidad: number;
  precUnit: number;
  total: number;
  cliente?: string;
  ciNit?: string;
  formaPago?: PaymentMethod;
  personal?: string;
  descuentoPorc?: number;
}

export interface InvoiceCartItem {
  codigo: string;
  nombreComercial: string;
  presentacion: string;
  cantidad: number;
  precUnit: number;
}

export interface InvoiceDraft {
  numFactura: number;
  serie: string;
  fecha: string;
  cliente: string;
  ciNit: string;
  telefono: string;
  formaPago: PaymentMethod;
  personal: string;
  descuentoPorc: number;
  items: InvoiceCartItem[];
}

export type ThemeMode = 'dark' | 'light';

export type SalesPeriod =
  | 'diaria'
  | 'semanal'
  | 'mensual'
  | 'bimestral'
  | 'trimestral'
  | 'semestral'
  | 'anual';

export interface AlertSettings {
  enabled: boolean;
  intervalMinutes: number;
  expiryDaysThreshold: number;
  includeLowStock: boolean;
  includeOutOfStock: boolean;
  includeExpiringSoon: boolean;
  includeExpired: boolean;
  lastDismissedAt?: string;
}

export interface HeldInvoice {
  id: string;
  savedAt: string;
  draft: InvoiceDraft;
}

export interface PharmacyConfig {
  nombre: string;
  direccion: string;
  telefono: string;
  nit: string;
  moneda: string;
  defaultPersonal: string;
  personalList: string[];
  alertSettings: AlertSettings;
}

