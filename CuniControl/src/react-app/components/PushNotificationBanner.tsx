import { useState } from 'react';
import { usePushNotifications } from '../hooks/usePushNotifications';

export default function PushNotificationBanner() {
  const [isDismissed, setIsDismissed] = useState(false);
  const { isSupported, permission, subscription, requestPermission } = usePushNotifications();

  // Hide banner if notifications are already enabled (either permission granted OR subscription exists)
  if (!isSupported || permission === 'denied' || isDismissed || subscription) {
    return null;
  }
  
  // Also hide if permission is granted (even without subscription, to avoid confusion)
  if (permission === 'granted') {
    return null;
  }

  const handleEnable = async () => {
    try {
      const granted = await requestPermission();
      if (granted) {
        // Success - banner will automatically hide due to permission/subscription check
        setIsDismissed(true);
      } else {
        alert('No se pudo activar las notificaciones. Por favor:\n\n1. Verifica que los permisos de notificaciones estén habilitados en la configuración de tu navegador\n2. Intenta cerrar y volver a abrir la app\n3. Revisa la consola del navegador para ver mensajes de error detallados');
      }
    } catch (error) {
      console.error('[BANNER] Error enabling push:', error);
      alert(`Error al activar notificaciones: ${error instanceof Error ? error.message : 'Error desconocido'}. Revisa la consola para más detalles.`);
    }
  };

  const handleDismiss = () => {
    setIsDismissed(true);
  };

  return (
    <div className="bg-primary/10 border border-primary/20 rounded-2xl p-4 mb-6">
      <div className="flex items-start gap-3">
        <span className="material-icons-round text-primary text-2xl">notifications_active</span>
        <div className="flex-1">
          <h3 className="font-bold text-gray-900 dark:text-white mb-1">
            Activa las notificaciones push
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-3">
            Recibe alertas en tu teléfono cuando alguien comente en tus publicaciones, incluso si no tienes la app abierta.
          </p>
          <div className="flex gap-2">
            <button
              onClick={handleEnable}
              className="px-4 py-2 bg-primary text-white rounded-lg font-medium hover:bg-primary-hover transition-colors text-sm"
            >
              Activar notificaciones
            </button>
            <button
              onClick={handleDismiss}
              className="px-4 py-2 bg-transparent text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg font-medium transition-colors text-sm"
            >
              Ahora no
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
