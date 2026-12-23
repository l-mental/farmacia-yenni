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
    <div className="min-h-screen bg-[#f4f7f8] flex flex-col lg:flex-row items-stretch">
      {/* Left Architectural Visual Panel */}
      <div className="relative lg:w-[50%] xl:w-[54%] min-h-[260px] lg:min-h-screen bg-[#0b3b38] overflow-hidden flex flex-col justify-between">
        {!heroFailed ? (
          <img
            src={LOGIN_HERO_SRC}
            alt="Interior moderno de farmacia clínica"
            referrerPolicy="no-referrer"
            onError={() => setHeroFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#082f2c] via-[#0f514b] to-[#115e59]" />
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#062422]/90 via-[#082f2c]/45 to-[#062422]/30" />

        {/* Top Wordmark */}
        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center text-white font-bold text-lg">
            +
          </div>
          <span className="font-display text-lg font-bold text-white tracking-tight">
            {config.nombre}
          </span>
        </div>

        {/* Bottom Editorial Statement */}
        <div className="relative z-10 p-8 lg:p-12 space-y-4 max-w-xl">
          <h1 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-white leading-tight">
            Control preciso de caja, inventario y vencimientos.
          </h1>
          <p className="text-sm sm:text-base text-teal-50/85 leading-relaxed">
            Gestione facturación, ingresos de proveedores y seguimiento de stock con acceso diferenciado por usuario y rol.
          </p>
          <div className="pt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-teal-100/75 font-mono">
            <span>{config.direccion}</span>
            <span aria-hidden="true">·</span>
            <span>NIT {config.nit}</span>
            <span aria-hidden="true">·</span>
            <span>Tel. {config.telefono}</span>
          </div>
        </div>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16 bg-white">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-2">
            <p className="text-xs font-semibold text-teal-700 tracking-wide">
              Acceso al sistema
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Iniciar sesión
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Ingrese su usuario y contraseña para acceder al panel de gestión de la farmacia.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="auth-username"
                className="block text-xs font-semibold text-slate-700"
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
                  className="w-full pl-10 pr-3.5 py-2.5 text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="auth-password"
                className="block text-xs font-semibold text-slate-700"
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
                  className="w-full pl-10 pr-10 py-2.5 text-sm text-slate-900 bg-slate-50/70 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 transition-colors"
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
              className="w-full py-3 px-4 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] active:scale-[0.99] disabled:opacity-60 rounded-lg transition-all cursor-pointer"
            >
              {submitting ? 'Ingresando...' : 'Entrar al sistema'}
            </button>
          </form>

          <div className="pt-4 border-t border-slate-200 flex items-start gap-2.5 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Las contraseñas se almacenan cifradas en este navegador. Puede cambiar la contraseña o crear más cuentas desde el módulo Usuarios.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
