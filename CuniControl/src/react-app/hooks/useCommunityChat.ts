import { useState, useEffect, useCallback } from 'react';

interface ChatMessage {
  id: number;
  room_id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  content: string;
  photo_url: string | null;
  price: number | null;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

interface ChatRoom {
  id: number;
  name: string;
  room_type: 'sales' | 'general';
  description: string;
  message_count: number;
  last_message_at: string | null;
}

export function useCommunityChat(roomId: number | null) {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const fetchRooms = useCallback(async () => {
    try {
      const response = await fetch('/api/chat/rooms', {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setRooms(data.rooms || []);
        setCurrentUserId(data.current_user_id || null);
        setIsAdmin(data.is_admin || false);
      }
    } catch (error) {
      console.error('Error fetching chat rooms:', error);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    if (!roomId) {
      setMessages([]);
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`/api/chat/rooms/${roomId}/messages`, {
        credentials: 'include',
      });
      if (response.ok) {
        const data = await response.json();
        setMessages(data.messages || []);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  useEffect(() => {
    fetchRooms();
  }, [fetchRooms]);

  useEffect(() => {
    fetchMessages();
    
    if (!roomId) return;

    // Poll for new messages every 2 seconds
    const interval = setInterval(() => {
      fetchMessages();
    }, 2000);
    
    // Refresh when page becomes visible again
    const handleVisibilityChange = () => {
      if (!document.hidden) {
        fetchMessages();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchMessages, roomId]);

  const sendMessage = async (message: {
    content: string;
    photo_url?: string | null;
    price?: number | null;
  }) => {
    if (!roomId) throw new Error('No room selected');

    const response = await fetch(`/api/chat/rooms/${roomId}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(message),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Error al enviar el mensaje');
    }

    await fetchMessages();
    await fetchRooms();
  };

  const deleteMessage = async (messageId: number) => {
    if (!roomId) throw new Error('No room selected');

    const response = await fetch(`/api/chat/rooms/${roomId}/messages/${messageId}`, {
      method: 'DELETE',
      credentials: 'include',
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'Error al eliminar el mensaje');
    }

    await fetchMessages();
  };

  return {
    rooms,
    messages,
    loading,
    currentUserId,
    isAdmin,
    sendMessage,
    deleteMessage,
    refetch: fetchMessages,
    refetchRooms: fetchRooms,
  };
}
