import { StatusBar } from "expo-status-bar";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Feather } from "@expo/vector-icons";
import React, { useState, useEffect } from "react";
import { View } from "react-native";
import { AnimatedSplash } from "./components";
import { AppModeContext, ViewMode } from "./lib/AppModeContext";
import {
  supabase,
  clearSupabaseSession,
  checkSupabaseConnectivity,
  resolvedSupabaseUrl,
} from "./lib/supabase";
import { UserRole } from "./types";

// Auth Screens
import WelcomeScreen from "./screens/WelcomeScreen";
import LoginScreen from "./screens/LoginScreen";
import RegisterScreen from "./screens/RegisterScreen";
import ForgotPasswordScreen from "./screens/ForgotPasswordScreen";
import TwoFactorVerifyScreen from "./screens/TwoFactorVerifyScreen";
import { authCallbacks } from "./lib/authCallbacks";

// Dashboard Screens
import GuestDashboardScreen from "./screens/GuestDashboardScreen";
import HostDashboardScreen from "./screens/HostDashboardScreen";
import AdminNavigator from "./screens/admin/AdminNavigator";
import AdminUsuariosScreen from "./screens/admin/AdminUsuariosScreen";
import AdminPropiedadesScreen from "./screens/admin/AdminPropiedadesScreen";
import BanerDashboardScreen from "./screens/BanerDashboardScreen";

// Shared Screens
import ProfileScreen from "./screens/ProfileScreen";
import NotificationsScreen from "./screens/NotificationsScreen";
import EditProfileScreen from "./screens/EditProfileScreen";
import PrivacySecurityScreen from "./screens/PrivacySecurityScreen";
import ReviewsScreen from "./screens/ReviewsScreen";
import ChangePasswordScreen from "./screens/ChangePasswordScreen";
import TwoFactorScreen from "./screens/TwoFactorScreen";
import ActiveSessionsScreen from "./screens/ActiveSessionsScreen";
import CreatePropertyScreen from "./screens/CreatePropertyScreen";
import HomeScreen from "./screens/HomeScreen";
import HostPropertiesScreen from "./screens/HostPropertiesScreen";
import FavoritesScreen from "./screens/FavoritesScreen";
import ReservationsScreen from "./screens/ReservationsScreen";
import HomeDetailScreen from "./screens/HomeDetailScreen";
import CheckoutScreen from "./screens/CheckoutScreen";
import ReservationDetailScreen from "./screens/ReservationDetailScreen";
import MapSearchScreen from "./screens/MapSearchScreen";
import HostWithdrawalsScreen from "./screens/HostWithdrawalsScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

// Stack de Inicio para Huéspedes (permite navegar a detalle)
function GuestHomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Home" component={HomeScreen} />
      <Stack.Screen 
        name="HomeDetail" 
        component={HomeDetailScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Checkout"
        component={CheckoutScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function SearchHomeStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen
        name="MapSearch"
        component={MapSearchScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="HomeDetail"
        component={HomeDetailScreen}
        options={{ headerShown: false }}
      />
      <Stack.Screen
        name="Checkout"
        component={CheckoutScreen}
        options={{ headerShown: false }}
      />
    </Stack.Navigator>
  );
}

function ReservationsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ReservationsList" component={ReservationsScreen} />
      <Stack.Screen name="ReservationDetail" component={ReservationDetailScreen} />
    </Stack.Navigator>
  );
}

function FavoritesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="FavoritesList" component={FavoritesScreen} />
      <Stack.Screen name="HomeDetail" component={HomeDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

function HostPropertiesStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HostPropertiesList" component={HostPropertiesScreen} />
      <Stack.Screen name="CreateProperty" component={CreatePropertyScreen} />
      <Stack.Screen name="HomeDetail" component={HomeDetailScreen} options={{ headerShown: false }} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} options={{ headerShown: false }} />
    </Stack.Navigator>
  );
}

function GuestDashboardStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="GuestDashboardProfile" component={GuestDashboardScreen} />
      <Stack.Screen name="ProfileFromDashboard" component={ProfileScreen} />
    </Stack.Navigator>
  );
}

function HostDashboardStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HostDashboard" component={HostDashboardScreen} />
      <Stack.Screen name="ProfileFromDashboard" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="CreateProperty" component={CreatePropertyScreen} />
    </Stack.Navigator>
  );
}

function HostWithdrawalsStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="HostWithdrawalsList" component={HostWithdrawalsScreen} />
    </Stack.Navigator>
  );
}

function AdminDashboardStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="AdminDashboardMain" component={AdminNavigator} />
      <Stack.Screen name="ProfileFromDashboard" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
    </Stack.Navigator>
  );
}

function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ProfileMain" component={ProfileScreen} />
      <Stack.Screen name="EditProfile" component={EditProfileScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="PrivacySecurity" component={PrivacySecurityScreen} />
      <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
      <Stack.Screen name="TwoFactor" component={TwoFactorScreen} />
      <Stack.Screen name="ActiveSessions" component={ActiveSessionsScreen} />
      <Stack.Screen name="Reviews" component={ReviewsScreen} />
    </Stack.Navigator>
  );
}

// Navegación para Huéspedes (GUEST)
function GuestTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#ea580c",
        tabBarInactiveTintColor: "#94a3b8",
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerShown: true,
        headerStyle: { backgroundColor: "#ffffff" },
        headerTintColor: "#1e293b",
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={GuestHomeStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="home" size={size} color={color} />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate("Inicio", {
              screen: "Home",
              params: { resetHomeToken: Date.now() },
            });
          },
        })}
      />
      <Tab.Screen
        name="Buscar"
        component={SearchHomeStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="search" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Favoritos"
        component={FavoritesStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="heart" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Reservas"
        component={ReservationsStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="calendar" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Perfil"
        component={ProfileStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// Navegación para Anfitriones (HOST)
function HostTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#ea580c",
        tabBarInactiveTintColor: "#94a3b8",
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerShown: true,
        headerStyle: { backgroundColor: "#ffffff" },
        headerTintColor: "#1e293b",
      }}
    >
      <Tab.Screen
        name="Inicio"
        component={HomeScreen}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="home" size={size} color={color} />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate("Inicio", { resetHomeToken: Date.now() });
          },
        })}
      />
      <Tab.Screen
        name="Dashboard"
        component={HostDashboardStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="bar-chart-2" size={size} color={color} />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate('Dashboard', { screen: 'HostDashboard' });
          },
        })}
      />
      <Tab.Screen
        name="Propiedades"
        component={HostPropertiesStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="grid" size={size} color={color} />
          ),
        }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            navigation.navigate('Propiedades', { screen: 'HostPropertiesList' });
          },
        })}
      />
      <Tab.Screen
        name="Retiros"
        component={HostWithdrawalsStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="dollar-sign" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Perfil"
        component={ProfileStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

// Navegación para Administradores (ADMIN, BANER, SUPERADMIN)
function AdminTabs({ role }: { role: UserRole }) {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#ea580c",
        tabBarInactiveTintColor: "#94a3b8",
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        headerShown: true,
        headerStyle: { backgroundColor: "#ffffff" },
        headerTintColor: "#1e293b",
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={AdminDashboardStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="bar-chart-2" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name={role === UserRole.BANER ? "Banners" : "Usuarios"}
        component={role === UserRole.BANER ? BanerDashboardScreen : AdminUsuariosScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Feather
              name={role === UserRole.BANER ? "image" : "users"}
              size={size}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Propiedades"
        component={role === UserRole.BANER ? HomeScreen : AdminPropiedadesScreen}
        options={{
          tabBarIcon: ({ color, size }) => (
            <Feather name="grid" size={size} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Perfil"
        component={ProfileStack}
        options={{
          headerShown: false,
          tabBarIcon: ({ color, size }) => (
            <Feather name="user" size={size} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('guest');
  const [twoFactorPending, setTwoFactorPending] = useState(false);
  // Ref para saltarse la verificacion 2FA una vez que el usuario ya verifico
  const twoFactorVerifiedRef = React.useRef(false);
  console.log("[App] Componente montado");

  const isInvalidRefreshTokenError = (value: unknown) => {
    const message =
      typeof value === "string"
        ? value
        : typeof value === "object" && value !== null && "message" in value
        ? String((value as { message?: unknown }).message ?? "")
        : "";

    const normalized = message.toLowerCase();
    return (
      normalized.includes("invalid refresh token") ||
      normalized.includes("refresh_token_not_found") ||
      normalized.includes("refresh token not found")
    );
  };

  useEffect(() => {
    checkSupabaseConnectivity().then((result) => {
      console.log("[App] Supabase connectivity startup check:", {
        url: resolvedSupabaseUrl,
        ok: result.ok,
        status: result.status,
        error: result.error,
      });
    });

    // Verificar sesión actual con manejo de errores
    supabase.auth.getSession().then(async ({ data: { session }, error }) => {
      if (error) {
        if (isInvalidRefreshTokenError(error)) {
          console.warn('[App] Sesion expirada o invalida, limpiando credenciales locales...');
          await clearSupabaseSession();
          await supabase.auth.signOut();
        } else {
          console.error('[App] Error al obtener sesion:', error);
        }
        setLoading(false);
        return;
      }
      
      if (session) {
        console.log('[App] Sesión encontrada, cargando rol...');
        loadUserRole(session.user.id);
      } else {
        console.log('[App] No hay sesión, mostrando pantallas de auth');
        setLoading(false);
      }
    }).catch(async (err) => {
      if (isInvalidRefreshTokenError(err)) {
        console.warn('[App] Sesion invalida detectada en verificacion, limpiando credenciales locales...');
        await clearSupabaseSession();
        await supabase.auth.signOut();
      } else {
        console.error('[App] Error inesperado al verificar sesion:', err);
      }
      setLoading(false);
    });

    // Escuchar cambios en la autenticación
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('[App] Auth state change:', event);
        if (event === "SIGNED_IN" && session) {
          console.log('[App] Usuario autenticado, cargando rol...');
          await loadUserRole(session.user.id);
        } else if (event === "SIGNED_OUT") {
          console.log('[App] Usuario salió, limpiando estado');
          setIsAuthenticated(false);
          setUserRole(null);
          setLoading(false);
        } else if (event === "TOKEN_REFRESHED" && session) {
          console.log('[App] Token refrescado exitosamente');
        } else if (event === "USER_UPDATED" && session) {
          console.log('[App] Usuario actualizado');
        }
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const loadUserRole = async (userId: string) => {
    try {
      console.log('[App] Consultando rol del usuario en Supabase...');
      const { data, error } = await supabase
        .from("User")
        .select("role, two_factor_enabled")
        .eq("id", userId)
        .maybeSingle();

      if (error) throw error;

      if (data && data.role) {
        // Si 2FA está activo y aún no fue verificado en esta sesión, pausar el login
        if (data.two_factor_enabled && !twoFactorVerifiedRef.current) {
          console.log('[App] 2FA requerido, esperando verificación...');
          // Registrar callback para cuando TwoFactorVerifyScreen complete la verificación
          authCallbacks.onTwoFactorVerified = () => {
            twoFactorVerifiedRef.current = true;
            authCallbacks.onTwoFactorVerified = undefined;
            setTwoFactorPending(false);
            loadUserRole(userId);
          };
          setTwoFactorPending(true);
          setLoading(false);
          return;
        }

        console.log('[App] Rol encontrado:', data.role);
        const role = data.role as UserRole;
        setUserRole(role);
        setViewMode(role === UserRole.HOST ? 'host' : 'guest');
        setIsAuthenticated(true);
        setTwoFactorPending(false);
      } else {
        console.warn("[App] Usuario no encontrado en tabla User, usando rol por defecto GUEST");
        setUserRole(UserRole.GUEST);
        setIsAuthenticated(true);
        setTwoFactorPending(false);
      }
    } catch (error) {
      console.error("[App] Error al cargar rol del usuario:", error);
      setUserRole(UserRole.GUEST);
      setIsAuthenticated(true);
      setTwoFactorPending(false);
    } finally {
      setLoading(false);
      console.log('[App] Finalizó carga de rol, loading:', loading);
    }
  };

  if (loading) {
    console.log('[App] Mostrando splash animado, loading:', loading);
    return <AnimatedSplash />;
  }

  // Determinar qué navegación mostrar según el rol
  const getDashboardByRole = () => {
    if (userRole === UserRole.HOST) {
      return viewMode === 'host' ? <HostTabs /> : <GuestTabs />;
    }
    switch (userRole) {
      case UserRole.GUEST:
        return <GuestTabs />;
      case UserRole.ADMIN:
      case UserRole.BANER:
      case UserRole.SUPERADMIN:
        return <AdminTabs role={userRole} />;
      default:
        return <GuestTabs />;
    }
  };

  return (
    <AppModeContext.Provider value={{ userRole, viewMode, setViewMode }}>
      <NavigationContainer>
        <StatusBar style="dark" />
        {isAuthenticated ? (
          getDashboardByRole()
        ) : twoFactorPending ? (
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="TwoFactorVerify" component={TwoFactorVerifyScreen} />
          </Stack.Navigator>
        ) : (
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
            }}
          >
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Register" component={RegisterScreen} />
            <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
            <Stack.Screen name="TwoFactorVerify" component={TwoFactorVerifyScreen} />
          </Stack.Navigator>
        )}
      </NavigationContainer>
    </AppModeContext.Provider>
  );
}
