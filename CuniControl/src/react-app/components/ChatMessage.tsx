interface ChatMessageProps {
  message: {
    id: number;
    user_id: number;
    user_name: string;
    user_email: string;
    content: string;
    photo_url: string | null;
    price: number | null;
    is_deleted: boolean;
    created_at: string;
  };
  currentUserId: number | null;
  isAdmin: boolean;
  onDelete: (messageId: number) => void;
}

export default function ChatMessage({ message, currentUserId, isAdmin, onDelete }: ChatMessageProps) {
  const isOwnMessage = message.user_id === currentUserId;

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString('es-ES', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (message.is_deleted) {
    return (
      <div className="flex items-center justify-center py-2">
        <span className="text-xs text-gray-400 italic">Mensaje eliminado</span>
      </div>
    );
  }

  return (
    <div className={`flex ${isOwnMessage ? 'justify-end' : 'justify-start'} mb-4 group`}>
      <div className={`flex items-start space-x-2 max-w-[80%] ${isOwnMessage ? 'flex-row-reverse space-x-reverse' : ''}`}>
        {/* Avatar */}
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0 ${
          isOwnMessage 
            ? 'bg-gradient-to-br from-primary-light to-primary' 
            : 'bg-gradient-to-br from-gray-400 to-gray-500 dark:from-gray-600 dark:to-gray-700'
        }`}>
          {message.user_name?.charAt(0)?.toUpperCase() || 'U'}
        </div>

        {/* Message Content */}
        <div className="flex-1">
          <div className={`flex items-baseline space-x-2 mb-1 ${isOwnMessage ? 'justify-end' : 'justify-start'}`}>
            {!isOwnMessage && (
              <span className="text-xs font-semibold text-gray-900 dark:text-white">
                {message.user_name || 'Usuario'}
              </span>
            )}
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatTime(message.created_at)}
            </span>
          </div>

          <div className={`relative rounded-2xl px-4 py-2 ${
            isOwnMessage
              ? 'bg-primary text-white rounded-tr-sm'
              : 'bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white rounded-tl-sm'
          }`}>
            <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>

            {/* Photo */}
            {message.photo_url && (
              <div className="mt-2 rounded-xl overflow-hidden">
                <img
                  src={message.photo_url}
                  alt="Imagen adjunta"
                  className="max-w-full max-h-64 object-cover"
                />
              </div>
            )}

            {/* Price Tag */}
            {message.price && (
              <div className="mt-2 inline-flex items-center space-x-1 px-3 py-1 rounded-lg bg-white/20 backdrop-blur-sm">
                <span className="material-icons-round text-sm">attach_money</span>
                <span className="text-sm font-bold">${message.price.toFixed(2)}</span>
              </div>
            )}

            {/* Delete Button */}
            {(isOwnMessage || isAdmin) && (
              <button
                onClick={() => {
                  if (confirm('¿Eliminar este mensaje?')) {
                    onDelete(message.id);
                  }
                }}
                className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-red-500 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg hover:bg-red-600"
                title="Eliminar mensaje"
              >
                <span className="material-icons-round text-xs">close</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
