import { ActiveModule, UserRole } from '../types/pharmacy';

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrador',
  farmaceutico: 'Farmacéutico',
  cajero: 'Cajero',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  admin: 'Acceso total: ventas, inventario, ingresos, usuarios y configuración.',
  farmaceutico: 'Ventas, control y edición de inventario, ingreso de productos e historial.',
  cajero: 'Punto de venta, consulta de inventario e historial de ventas.',
};

export function canAccessModule(role: UserRole, module: ActiveModule): boolean {
  if (role === 'admin') return true;
  if (role === 'farmaceutico') {
    return module !== 'users' && module !== 'settings';
  }
  // cajero
  return module === 'dashboard' || module === 'pos' || module === 'inventory' || module === 'sales';
}

export function canEditInventory(role: UserRole): boolean {
  return role === 'admin' || role === 'farmaceutico';
}

export function generateSaltHex(bytes = 16): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const buffer = new ArrayBuffer(clean.length / 2);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < clean.length; i += 2) {
    bytes[i / 2] = parseInt(clean.slice(i, i + 2), 16);
  }
  return bytes;
}

export async function hashPassword(password: string, saltHex: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    encoder.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex),
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  const hashArray = Array.from(new Uint8Array(derivedBits));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function verifyPassword(
  password: string,
  saltHex: string,
  expectedHash: string
): Promise<boolean> {
  const actualHash = await hashPassword(password, saltHex);
  if (actualHash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < actualHash.length; i++) {
    diff |= actualHash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
