import { useNavigate } from 'react-router';

export default function Landing() {
  const navigate = useNavigate();

  const features = [
    {
      icon: 'pets',
      title: 'Registro Completo de Conejos',
      description: 'Registra cada conejo con nombre único, raza, color, peso, fecha de nacimiento, padres y estado de salud. Incluye campos para etiqueta de oreja y notas personalizadas.'
    },
    {
      icon: 'fingerprint',
      title: 'Identificación por Tatuajes',
      description: 'Sistema profesional de identificación con tatuajes de oreja izquierda y derecha. Visualiza los códigos únicos en las tarjetas de cada conejo y en el árbol genealógico.'
    },
    {
      icon: 'favorite',
      title: 'Control de Cruces Reproductivos',
      description: 'Planifica y registra cruces entre machos y hembras. Calcula automáticamente fechas de parto esperadas (31 días después del cruce). Historial completo de apareamientos.'
    },
    {
      icon: 'child_care',
      title: 'Gestión Detallada de Camadas',
      description: 'Registra cada nacimiento con número total de gazapos, vivos, muertos, fecha de parto real y fecha de destete programada. Asocia cada camada con sus padres automáticamente.'
    },
    {
      icon: 'notifications_active',
      title: 'Sistema de Notificaciones Inteligente',
      description: 'Recibe alertas en un panel de campana cuando se aproximan partos (7 días o menos). Puedes descartar notificaciones individualmente y mantener control total.'
    },
    {
      icon: 'sell',
      title: 'Registro de Ventas Completo',
      description: 'Marca conejos como vendidos con información del comprador, fecha de venta y precio. Mantén un historial separado de ventas con filtros por comprador y fechas.'
    },
    {
      icon: 'family_restroom',
      title: 'Árbol Genealógico Completo',
      description: 'Visualiza hasta 3 generaciones: abuelos, padres, hermanos completos, medio hermanos y descendencia. El sistema identifica automáticamente líneas paternas y maternas con códigos de tatuajes.'
    },
    {
      icon: 'people',
      title: 'Hermanos y Camadas',
      description: 'Identifica automáticamente hermanos de camada completos (mismo padre y madre) y medio hermanos (solo un padre en común). Visualiza todas las camadas con sus identificaciones únicas.'
    },
    {
      icon: 'elderly',
      title: 'Seguimiento Generacional',
      description: 'Rastrea abuelos paternos y maternos. Visualiza líneas de sangre y relaciones familiares completas. Información genealógica detallada para mejorar tu programa de cría.'
    },
    {
      icon: 'insights',
      title: 'Estadísticas Avanzadas en Tiempo Real',
      description: 'Consulta métricas instantáneas: total de conejos, machos, hembras, gestantes, tasa de supervivencia de camadas y promedio de gazapos por parto. Dashboard visual con gráficos.'
    },
    {
      icon: 'calendar_month',
      title: 'Gestión de Estados y Fechas',
      description: 'Control de estados reproductivos (activo, gestante, reproducción, retirado). Seguimiento de fechas importantes: nacimiento, cruces, partos esperados y destetes programados.'
    },
    {
      icon: 'description',
      title: 'Notas y Observaciones',
      description: 'Añade notas ilimitadas a cada conejo para registrar comportamientos, salud, dieta especial o cualquier observación importante. Campo de texto libre con formato.'
    },
    {
      icon: 'dark_mode',
      title: 'Modo Oscuro Profesional',
      description: 'Alterna entre tema claro y oscuro según tu preferencia. El diseño se adapta perfectamente a ambos modos con colores optimizados para cada uno.'
    },
    {
      icon: 'mobile_friendly',
      title: 'Diseño Responsivo Total',
      description: 'Interfaz optimizada para móvil, tablet y escritorio. Accede desde cualquier dispositivo con la misma experiencia fluida y profesional.'
    },
    {
      icon: 'filter_alt',
      title: 'Búsqueda y Filtrado Avanzado',
      description: 'Busca conejos por nombre, etiqueta de oreja, raza, tatuajes o comprador. Filtra por activos, vendidos, gestantes, machos o hembras. Resultados instantáneos.'
    },
    {
      icon: 'edit_note',
      title: 'Edición Flexible en Tiempo Real',
      description: 'Actualiza la información de conejos, cruces y camadas en cualquier momento. Todo se guarda automáticamente en la nube. Sin pérdida de datos.'
    },
    {
      icon: 'badge',
      title: 'Control por Etiquetas de Oreja',
      description: 'Sistema de etiquetado único para cada conejo. Busca rápidamente por número de etiqueta. Ideal para identificación física en la granja.'
    },
    {
      icon: 'monitor_weight',
      title: 'Seguimiento de Peso',
      description: 'Registra el peso de cada conejo en kilogramos. Visualización automática en libras también. Control de desarrollo y salud de tus animales.'
    },
    {
      icon: 'palette',
      title: 'Catálogo de Colores',
      description: 'Registra el color específico de cada conejo. Útil para control de genética de colores y planificación de cruces según características físicas.'
    },
    {
      icon: 'category',
      title: 'Gestión por Razas',
      description: 'Organiza tu granja por razas. Registra la raza de cada conejo y búscalos fácilmente. Ideal para granjas con múltiples razas.'
    },
    {
      icon: 'account_tree',
      title: 'Vista de Descendencia',
      description: 'Visualiza todos los hijos de un conejo específico. Útil para evaluar líneas genéticas productivas y tomar decisiones de selección.'
    },
    {
      icon: 'workspace_premium',
      title: 'Plan Premium Ilimitado',
      description: 'Sin límites de conejos, cruces o camadas en el plan Premium. El plan gratuito permite hasta 10 conejos para comenzar. Soporte prioritario incluido.'
    }
  ];

  const benefits = [
    {
      icon: 'speed',
      title: 'Ahorra Tiempo',
      description: 'Olvídate de cuadernos y hojas de cálculo. Todo organizado en un solo lugar.'
    },
    {
      icon: 'trending_up',
      title: 'Mejora Productividad',
      description: 'Toma decisiones basadas en datos reales para optimizar tu crianza.'
    },
    {
      icon: 'security',
      title: 'Datos Seguros',
      description: 'Tu información protegida con encriptación y respaldos automáticos.'
    }
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-light/5 via-white to-primary/5 dark:from-gray-900 dark:via-background-dark dark:to-gray-900">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 backdrop-blur-ios bg-white/90 dark:bg-background-dark/90 border-b border-gray-200/50 dark:border-gray-800/50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary-light to-primary flex items-center justify-center shadow-soft">
                <span className="material-icons-round text-white text-2xl">pets</span>
              </div>
              <h1 className="text-xl font-bold text-gray-900 dark:text-white">CuniControl</h1>
            </div>
            
            <div className="flex items-center space-x-3">
              <button
                onClick={() => navigate('/login')}
                className="px-5 py-2 rounded-xl font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-800 transition-all"
              >
                Iniciar Sesión
              </button>
              <button
                onClick={() => navigate('/login')}
                className="px-5 py-2 rounded-xl font-semibold bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all shadow-soft"
              >
                Comenzar
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="pt-28 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-primary/10 text-primary font-semibold mb-6">
              <span className="material-icons-round text-sm">verified</span>
              <span>Sistema Profesional de Gestión Cunícola</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-6xl lg:text-7xl font-bold text-gray-900 dark:text-white mb-6 leading-tight">
              La forma más fácil de gestionar tu
              <span className="bg-gradient-to-r from-primary-light to-primary bg-clip-text text-transparent"> granja de conejos</span>
            </h1>
            
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 mb-10 max-w-2xl mx-auto">
              CuniControl te ayuda a llevar el control completo de tu colonia con notificaciones inteligentes, 
              registros detallados, árbol genealógico y estadísticas avanzadas.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => navigate('/login')}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-8 py-4 rounded-2xl font-bold text-lg bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all shadow-premium"
              >
                <span className="material-icons-round">rocket_launch</span>
                <span>Comenzar Gratis</span>
              </button>
              
              <button
                onClick={() => navigate('/login')}
                className="w-full sm:w-auto flex items-center justify-center space-x-2 px-8 py-4 rounded-2xl font-bold text-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white hover:scale-105 transition-all shadow-soft border border-gray-200 dark:border-gray-700"
              >
                <span className="material-icons-round">login</span>
                <span>Ya tengo cuenta</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Visual Preview */}
      <section className="py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto">
          <div className="relative">
            <div className="absolute inset-0 bg-gradient-to-r from-primary-light/30 to-primary/30 blur-3xl rounded-full"></div>
            <div className="relative bg-white dark:bg-gray-900 rounded-3xl shadow-premium p-6 sm:p-8 border border-gray-200 dark:border-gray-800">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="bg-gradient-to-br from-primary-light/10 to-primary/10 rounded-2xl p-4 sm:p-6 text-center">
                  <span className="material-icons-round text-primary text-3xl sm:text-4xl mb-2">pets</span>
                  <p className="font-bold text-xl sm:text-2xl text-gray-900 dark:text-white">156</p>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Conejos</p>
                </div>
                <div className="bg-gradient-to-br from-pink-100 to-pink-200 dark:from-pink-900/30 dark:to-pink-800/30 rounded-2xl p-4 sm:p-6 text-center">
                  <span className="material-icons-round text-pink-600 text-3xl sm:text-4xl mb-2">favorite</span>
                  <p className="font-bold text-xl sm:text-2xl text-gray-900 dark:text-white">24</p>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Cruces</p>
                </div>
                <div className="bg-gradient-to-br from-blue-100 to-blue-200 dark:from-blue-900/30 dark:to-blue-800/30 rounded-2xl p-4 sm:p-6 text-center">
                  <span className="material-icons-round text-blue-600 text-3xl sm:text-4xl mb-2">child_care</span>
                  <p className="font-bold text-xl sm:text-2xl text-gray-900 dark:text-white">89</p>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Camadas</p>
                </div>
                <div className="bg-gradient-to-br from-green-100 to-green-200 dark:from-green-900/30 dark:to-green-800/30 rounded-2xl p-4 sm:p-6 text-center">
                  <span className="material-icons-round text-green-600 text-3xl sm:text-4xl mb-2">trending_up</span>
                  <p className="font-bold text-xl sm:text-2xl text-gray-900 dark:text-white">94%</p>
                  <p className="text-xs sm:text-sm text-gray-600 dark:text-gray-400">Supervivencia</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* What We Offer Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-900/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
              Todas las funcionalidades que necesitas
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Sistema completo con notificaciones, genealogía, estadísticas y mucho más
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {features.map((feature, index) => (
              <div
                key={index}
                className="group bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-8 shadow-soft hover:shadow-premium transition-all border border-gray-200 dark:border-gray-800 hover:scale-[1.02]"
              >
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-light to-primary flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  <span className="material-icons-round text-white text-3xl">{feature.icon}</span>
                </div>
                <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-gray-600 dark:text-gray-400 leading-relaxed">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="bg-gradient-to-br from-primary-light to-primary rounded-3xl p-8 sm:p-12 text-white shadow-premium">
            <div className="text-center mb-10">
              <h2 className="text-3xl sm:text-4xl font-bold mb-4">
                ¿Por qué elegir CuniControl?
              </h2>
              <p className="text-lg sm:text-xl text-white/80">
                Beneficios que marcan la diferencia en tu crianza
              </p>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
              {benefits.map((benefit, index) => (
                <div key={index} className="text-center">
                  <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-white/20 flex items-center justify-center">
                    <span className="material-icons-round text-white text-3xl">{benefit.icon}</span>
                  </div>
                  <h3 className="text-xl font-bold mb-2">{benefit.title}</h3>
                  <p className="text-white/80">{benefit.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-white dark:bg-gray-900/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-4">
              Planes y Precios
            </h2>
            <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto">
              Elige el plan que mejor se adapte a tu granja
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            {/* Plan Básico */}
            <div className="bg-white dark:bg-gray-900 rounded-3xl p-8 shadow-soft border-2 border-gray-200 dark:border-gray-800 hover:border-gray-300 dark:hover:border-gray-700 transition-all">
              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gray-100 dark:bg-gray-800 mb-4">
                  <span className="material-icons-round text-gray-600 dark:text-gray-400 text-3xl">pets</span>
                </div>
                <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">Básico</h3>
                <div className="flex items-end justify-center mb-4">
                  <span className="text-5xl font-bold text-gray-900 dark:text-white">$0</span>
                  <span className="text-gray-500 dark:text-gray-400 ml-2 mb-2">/mes</span>
                </div>
                <p className="text-gray-600 dark:text-gray-400">Perfecto para comenzar</p>
              </div>

              <ul className="space-y-4 mb-8">
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-green-500">check_circle</span>
                  <span className="text-gray-700 dark:text-gray-300">Hasta 10 conejos</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-green-500">check_circle</span>
                  <span className="text-gray-700 dark:text-gray-300">Registro de cruces</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-green-500">check_circle</span>
                  <span className="text-gray-700 dark:text-gray-300">Control de camadas</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-green-500">check_circle</span>
                  <span className="text-gray-700 dark:text-gray-300">Notificaciones</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-green-500">check_circle</span>
                  <span className="text-gray-700 dark:text-gray-300">Estadísticas básicas</span>
                </li>
              </ul>

              <button
                onClick={() => navigate('/login')}
                className="w-full py-4 rounded-2xl font-bold text-lg bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700 transition-all"
              >
                Comenzar Gratis
              </button>
            </div>

            {/* Plan Premium */}
            <div className="relative bg-gradient-to-br from-primary-light to-primary rounded-3xl p-8 shadow-premium transform hover:scale-[1.02] transition-all">
              <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                <span className="inline-flex items-center space-x-1 px-4 py-2 rounded-full bg-yellow-400 text-gray-900 font-bold text-sm shadow-soft">
                  <span className="material-icons-round text-sm">star</span>
                  <span>Recomendado</span>
                </span>
              </div>

              <div className="text-center mb-6">
                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-sm mb-4">
                  <span className="material-icons-round text-white text-3xl">workspace_premium</span>
                </div>
                <h3 className="text-2xl font-bold text-white mb-2">Premium</h3>
                <div className="flex items-end justify-center mb-2">
                  <span className="text-5xl font-bold text-white">$5</span>
                  <span className="text-white/80 ml-2 mb-2">/mes</span>
                </div>
                <div className="inline-flex items-center space-x-1 px-3 py-1 rounded-full bg-yellow-400 text-gray-900 font-bold text-xs mb-2">
                  <span className="material-icons-round text-xs">celebration</span>
                  <span>Primer mes GRATIS</span>
                </div>
                <p className="text-white/90">Para granjas profesionales</p>
              </div>

              <ul className="space-y-4 mb-8">
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white font-semibold">Conejos ilimitados</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white">Cruces ilimitados</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white">Camadas ilimitadas</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white">Notificaciones avanzadas</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white">Estadísticas completas</span>
                </li>
                <li className="flex items-center space-x-3">
                  <span className="material-icons-round text-yellow-300">check_circle</span>
                  <span className="text-white">Soporte prioritario</span>
                </li>
              </ul>

              <div className="space-y-3">
                <a
                  href="https://wa.me/message/PGHOY7QEPFZGF1"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 rounded-2xl font-bold text-lg bg-white text-primary hover:bg-white/90 transition-all shadow-soft flex items-center justify-center space-x-2"
                >
                  <svg className="w-6 h-6" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                  </svg>
                  <span>Contactar por WhatsApp</span>
                </a>

                <a
                  href="mailto:jbelen1508@gmail.com?subject=Solicitud%20Plan%20Premium%20CuniControl&body=Hola%2C%20me%20interesa%20contratar%20el%20plan%20Premium%20de%20CuniControl."
                  className="w-full py-4 rounded-2xl font-bold text-lg bg-white/10 text-white hover:bg-white/20 transition-all border border-white/30 flex items-center justify-center space-x-2"
                >
                  <span className="material-icons-round">email</span>
                  <span>Contactar por Email</span>
                </a>
              </div>
            </div>
          </div>

          <p className="text-center mt-8 text-gray-500 dark:text-gray-400">
            Todos los planes incluyen sincronización en la nube y acceso desde cualquier dispositivo
          </p>
        </div>
      </section>

      {/* Stats Section */}
      <section className="py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl font-bold text-gray-900 dark:text-white mb-4">
              Resultados que hablan
            </h2>
          </div>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center p-6 rounded-2xl bg-gradient-to-br from-primary-light/10 to-primary/10 dark:bg-gray-800">
              <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">98%</p>
              <p className="text-gray-600 dark:text-gray-400">Tasa de supervivencia mejorada</p>
            </div>
            <div className="text-center p-6 rounded-2xl bg-gradient-to-br from-primary-light/10 to-primary/10 dark:bg-gray-800">
              <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">50%</p>
              <p className="text-gray-600 dark:text-gray-400">Menos tiempo en registros</p>
            </div>
            <div className="text-center p-6 rounded-2xl bg-gradient-to-br from-primary-light/10 to-primary/10 dark:bg-gray-800">
              <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">24/7</p>
              <p className="text-gray-600 dark:text-gray-400">Acceso a tus datos</p>
            </div>
            <div className="text-center p-6 rounded-2xl bg-gradient-to-br from-primary-light/10 to-primary/10 dark:bg-gray-800">
              <p className="text-4xl sm:text-5xl font-bold text-primary mb-2">$5</p>
              <p className="text-gray-600 dark:text-gray-400">Plan Premium mensual</p>
            </div>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-bold text-gray-900 dark:text-white mb-6">
            ¿Listo para profesionalizar tu granja?
          </h2>
          <p className="text-lg sm:text-xl text-gray-600 dark:text-gray-400 mb-10">
            Únete a los criadores que ya están optimizando su producción con CuniControl
          </p>
          
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              onClick={() => navigate('/login')}
              className="w-full sm:w-auto inline-flex items-center justify-center space-x-2 px-10 py-5 rounded-2xl font-bold text-xl bg-gradient-to-r from-primary-light to-primary text-white hover:scale-105 transition-all shadow-premium"
            >
              <span>Crear mi cuenta gratis</span>
              <span className="material-icons-round">arrow_forward</span>
            </button>
          </div>
          
          <p className="mt-6 text-sm text-gray-500 dark:text-gray-400">
            Sin tarjeta de crédito requerida • Configuración en 2 minutos
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 sm:py-12 px-4 sm:px-6 lg:px-8 border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto text-center">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-light to-primary flex items-center justify-center">
              <span className="material-icons-round text-white text-lg">pets</span>
            </div>
            <span className="font-bold text-gray-900 dark:text-white">CuniControl</span>
          </div>
          <p className="text-gray-600 dark:text-gray-400">
            © 2025 CuniControl. Sistema profesional de gestión cunícola.
          </p>
        </div>
      </footer>
    </div>
  );
}
