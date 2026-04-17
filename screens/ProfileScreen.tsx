import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Linking,
} from "react-native";
import { AnimatedSplash } from '../components';
import { useAppMode } from '../lib/AppModeContext';
import { Feather } from "@expo/vector-icons";
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { supabase, getPublicImageUrl } from "../lib/supabase";
import { getBankName } from '../constants/banks';
import { User, UserRole } from "../types";

interface ProfileScreenProps {
  navigation?: any;
}

export default function ProfileScreen({ navigation }: ProfileScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [withdrawalBank, setWithdrawalBank] = useState('');
  const [withdrawalAccount, setWithdrawalAccount] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const { userRole: realRole, viewMode, setViewMode } = useAppMode();

  useEffect(() => {
    loadUserProfile();
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      loadUserProfile();
    }, [])
  );

  const loadUserProfile = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        const metadata = (userData.user.user_metadata as Record<string, unknown>) || {};
        const { data: userProfile } = await supabase
          .from("User")
          .select("*")
          .eq("id", userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
        }

        setWithdrawalBank(String(metadata.withdrawalBank || ''));
        setWithdrawalAccount(String(metadata.withdrawalAccount || ''));
      }
    } catch (error) {
      console.error("Error al cargar perfil:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleChangeAvatar = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galería para cambiar la foto de perfil.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

    setUploadingAvatar(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const userId = sessionData?.session?.user?.id;
      if (!userId) throw new Error('No hay sesión activa.');

      const timestamp = Date.now();
      const filePath = `profiles/${userId}-${timestamp}.${ext}`;

      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = reject;
        reader.readAsArrayBuffer(blob);
      });

      const { error: uploadError } = await supabase.storage
        .from('images')
        .upload(filePath, arrayBuffer, { contentType: mimeType, upsert: true });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage
        .from('images')
        .getPublicUrl(filePath);

      const publicUrl = `${urlData.publicUrl}?t=${Date.now()}`;

      const { error: updateError } = await supabase
        .from('User')
        .update({ profileImage: publicUrl })
        .eq('id', userId);

      if (updateError) throw updateError;

      setUser(prev => prev ? { ...prev, profileImage: publicUrl } : prev);
      Alert.alert('Listo', 'Foto de perfil actualizada correctamente.');
    } catch (err: any) {
      const rawMessage = String(err?.message || '');
      const normalizedMessage = rawMessage.toLowerCase();
      if (
        normalizedMessage.includes('row-level security') ||
        normalizedMessage.includes('violates row-level security')
      ) {
        Alert.alert(
          'Permisos de almacenamiento',
          'El bucket images no tiene políticas RLS para subir en profiles/. Aplica el script fix-storage-images-profile-rls.sql en Supabase y vuelve a intentar.'
        );
      } else {
        Alert.alert('Error', rawMessage || 'No se pudo subir la foto.');
      }
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert(
      "Cerrar Sesión",
      "¿Estás seguro de que deseas cerrar sesión?",
      [
        {
          text: "Cancelar",
          style: "cancel",
        },
        {
          text: "Cerrar Sesión",
          style: "destructive",
          onPress: async () => {
            try {
              await supabase.auth.signOut();
            } catch (error) {
              console.error("Error al cerrar sesión:", error);
              Alert.alert("Error", "No se pudo cerrar sesión");
            }
          },
        },
      ]
    );
  };

  const handleHelpAndSupport = async () => {
    const helpUrl = 'https://zerkka.online/ayuda';

    try {
      const canOpen = await Linking.canOpenURL(helpUrl);
      if (!canOpen) {
        Alert.alert('No disponible', 'No se pudo abrir el enlace de ayuda en este dispositivo.');
        return;
      }

      await Linking.openURL(helpUrl);
    } catch (error) {
      console.error('Error abriendo ayuda y soporte:', error);
      Alert.alert('Error', 'No se pudo abrir la página de ayuda y soporte.');
    }
  };

  const getRoleLabel = (role: UserRole) => {
    const roleLabels: Record<UserRole, string> = {
      [UserRole.GUEST]: "Huésped",
      [UserRole.HOST]: "Anfitrión",
      [UserRole.ADMIN]: "Administrador",
      [UserRole.BANER]: "Baner",
      [UserRole.SUPERADMIN]: "Super Administrador",
    };
    return roleLabels[role];
  };

  const getRoleColor = (role: UserRole) => {
    const roleColors: Record<UserRole, string> = {
      [UserRole.GUEST]: "#3b82f6",
      [UserRole.HOST]: "#10b981",
      [UserRole.ADMIN]: "#f59e0b",
      [UserRole.BANER]: "#8b5cf6",
      [UserRole.SUPERADMIN]: "#ef4444",
    };
    return roleColors[role];
  };

  const showWithdrawalInfo = realRole === UserRole.HOST && viewMode === 'host';

  if (loading) return <AnimatedSplash />;

  return (
    <ScrollView style={styles.container}>
      {/* Logo */}
      <View style={styles.logoContainer}>
        <Image
          source={require('../assets/zercalogo.webp')}
          style={styles.logo}
          resizeMode="contain"
        />
      </View>
      
      {/* Header con Avatar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.avatarContainer}
          onPress={handleChangeAvatar}
          disabled={uploadingAvatar}
          activeOpacity={0.85}
        >
          <View style={styles.avatar}>
            {uploadingAvatar ? (
              <ActivityIndicator size="large" color="#ffffff" />
            ) : user?.profileImage ? (
              <Image
                source={{ uri: getPublicImageUrl(user.profileImage) || user.profileImage }}
                style={styles.avatarImage}
              />
            ) : (
              <Feather name="user" size={60} color="#ffffff" />
            )}
          </View>
          <View style={styles.avatarEditBadge}>
            <Feather name="edit-2" size={14} color="#ffffff" />
          </View>
        </TouchableOpacity>
        <Text style={styles.welcomeText}>Hola, Panel de Perfil</Text>
        <Text style={styles.name}>
          {user?.firstName} {user?.lastName}
        </Text>
        <View
          style={[
            styles.roleBadge,
            { backgroundColor: getRoleColor(user?.role || UserRole.GUEST) },
          ]}
        >
          <Text style={styles.roleText}>{getRoleLabel(user?.role || UserRole.GUEST)}</Text>
        </View>
      </View>

      {/* Información Personal */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Información Personal</Text>

        <View style={styles.infoItem}>
          <View style={styles.infoIconContainer}>
            <Feather name="mail" size={20} color="#64748b" />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{user?.email}</Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <View style={styles.infoIconContainer}>
            <Feather name="phone" size={20} color="#64748b" />
          </View>
          <View style={styles.infoContent}>
            <Text style={styles.infoLabel}>Teléfono</Text>
            <Text style={styles.infoValue}>
              {user?.phoneNumber || "No especificado"}
            </Text>
          </View>
        </View>

        {showWithdrawalInfo && (
          <View style={styles.infoItem}>
            <View style={styles.infoIconContainer}>
              <Feather name="credit-card" size={20} color="#64748b" />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Método de retiro</Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                Banco: {withdrawalBank ? getBankName(withdrawalBank) : 'No configurado'}
              </Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                Cuenta: {withdrawalAccount || 'No configurada'}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* Opciones */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Configuración</Text>

        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => navigation?.navigate('EditProfile')}
        >
          <Feather name="edit" size={20} color="#64748b" />
          <Text style={styles.menuText}>Editar Perfil</Text>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.menuItem}
          onPress={() => navigation?.navigate('Notifications')}
        >
          <Feather name="bell" size={20} color="#64748b" />
          <Text style={styles.menuText}>Notificaciones</Text>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation?.navigate('PrivacySecurity')}
        >
          <Feather name="lock" size={20} color="#64748b" />
          <Text style={styles.menuText}>Privacidad y Seguridad</Text>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.menuItem} onPress={handleHelpAndSupport}>
          <Feather name="help-circle" size={20} color="#64748b" />
          <Text style={styles.menuText}>Ayuda y Soporte</Text>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation?.navigate('Reviews')}
        >
          <Feather name="star" size={20} color="#64748b" />
          <Text style={styles.menuText}>Mis Reseñas</Text>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>
      </View>

      {/* Toggle modo Host / Huésped — solo visible para usuarios HOST */}
      {realRole === UserRole.HOST && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Modo de uso</Text>
          <View style={styles.modeToggleRow}>
            <TouchableOpacity
              style={[
                styles.modeToggleBtn,
                viewMode === 'guest' && styles.modeToggleBtnActive,
              ]}
              onPress={() => setViewMode('guest')}
              activeOpacity={0.8}
            >
              <Feather
                name="search"
                size={18}
                color={viewMode === 'guest' ? '#ffffff' : '#64748b'}
              />
              <Text
                style={[
                  styles.modeToggleBtnText,
                  viewMode === 'guest' && styles.modeToggleBtnTextActive,
                ]}
              >
                Modo Huésped
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.modeToggleBtn,
                viewMode === 'host' && styles.modeToggleBtnActive,
              ]}
              onPress={() => setViewMode('host')}
              activeOpacity={0.8}
            >
              <Feather
                name="home"
                size={18}
                color={viewMode === 'host' ? '#ffffff' : '#64748b'}
              />
              <Text
                style={[
                  styles.modeToggleBtnText,
                  viewMode === 'host' && styles.modeToggleBtnTextActive,
                ]}
              >
                Modo Anfitrión
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Botón de Cerrar Sesión */}
      <View style={styles.section}>
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Feather name="log-out" size={20} color="#ef4444" />
          <Text style={styles.logoutText}>Cerrar Sesión</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerText}>Xerkka Mobile v1.0.0</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  logoContainer: {
    alignItems: "center",
    paddingVertical: 12,
    backgroundColor: "#ffffff",
  },
  logo: {
    width: 150,
    height: 75,
  },
  header: {
    backgroundColor: "#ffffff",
    paddingTop: 20,
    paddingBottom: 30,
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  avatarContainer: {
    marginBottom: 16,
    position: 'relative',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#ea580c',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  avatar: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#ea580c",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 4,
    borderColor: "#fed7aa",
    overflow: "hidden",
  },
  avatarImage: {
    width: "100%",
    height: "100%",
  },
  name: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 8,
  },
  roleBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  roleText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  section: {
    backgroundColor: "#ffffff",
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 20,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: "#e2e8f0",
  },
  welcomeText: {
    fontSize: 14,
    color: "#ea580c",
    marginBottom: 12,
    fontWeight: "500",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 16,
  },
  infoItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  infoIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#f1f5f9",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 12,
    color: "#94a3b8",
    marginBottom: 2,
  },
  infoValue: {
    fontSize: 16,
    color: "#1e293b",
    fontWeight: "500",
  },
  menuItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
  },
  modeToggleRow: {
    flexDirection: 'row',
    gap: 10,
  },
  modeToggleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  modeToggleBtnActive: {
    backgroundColor: '#ea580c',
    borderColor: '#ea580c',
  },
  modeToggleBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#64748b',
  },
  modeToggleBtnTextActive: {
    color: '#ffffff',
  },
  menuText: {
    flex: 1,
    fontSize: 16,
    color: "#1e293b",
    marginLeft: 12,
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
    borderWidth: 1,
    borderColor: "#fee2e2",
    borderRadius: 12,
    backgroundColor: "#fef2f2",
  },
  logoutText: {
    fontSize: 16,
    color: "#ef4444",
    fontWeight: "600",
    marginLeft: 8,
  },
  footer: {
    alignItems: "center",
    paddingVertical: 24,
  },
  footerText: {
    fontSize: 12,
    color: "#94a3b8",
  },
});
