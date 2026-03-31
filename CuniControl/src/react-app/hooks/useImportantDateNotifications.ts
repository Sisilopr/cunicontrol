import { useEffect } from 'react';

export function useImportantDateNotifications() {

  const checkImportantDates = async () => {
    try {
      const response = await fetch('/api/notifications/check-important-dates', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        console.log('[NOTIFICATIONS] Important dates check:', data);
      }
    } catch (error) {
      console.error('[NOTIFICATIONS] Error checking important dates:', error);
    }
  };

  useEffect(() => {
    // Check immediately on mount
    console.log('[NOTIFICATIONS] Checking important dates on mount');
    checkImportantDates();

    // Check every 30 minutes for upcoming births and weanings
    const interval = setInterval(() => {
      console.log('[NOTIFICATIONS] Periodic check for important dates');
      checkImportantDates();
    }, 1000 * 60 * 30); // Check every 30 minutes

    return () => clearInterval(interval);
  }, []);

  return { checkImportantDates };
}
