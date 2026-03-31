import { useState } from 'react';
import TopNav from '@/react-app/components/TopNav';
import BottomNav from '@/react-app/components/BottomNav';
import StatCard from '@/react-app/components/StatCard';
import RabbitCard from '@/react-app/components/RabbitCard';
import RabbitModal from '@/react-app/components/RabbitModal';
import RabbitDetailsModal from '@/react-app/components/RabbitDetailsModal';
import BreedingModal from '@/react-app/components/BreedingModal';
import LitterModal from '@/react-app/components/LitterModal';
import ConfirmModal from '@/react-app/components/ConfirmModal';
import SellModal from '@/react-app/components/SellModal';
import { useRabbits, Rabbit } from '@/react-app/hooks/useRabbits';
import { useBreedings } from '@/react-app/hooks/useBreedings';
import { useLitters } from '@/react-app/hooks/useLitters';
import { useImportantDateNotifications } from '@/react-app/hooks/useImportantDateNotifications';
import { useCommunityChat } from '@/react-app/hooks/useCommunityChat';
import ChatRoom from '@/react-app/components/ChatRoom';
import { exportBreedingPDF, exportRabbitPDF } from '@/react-app/utils/pdfExport';

export default function Home() {
  const [activeTab, setActiveTab] = useState('rabbits');
  const [searchQuery, setSearchQuery] = useState('');
  const [breedFilter, setBreedFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('age-desc');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isBreedingModalOpen, setIsBreedingModalOpen] = useState(false);
  const [isLitterModalOpen, setIsLitterModalOpen] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [editingRabbit, setEditingRabbit] = useState<Rabbit | undefined>();
  const [deletingRabbit, setDeletingRabbit] = useState<Rabbit | null>(null);
  const [selectedBreedingId, setSelectedBreedingId] = useState<number | null>(null);
  const [editingBreeding, setEditingBreeding] = useState<any>(undefined);
  const [deletingBreeding, setDeletingBreeding] = useState<any>(null);
  const [editingLitter, setEditingLitter] = useState<any>(undefined);
  const [deletingLitter, setDeletingLitter] = useState<any>(null);
  const [deleteType, setDeleteType] = useState<'rabbit' | 'breeding' | 'litter'>('rabbit');
  const [selectedRabbit, setSelectedRabbit] = useState<Rabbit | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isSellModalOpen, setIsSellModalOpen] = useState(false);
  const [sellingRabbit, setSellingRabbit] = useState<Rabbit | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<number>(1);

  const { rabbits, loading, addRabbit, updateRabbit, deleteRabbit, refetch: refetchRabbits } = useRabbits();
  const { breedings, addBreeding, updateBreeding, deleteBreeding, refetch: refetchBreedings } = useBreedings();
  const { litters, addLitter, updateLitter, deleteLitter, refetch: refetchLitters } = useLitters();
  const { rooms } = useCommunityChat(null);
  
  // Check for important dates and send push notifications
  useImportantDateNotifications();

  const safeRabbits = Array.isArray(rabbits) ? rabbits : [];
  const safeBreedings = Array.isArray(breedings) ? breedings : [];
  const safeLitters = Array.isArray(litters) ? litters : [];
  
  const activeRabbits = safeRabbits.filter(rabbit => !rabbit.sold_to && rabbit.status !== 'deceased');
  const soldRabbits = safeRabbits.filter(rabbit => rabbit.sold_to);
  const deceasedRabbits = safeRabbits.filter(rabbit => rabbit.status === 'deceased');
  
  // Get unique breeds for filter
  const availableBreeds = Array.from(new Set(activeRabbits.map(r => r.breed).filter(Boolean))).sort();
  
  // Determine if rabbit is a kit (less than 6 months old)
  const isKit = (birthDate: string) => {
    const birth = new Date(birthDate);
    const today = new Date();
    const monthsDiff = (today.getFullYear() - birth.getFullYear()) * 12 + today.getMonth() - birth.getMonth();
    return monthsDiff < 6;
  };
  
  const getAgeInDays = (birthDate: string) => {
    const birth = new Date(birthDate);
    const today = new Date();
    return Math.floor((today.getTime() - birth.getTime()) / (1000 * 60 * 60 * 24));
  };

  const filteredRabbits = activeRabbits.filter(rabbit => {
    // Search filter
    const matchesSearch = (rabbit.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rabbit.ear_tag || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (rabbit.breed || '').toLowerCase().includes(searchQuery.toLowerCase());
    
    // Breed filter
    const matchesBreed = breedFilter === 'all' || rabbit.breed === breedFilter;
    
    return matchesSearch && matchesBreed;
  }).sort((a, b) => {
    switch (sortBy) {
      case 'newest':
        return b.id - a.id; // Más recientes primero (ID mayor = más nuevo)
      case 'oldest':
        return a.id - b.id; // Más antiguos primero
      case 'age-desc':
        return getAgeInDays(b.birth_date) - getAgeInDays(a.birth_date); // Mayor edad primero
      case 'age-asc':
        return getAgeInDays(a.birth_date) - getAgeInDays(b.birth_date); // Menor edad primero
      case 'name-asc':
        return (a.name || '').localeCompare(b.name || ''); // Nombre A-Z
      case 'name-desc':
        return (b.name || '').localeCompare(a.name || ''); // Nombre Z-A
      default:
        return b.id - a.id;
    }
  });
  
  const filteredSoldRabbits = soldRabbits.filter(rabbit =>
    (rabbit.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (rabbit.ear_tag || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (rabbit.breed || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
    (rabbit.sold_to || '').toLowerCase().includes(searchQuery.toLowerCase())
  );

  const stats = {
    total: activeRabbits.length,
    males: activeRabbits.filter(r => r.sex === 'male').length,
    females: activeRabbits.filter(r => r.sex === 'female').length,
    kits: activeRabbits.filter(r => isKit(r.birth_date)).length,
  };

  const handleSaveRabbit = async (rabbit: Omit<Rabbit, 'id'> | Rabbit) => {
    try {
      let savedRabbit;
      if ('id' in rabbit) {
        savedRabbit = await updateRabbit(rabbit.id, rabbit);
      } else {
        savedRabbit = await addRabbit(rabbit);
      }
      setEditingRabbit(undefined);
      return savedRabbit;
    } catch (error) {
      if (error instanceof Error) {
        alert(error.message);
      }
      throw error;
    }
  };

  const handleEditRabbit = (rabbit: Rabbit) => {
    setEditingRabbit(rabbit);
    setIsModalOpen(true);
  };

  const handleViewDetails = (rabbit: Rabbit) => {
    setSelectedRabbit(rabbit);
    setIsDetailsModalOpen(true);
  };

  const handleDeleteClick = (rabbit: Rabbit) => {
    setDeletingRabbit(rabbit);
    setDeleteType('rabbit');
    setIsDeleteModalOpen(true);
  };

  const handleDeleteBreedingClick = (breeding: any) => {
    setDeletingBreeding(breeding);
    setDeleteType('breeding');
    setIsDeleteModalOpen(true);
  };

  const handleDeleteLitterClick = (litter: any) => {
    setDeletingLitter(litter);
    setDeleteType('litter');
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (deleteType === 'rabbit' && deletingRabbit) {
      await deleteRabbit(deletingRabbit.id);
      setDeletingRabbit(null);
    } else if (deleteType === 'breeding' && deletingBreeding) {
      await deleteBreeding(deletingBreeding.id);
      setDeletingBreeding(null);
      await refetchBreedings();
    } else if (deleteType === 'litter' && deletingLitter) {
      await deleteLitter(deletingLitter.id);
      setDeletingLitter(null);
      await refetchLitters();
      await refetchRabbits();
    }
  };

  const handleSaveBreeding = async (breeding: any) => {
    if ('id' in breeding) {
      await updateBreeding(breeding.id, breeding);
    } else {
      await addBreeding(breeding);
    }
    await refetchBreedings();
    setEditingBreeding(undefined);
  };

  const handleSaveLitter = async (litter: any) => {
    if ('id' in litter) {
      await updateLitter(litter.id, litter);
      await refetchLitters();
    } else {
      await addLitter(litter);
      await refetchLitters();
      await refetchRabbits();
    }
    await refetchBreedings();
    setSelectedBreedingId(null);
    setEditingLitter(undefined);
  };

  const handleOpenLitterModal = (breedingId?: number) => {
    setSelectedBreedingId(breedingId || null);
    setIsLitterModalOpen(true);
  };

  const handleSellClick = (rabbit: Rabbit) => {
    setSellingRabbit(rabbit);
    setIsSellModalOpen(true);
  };

  const handleSellRabbit = async (soldTo: string, soldDate: string, salePrice: number | null) => {
    if (!sellingRabbit) return;
    
    await updateRabbit(sellingRabbit.id, {
      sold_to: soldTo,
      sold_date: soldDate,
      sale_price: salePrice,
    });
    await refetchRabbits();
    setSellingRabbit(null);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'rabbits':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Mis Conejos 🐰
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Gestiona tu granja cunícola de manera profesional
              </p>
            </div>

            {/* Quick Stats Pills */}
            <div className="flex flex-wrap gap-2 items-center">
              <div className="group relative overflow-hidden flex items-center space-x-2 px-4 py-2 rounded-full bg-gradient-to-r from-primary-light/20 to-primary/20 border border-primary/30 hover:border-primary hover:shadow-lg transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-r from-primary-light/0 to-primary/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                <span className="material-icons-round text-primary text-lg relative z-10">pets</span>
                <div className="relative z-10">
                  <p className="text-xs font-medium text-gray-600 dark:text-gray-400 leading-none">Total</p>
                  <p className="text-lg font-bold text-gray-900 dark:text-white leading-none mt-0.5">{stats.total}</p>
                </div>
              </div>

              <div className="group relative overflow-hidden flex items-center space-x-2 px-4 py-2 rounded-full bg-gradient-to-r from-blue-100 to-blue-200 dark:from-blue-900/30 dark:to-blue-800/30 border border-blue-300 dark:border-blue-700 hover:border-blue-500 hover:shadow-lg transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-r from-blue-400/0 to-blue-500/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                <span className="material-icons-round text-blue-600 dark:text-blue-400 text-lg relative z-10">male</span>
                <div className="relative z-10">
                  <p className="text-xs font-medium text-blue-700 dark:text-blue-300 leading-none">Machos</p>
                  <p className="text-lg font-bold text-blue-900 dark:text-blue-100 leading-none mt-0.5">{stats.males}</p>
                </div>
              </div>

              <div className="group relative overflow-hidden flex items-center space-x-2 px-4 py-2 rounded-full bg-gradient-to-r from-pink-100 to-pink-200 dark:from-pink-900/30 dark:to-pink-800/30 border border-pink-300 dark:border-pink-700 hover:border-pink-500 hover:shadow-lg transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-r from-pink-400/0 to-pink-500/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                <span className="material-icons-round text-pink-600 dark:text-pink-400 text-lg relative z-10">female</span>
                <div className="relative z-10">
                  <p className="text-xs font-medium text-pink-700 dark:text-pink-300 leading-none">Hembras</p>
                  <p className="text-lg font-bold text-pink-900 dark:text-pink-100 leading-none mt-0.5">{stats.females}</p>
                </div>
              </div>

              <div className="group relative overflow-hidden flex items-center space-x-2 px-4 py-2 rounded-full bg-gradient-to-r from-amber-100 to-amber-200 dark:from-amber-900/30 dark:to-amber-800/30 border border-amber-300 dark:border-amber-700 hover:border-amber-500 hover:shadow-lg transition-all duration-300">
                <div className="absolute inset-0 bg-gradient-to-r from-amber-400/0 to-amber-500/20 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-700"></div>
                <span className="material-icons-round text-amber-600 dark:text-amber-400 text-lg relative z-10">child_care</span>
                <div className="relative z-10">
                  <p className="text-xs font-medium text-amber-700 dark:text-amber-300 leading-none">Gazapos</p>
                  <p className="text-lg font-bold text-amber-900 dark:text-amber-100 leading-none mt-0.5">{stats.kits}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1 relative">
                  <span className="material-icons-round absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                    search
                  </span>
                  <input
                    type="text"
                    placeholder="Buscar por nombre, etiqueta o raza..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <button 
                  onClick={() => {
                    setEditingRabbit(undefined);
                    setIsModalOpen(true);
                  }}
                  className="flex items-center justify-center space-x-2 px-6 py-3 rounded-2xl font-semibold bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all shadow-soft hover:shadow-premium"
                >
                  <span className="material-icons-round">add_circle</span>
                  <span>Nuevo Conejo</span>
                </button>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <span className="material-icons-round text-gray-400 text-sm">filter_list</span>
                  <span className="text-sm font-medium text-gray-600 dark:text-gray-400">Filtros:</span>
                </div>

                {/* Sort Filter */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <option value="newest">Más recientes</option>
                  <option value="oldest">Más antiguos</option>
                  <option value="age-desc">Mayor a menor</option>
                  <option value="age-asc">Menor a mayor</option>
                </select>

                {/* Breed Filter */}
                <select
                  value={breedFilter}
                  onChange={(e) => setBreedFilter(e.target.value)}
                  className="px-3 py-1.5 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-sm text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <option value="all">Todas las razas</option>
                  {availableBreeds.map(breed => (
                    <option key={breed} value={breed}>{breed}</option>
                  ))}
                </select>

                {/* Clear filters button */}
                {breedFilter !== 'all' && (
                  <button
                    onClick={() => {
                      setBreedFilter('all');
                    }}
                    className="px-3 py-1.5 rounded-xl text-sm font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex items-center space-x-1"
                  >
                    <span className="material-icons-round text-sm">close</span>
                    <span>Limpiar</span>
                  </button>
                )}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-20">
                <div className="animate-spin w-12 h-12 mx-auto mb-4 border-4 border-primary border-t-transparent rounded-full"></div>
                <p className="text-gray-500 dark:text-gray-400">Cargando conejos...</p>
              </div>
            ) : filteredRabbits.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredRabbits.map((rabbit) => (
                  <RabbitCard 
                    key={rabbit.id} 
                    rabbit={rabbit}
                    onClick={() => handleViewDetails(rabbit)}
                    onEdit={() => handleEditRabbit(rabbit)}
                    onDelete={() => handleDeleteClick(rabbit)}
                    onSell={() => handleSellClick(rabbit)}
                    onUpdate={updateRabbit}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <span className="material-icons-round text-6xl text-gray-300 dark:text-gray-700 mb-4">
                  {searchQuery ? 'search_off' : 'pets'}
                </span>
                <p className="text-gray-500 dark:text-gray-400">
                  {searchQuery 
                    ? 'No se encontraron conejos que coincidan con la búsqueda'
                    : 'No hay conejos registrados. Agrega tu primer conejo para comenzar.'}
                </p>
              </div>
            )}
          </div>
        );

      case 'breeding':
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  Cruces 💕
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Gestiona los cruces y reproducción
                </p>
              </div>
              <button 
                onClick={() => {
                  setEditingBreeding(undefined);
                  setIsBreedingModalOpen(true);
                }}
                className="flex items-center space-x-2 px-6 py-3 rounded-2xl font-semibold bg-gradient-to-r from-pink-500 to-pink-600 text-white hover:scale-105 transition-all shadow-soft"
              >
                <span className="material-icons-round">favorite</span>
                <span>Nuevo Cruce</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <StatCard title="Cruces Pendientes" value={safeBreedings.filter(b => b.status === 'pending').length.toString()} icon="favorite" />
              <StatCard title="Cruces Fallidos" value={safeBreedings.filter(b => b.status === 'failed').length.toString()} icon="close" />
              <StatCard title="Total Camadas" value={safeLitters.length.toString()} icon="child_care" />
            </div>

            {safeBreedings.filter(b => b.status !== 'completed').length > 0 ? (
              <div className="space-y-4">
                {safeBreedings.filter(b => b.status !== 'completed').map((breeding) => (
                  <div
                    key={breeding.id}
                    className="bg-white dark:bg-gray-900 rounded-squircle p-6 shadow-soft border border-gray-100 dark:border-gray-800"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-pink-100 to-pink-200 dark:from-pink-900/30 dark:to-pink-800/30 flex items-center justify-center">
                          <span className="material-icons-round text-pink-600 text-2xl">favorite</span>
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900 dark:text-white">
                            {breeding.male_name} × {breeding.female_name}
                          </h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            #{breeding.male_ear_tag} × #{breeding.female_ear_tag}
                          </p>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold ${
                        breeding.status === 'pending'
                          ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300'
                      }`}>
                        {breeding.status === 'pending' ? 'Pendiente' : 'Fallido'}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm mb-4">
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Fecha de Cruce</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {new Date(breeding.breeding_date).toLocaleDateString('es-ES')}
                        </p>
                      </div>
                      {breeding.expected_birth_date && (
                        <div>
                          <p className="text-gray-500 dark:text-gray-400">Parto Esperado</p>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {new Date(breeding.expected_birth_date).toLocaleDateString('es-ES')}
                          </p>
                        </div>
                      )}
                      {breeding.actual_birth_date && (
                        <div>
                          <p className="text-gray-500 dark:text-gray-400">Parto Real</p>
                          <p className="font-medium text-gray-900 dark:text-white">
                            {new Date(breeding.actual_birth_date).toLocaleDateString('es-ES')}
                          </p>
                        </div>
                      )}
                    </div>
                    
                    {/* Barra de progreso de gestación */}
                    {breeding.status === 'pending' && breeding.expected_birth_date && (() => {
                      const breedingDate = new Date(breeding.breeding_date);
                      const expectedDate = new Date(breeding.expected_birth_date);
                      const today = new Date();
                      
                      const totalDays = Math.ceil((expectedDate.getTime() - breedingDate.getTime()) / (1000 * 60 * 60 * 24));
                      const elapsedDays = Math.ceil((today.getTime() - breedingDate.getTime()) / (1000 * 60 * 60 * 24));
                      const remainingDays = Math.max(0, totalDays - elapsedDays);
                      const progress = Math.min(100, Math.max(0, (elapsedDays / totalDays) * 100));
                      
                      return (
                        <div className="mb-4 p-4 bg-gradient-to-r from-pink-50 to-purple-50 dark:from-pink-900/10 dark:to-purple-900/10 rounded-xl border border-pink-200 dark:border-pink-800/30">
                          <div className="flex items-center justify-between mb-2">
                            <div className="flex items-center space-x-2">
                              <span className="material-icons-round text-pink-600 text-lg">schedule</span>
                              <span className="text-sm font-semibold text-gray-900 dark:text-white">
                                Progreso de Gestación
                              </span>
                            </div>
                            <span className="text-sm font-bold text-pink-600 dark:text-pink-400">
                              {remainingDays > 0 ? `${remainingDays} días restantes` : '¡Parto inminente!'}
                            </span>
                          </div>
                          <div className="relative h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                            <div 
                              className="absolute inset-y-0 left-0 bg-gradient-to-r from-pink-500 to-purple-600 rounded-full transition-all duration-500 shadow-soft"
                              style={{ width: `${progress}%` }}
                            >
                              <div className="absolute inset-0 bg-white/20 animate-pulse"></div>
                            </div>
                          </div>
                          <div className="flex items-center justify-between mt-2 text-xs text-gray-600 dark:text-gray-400">
                            <span>Día {elapsedDays} de {totalDays}</span>
                            <span className="font-semibold">{Math.round(progress)}%</span>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="flex items-center space-x-2">
                      {breeding.status === 'pending' && (
                        <button
                          onClick={() => handleOpenLitterModal(breeding.id)}
                          className="flex-1 flex items-center justify-center space-x-2 px-4 py-2 rounded-xl font-medium bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all"
                        >
                          <span className="material-icons-round text-sm">child_care</span>
                          <span>Registrar Camada</span>
                        </button>
                      )}
                      <button
                        onClick={() => exportBreedingPDF(breeding)}
                        className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors group"
                        title="Exportar PDF"
                      >
                        <span className="material-icons-round text-gray-400 group-hover:text-red-500 text-lg">picture_as_pdf</span>
                      </button>
                      <button
                        onClick={() => {
                          setEditingBreeding(breeding);
                          setIsBreedingModalOpen(true);
                        }}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      >
                        <span className="material-icons-round text-gray-400 text-lg">edit</span>
                      </button>
                      <button
                        onClick={() => handleDeleteBreedingClick(breeding)}
                        className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors group"
                      >
                        <span className="material-icons-round text-gray-400 group-hover:text-red-500 text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20">
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-primary-light/20 to-primary/20 flex items-center justify-center">
                  <span className="material-icons-round text-primary text-5xl">favorite</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  Sin cruces registrados
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Los cruces registrados aparecerán aquí
                </p>
              </div>
            )}
          </div>
        );

      case 'litters':
        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  Camadas 🐇
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Registro de nacimientos y crías
                </p>
              </div>
              <button 
                onClick={() => {
                  setEditingLitter(undefined);
                  handleOpenLitterModal();
                }}
                className="flex items-center space-x-2 px-6 py-3 rounded-2xl font-semibold bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all shadow-soft"
              >
                <span className="material-icons-round">child_care</span>
                <span>Nueva Camada</span>
              </button>
            </div>

            {safeLitters.length > 0 ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {safeLitters.map((litter) => (
                  <div
                    key={litter.id}
                    className="group relative overflow-hidden bg-gradient-to-br from-white to-gray-50 dark:from-gray-900 dark:to-gray-800 rounded-3xl p-6 shadow-soft hover:shadow-premium border border-gray-200 dark:border-gray-700 transition-all duration-300 hover:scale-[1.02]"
                  >
                    {/* Decorative background elements */}
                    <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-primary-light/10 to-primary/20 rounded-full blur-3xl"></div>
                    <div className="absolute bottom-0 left-0 w-24 h-24 bg-gradient-to-tr from-pink-300/10 to-purple-300/10 rounded-full blur-2xl"></div>
                    
                    {/* Header with parents */}
                    <div className="relative z-10 mb-6">
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <div className="flex items-center space-x-2 mb-3">
                            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary-light to-primary flex items-center justify-center shadow-lg">
                              <span className="material-icons-round text-white text-xl">child_care</span>
                            </div>
                            <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                              {new Date(litter.birth_date).toLocaleDateString('es-ES', { 
                                day: 'numeric', 
                                month: 'long', 
                                year: 'numeric' 
                              })}
                            </p>
                          </div>
                          
                          {/* Parents labels */}
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-pink-600 shadow-soft">
                              <div className="w-5 h-5 rounded-lg bg-white/30 backdrop-blur-sm flex items-center justify-center">
                                <span className="material-icons-round text-white text-xs">female</span>
                              </div>
                              <span className="font-bold text-white text-sm">{litter.female_name}</span>
                            </div>
                            <span className="text-gray-400 font-bold">×</span>
                            <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-blue-500 to-blue-600 shadow-soft">
                              <div className="w-5 h-5 rounded-lg bg-white/30 backdrop-blur-sm flex items-center justify-center">
                                <span className="material-icons-round text-white text-xs">male</span>
                              </div>
                              <span className="font-bold text-white text-sm">{litter.male_name}</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="text-center px-4 py-2 rounded-2xl bg-gradient-to-r from-primary-light/20 to-primary/20 border border-primary/30 shadow-soft">
                          <p className="text-2xl font-bold text-primary leading-none">{litter.total_kits}</p>
                          <p className="text-xs font-medium text-gray-600 dark:text-gray-400">gazapos</p>
                        </div>
                      </div>
                    </div>

                    {/* Stats section */}
                    <div className="relative z-10 grid grid-cols-3 gap-3 mb-4">
                      <div className="text-center p-3 rounded-xl bg-white/50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-center mb-1">
                          <span className="material-icons-round text-green-500 text-lg">check_circle</span>
                        </div>
                        <p className="text-xl font-bold text-green-600 dark:text-green-400">{litter.alive_kits}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">Vivos</p>
                      </div>
                      
                      <div className="text-center p-3 rounded-xl bg-white/50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-center mb-1">
                          <span className="material-icons-round text-red-500 text-lg">cancel</span>
                        </div>
                        <p className="text-xl font-bold text-red-600 dark:text-red-400">{litter.dead_kits}</p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">Muertos</p>
                      </div>

                      <div className="text-center p-3 rounded-xl bg-white/50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700">
                        <div className="flex items-center justify-center mb-1">
                          <span className="material-icons-round text-amber-500 text-lg">monitoring</span>
                        </div>
                        <p className="text-xl font-bold text-amber-600 dark:text-amber-400">
                          {litter.alive_kits > 0 ? Math.round((litter.alive_kits / litter.total_kits) * 100) : 0}%
                        </p>
                        <p className="text-xs text-gray-600 dark:text-gray-400">Supervivencia</p>
                      </div>
                    </div>

                    {/* Weaning date if exists */}
                    {litter.weaning_date && (
                      <div className="relative z-10 mb-4 p-3 rounded-xl bg-gradient-to-r from-purple-50 to-indigo-50 dark:from-purple-900/20 dark:to-indigo-900/20 border border-purple-200 dark:border-purple-800/30">
                        <div className="flex items-center space-x-2">
                          <span className="material-icons-round text-purple-600 dark:text-purple-400 text-sm">event_available</span>
                          <div>
                            <p className="text-xs font-semibold text-purple-700 dark:text-purple-300">Fecha de Destete</p>
                            <p className="text-sm font-bold text-gray-900 dark:text-white">
                              {new Date(litter.weaning_date).toLocaleDateString('es-ES', { 
                                day: 'numeric', 
                                month: 'long' 
                              })}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Action buttons */}
                    <div className="relative z-10 flex items-center justify-end space-x-2 pt-4 border-t border-gray-200 dark:border-gray-700">
                      <button
                        onClick={() => {
                          setEditingLitter(litter);
                          setIsLitterModalOpen(true);
                        }}
                        className="flex items-center space-x-1 px-3 py-2 rounded-xl font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                      >
                        <span className="material-icons-round text-sm">edit</span>
                        <span className="text-xs">Editar</span>
                      </button>
                      <button
                        onClick={() => handleDeleteLitterClick(litter)}
                        className="flex items-center space-x-1 px-3 py-2 rounded-xl font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                      >
                        <span className="material-icons-round text-sm">delete</span>
                        <span className="text-xs">Eliminar</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-20">
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-primary-light/20 to-primary/20 flex items-center justify-center">
                  <span className="material-icons-round text-primary text-5xl">child_care</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                  Sin camadas registradas
                </h3>
                <p className="text-gray-600 dark:text-gray-400 mb-6">
                  Las camadas registradas aparecerán aquí
                </p>
              </div>
            )}
          </div>
        );

      case 'deceased':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Conejos Fallecidos 🕊️
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Registro de conejos fallecidos - Su información se mantiene para el árbol genealógico
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-3xl">
              <StatCard title="Total Fallecidos" value={deceasedRabbits.length.toString()} icon="broken_image" />
              <StatCard 
                title="Machos" 
                value={deceasedRabbits.filter(r => r.sex === 'male').length.toString()} 
                icon="male" 
              />
              <StatCard 
                title="Hembras" 
                value={deceasedRabbits.filter(r => r.sex === 'female').length.toString()} 
                icon="female" 
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <span className="material-icons-round absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Buscar por nombre, etiqueta o raza..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </div>

            {deceasedRabbits.filter(rabbit =>
              (rabbit.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              (rabbit.ear_tag || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
              (rabbit.breed || '').toLowerCase().includes(searchQuery.toLowerCase())
            ).length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {deceasedRabbits.filter(rabbit =>
                  (rabbit.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (rabbit.ear_tag || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                  (rabbit.breed || '').toLowerCase().includes(searchQuery.toLowerCase())
                ).map((rabbit) => (
                  <RabbitCard 
                    key={rabbit.id} 
                    rabbit={rabbit}
                    onClick={() => handleViewDetails(rabbit)}
                    onEdit={() => handleEditRabbit(rabbit)}
                    onDelete={() => handleDeleteClick(rabbit)}
                    onSell={() => {}}
                    onUpdate={updateRabbit}
                  />
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <span className="material-icons-round text-6xl text-gray-300 dark:text-gray-700 mb-4">
                  {searchQuery ? 'search_off' : 'broken_image'}
                </span>
                <p className="text-gray-500 dark:text-gray-400">
                  {searchQuery 
                    ? 'No se encontraron conejos fallecidos que coincidan con la búsqueda'
                    : 'No hay conejos fallecidos registrados.'}
                </p>
              </div>
            )}
          </div>
        );

      case 'sold':
        return (
          <div className="space-y-6">
            <div>
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                Conejos Vendidos 💰
              </h2>
              <p className="text-gray-600 dark:text-gray-400">
                Registro de ventas realizadas
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <StatCard title="Total Vendidos" value={soldRabbits.length.toString()} icon="sell" />
              <StatCard 
                title="Ingresos Totales" 
                value={`$${soldRabbits.reduce((sum, r) => sum + (r.sale_price || 0), 0).toFixed(2)}`} 
                icon="attach_money" 
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <div className="flex-1 relative">
                <span className="material-icons-round absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                  search
                </span>
                <input
                  type="text"
                  placeholder="Buscar por nombre, etiqueta, raza o comprador..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </div>

            {filteredSoldRabbits.length > 0 ? (
              <div className="space-y-4">
                {filteredSoldRabbits.map((rabbit) => (
                  <div
                    key={rabbit.id}
                    className="bg-white dark:bg-gray-900 rounded-squircle p-6 shadow-soft border border-gray-100 dark:border-gray-800"
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-4">
                        <div className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                          rabbit.sex === 'male'
                            ? 'bg-blue-100 dark:bg-blue-900/30'
                            : 'bg-pink-100 dark:bg-pink-900/30'
                        }`}>
                          <span className={`material-icons-round text-2xl ${
                            rabbit.sex === 'male' ? 'text-blue-600' : 'text-pink-600'
                          }`}>
                            {rabbit.sex === 'male' ? 'male' : 'female'}
                          </span>
                        </div>
                        <div>
                          <h3 className="font-bold text-gray-900 dark:text-white">
                            {rabbit.name}
                          </h3>
                          <p className="text-sm text-gray-500 dark:text-gray-400">
                            #{rabbit.ear_tag} • {rabbit.breed}
                          </p>
                        </div>
                      </div>
                      <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300">
                        Vendido
                      </span>
                    </div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm mb-4">
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Vendido a</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {rabbit.sold_to}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Fecha de Venta</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {rabbit.sold_date ? new Date(rabbit.sold_date).toLocaleDateString('es-ES') : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Precio</p>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {rabbit.sale_price ? `$${rabbit.sale_price.toFixed(2)}` : 'N/A'}
                        </p>
                      </div>
                      <div>
                        <p className="text-gray-500 dark:text-gray-400">Color</p>
                        <p className="font-medium text-gray-900 dark:text-white">{rabbit.color}</p>
                      </div>
                    </div>
                    {(rabbit.left_ear_tattoo || rabbit.right_ear_tattoo) && (
                      <div className="mb-4 p-3 bg-gray-50 dark:bg-gray-800 rounded-xl">
                        <p className="text-xs font-semibold text-gray-500 dark:text-gray-400 mb-2">TATUAJES</p>
                        <div className="flex items-center space-x-4 text-sm font-mono">
                          {rabbit.left_ear_tattoo && (
                            <div className="flex items-center space-x-2">
                              <span className="text-gray-500 dark:text-gray-400">Izq:</span>
                              <span className="font-medium text-gray-900 dark:text-white">{rabbit.left_ear_tattoo}</span>
                            </div>
                          )}
                          {rabbit.right_ear_tattoo && (
                            <div className="flex items-center space-x-2">
                              <span className="text-gray-500 dark:text-gray-400">Der:</span>
                              <span className="font-medium text-gray-900 dark:text-white">{rabbit.right_ear_tattoo}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-end space-x-2 pt-4 border-t border-gray-100 dark:border-gray-800">
                      <button
                        onClick={() => exportRabbitPDF(rabbit)}
                        className="flex items-center space-x-2 px-4 py-2 rounded-xl font-semibold text-white bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 transition-all shadow-lg hover:shadow-xl"
                      >
                        <span className="material-icons-round text-sm">download</span>
                        <span>Descargar PDF</span>
                      </button>
                      <button
                        onClick={() => handleViewDetails(rabbit)}
                        className="flex items-center space-x-2 px-4 py-2 rounded-xl font-medium text-primary hover:bg-primary/10 transition-colors"
                      >
                        <span className="material-icons-round text-sm">visibility</span>
                        <span>Detalles</span>
                      </button>
                      <button
                        onClick={() => handleEditRabbit(rabbit)}
                        className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors"
                      >
                        <span className="material-icons-round text-gray-400 text-lg">edit</span>
                      </button>
                      <button
                        onClick={() => handleDeleteClick(rabbit)}
                        className="p-2 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors group"
                      >
                        <span className="material-icons-round text-gray-400 group-hover:text-red-500 text-lg">delete</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12">
                <span className="material-icons-round text-6xl text-gray-300 dark:text-gray-700 mb-4">
                  {searchQuery ? 'search_off' : 'sell'}
                </span>
                <p className="text-gray-500 dark:text-gray-400">
                  {searchQuery 
                    ? 'No se encontraron conejos vendidos que coincidan con la búsqueda'
                    : 'No hay conejos vendidos registrados.'}
                </p>
              </div>
            )}
          </div>
        );

      case 'community':
        const selectedRoom = rooms.find(r => r.id === selectedRoomId);
        
        return (
          <div className="flex flex-col h-full">
            <div className="flex-shrink-0 space-y-6 pb-6">
              <div>
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                  Comunidad 💬
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Comparte, vende e intercambia con otros criadores
                </p>
              </div>

              {/* Room Tabs */}
              <div className="flex items-center space-x-3 overflow-x-auto pb-2">
                <button
                  onClick={() => setSelectedRoomId(1)}
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-2xl font-semibold transition-all whitespace-nowrap ${
                    selectedRoomId === 1
                      ? 'bg-gradient-to-r from-green-500 to-green-600 text-white shadow-lg'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  <span className="material-icons-round text-lg">storefront</span>
                  <span>💰 Ventas</span>
                </button>
                <button
                  onClick={() => setSelectedRoomId(2)}
                  className={`flex items-center space-x-2 px-5 py-2.5 rounded-2xl font-semibold transition-all whitespace-nowrap ${
                    selectedRoomId === 2
                      ? 'bg-gradient-to-r from-blue-500 to-blue-600 text-white shadow-lg'
                      : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700'
                  }`}
                >
                  <span className="material-icons-round text-lg">chat</span>
                  <span>💬 General</span>
                </button>
              </div>
            </div>

            {/* Chat Room */}
            <div className="flex-1 bg-white dark:bg-gray-900 rounded-3xl shadow-soft border border-gray-200 dark:border-gray-800 overflow-hidden">
              {selectedRoom && (
                <ChatRoom 
                  roomId={selectedRoom.id}
                  roomName={selectedRoom.name}
                  roomType={selectedRoom.room_type as 'sales' | 'general'}
                />
              )}
            </div>
          </div>
        );

      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-background-light dark:bg-background-dark transition-colors">
      <TopNav breedings={safeBreedings} litters={safeLitters} />
      
      <main className="pt-20 pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto hide-scrollbar">
        {renderContent()}
      </main>

      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      <RabbitModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingRabbit(undefined);
        }}
        onSave={handleSaveRabbit}
        rabbit={editingRabbit}
        allRabbits={safeRabbits}
        onRefresh={refetchRabbits}
      />

      <RabbitDetailsModal
        isOpen={isDetailsModalOpen}
        onClose={() => {
          setIsDetailsModalOpen(false);
          setSelectedRabbit(null);
        }}
        rabbit={selectedRabbit}
        allRabbits={safeRabbits}
        onEdit={() => {
          if (selectedRabbit) {
            handleEditRabbit(selectedRabbit);
          }
        }}
        onDelete={() => {
          if (selectedRabbit) {
            handleDeleteClick(selectedRabbit);
          }
        }}
      />

      <BreedingModal
        isOpen={isBreedingModalOpen}
        onClose={() => {
          setIsBreedingModalOpen(false);
          setEditingBreeding(undefined);
        }}
        onSave={handleSaveBreeding}
        rabbits={safeRabbits}
        breeding={editingBreeding}
      />

      <LitterModal
        isOpen={isLitterModalOpen}
        onClose={() => {
          setIsLitterModalOpen(false);
          setSelectedBreedingId(null);
          setEditingLitter(undefined);
        }}
        onSave={handleSaveLitter}
        breedings={breedings}
        preSelectedBreedingId={selectedBreedingId}
        litter={editingLitter}
      />

      <ConfirmModal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeletingRabbit(null);
          setDeletingBreeding(null);
          setDeletingLitter(null);
        }}
        onConfirm={handleConfirmDelete}
        title={deleteType === 'rabbit' ? 'Eliminar Conejo' : deleteType === 'breeding' ? 'Eliminar Cruce' : 'Eliminar Camada'}
        message={
          deleteType === 'rabbit' 
            ? `¿Estás seguro que deseas eliminar a ${deletingRabbit?.name}? Esta acción no se puede deshacer.`
            : deleteType === 'breeding'
            ? `¿Estás seguro que deseas eliminar el cruce entre ${deletingBreeding?.male_name} y ${deletingBreeding?.female_name}? Esta acción no se puede deshacer.`
            : `¿Estás seguro que deseas eliminar la camada de ${deletingLitter?.female_name}? Esta acción también eliminará todos los gazapos asociados y no se puede deshacer.`
        }
        confirmText="Eliminar"
        confirmColor="bg-red-500 hover:bg-red-600"
      />

      <SellModal
        isOpen={isSellModalOpen}
        onClose={() => {
          setIsSellModalOpen(false);
          setSellingRabbit(null);
        }}
        onSell={handleSellRabbit}
        rabbit={sellingRabbit}
      />
    </div>
  );
}
