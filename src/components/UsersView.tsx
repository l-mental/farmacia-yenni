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
    <div className="space-y-6">
      {/* Header & Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Cuentas y Permisos del Personal
            </h2>
            <p className="text-sm text-slate-600">
              Administre los usuarios autorizados para facturación, inventario y compras.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nuevo Usuario
          </button>
        </div>

        <div className="lg:col-span-4 grid grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-center">
            <span className="text-xs font-medium text-slate-500">Usuarios activos</span>
            <span className="mt-1 font-mono text-2xl font-bold text-slate-900">
              {activeCount}
              <span className="text-sm font-normal text-slate-400"> / {users.length}</span>
            </span>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-center">
            <span className="text-xs font-medium text-slate-500">Administradores</span>
            <span className="mt-1 font-mono text-2xl font-bold text-teal-800">
              {adminCount}
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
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
            className="p-1 hover:opacity-70"
            aria-label="Cerrar notificación"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto table-scroll">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-5">Personal</th>
                <th className="py-3 px-4">Usuario</th>
                <th className="py-3 px-4">Rol</th>
                <th className="py-3 px-4">Estado</th>
                <th className="py-3 px-4">Último Acceso</th>
                <th className="py-3 px-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {users.map((user) => {
                const isSelf = user.id === currentUser.id;
                return (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-5">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200/70 text-teal-800 font-display text-xs font-bold flex items-center justify-center shrink-0">
                          {getInitials(user.fullName)}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">
                            {user.fullName}
                            {isSelf && (
                              <span className="ml-2 text-xs font-normal text-teal-700">
                                · Sesión actual
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-mono">
                            Alta: {formatDateTimeES(user.createdAt)}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs font-medium text-slate-800">
                      {user.username}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700">
                      {ROLE_LABELS[user.role]}
                    </td>
                    <td className="py-3 px-4 text-xs">
                      {user.active ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                          <UserCheck className="w-3.5 h-3.5" />
                          Activo
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 font-medium text-slate-500">
                          <UserX className="w-3.5 h-3.5" />
                          Desactivado
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {user.lastLogin ? formatDateTimeES(user.lastLogin) : 'Nunca'}
                    </td>
                    <td className="py-3 px-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setEditingUser({ ...user })}
                          className="p-2 text-slate-500 hover:text-teal-700 hover:bg-teal-50 rounded-lg transition-colors"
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
                          className="p-2 text-slate-500 hover:text-amber-700 hover:bg-amber-50 rounded-lg transition-colors"
                          title="Cambiar contraseña"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(user)}
                              className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-lg transition-colors"
                              title={user.active ? 'Desactivar cuenta' : 'Activar cuenta'}
                            >
                              {user.active ? (
                                <UserX className="w-4 h-4" />
                              ) : (
                                <UserCheck className="w-4 h-4" />
                              )}
                            </button>
                            {confirmDeleteId === user.id ? (
                              <div className="flex items-center gap-1.5 pl-1">
                                <button
                                  type="button"
                                  onClick={() => handleDelete(user.id)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                                >
                                  Confirmar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 rounded-md"
                                >
                                  No
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(user.id)}
                                className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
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
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-700" />
          <h3 className="text-sm font-bold text-slate-900">Niveles de Acceso</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 divide-y md:divide-y-0 md:divide-x divide-slate-200">
          {ROLE_OPTIONS.map((role, idx) => (
            <div key={role} className={idx > 0 ? 'pt-4 md:pt-0 md:pl-6' : ''}>
              <p className="text-sm font-semibold text-slate-900">{ROLE_LABELS[role]}</p>
              <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                {ROLE_DESCRIPTIONS[role]}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Nuevo Usuario</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre completo *
                </label>
                <input
                  type="text"
                  required
                  value={newForm.fullName}
                  onChange={(e) => setNewForm({ ...newForm, fullName: e.target.value })}
                  placeholder="Ej. Dra. Sofía Quispe"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre de usuario *
                </label>
                <input
                  type="text"
                  required
                  value={newForm.username}
                  onChange={(e) => setNewForm({ ...newForm, username: e.target.value })}
                  placeholder="Ej. sofia.q"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg font-mono focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rol asignado *
                </label>
                <select
                  value={newForm.role}
                  onChange={(e) =>
                    setNewForm({ ...newForm, role: e.target.value as UserRole })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-teal-600"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-slate-500">
                  {ROLE_DESCRIPTIONS[newForm.role]}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Contraseña inicial *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newForm.password}
                  onChange={(e) => setNewForm({ ...newForm, password: e.target.value })}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] disabled:opacity-60 rounded-lg"
              >
                {busy ? 'Guardando...' : 'Crear Usuario'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleEdit}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Editar {editingUser.username}
              </h3>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={editingUser.fullName}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, fullName: e.target.value })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rol
                </label>
                <select
                  value={editingUser.role}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, role: e.target.value as UserRole })
                  }
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg bg-white"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-sm font-semibold text-white bg-[#3f967f] hover:bg-[#2f7a66] rounded-lg"
              >
                Guardar Cambios
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4">
          <form
            onSubmit={handleReset}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl"
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                Restablecer contraseña
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-sm">
              <p className="text-xs text-slate-600">
                Asigne una nueva contraseña para{' '}
                <strong className="text-slate-900">{resetTarget.fullName}</strong> (
                <span className="font-mono">{resetTarget.username}</span>).
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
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
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-lg"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg"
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
