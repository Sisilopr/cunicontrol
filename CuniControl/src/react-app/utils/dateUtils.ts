// Utilidades para manejar fechas en la zona horaria de Puerto Rico (AST, UTC-4)

const PUERTO_RICO_TIMEZONE = 'America/Puerto_Rico';

/**
 * Obtiene la fecha actual en Puerto Rico en formato YYYY-MM-DD
 */
export function getTodayDateString(): string {
  const prDate = new Date().toLocaleString('en-US', { 
    timeZone: PUERTO_RICO_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  
  // Parse the date string (format: MM/DD/YYYY)
  const [month, day, year] = prDate.split(',')[0].split('/');
  return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
}

/**
 * Convierte una fecha YYYY-MM-DD a un objeto Date en la zona horaria local
 * sin aplicar conversión UTC
 */
export function parseDateInLocalTimezone(dateString: string): Date {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/**
 * Formatea una fecha YYYY-MM-DD para mostrarla en formato legible
 * sin conversión de zona horaria
 */
export function formatDateForDisplay(dateString: string): string {
  const date = parseDateInLocalTimezone(dateString);
  return date.toLocaleDateString('es-ES', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
}

/**
 * Convierte un Date object a formato YYYY-MM-DD para inputs HTML
 * sin conversión de zona horaria
 */
export function formatDateForInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Calcula la edad en años y meses a partir de una fecha de nacimiento
 */
export function calculateAge(birthDateString: string): { years: number; months: number; days: number; totalDays: number } {
  const birthDate = parseDateInLocalTimezone(birthDateString);
  const today = new Date();
  
  const totalDays = Math.floor((today.getTime() - birthDate.getTime()) / (1000 * 60 * 60 * 24));
  const years = Math.floor(totalDays / 365);
  const remainingDaysAfterYears = totalDays % 365;
  const months = Math.floor(remainingDaysAfterYears / 30);
  const days = remainingDaysAfterYears % 30;
  
  return { years, months, days, totalDays };
}

/**
 * Formatea la edad de manera legible
 */
export function formatAge(birthDateString: string): string {
  const { years, months } = calculateAge(birthDateString);
  return years < 1 ? `${months} meses` : `${years} ${years === 1 ? 'año' : 'años'}`;
}

/**
 * Formatea la edad de manera detallada (años, meses, días)
 */
export function formatDetailedAge(birthDateString: string): string {
  const { years, months, days } = calculateAge(birthDateString);
  
  const parts = [];
  if (years > 0) parts.push(`${years}a`);
  if (months > 0) parts.push(`${months}m`);
  if (days > 0 || parts.length === 0) parts.push(`${days}d`);
  
  return parts.join(' ');
}

/**
 * Calcula una fecha futura sumando días a una fecha base
 */
export function addDaysToDate(dateString: string, days: number): string {
  const date = parseDateInLocalTimezone(dateString);
  date.setDate(date.getDate() + days);
  return formatDateForInput(date);
}

/**
 * Formatea una fecha futura de manera legible
 */
export function formatFutureDate(dateString: string, days: number): string {
  const futureDate = addDaysToDate(dateString, days);
  return formatDateForDisplay(futureDate);
}
