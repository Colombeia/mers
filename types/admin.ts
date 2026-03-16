export interface AdminDashboardStats {
  totalUsuarios: number;
  totalPropiedades: number;
  totalReservas: number;
  ingresosConfirmados: number;
  anfitrionesActivos: number;
  favoritos: number;
  porcentajeUsuarios: number;
  porcentajePropiedades: number;
  porcentajeReservas: number;
  porcentajeAnfitriones: number;
  porcentajeFavoritos: number;
}

export interface RecentActivity {
  id: string;
  type: 'usuario' | 'propiedad' | 'reserva' | 'pago';
  title: string;
  timestamp: string;
  timeAgo: string;
}

export interface PagosPendientes {
  total: number;
  monto: number;
}

export interface AdminUser {
  id: string;
  email: string;
  nombre: string;
  apellido: string;
  estado: 'activo' | 'inactivo' | 'suspendido' | 'pendiente';
  rol: 'host' | 'guest' | 'admin' | 'superadmin' | 'baner';
  fechaRegistro: string;
  verificado?: boolean;
  totalPropiedades?: number;
  totalReservas?: number;
  totalBanners?: number;
}

export interface AdminPropiedad {
  id: string;
  titulo: string;
  ubicacion: string;
  precio: number;
  estado: 'pendiente' | 'aprobada' | 'rechazada';
  anfitrion: string;
  imagen: string;
  fechaCreacion: string;
}

export interface AdminReserva {
  id: string;
  propiedad: string;
  huesped: string;
  fechaInicio: string;
  fechaFin: string;
  estado: 'pendiente' | 'confirmada' | 'cancelada';
  monto: number;
}

export interface AdminPago {
  id: string;
  reserva: string;
  monto: number;
  metodo: string;
  estado: 'pendiente' | 'confirmado' | 'rechazado';
  fecha: string;
}

export interface AdminBanner {
  id: string;
  titulo: string;
  descripcion: string;
  imagen: string;
  enlace: string;
  estado: 'activo' | 'inactivo';
  fechaCreacion: string;
}

export interface AdminServicio {
  id: string;
  nombre: string;
  descripcion: string;
  icono: string;
  estado: 'activo' | 'inactivo';
}

export interface AdminReport {
  id: string;
  titulo: string;
  tipo: 'usuarios' | 'ingresos' | 'reservas' | 'general';
  fechaGeneracion: string;
  descarga: string;
}
