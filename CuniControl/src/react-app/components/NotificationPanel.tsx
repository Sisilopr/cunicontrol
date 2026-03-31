import { useState, useEffect } from 'react';
import { Breeding } from '@/react-app/hooks/useBreedings';
import { Litter } from '@/react-app/hooks/useLitters';

interface NotificationPanelProps {
  breedings: Breeding[];
  litters: Litter[];
  isOpen: boolean;
  onClose: () => void;
}

interface Notification {
  id: string;
  type: 'birth' | 'weaning';
  breedingId?: number;
  litterId?: number;
  femaleName: string;
  daysUntil: number;
  expectedDate: string;
  urgency: 'critical' | 'warning' | 'info';
}

const DISMISSED_NOTIFICATIONS_KEY = 'rabbitmaster_dismissed_notifications';

export default function NotificationPanel({ breedings, litters, isOpen, onClose }: NotificationPanelProps) {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => {
    const saved = localStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
    return saved ? new Set(JSON.parse(saved)) : new Set();
  });
  const [hasPlayedSound, setHasPlayedSound] = useState(false);

  useEffect(() => {
    localStorage.setItem(DISMISSED_NOTIFICATIONS_KEY, JSON.stringify(Array.from(dismissedIds)));
  }, [dismissedIds]);

  // Play notification sound when panel opens with critical/warning notifications
  useEffect(() => {
    if (isOpen && !hasPlayedSound) {
      const notifications = getNotifications();
      const hasUrgentNotifications = notifications.some(n => 
        n.urgency === 'critical' || n.urgency === 'warning'
      );
      
      if (hasUrgentNotifications && notifications.length > 0) {
        playNotificationSound();
        setHasPlayedSound(true);
      }
    } else if (!isOpen) {
      setHasPlayedSound(false);
    }
  }, [isOpen, hasPlayedSound]);

  const playNotificationSound = () => {
    try {
      // Create a simple notification beep using Web Audio API
      const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioContext.createOscillator();
      const gainNode = audioContext.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      oscillator.frequency.value = 800; // Hz
      oscillator.type = 'sine';
      
      gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.3);
      
      oscillator.start(audioContext.currentTime);
      oscillator.stop(audioContext.currentTime + 0.3);
    } catch (error) {
      console.log('Could not play notification sound:', error);
    }
  };

  const getNotifications = (): Notification[] => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    // Ensure arrays are valid
    const safeBreedings = Array.isArray(breedings) ? breedings : [];
    const safeLitters = Array.isArray(litters) ? litters : [];
    
    // Birth notifications
    const birthNotifications = safeBreedings
      .filter(b => b.status === 'pending' && b.expected_birth_date)
      .map(breeding => {
        const expectedDate = new Date(breeding.expected_birth_date!);
        expectedDate.setHours(0, 0, 0, 0);
        
        const diffTime = expectedDate.getTime() - today.getTime();
        const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let urgency: 'critical' | 'warning' | 'info' = 'info';
        if (daysUntil <= 0) {
          urgency = 'critical';
        } else if (daysUntil <= 3) {
          urgency = 'critical';
        } else if (daysUntil <= 7) {
          urgency = 'warning';
        }
        
        const notificationId = `birth-${breeding.id}-${breeding.expected_birth_date}`;
        
        return {
          id: notificationId,
          type: 'birth' as const,
          breedingId: breeding.id,
          femaleName: breeding.female_name || 'Coneja',
          daysUntil,
          expectedDate: breeding.expected_birth_date!,
          urgency,
        };
      })
      .filter(n => n.daysUntil <= 7 && !dismissedIds.has(n.id));

    // Weaning notifications
    const weaningNotifications = safeLitters
      .filter(l => l.weaning_date && l.alive_kits > 0)
      .map(litter => {
        const weaningDate = new Date(litter.weaning_date!);
        weaningDate.setHours(0, 0, 0, 0);
        
        const diffTime = weaningDate.getTime() - today.getTime();
        const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let urgency: 'critical' | 'warning' | 'info' = 'info';
        if (daysUntil <= 0) {
          urgency = 'critical';
        } else if (daysUntil <= 3) {
          urgency = 'critical';
        } else if (daysUntil <= 7) {
          urgency = 'warning';
        }
        
        const notificationId = `weaning-${litter.id}-${litter.weaning_date}`;
        
        return {
          id: notificationId,
          type: 'weaning' as const,
          litterId: litter.id,
          femaleName: litter.female_name || 'Camada',
          daysUntil,
          expectedDate: litter.weaning_date!,
          urgency,
        };
      })
      .filter(n => n.daysUntil <= 7 && !dismissedIds.has(n.id));

    // Combine and sort all notifications
    return [...birthNotifications, ...weaningNotifications]
      .sort((a, b) => a.daysUntil - b.daysUntil);
  };

  const notifications = getNotifications();

  const handleDismiss = (notificationId: string) => {
    setDismissedIds(prev => new Set([...prev, notificationId]));
  };

  const getUrgencyStyles = (urgency: 'critical' | 'warning' | 'info') => {
    switch (urgency) {
      case 'critical':
        return 'bg-red-50 dark:bg-red-900/20 border-red-200 dark:border-red-800';
      case 'warning':
        return 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800';
      default:
        return 'bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800';
    }
  };

  const getUrgencyTextColor = (urgency: 'critical' | 'warning' | 'info') => {
    switch (urgency) {
      case 'critical':
        return 'text-red-700 dark:text-red-300';
      case 'warning':
        return 'text-yellow-700 dark:text-yellow-300';
      default:
        return 'text-blue-700 dark:text-blue-300';
    }
  };

  const getDaysText = (days: number) => {
    if (days <= 0) return '¡HOY o pasado!';
    if (days === 1) return 'mañana';
    return `en ${days} días`;
  };

  const getNotificationTitle = (notification: Notification) => {
    if (notification.type === 'birth') {
      return `Parto de ${notification.femaleName}`;
    } else {
      return `Destete - ${notification.femaleName}`;
    }
  };

  const getNotificationIcon = (notification: Notification) => {
    if (notification.type === 'birth') {
      return notification.urgency === 'critical' ? 'warning' :
             notification.urgency === 'warning' ? 'schedule' : 'info';
    } else {
      return 'cake'; // Icon for weaning/celebration
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <div 
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="fixed top-16 right-4 sm:right-6 lg:right-8 z-50 w-[calc(100%-2rem)] sm:w-96 max-h-[calc(100vh-5rem)] overflow-hidden">
        <div className="bg-white dark:bg-gray-900 rounded-squircle shadow-premium border border-gray-200 dark:border-gray-800">
          <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <span className="material-icons-round text-primary">notifications</span>
              <h3 className="font-bold text-gray-900 dark:text-white">
                Notificaciones
              </h3>
              {notifications.length > 0 && (
                <span className="bg-red-500 text-white text-xs font-bold px-2 py-0.5 rounded-full">
                  {notifications.length}
                </span>
              )}
            </div>
            <button
              onClick={onClose}
              className="p-1 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
            >
              <span className="material-icons-round text-gray-500">close</span>
            </button>
          </div>
          
          <div className="max-h-[calc(100vh-12rem)] overflow-y-auto hide-scrollbar">
            {notifications.length > 0 ? (
              <div className="p-2 space-y-2">
                {notifications.map(notification => (
                  <div
                    key={notification.id}
                    className={`${getUrgencyStyles(notification.urgency)} rounded-2xl p-4 border-2`}
                  >
                    <div className="flex items-start justify-between space-x-3">
                      <div className="flex items-start space-x-3 flex-1">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                          notification.urgency === 'critical' ? 'bg-red-100 dark:bg-red-900/40' :
                          notification.urgency === 'warning' ? 'bg-yellow-100 dark:bg-yellow-900/40' :
                          'bg-blue-100 dark:bg-blue-900/40'
                        }`}>
                          <span className={`material-icons-round ${getUrgencyTextColor(notification.urgency)}`}>
                            {getNotificationIcon(notification)}
                          </span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className={`font-bold ${getUrgencyTextColor(notification.urgency)}`}>
                            {getNotificationTitle(notification)}
                          </p>
                          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
                            {getDaysText(notification.daysUntil)}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-500 mt-0.5">
                            {new Date(notification.expectedDate).toLocaleDateString('es-ES', { 
                              weekday: 'long', 
                              day: 'numeric', 
                              month: 'long' 
                            })}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={() => handleDismiss(notification.id)}
                        className="p-1 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors flex-shrink-0"
                        aria-label="Descartar notificación"
                      >
                        <span className="material-icons-round text-gray-500 text-lg">close</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-12 text-center">
                <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                  <span className="material-icons-round text-gray-400 text-4xl">notifications_off</span>
                </div>
                <p className="text-gray-500 dark:text-gray-400">
                  No hay notificaciones
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

export function getNotificationCount(breedings: Breeding[], litters: Litter[]): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const saved = localStorage.getItem(DISMISSED_NOTIFICATIONS_KEY);
  const dismissedIds = saved ? new Set(JSON.parse(saved)) : new Set();
  
  // Ensure arrays are valid
  const safeBreedings = Array.isArray(breedings) ? breedings : [];
  const safeLitters = Array.isArray(litters) ? litters : [];
  
  const birthCount = safeBreedings
    .filter(b => b.status === 'pending' && b.expected_birth_date)
    .filter(breeding => {
      const expectedDate = new Date(breeding.expected_birth_date!);
      expectedDate.setHours(0, 0, 0, 0);
      
      const diffTime = expectedDate.getTime() - today.getTime();
      const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      const notificationId = `birth-${breeding.id}-${breeding.expected_birth_date}`;
      
      return daysUntil <= 7 && !dismissedIds.has(notificationId);
    })
    .length;

  const weaningCount = safeLitters
    .filter(l => l.weaning_date && l.alive_kits > 0)
    .filter(litter => {
      const weaningDate = new Date(litter.weaning_date!);
      weaningDate.setHours(0, 0, 0, 0);
      
      const diffTime = weaningDate.getTime() - today.getTime();
      const daysUntil = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      
      const notificationId = `weaning-${litter.id}-${litter.weaning_date}`;
      
      return daysUntil <= 7 && !dismissedIds.has(notificationId);
    })
    .length;

  return birthCount + weaningCount;
}
