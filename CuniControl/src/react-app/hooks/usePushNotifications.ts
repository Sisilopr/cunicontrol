import { useState, useEffect } from 'react';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState(false);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');

  useEffect(() => {
    if ('serviceWorker' in navigator && 'PushManager' in window) {
      setIsSupported(true);
      setPermission(Notification.permission);
      checkSubscription();
    }
  }, []);

  const checkSubscription = async () => {
    try {
      const registration = await navigator.serviceWorker.ready;
      const sub = await registration.pushManager.getSubscription();
      setSubscription(sub);
    } catch (error) {
      console.error('Error checking subscription:', error);
    }
  };

  const requestPermission = async () => {
    if (!isSupported) {
      alert('Las notificaciones push no están disponibles en este dispositivo');
      return false;
    }

    try {
      console.log('[PUSH] Requesting notification permission...');
      const permission = await Notification.requestPermission();
      console.log('[PUSH] Permission result:', permission);
      setPermission(permission);

      if (permission === 'granted') {
        console.log('[PUSH] Permission granted, subscribing to push...');
        try {
          await subscribeToPush();
          console.log('[PUSH] Successfully subscribed to push notifications');
          return true;
        } catch (subscribeError) {
          console.error('[PUSH] Error subscribing to push:', subscribeError);
          throw subscribeError;
        }
      } else {
        console.log('[PUSH] Permission not granted:', permission);
        return false;
      }
    } catch (error) {
      console.error('[PUSH] Error in requestPermission:', error);
      return false;
    }
  };

  const subscribeToPush = async () => {
    try {
      console.log('[PUSH] Waiting for service worker to be ready...');
      const registration = await navigator.serviceWorker.ready;
      console.log('[PUSH] Service worker ready:', registration);
      
      const applicationServerKey = urlBase64ToUint8Array(
        'BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQklXua4wV3g'
      );
      console.log('[PUSH] Application server key generated');

      console.log('[PUSH] Subscribing to push manager...');
      const sub = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: applicationServerKey
      });
      console.log('[PUSH] Push manager subscription successful:', sub.endpoint);

      setSubscription(sub);

      // Send subscription to server
      console.log('[PUSH] Sending subscription to server...');
      const response = await fetch('/api/push-subscriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sub)
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error('[PUSH] Server error:', response.status, errorText);
        throw new Error(`Server error: ${response.status} ${errorText}`);
      }

      console.log('[PUSH] Subscription saved to server successfully');
      return sub;
    } catch (error) {
      console.error('[PUSH] Error subscribing to push:', error);
      throw error;
    }
  };

  const unsubscribe = async () => {
    if (!subscription) return;

    try {
      await subscription.unsubscribe();
      
      // Remove subscription from server
      await fetch('/api/push-subscriptions', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: subscription.endpoint })
      });

      setSubscription(null);
    } catch (error) {
      console.error('Error unsubscribing:', error);
    }
  };

  return {
    isSupported,
    subscription,
    permission,
    requestPermission,
    unsubscribe,
  };
}
