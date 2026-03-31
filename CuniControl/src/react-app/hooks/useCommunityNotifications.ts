import { useState, useEffect } from 'react';

export interface Notification {
  id: number;
  user_id: number;
  post_id: number;
  comment_id: number;
  commenter_id: number;
  is_read: boolean;
  created_at: string;
  post_title: string;
  comment_content: string;
  commenter_name: string;
  commenter_ranch: string;
}

export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [lastNotificationId, setLastNotificationId] = useState<number | null>(null);

  const fetchNotifications = async () => {
    try {
      const response = await fetch('/api/notifications');
      if (response.ok) {
        const data = await response.json();
        setNotifications(data);
        
        // Check for new notifications and trigger browser notification
        if (data.length > 0 && lastNotificationId !== null) {
          const latestNotification = data[0];
          if (latestNotification.id > lastNotificationId && !latestNotification.is_read) {
            showBrowserNotification(latestNotification);
          }
        }
        
        // Update last notification ID
        if (data.length > 0) {
          setLastNotificationId(data[0].id);
        }
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    }
  };

  const showBrowserNotification = (notification: Notification) => {
    if (Notification.permission === 'granted') {
      const userName = notification.commenter_ranch || notification.commenter_name;
      const title = 'Nuevo comentario';
      const body = `${userName} comentó en "${notification.post_title}"`;
      
      try {
        const browserNotif = new Notification(title, {
          body,
          icon: '/pwa-icon-192.png',
          badge: '/pwa-icon-192.png',
          tag: `comment-${notification.id}`,
          requireInteraction: false,
          silent: false
        });

        // Play notification sound
        playNotificationSound();

        browserNotif.onclick = () => {
          window.focus();
          window.location.href = '/home?tab=community';
          browserNotif.close();
        };
      } catch (error) {
        console.error('Error showing browser notification:', error);
      }
    }
  };

  const playNotificationSound = () => {
    try {
      const audio = new Audio('/notification.mp3');
      audio.volume = 0.5;
      audio.play().catch(e => console.log('Could not play sound:', e));
    } catch (error) {
      console.log('Notification sound not available:', error);
    }
  };

  const fetchUnreadCount = async () => {
    try {
      const response = await fetch('/api/notifications/unread-count');
      if (response.ok) {
        const data = await response.json();
        setUnreadCount(data.count);
      }
    } catch (error) {
      console.error('Error fetching unread count:', error);
    }
  };

  const markAsRead = async (notificationId: number) => {
    try {
      const response = await fetch(`/api/notifications/${notificationId}/read`, {
        method: 'PUT',
      });
      if (response.ok) {
        setNotifications(prev => 
          prev.map(n => n.id === notificationId ? { ...n, is_read: true } : n)
        );
        setUnreadCount(prev => Math.max(0, prev - 1));
      }
    } catch (error) {
      console.error('Error marking notification as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const response = await fetch('/api/notifications/read-all', {
        method: 'PUT',
      });
      if (response.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
        setUnreadCount(0);
      }
    } catch (error) {
      console.error('Error marking all as read:', error);
    }
  };

  const refresh = async () => {
    setLoading(true);
    await Promise.all([fetchNotifications(), fetchUnreadCount()]);
    setLoading(false);
  };

  useEffect(() => {
    refresh();
    
    // Poll for new notifications every 5 seconds for faster updates
    const interval = setInterval(() => {
      fetchUnreadCount();
    }, 5000);
    
    // Refresh when page becomes visible again
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        refresh();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return {
    notifications,
    unreadCount,
    loading,
    markAsRead,
    markAllAsRead,
    refresh,
  };
}
