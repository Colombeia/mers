import { appFetch, supabase } from './supabase';
import Constants from 'expo-constants';

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  verificationStatus?: string | null;
  _count: {
    Home: number;
    Favorite: number;
    Reservation: number;
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

const getString = (value: unknown): string => {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
};

const getNumber = (value: unknown): number => {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
};

const getApiBaseUrl = (): string => {
  const constantsAny = Constants as any;
  const manifestExtra =
    constantsAny?.expoConfig?.extra ||
    constantsAny?.manifest?.extra ||
    constantsAny?.manifest2?.extra ||
    constantsAny?.manifest2?.expoClient?.extra ||
    {};

  const appJsonExtra = (() => {
    try {
      return require('../app.json')?.expo?.extra || {};
    } catch {
      return {};
    }
  })();

  const rawUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    '';

  return rawUrl.replace(/\/+$/, '');
};

const parseApiPayload = (rawResponseText: string): unknown => {
  if (!rawResponseText?.trim()) return null;

  try {
    return JSON.parse(rawResponseText);
  } catch {
    return null;
  }
};

const getMessageFromPayload = (payload: unknown): string | null => {
  if (!isRecord(payload)) return null;

  const directMessage = getString(payload.message).trim();
  if (directMessage) return directMessage;

  if (isRecord(payload.error)) {
    const nestedErrorMessage = getString(payload.error.message).trim();
    if (nestedErrorMessage) return nestedErrorMessage;
  }

  const detail = getString(payload.detail).trim();
  if (detail) return detail;

  return null;
};

const getApiErrorMessage = (
  status: number,
  payload: unknown,
  rawResponseText: string
): string => {
  if (status === 401) {
    return 'No autorizado (401). El backend rechazó el token. Verifica deploy de /api/admin/users (getBearerToken/getRequestUserId) y que backend use el mismo Supabase que la app.';
  }

  if (status === 403) {
    return 'Sin permisos de administrador (403).';
  }

  const payloadMessage = getMessageFromPayload(payload);
  if (payloadMessage) return payloadMessage;

  const textFallback = rawResponseText.trim();
  if (textFallback && !textFallback.startsWith('<!DOCTYPE')) {
    return textFallback.slice(0, 220);
  }

  return `No se pudo obtener el listado de usuarios (HTTP ${status}).`;
};

const extractUserList = (payload: unknown): unknown[] => {
  if (Array.isArray(payload)) return payload;

  if (!isRecord(payload)) return [];

  if (Array.isArray(payload.users)) return payload.users;
  if (Array.isArray(payload.data)) return payload.data;

  if (isRecord(payload.data)) {
    if (Array.isArray(payload.data.users)) return payload.data.users;
    if (Array.isArray(payload.data.items)) return payload.data.items;
  }

  if (isRecord(payload.result)) {
    if (Array.isArray(payload.result.users)) return payload.result.users;
    if (Array.isArray(payload.result.items)) return payload.result.items;
  }

  return [];
};

const normalizeAdminUser = (rawUser: unknown, index: number): AdminUser => {
  if (!isRecord(rawUser)) {
    const fallbackId = `admin-user-${index}`;
    return {
      id: fallbackId,
      email: '',
      firstName: 'Sin',
      lastName: 'nombre',
      role: 'GUEST',
      verificationStatus: null,
      _count: {
        Home: 0,
        Favorite: 0,
        Reservation: 0,
      },
    };
  }

  const id =
    getString(rawUser.id || rawUser.userId || rawUser.user_id).trim() ||
    `admin-user-${index}`;

  const email = getString(rawUser.email).trim().toLowerCase();
  const firstName = getString(rawUser.firstName || rawUser.nombre).trim();
  const lastName = getString(rawUser.lastName || rawUser.apellido).trim();
  const role = getString(rawUser.role || rawUser.rol).trim().toUpperCase() || 'GUEST';
  const verificationStatus = getString(rawUser.verificationStatus).trim() || null;

  const countRecord = isRecord(rawUser._count) ? rawUser._count : {};

  return {
    id,
    email,
    firstName,
    lastName,
    role,
    verificationStatus,
    _count: {
      Home: getNumber(countRecord.Home ?? countRecord.home),
      Favorite: getNumber(countRecord.Favorite ?? countRecord.favorite),
      Reservation: getNumber(countRecord.Reservation ?? countRecord.reservation),
    },
  };
};

const getSessionAccessToken = async (): Promise<string> => {
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError) {
    throw new Error('No se pudo obtener la sesión de Supabase para consultar usuarios.');
  }

  const accessToken = session?.access_token?.trim();
  if (!accessToken) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  // Verifica que el token siga siendo válido contra Auth.
  const { data: tokenUser, error: tokenError } = await supabase.auth.getUser(accessToken);
  if (!tokenError && tokenUser?.user?.id) {
    return accessToken;
  }

  const { data: refreshedData, error: refreshError } = await supabase.auth.refreshSession();
  if (refreshError) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  const refreshedToken = refreshedData.session?.access_token?.trim();
  if (!refreshedToken) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  return refreshedToken;
};

const requestAdminUsers = async (apiBaseUrl: string, accessToken: string, scheme: 'bearer' | 'Bearer') => {
  return appFetch(`${apiBaseUrl}/api/admin/users`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `${scheme} ${accessToken}`,
    },
  });
};

const isAdminRole = (roleCandidate: unknown): boolean => {
  const normalizedRole = getString(roleCandidate).trim().toUpperCase();
  return normalizedRole === 'ADMIN' || normalizedRole === 'SUPERADMIN';
};

const countByUser = async (
  table: 'Home' | 'Favorite' | 'Reservation',
  userId: string
): Promise<number> => {
  const { count, error } = await supabase
    .from(table)
    .select('id', { count: 'exact', head: true })
    .eq('userId', userId);

  if (error || typeof count !== 'number') {
    return 0;
  }

  return count;
};

const fetchAdminUsersFromSupabaseFallback = async (): Promise<AdminUser[]> => {
  const {
    data: { user: authUser },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !authUser?.id) {
    throw new Error('Sesión expirada. Inicia sesión nuevamente.');
  }

  const { data: currentUserRecord, error: currentUserError } = await supabase
    .from('User')
    .select('role')
    .eq('id', authUser.id)
    .maybeSingle();

  if (currentUserError || !currentUserRecord || !isAdminRole((currentUserRecord as any).role)) {
    throw new Error('Sin permisos de administrador (403).');
  }

  let rawUsers: unknown[] = [];

  const usersWithVerification = await supabase
    .from('User')
    .select('id, email, firstName, lastName, role, verificationStatus')
    .order('email', { ascending: true });

  if (usersWithVerification.error) {
    const usersFallback = await supabase
      .from('User')
      .select('id, email, firstName, lastName, role')
      .order('email', { ascending: true });

    if (usersFallback.error) {
      throw new Error('No se pudo cargar usuarios desde Supabase.');
    }

    rawUsers = (usersFallback.data || []) as unknown[];
  } else {
    rawUsers = (usersWithVerification.data || []) as unknown[];
  }

  const normalizedUsers = rawUsers.map((item, index) => normalizeAdminUser(item, index));

  const usersWithCounts = await Promise.all(
    normalizedUsers.map(async (user) => {
      const [homeCount, favoriteCount, reservationCount] = await Promise.all([
        countByUser('Home', user.id),
        countByUser('Favorite', user.id),
        countByUser('Reservation', user.id),
      ]);

      return {
        ...user,
        _count: {
          Home: homeCount,
          Favorite: favoriteCount,
          Reservation: reservationCount,
        },
      };
    })
  );

  return usersWithCounts;
};

// ─── Reviews ─────────────────────────────────────────────────────────────────

export interface ReviewWithUser {
  id: string;
  rating: number;
  comment: string;
  stayStartDate?: string | null;
  stayEndDate?: string | null;
  hostReply?: string | null;
  hostReplyAt?: string | null;
  createdAt: string;
  homeId?: string | null;
  userId?: string | null;
  reservationId?: string | null;
  user?: { firstName: string; lastName: string; profileImage?: string | null } | null;
  home?: { title?: string | null; photo?: string | null } | null;
}

export interface HomeReviewStats {
  avgRating: number;
  reviewCount: number;
  distribution: Record<number, number>;
  reviews: ReviewWithUser[];
}

export async function fetchHomeReviews(homeId: string): Promise<HomeReviewStats> {
  // Obtener últimas 10 reseñas con datos de usuario
  const { data: recent, error: recentErr } = await supabase
    .from('Review')
    .select('*, user:User(firstName, lastName, profileImage)')
    .eq('homeId', homeId)
    .order('createdAt', { ascending: false })
    .limit(10);

  if (recentErr) throw recentErr;

  // Obtener todos los ratings para distribución y promedio
  const { data: allRatings, error: allErr } = await supabase
    .from('Review')
    .select('rating')
    .eq('homeId', homeId);

  if (allErr) throw allErr;

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  (allRatings || []).forEach((r: { rating: number }) => {
    distribution[r.rating] = (distribution[r.rating] || 0) + 1;
    total += r.rating;
  });

  const reviewCount = (allRatings || []).length;
  const avgRating = reviewCount > 0 ? total / reviewCount : 0;

  return { avgRating, reviewCount, distribution, reviews: (recent || []) as ReviewWithUser[] };
}

export async function fetchUserReviews(): Promise<ReviewWithUser[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.id) throw new Error('No autenticado');

  const { data, error } = await supabase
    .from('Review')
    .select('*, home:Home(title, photo)')
    .eq('userId', user.id)
    .order('createdAt', { ascending: false });

  if (error) throw error;
  return (data || []) as ReviewWithUser[];
}

export async function fetchHostReviews(): Promise<ReviewWithUser[]> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.id) throw new Error('No autenticado');

  // Obtener IDs de propiedades del host
  const { data: homes, error: homesErr } = await supabase
    .from('Home')
    .select('id')
    .eq('userId', user.id);

  if (homesErr) throw homesErr;

  const homeIds = (homes || []).map((h: { id: string }) => h.id);
  if (homeIds.length === 0) return [];

  const { data, error } = await supabase
    .from('Review')
    .select('*, user:User(firstName, lastName, profileImage), home:Home(title, photo)')
    .in('homeId', homeIds)
    .order('createdAt', { ascending: false });

  if (error) throw error;
  return (data || []) as ReviewWithUser[];
}

export async function fetchReservationReviewIds(reservationIds: string[]): Promise<Set<string>> {
  if (reservationIds.length === 0) return new Set();

  // Consultar Reservation con join a Review — así evitamos RLS de Review
  // El usuario puede leer SUS reservas, y el join trae la Review asociada
  const { data } = await supabase
    .from('Reservation')
    .select('id, Review(id)')
    .in('id', reservationIds);

  const reviewed = new Set<string>();
  (data || []).forEach((r: { id: string; Review: any }) => {
    // Review puede ser objeto o array según la relación en Supabase
    const hasReview = Array.isArray(r.Review) ? r.Review.length > 0 : !!r.Review;
    if (hasReview) reviewed.add(r.id);
  });

  return reviewed;
}

export async function createReview(payload: {
  reservationId: string;
  rating: number;
  comment: string;
}): Promise<ReviewWithUser> {
  const token = await getSessionAccessToken();
  const apiBase = getApiBaseUrl();

  const res = await appFetch(`${apiBase}/api/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(payload),
  });

  const text = await res.text();
  const json = parseApiPayload(text);

  if (!res.ok) {
    console.warn('[createReview] Error servidor:', res.status, JSON.stringify(json));
    throw new Error(getMessageFromPayload(json) || `Error ${res.status}`);
  }

  if (isRecord(json) && isRecord(json.review)) return json.review as unknown as ReviewWithUser;
  throw new Error('Respuesta inesperada del servidor');
}

export async function replyReview(reviewId: string, hostReply: string): Promise<ReviewWithUser> {
  const token = await getSessionAccessToken();
  const apiBase = getApiBaseUrl();

  const res = await appFetch(`${apiBase}/api/review/${reviewId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ hostReply }),
  });

  const text = await res.text();
  const json = parseApiPayload(text);

  if (!res.ok) {
    throw new Error(getMessageFromPayload(json) || `Error ${res.status}`);
  }

  if (isRecord(json) && isRecord(json.review)) return json.review as unknown as ReviewWithUser;
  throw new Error('Respuesta inesperada del servidor');
}

// ─── Admin Users ──────────────────────────────────────────────────────────────

export async function fetchAdminUsers(): Promise<AdminUser[]> {
  const apiBaseUrl = getApiBaseUrl();

  if (!apiBaseUrl) {
    throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL.');
  }

  const accessToken = await getSessionAccessToken();

  try {
    let response = await requestAdminUsers(apiBaseUrl, accessToken, 'bearer');
    let rawResponseText = await response.text();
    let payload = parseApiPayload(rawResponseText);

    if (response.status === 401) {
      // Reintento con esquema Bearer estandar en caso de backend estricto con case.
      response = await requestAdminUsers(apiBaseUrl, accessToken, 'Bearer');
      rawResponseText = await response.text();
      payload = parseApiPayload(rawResponseText);
    }

    if (response.status === 401) {
      // Si el backend rechazó token, intentamos refrescar y repetir una vez.
      const { data: refreshedData } = await supabase.auth.refreshSession();
      const refreshedToken = refreshedData.session?.access_token?.trim();

      if (refreshedToken) {
        response = await requestAdminUsers(apiBaseUrl, refreshedToken, 'bearer');
        rawResponseText = await response.text();
        payload = parseApiPayload(rawResponseText);
      }
    }

    if (response.status === 401 || response.status === 403) {
      try {
        return await fetchAdminUsersFromSupabaseFallback();
      } catch (fallbackError) {
        const fallbackMessage = getString((fallbackError as Error)?.message).trim();
        throw new Error(
          `${getApiErrorMessage(response.status, payload, rawResponseText)} Fallback Supabase: ${fallbackMessage || 'falló sin detalle.'}`
        );
      }
    }

    if (!response.ok) {
      throw new Error(getApiErrorMessage(response.status, payload, rawResponseText));
    }

    const users = extractUserList(payload).map((item, index) => normalizeAdminUser(item, index));
    return users;
  } catch (error) {
    const message = getString((error as Error)?.message).trim();

    if (message.includes('Network request failed')) {
      try {
        return await fetchAdminUsersFromSupabaseFallback();
      } catch (fallbackError) {
        const fallbackMessage = getString((fallbackError as Error)?.message).trim();
        throw new Error(
          `No se pudo conectar al backend de administración. Verifica EXPO_PUBLIC_API_BASE_URL y tu red. Fallback Supabase: ${fallbackMessage || 'falló sin detalle.'}`
        );
      }
    }

    throw error;
  }
}
