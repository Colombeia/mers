export type DateString = string;

export enum UserRole {
  GUEST = "GUEST",
  HOST = "HOST",
  ADMIN = "ADMIN",
  SUPERADMIN = "SUPERADMIN",
  BANER = "BANER",
}

export enum AmenityStatus {
  YES = "YES",
  NO = "NO",
  UNSPECIFIED = "UNSPECIFIED",
}

export enum PaymentMethod {
  PAGO_MOVIL = "PAGO_MOVIL",
  ZELLE = "ZELLE",
  TARJETA_INTERNACIONAL = "TARJETA_INTERNACIONAL",
  TRANSFERENCIA_BANCARIA = "TRANSFERENCIA_BANCARIA",
}

export enum PaymentStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  REJECTED = "REJECTED",
  CANCELLED = "CANCELLED",
}

export enum ReservationStatus {
  PENDING = "PENDING",
  CONFIRMED = "CONFIRMED",
  CANCELLED = "CANCELLED",
  COMPLETED = "COMPLETED",
}

export enum PublishStatus {
  DRAFT = "DRAFT",
  PENDING_APPROVAL = "PENDING_APPROVAL",
  APPROVED = "APPROVED",
  REJECTED = "REJECTED",
}

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  profileImage?: string | null;
  phoneNumber?: string | null;
  document1Image?: string | null;
  document2Image?: string | null;
  verificationStatus?: string | null;
  role: UserRole;
}

export interface UserDocument {
  id: string;
  userId: string;
  document1Image?: string | null;
  document2Image?: string | null;
  selfieImage?: string | null;
  verificationStatus?: string | null;
  moderationReason?: string | null;
  createdAt?: DateString | null;
  updatedAt?: DateString | null;
}

export interface Banner {
  id: string;
  title: string;
  startDate?: string; // DateTime en formato ISO
  endDate?: string; // DateTime en formato ISO
  imageUrl?: string;
  url?: string | null;
  clientPhone?: string | null;
  clientEmail?: string | null;
  cost?: number;
  createdById?: string;
  createdAt?: string; // DateTime en formato ISO
  updatedAt?: string; // DateTime en formato ISO
  // Compatibilidad con esquema legado móvil
  fechaInicio?: string;
  fechaFin?: string;
  emailCliente?: string | null;
  telefonoCliente?: string | null;
  costo?: number;
  pago?: string | null;
}

export interface Home {
  id: string;
  title?: string | null;
  description?: string | null;
  rating?: number | null;
  guests?: string | null;
  bedrooms?: string | null;
  bathrooms?: string | null;
  stateCode?: string | null;
  country?: string | null;
  municipality?: string | null;
  exactAddress?: string | null;
  checkInTime?: string | null;
  checkOutTime?: string | null;
  contactNumber?: string | null;
  photo?: string | null;
  photos?: string[] | null;
  price?: number | null;
  categoryName?: string | string[] | null;
  propertyTypeId?: number | number[] | null;
  addedCategory: boolean;
  addedDescription: boolean;
  addedAmenities: boolean;
  addedLocation: boolean;
  publishStatus?: PublishStatus | null;
  moderationReason?: string | null;
  moderatedAt?: DateString | null;
  createdAt: DateString;
  userId?: string | null;
  lat?: number | null;
  lng?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  approvalRejectionReason?: string | null;
  approvedAt?: DateString | null;
  approvedById?: string | null;
}

export interface AmenityCategory {
  id: string;
  name: string;
  order?: number | null;
  isActive: boolean;
  createdAt: DateString;
}

export interface Amenity {
  id: string;
  name: string;
  iconKey: string;
  iconUrl?: string | null;
  isActive: boolean;
  categoryId?: string | null;
  createdAt: DateString;
}

export interface HomeAmenity {
  id: string;
  status: AmenityStatus;
  homeId?: string | null;
  amenityId?: string | null;
  createdAt: DateString;
}

export interface Favorite {
  id: string;
  userId?: string | null;
  homeId?: string | null;
  createAt: DateString;
}

export interface Reservation {
  id: string;
  startDate: DateString;
  endDate: DateString;
  nights: number;
  totalAmount: number;
  status: ReservationStatus;
  createdAt: DateString;
  userId?: string | null;
  homeId?: string | null;
}

export interface Payment {
  id: string;
  amount: number;
  serviceFee: number;
  subtotal: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  bankName?: string | null;
  phoneNumber?: string | null;
  cedula?: string | null;
  referenceNumber?: string | null;
  emisorBank?: string | null;
  paymentDetails?: Record<string, unknown> | null;
  createdAt: DateString;
  confirmedAt?: DateString | null;
  reservationId?: string | null;
}

export interface Review {
  id: string;
  rating: number;
  comment: string;
  stayStartDate?: DateString | null;
  stayEndDate?: DateString | null;
  hostReply?: string | null;
  hostReplyAt?: DateString | null;
  createdAt: DateString;
  homeId?: string | null;
  userId?: string | null;
  reservationId?: string | null;
}

export interface AuditLog {
  id: string;
  action: string;
  userId: string;
  details?: Record<string, unknown> | null;
  ip?: string | null;
  userAgent?: string | null;
  createdAt: DateString;
}

export interface NotificationPreferences {
  id: string;
  userId: string;
  emailOnReservation: boolean;
  emailOnReview: boolean;
  emailOnMessage: boolean;
  emailOnPayment: boolean;
  smsNotifications: boolean;
  createdAt: DateString;
  updatedAt: DateString;
}

export interface Message {
  id: string;
  content: string;
  createdAt: DateString;
  isRead: boolean;
  readAt?: DateString | null;
  senderId: string;
  recipientId: string;
}

// ─── Retiros (Withdrawals) ────────────────────────────────────────────────────

export enum WithdrawalCurrency {
  USD = 'USD',
  VES = 'VES',
}

export enum WithdrawalStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  REJECTED = 'REJECTED',
}

export enum WithdrawalMethod {
  ZELLE = 'ZELLE',
  TRANSFERENCIA = 'TRANSFERENCIA',
  PAGO_MOVIL = 'PAGO_MOVIL',
}

/** Resumen de wallet por moneda */
export interface WalletBalance {
  totalEarned?: number;
  totalFee?: number;
  netEarned?: number;
  availableToWithdraw: number;
  totalWithdrawn: number;
  pendingRelease: number;
}

/** Solicitud de retiro individual */
export interface WithdrawalRequest {
  id: string;
  hostId: string;
  amount: number;
  currency: WithdrawalCurrency;
  status: WithdrawalStatus;
  paymentMethod: WithdrawalMethod;
  paymentDetails: Record<string, string>;
  adminNotes?: string | null;
  processedAt?: DateString | null;
  createdAt: DateString;
  updatedAt: DateString;
}

/** Respuesta GET /api/host/withdrawals */
export interface HostWithdrawalsResponse {
  wallets: {
    USD: WalletBalance;
    VES: WalletBalance;
  };
  availableToWithdraw?: number;
  totalEarned?: number;
  totalFee?: number;
  netEarned?: number;
  totalWithdrawn?: number;
  withdrawals: WithdrawalRequest[];
}

/** Payload POST /api/host/withdrawals */
export interface CreateWithdrawalPayload {
  amount: number;
  currency: WithdrawalCurrency;
  paymentMethod: WithdrawalMethod;
  paymentDetails: Record<string, string>;
}
