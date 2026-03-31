import { useState } from 'react';
import { Rabbit } from '@/react-app/hooks/useRabbits';

interface SellModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSell: (soldTo: string, soldDate: string, salePrice: number | null) => Promise<void>;
  rabbit: Rabbit | null;
}

export default function SellModal({ isOpen, onClose, onSell, rabbit }: SellModalProps) {
  const [soldTo, setSoldTo] = useState('');
  const [soldDate, setSoldDate] = useState(new Date().toISOString().split('T')[0]);
  const [salePrice, setSalePrice] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !rabbit) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!soldTo.trim()) {
      alert('Por favor ingresa el nombre del comprador o rancho');
      return;
    }

    setLoading(true);
    try {
      const price = salePrice.trim() ? parseFloat(salePrice) : null;
      await onSell(soldTo, soldDate, price);
      setSoldTo('');
      setSoldDate(new Date().toISOString().split('T')[0]);
      setSalePrice('');
      onClose();
    } catch (error) {
      console.error('Error selling rabbit:', error);
      alert('Error al registrar la venta');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    if (!loading) {
      setSoldTo('');
      setSoldDate(new Date().toISOString().split('T')[0]);
      setSalePrice('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-gray-900 rounded-squircle shadow-premium max-w-md w-full p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/30 flex items-center justify-center">
              <span className="material-icons-round text-green-600 text-xl">sell</span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
              Vender Conejo
            </h2>
          </div>
          <button
            onClick={handleClose}
            disabled={loading}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
          >
            <span className="material-icons-round text-gray-400">close</span>
          </button>
        </div>

        <div className="mb-6 p-4 bg-gradient-to-br from-primary/5 to-primary/10 rounded-xl border border-primary/20">
          <div className="flex items-center space-x-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              rabbit.sex === 'male'
                ? 'bg-blue-100 dark:bg-blue-900/30'
                : 'bg-pink-100 dark:bg-pink-900/30'
            }`}>
              <span className={`material-icons-round ${
                rabbit.sex === 'male' ? 'text-blue-600' : 'text-pink-600'
              }`}>
                {rabbit.sex === 'male' ? 'male' : 'female'}
              </span>
            </div>
            <div>
              <p className="font-bold text-gray-900 dark:text-white">{rabbit.name}</p>
              <p className="text-sm text-gray-500 dark:text-gray-400">#{rabbit.ear_tag}</p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Comprador / Rancho *
            </label>
            <input
              type="text"
              value={soldTo}
              onChange={(e) => setSoldTo(e.target.value)}
              placeholder="Ej: Rancho Los Pinos, Juan Pérez..."
              className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Fecha de Venta *
            </label>
            <input
              type="date"
              value={soldDate}
              onChange={(e) => setSoldDate(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
              disabled={loading}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Precio de Venta (opcional)
            </label>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400">$</span>
              <input
                type="number"
                step="0.01"
                min="0"
                value={salePrice}
                onChange={(e) => setSalePrice(e.target.value)}
                placeholder="0.00"
                className="w-full pl-8 pr-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                disabled={loading}
              />
            </div>
          </div>

          <div className="flex space-x-3 pt-4">
            <button
              type="button"
              onClick={handleClose}
              disabled={loading}
              className="flex-1 px-4 py-3 rounded-xl font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-3 rounded-xl font-semibold bg-gradient-to-r from-green-500 to-green-600 text-white hover:from-green-600 hover:to-green-700 transition-all shadow-soft disabled:opacity-50 flex items-center justify-center space-x-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Procesando...</span>
                </>
              ) : (
                <>
                  <span className="material-icons-round text-sm">sell</span>
                  <span>Confirmar Venta</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
