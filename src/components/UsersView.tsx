import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  KeyRound,
  Plus,
  Shield,
  Trash2,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import {
  ActionResult,
  CreateUserPayload,
  UpdateUserPayload,
} from '../hooks/usePharmacyStore';
import { PublicUser, UserRole } from '../types/pharmacy';
import { getInitials, ROLE_DESCRIPTIONS, ROLE_LABELS } from '../utils/auth';
import { formatDateTimeES } from '../utils/pharmacyMath';

interface UsersViewProps {
  users: PublicUser[];
  currentUser: PublicUser;
  onCreateUser: (payload: CreateUserPayload) => Promise<ActionResult>;
  onUpdateUser: (payload: UpdateUserPayload) => ActionResult;
  onResetPassword: (userId: string, newPassword: string) => Promise<ActionResult>;
  onDeleteUser: (userId: string) => ActionResult;
}

const ROLE_OPTIONS: UserRole[] = ['admin', 'farmaceutico', 'cajero'];

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  currentUser,
  onCreateUser,
  onUpdateUser,
  onResetPassword,
  onDeleteUser,
}) => {
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState<CreateUserPayload>({
    fullName: '',
    username: '',
    role: 'cajero',
    password: '',
  });
  const [editingUser, setEditingUser] = useState<PublicUser | null>(null);
  const [resetTarget, setResetTarget] = useState<PublicUser | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeCount = users.filter((u) => u.active).length;
  const adminCount = users.filter((u) => u.role === 'admin' && u.active).length;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await onCreateUser(newForm);
      if (res.ok) {
        setFeedback({ type: 'success', text: `Usuario "${newForm.username}" creado correctamente.` });
        setCreateOpen(false);
        setNewForm({ fullName: '', username: '', role: 'cajero', password: '' });
      } else {
        setFeedback({ type: 'error', text: res.error || 'No se pudo crear el usuario.' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const res = onUpdateUser({
      id: editingUser.id,
      fullName: editingUser.fullName,
      role: editingUser.role,
      active: editingUser.active,
    });
    if (res.ok) {
      setFeedback({ type: 'success', text: `Usuario "${editingUser.username}" actualizado.` });
      setEditingUser(null);
    } else {
      setFeedback({ type: 'error', text: res.error || 'No se pudo actualizar.' });
    }
  };

  const handleToggleActive = (user: PublicUser) => {
    const res = onUpdateUser({
      id: user.id,
      fullName: user.fullName,
      role: user.role,
      active: !user.active,
    });
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: user.active
          ? `Cuenta "${user.username}" desactivada.`
          : `Cuenta "${user.username}" reactivada.`,
      });
    } else {
      setFeedback({ type: 'error', text: res.error || 'Acción no permitida.' });
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setBusy(true);
    try {
      const res = await onResetPassword(resetTarget.id, newPassword);
      if (res.ok) {
        setFeedback({
          type: 'success',
          text: `Contraseña actualizada para "${resetTarget.username}".`,
        });
        setResetTarget(null);
        setNewPassword('');
      } else {
        setFeedback({
          type: 'error',
          text: res.error || 'No se pudo restablecer la contraseña.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = (userId: string) => {
    const res = onDeleteUser(userId);
    if (res.ok) {
      setFeedback({ type: 'success', text: 'Usuario eliminado del sistema.' });
      setConfirmDeleteId(null);
    } else {
      setFeedback({ type: 'error', text: res.error || 'No se pudo eliminar.' });
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      {/* Header & Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Cuentas y Permisos del Personal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Administre los usuarios autorizados para facturación, inventario y compras.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[40px] text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" />
            Nuevo Usuario
          </button>
        </div>

        <div className="lg:col-span-4 grid grid-cols-2 gap-4 tabular-nums">
          <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col justify-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">Activos</span>
            <span className="mt-1 text-2xl font-bold text-slate-900 dark:text-white">
              {activeCount}
              <span className="text-sm font-normal text-slate-400"> / {users.length}</span>
            </span>
          </div>
          <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 flex flex-col justify-center">
            <span className="text-xs text-slate-500 dark:text-slate-400">Administradores</span>
            <span className="mt-1 text-2xl font-bold text-[#0f766e] dark:text-[#2dd4bf]">
              {adminCount}
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-300'
              : 'bg-red-50 dark:bg-red-500/10 border-red-200 dark:border-red-500/30 text-red-800 dark:text-red-300'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] overflow-hidden">
        <div className="overflow-x-auto sheet-scroll">
          <table className="w-full text-left border-collapse text-xs tabular-nums">
            <thead className="bg-slate-100 dark:bg-[#142033] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#22344f]">
              <tr>
                <th className="py-3 px-5">Personal</th>
                <th className="py-3 px-4">Usuario</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Último Acceso</th>
                <th className="py-3 px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-[#1a283e]">
              {users.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50 dark:hover:bg-[#131f33] transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#0d9488]/15 border border-[#0d9488]/30 text-[#0f766e] dark:text-[#2dd4bf] text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(user.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 dark:text-white truncate">
                            {user.fullName}
                            {isSelf && (
                              <span className="ml-2 text-[11px] font-normal text-[#0d9488] dark:text-[#2dd4bf]">
                                · Sesión actual
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            Alta: {formatDateTimeES(user.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">
                      {user.username}
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-700 dark:text-slate-300">
                      {ROLE_LABELS[user.role]}
                    </td>
                    <td className="py-3 px-4">
                      {user.active ? (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 dark:text-emerald-400">
                          <UserCheck className="w-3.5 h-3.5" />
                          Activo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-500 dark:text-slate-400">
                          <UserX className="w-3.5 h-3.5" />
                          Desactivado
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {user.lastLogin ? formatDateTimeES(user.lastLogin) : 'Nunca'}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setEditingUser({ ...user })}
                          className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-[#0d9488] dark:hover:text-[#2dd4bf] hover:bg-slate-200/60 dark:hover:bg-[#1e2d45] cursor-pointer"
                          title="Editar usuario"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(user);
                            setNewPassword('');
                          }}
                          className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/10 cursor-pointer"
                          title="Cambiar contraseña"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(user)}
                              className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-[#1e2d45] cursor-pointer"
                              title={user.active ? 'Desactivar cuenta' : 'Activar cuenta'}
                            >
                              {user.active ? (
                                <UserX className="w-4 h-4" />
                              ) : (
                                <UserCheck className="w-4 h-4" />
                              )}
                            </button>
                            {confirmDeleteId === user.id ? (
                              <div className="flex items-center gap-1 pl-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(user.id)}
                                  className="px-2.5 py-1 min-h-[32px] text-[11px] font-bold text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 min-h-[32px] text-[11px] font-medium text-slate-600 dark:text-slate-300 bg-slate-200 dark:bg-[#1e2d45] rounded-md cursor-pointer"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(user.id)}
                                className="inline-flex items-center justify-center min-w-[34px] min-h-[34px] p-2 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
                                title="Eliminar usuario"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Guide */}
      <div className="rounded-xl bg-white dark:bg-[#0c1422] border border-slate-200 dark:border-[#1c2b42] p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#0d9488] dark:text-[#2dd4bf]" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Niveles de Acceso
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-[#1c2b42]">
          {ROLE_OPTIONS.map((role, idx) => (
            <div key={role} className={idx > 0 ? 'pt-4 md:pt-0 md:pl-5' : ''}>
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {ROLE_LABELS[role]}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Nuevo Usuario
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={newForm.fullName}
                  onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })}
                  placeholder="Ej. Dra. Sofía Quispe"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre de usuario *
                </label>
                <input
                  type="text"
                  required
                  value={newForm.username}
                  onChange={(e) => setNewForm({ ...newForm, username: e.target.value })}
                  placeholder="Ej. sofia.q"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rol asignado *
                </label>
                <select
                  value={newForm.role}
                  onChange={(e) =>
                    setNewForm({ ...newForm, role: e.target.value as UserRole })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  {ROLE_DESCRIPTIONS[newForm.role]}
                </p>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Contraseña inicial *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newForm.password}
                  onChange={(e) => setNewForm({ ...newForm, password: e.target.value })}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 min-h-[40px] text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {busy ? 'Guardando...' : 'Crear Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleEdit}
            className="w-full max-w-md rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Editar {editingUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={editingUser.fullName}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, fullName: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Rol
                </label>
                <select
                  value={editingUser.role}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, role: e.target.value as UserRole })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 min-h-[40px] text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] rounded-lg cursor-pointer"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-4">
          <form
            onSubmit={handleReset}
            className="w-full max-w-md rounded-xl overflow-hidden bg-white dark:bg-[#0f1726] border border-slate-200 dark:border-[#24354f] shadow-2xl"
          >
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Restablecer contraseña
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3.5 text-xs">
              <p className="text-slate-600 dark:text-slate-400">
                Asigne una nueva contraseña para{' '}
                <strong className="text-slate-900 dark:text-white">
                  {resetTarget.fullName}
                </strong>{' '}
                ({resetTarget.username}).
              </p>
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Nueva contraseña
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  autoFocus
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#2a3c58] bg-white dark:bg-[#131e30]"
                />
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-[#1e2d45] bg-slate-50 dark:bg-[#131e30] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 min-h-[40px] text-xs font-semibold rounded-lg border border-slate-300 dark:border-[#2a3c58] text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-[#1b2940] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 min-h-[40px] text-xs font-bold text-white bg-[#0d9488] hover:bg-[#0f766e] disabled:opacity-60 rounded-lg cursor-pointer"
              >
                {busy ? 'Actualizando...' : 'Actualizar Contraseña'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
