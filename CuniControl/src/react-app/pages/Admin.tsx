import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@getmocha/users-service/react';

interface User {
  id: number;
  mocha_user_id: string;
  email: string | null;
  tipo_plan: 'Básico' | 'Premium';
  rabbit_count: number;
  created_at: string;
  premium_start_date: string | null;
}

export default function AdminPage() {
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await fetch('/api/admin/users', {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        }
      });
      if (response.status === 403) {
        setError('Acceso denegado. Solo administradores pueden ver esta página.');
        return;
      }
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[ADMIN] Error response:', errorText);
        throw new Error('Error al cargar usuarios');
      }
      const data = await response.json();
      console.log('[ADMIN] Received users:', data);
      setUsers(Array.isArray(data) ? data : []);
      setError(null);
    } catch (err) {
      console.error('[ADMIN] Fetch error:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido');
    } finally {
      setLoading(false);
    }
  };

  const updateUserPlan = async (userId: number, newPlan: 'Básico' | 'Premium') => {
    if (updatingUserId !== null) {
      return; // Prevent multiple simultaneous updates
    }
    
    console.log('[ADMIN UI] Updating plan for user:', userId, 'to:', newPlan);
    setUpdatingUserId(userId);
    
    try {
      const response = await fetch(`/api/admin/users/${userId}/plan`, {
        method: 'PUT',
        headers: { 
          'Content-Type': 'application/json',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache'
        },
        body: JSON.stringify({ tipo_plan: newPlan }),
      });
      
      console.log('[ADMIN UI] Response status:', response.status);
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('[ADMIN UI] Error response:', errorText);
        throw new Error('Error al actualizar el plan');
      }
      
      const result = await response.json();
      console.log('[ADMIN UI] Plan updated successfully:', result);
      
      // Update the user in the local state immediately for responsive UI
      setUsers(prevUsers => prevUsers.map(u => 
        u.id === userId ? { ...u, tipo_plan: newPlan, premium_start_date: result.premium_start_date } : u
      ));
      
      // Also fetch fresh data to ensure consistency
      await fetchUsers();
    } catch (err) {
      console.error('[ADMIN UI] Error updating plan:', err);
      alert(err instanceof Error ? err.message : 'Error al actualizar el plan');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const deleteUser = async (userId: number, userEmail: string | null) => {
    const confirmMessage = `¿Estás seguro de que quieres eliminar al usuario ${userEmail || `#${userId}`}?\n\nEsto eliminará permanentemente:\n• El usuario\n• Todos sus conejos\n• Todos sus cruces\n• Todas sus camadas\n\nEsta acción NO se puede deshacer.`;
    
    if (!confirm(confirmMessage)) {
      return;
    }
    
    try {
      const response = await fetch(`/api/admin/users/${userId}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        throw new Error('Error al eliminar el usuario');
      }
      
      await fetchUsers();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Error al eliminar el usuario');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-light via-white to-primary-lighter flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-gray-600">Cargando panel de administración...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-light via-white to-primary-lighter flex items-center justify-center p-4">
        <div className="bg-white rounded-squircle shadow-soft p-8 max-w-md w-full text-center">
          <span className="material-icons-round text-red-500 text-5xl mb-4">error</span>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Acceso Denegado</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={() => navigate('/home')}
            className="bg-primary hover:bg-primary-dark text-white px-6 py-3 rounded-squircle font-semibold transition-all"
          >
            Volver al Inicio
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light via-white to-primary-lighter">
      <div className="max-w-6xl mx-auto p-6">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 mb-2">Panel de Administración</h1>
            <p className="text-gray-600">Administrador: {currentUser?.email}</p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center space-y-2 sm:space-y-0 sm:space-x-4">
            <button
              onClick={() => navigate('/home')}
              className="flex items-center justify-center space-x-2 px-4 py-2 text-gray-600 hover:text-primary transition-colors"
            >
              <span className="material-icons-round">arrow_back</span>
              <span>Volver</span>
            </button>
            <button
              onClick={fetchUsers}
              className="flex items-center justify-center space-x-2 px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-squircle transition-colors"
            >
              <span className="material-icons-round">refresh</span>
              <span>Actualizar</span>
            </button>
          </div>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-squircle shadow-soft p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
                <span className="material-icons-round text-primary text-2xl">group</span>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Usuarios</p>
                <p className="text-2xl font-bold text-gray-900">{users.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-squircle shadow-soft p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-gray-100 flex items-center justify-center">
                <span className="material-icons-round text-gray-600 text-2xl">person</span>
              </div>
              <div>
                <p className="text-sm text-gray-500">Plan Básico</p>
                <p className="text-2xl font-bold text-gray-900">{users.filter(u => u.tipo_plan === 'Básico').length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-squircle shadow-soft p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 rounded-xl bg-gradient-to-r from-amber-100 to-yellow-100 flex items-center justify-center">
                <span className="material-icons-round text-amber-600 text-2xl">workspace_premium</span>
              </div>
              <div>
                <p className="text-sm text-gray-500">Plan Premium</p>
                <p className="text-2xl font-bold text-gray-900">{users.filter(u => u.tipo_plan === 'Premium').length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Desktop: Table view */}
        <div className="hidden md:block bg-white rounded-squircle shadow-soft overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    ID
                  </th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Plan
                  </th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Conejos
                  </th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Fecha
                  </th>
                  <th className="px-4 py-4 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-900 font-medium">
                        #{user.id}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <div className="text-sm text-gray-900">
                        {user.email || <span className="text-gray-400 italic">Sin email</span>}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col space-y-1">
                        <span className={`px-3 py-1 rounded-full text-xs font-semibold inline-block ${
                          user.tipo_plan === 'Premium'
                            ? 'bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-700'
                            : 'bg-gray-100 text-gray-700'
                        }`}>
                          {user.tipo_plan}
                        </span>
                        {user.tipo_plan === 'Premium' && user.premium_start_date && (
                          <span className="text-xs text-gray-500">
                            Vence: {new Date(new Date(user.premium_start_date).getTime() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                      {user.rabbit_count} {user.tipo_plan === 'Básico' && '/ 10'}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        {user.tipo_plan === 'Básico' ? (
                          <button
                            onClick={() => updateUserPlan(user.id, 'Premium')}
                            disabled={updatingUserId === user.id}
                            className="inline-flex items-center space-x-1 px-3 py-2 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-squircle transition-all shadow-md active:scale-95"
                          >
                            {updatingUserId === user.id ? (
                              <>
                                <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                                <span>Actualizando...</span>
                              </>
                            ) : (
                              <>
                                <span className="material-icons-round text-sm">upgrade</span>
                                <span>Premium</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <button
                            onClick={() => updateUserPlan(user.id, 'Básico')}
                            disabled={updatingUserId === user.id}
                            className="inline-flex items-center space-x-1 px-3 py-2 bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 text-sm font-semibold rounded-squircle transition-all active:scale-95"
                          >
                            {updatingUserId === user.id ? (
                              <>
                                <div className="animate-spin h-4 w-4 border-2 border-gray-600 border-t-transparent rounded-full"></div>
                                <span>Actualizando...</span>
                              </>
                            ) : (
                              <>
                                <span className="material-icons-round text-sm">downgrade</span>
                                <span>Básico</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          onClick={() => deleteUser(user.id, user.email)}
                          disabled={updatingUserId === user.id}
                          className="inline-flex items-center justify-center w-9 h-9 bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-squircle transition-all shadow-md active:scale-95"
                          title="Eliminar usuario"
                        >
                          <span className="material-icons-round text-sm">delete</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Mobile: Card view */}
        <div className="md:hidden space-y-4">
          {users.map((user) => (
            <div key={user.id} className="bg-white rounded-squircle shadow-soft p-4">
              <div className="flex items-start justify-between mb-3">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <span className="text-xs font-semibold text-gray-500">ID #{user.id}</span>
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${
                      user.tipo_plan === 'Premium'
                        ? 'bg-gradient-to-r from-amber-100 to-yellow-100 text-amber-700'
                        : 'bg-gray-100 text-gray-700'
                    }`}>
                      {user.tipo_plan}
                    </span>
                  </div>
                  <div className="text-sm font-medium text-gray-900 mb-1">
                    {user.email || <span className="text-gray-400 italic">Sin email</span>}
                  </div>
                  {user.tipo_plan === 'Premium' && user.premium_start_date && (
                    <div className="text-xs text-gray-500">
                      Vence: {new Date(new Date(user.premium_start_date).getTime() + 30 * 24 * 60 * 60 * 1000).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })}
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mb-3 text-sm">
                <div>
                  <span className="text-gray-500">Conejos:</span>
                  <span className="ml-1 font-medium text-gray-900">
                    {user.rabbit_count} {user.tipo_plan === 'Básico' && '/ 10'}
                  </span>
                </div>
                <div>
                  <span className="text-gray-500">Registro:</span>
                  <span className="ml-1 font-medium text-gray-900">
                    {new Date(user.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit' })}
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-2 pt-3 border-t border-gray-100">
                {user.tipo_plan === 'Básico' ? (
                  <button
                    onClick={() => updateUserPlan(user.id, 'Premium')}
                    disabled={updatingUserId === user.id}
                    className="flex-1 inline-flex items-center justify-center space-x-2 px-4 py-3 bg-gradient-to-r from-amber-500 to-yellow-500 hover:from-amber-600 hover:to-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold rounded-squircle transition-all shadow-md active:scale-95 min-h-[44px]"
                  >
                    {updatingUserId === user.id ? (
                      <>
                        <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full"></div>
                        <span>Actualizando...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-icons-round text-base">upgrade</span>
                        <span>Cambiar a Premium</span>
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    onClick={() => updateUserPlan(user.id, 'Básico')}
                    disabled={updatingUserId === user.id}
                    className="flex-1 inline-flex items-center justify-center space-x-2 px-4 py-3 bg-gray-200 hover:bg-gray-300 disabled:opacity-50 disabled:cursor-not-allowed text-gray-700 text-sm font-semibold rounded-squircle transition-all active:scale-95 min-h-[44px]"
                  >
                    {updatingUserId === user.id ? (
                      <>
                        <div className="animate-spin h-4 w-4 border-2 border-gray-600 border-t-transparent rounded-full"></div>
                        <span>Actualizando...</span>
                      </>
                    ) : (
                      <>
                        <span className="material-icons-round text-base">downgrade</span>
                        <span>Cambiar a Básico</span>
                      </>
                    )}
                  </button>
                )}
                <button
                  onClick={() => deleteUser(user.id, user.email)}
                  disabled={updatingUserId === user.id}
                  className="inline-flex items-center justify-center w-11 h-11 bg-red-500 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-squircle transition-all shadow-md active:scale-95 min-h-[44px]"
                  title="Eliminar usuario"
                >
                  <span className="material-icons-round">delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {users.length === 0 && (
          <div className="text-center py-12">
            <span className="material-icons-round text-gray-400 text-6xl mb-4">person_off</span>
            <p className="text-gray-500">No hay usuarios registrados aún</p>
          </div>
        )}
      </div>
    </div>
  );
}
