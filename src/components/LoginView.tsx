import React, { useState } from 'react';
import {
  AlertCircle,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  User,
} from 'lucide-react';
import { ActionResult } from '../hooks/usePharmacyStore';
import { PharmacyConfig } from '../types/pharmacy';

interface LoginViewProps {
  config: PharmacyConfig;
  onLogin: (username: string, password: string) => Promise<ActionResult>;
}

const LOGIN_HERO_SRC = '/src/assets/images/pharmacy_login_hero_1798024731304.jpg';

export const LoginView: React.FC<LoginViewProps> = ({ config, onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await onLogin(username, password);
      if (!res.ok) {
        setError(res.error || 'No se pudo iniciar sesión.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#070e18] text-slate-100 flex flex-col lg:flex-row items-stretch">
      {/* Left Architectural Visual Panel */}
      <div className="relative lg:w-[50%] xl:w-[54%] min-h-[250px] lg:min-h-screen bg-[#081524] overflow-hidden flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-[#1c2b42]">
        {!heroFailed ? (
          <img
            src={LOGIN_HERO_SRC}
            alt="Interior moderno de farmacia clínica"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-55"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#070e18] via-[#0b2633] to-[#0f766e]/60" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#070e18] via-[#070e18]/65 to-[#070e18]/35" />

        {/* Top Wordmark */}
        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0d9488]/20 border border-[#0d9488]/40 flex items-center justify-center text-[#2dd4bf] font-bold text-xl">
            +
          </div>
          <div>
            <span className="text-lg font-bold text-white block leading-tight">
              {config.nombre}
            </span>
            <span className="text-xs text-slate-300/80">
              Sistema de Gestión y Punto de Venta
            </span>
          </div>
        </div>

        {/* Bottom Statement */}
        <div className="relative z-10 p-8 lg:p-12 space-y-4 max-w-xl">
          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
            Control preciso de caja, inventario y alertas de vencimiento.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
            Gestione ventas rápidas, ingresos de proveedores, reportes PDF automáticos y acceso por rol desde una sola pantalla.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-400 tabular-nums">
            <span>{config.direccion}</span>
            <span aria-hidden="true">·</span>
            <span>NIT {config.nit}</span>
            <span aria-hidden="true">·</span>
            <span>Tel. {config.telefono}</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16 bg-[#0c1422]">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[#2dd4bf] tracking-wide">
              Acceso al sistema
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white">
              Iniciar sesión
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Ingrese su usuario y contraseña para acceder al punto de venta y control de farmacia.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-sm text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block text-xs font-semibold text-slate-300"
              >
                Usuario
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-username"
                  type="text"
                  required
                  autoComplete="username"
                  autoFocus
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Ingrese su usuario"
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-white bg-[#131e30] border border-[#24354f] rounded-lg focus:outline-none focus:border-[#0d9488] transition-colors placeholder:text-slate-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-300"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Ingrese su contraseña"
                  className="w-full pl-10 pr-10 py-2.5 text-sm text-white bg-[#131e30] border border-[#24354f] rounded-lg focus:outline-none focus:border-[#0d9488] transition-colors placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-4 text-sm font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {submitting ? 'Ingresando...' : 'Entrar al sistema'}
            </button>
          </form>

          <div className="pt-4 border-t border-[#1c2b42] flex items-start gap-2.5 text-xs text-slate-400">
            <ShieldCheck className="w-4 h-4 text-[#2dd4bf] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Las contraseñas se almacenan cifradas en este navegador. Puede administrar usuarios y frecuencias de alerta desde Configuración.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
