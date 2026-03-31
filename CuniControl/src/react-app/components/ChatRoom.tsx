import { useState, useEffect, useRef } from 'react';
import ChatMessage from './ChatMessage';
import { useCommunityChat } from '@/react-app/hooks/useCommunityChat';

interface ChatRoomProps {
  roomId: number;
  roomName: string;
  roomType: 'sales' | 'general';
}

export default function ChatRoom({ roomId, roomName, roomType }: ChatRoomProps) {
  const { messages, currentUserId, isAdmin, sendMessage, deleteMessage } = useCommunityChat(roomId);
  const [newMessage, setNewMessage] = useState('');
  const [price, setPrice] = useState('');
  const [showPriceInput, setShowPriceInput] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (autoScroll && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, autoScroll]);

  // Detect if user is scrolling up
  const handleScroll = () => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const isAtBottom = scrollHeight - scrollTop - clientHeight < 100;
    setAutoScroll(isAtBottom);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      let photoUrl = null;

      // Upload photo if selected
      if (photoFile) {
        const reader = new FileReader();
        const base64Promise = new Promise<string>((resolve, reject) => {
          reader.onloadend = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(photoFile);
        });

        const base64Data = await base64Promise;
        
        const uploadResponse = await fetch('/api/chat/upload-photo', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            photo: base64Data,
            filename: photoFile.name,
            mimeType: photoFile.type,
          }),
        });

        if (!uploadResponse.ok) {
          throw new Error('Error al subir la foto');
        }

        const uploadData = await uploadResponse.json();
        photoUrl = uploadData.photo_url;
      }

      await sendMessage({
        content: newMessage.trim(),
        price: showPriceInput && price ? parseFloat(price) : null,
        photo_url: photoUrl,
      });
      setNewMessage('');
      setPrice('');
      setPhotoFile(null);
      setPhotoPreview(null);
      setShowPriceInput(false);
      setAutoScroll(true);
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error al enviar el mensaje');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (messageId: number) => {
    try {
      await deleteMessage(messageId);
    } catch (error) {
      console.error('Error deleting message:', error);
      alert('Error al eliminar el mensaje');
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setPhotoFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotoPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const removePhoto = () => {
    setPhotoFile(null);
    setPhotoPreview(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Chat Header */}
      <div className="flex-shrink-0 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-800 px-4 py-4">
        <div className="flex items-center space-x-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
            roomType === 'sales' 
              ? 'bg-gradient-to-br from-green-400 to-green-600' 
              : 'bg-gradient-to-br from-blue-400 to-blue-600'
          }`}>
            <span className="material-icons-round text-white">
              {roomType === 'sales' ? 'storefront' : 'chat'}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">{roomName}</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              {messages.length} mensaje{messages.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div 
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-2"
        style={{ scrollBehavior: 'smooth' }}
      >
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-12">
            <span className="material-icons-round text-6xl text-gray-300 dark:text-gray-700 mb-4">
              {roomType === 'sales' ? 'storefront' : 'chat_bubble_outline'}
            </span>
            <p className="text-gray-500 dark:text-gray-400 text-sm">
              {roomType === 'sales' 
                ? '¡Sé el primero en publicar un conejo en venta!' 
                : '¡Inicia la conversación!'}
            </p>
          </div>
        ) : (
          <>
            {messages.map((message) => (
              <ChatMessage
                key={message.id}
                message={message}
                currentUserId={currentUserId}
                isAdmin={isAdmin}
                onDelete={handleDelete}
              />
            ))}
            <div ref={messagesEndRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="flex-shrink-0 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 px-4 py-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          {/* Photo Preview */}
          {photoPreview && (
            <div className="relative inline-block">
              <img
                src={photoPreview}
                alt="Preview"
                className="w-24 h-24 rounded-xl object-cover border-2 border-gray-200 dark:border-gray-700"
              />
              <button
                type="button"
                onClick={removePhoto}
                className="absolute -top-2 -right-2 p-1 rounded-full bg-red-500 text-white hover:bg-red-600 shadow-lg"
              >
                <span className="material-icons-round text-sm">close</span>
              </button>
            </div>
          )}

          {/* Price Input (Sales room only) */}
          {roomType === 'sales' && showPriceInput && (
            <div className="flex items-center space-x-2">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">$</span>
                <input
                  type="number"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="Precio"
                  className="w-full pl-8 pr-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowPriceInput(false);
                  setPrice('');
                }}
                className="p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
              >
                <span className="material-icons-round">close</span>
              </button>
            </div>
          )}

          {/* Message Input */}
          <div className="flex items-end space-x-2">
            <div className="flex-1">
              <textarea
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                placeholder="Escribe un mensaje..."
                rows={2}
                className="w-full px-4 py-3 rounded-2xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSubmit(e);
                  }
                }}
              />
            </div>

            {/* Price Button (Sales room only) */}
            {roomType === 'sales' && !showPriceInput && (
              <button
                type="button"
                onClick={() => setShowPriceInput(true)}
                className="p-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors"
                title="Agregar precio"
              >
                <span className="material-icons-round">attach_money</span>
              </button>
            )}

            {/* Photo Button (Sales room only) */}
            {roomType === 'sales' && (
              <label className="p-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
                <span className="material-icons-round">photo_camera</span>
              </label>
            )}

            {/* Send Button */}
            <button
              type="submit"
              disabled={!newMessage.trim() || isSubmitting}
              className="p-3 rounded-xl bg-primary text-white hover:bg-primary-dark disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-lg"
            >
              <span className="material-icons-round">send</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
