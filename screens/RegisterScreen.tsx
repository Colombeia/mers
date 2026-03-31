import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Modal,
  FlatList,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { supabase } from '../lib/supabase';
import { UserRole } from '../types';

type EstadoOption = {
  code: string;
  label: string;
};

const ESTADOS: EstadoOption[] = [
  { code: 'AM', label: 'Amazonas' },
  { code: 'AN', label: 'Anzoátegui' },
  { code: 'AP', label: 'Apure' },
  { code: 'AR', label: 'Aragua' },
  { code: 'BA', label: 'Barinas' },
  { code: 'BO', label: 'Bolívar' },
  { code: 'CA', label: 'Carabobo' },
  { code: 'CO', label: 'Cojedes' },
  { code: 'DA', label: 'Delta Amacuro' },
  { code: 'CC', label: 'Distrito Capital' },
  { code: 'FA', label: 'Falcón' },
  { code: 'GU', label: 'Guárico' },
  { code: 'LA', label: 'Lara' },
  { code: 'ME', label: 'Mérida' },
  { code: 'MI', label: 'Miranda' },
  { code: 'MO', label: 'Monagas' },
  { code: 'NE', label: 'Nueva Esparta' },
  { code: 'PO', label: 'Portuguesa' },
  { code: 'SU', label: 'Sucre' },
  { code: 'TA', label: 'Táchira' },
  { code: 'TR', label: 'Trujillo' },
  { code: 'VA', label: 'Vargas' },
  { code: 'YA', label: 'Yaracuy' },
  { code: 'ZU', label: 'Zulia' },
];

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

  const rawApiBaseUrl =
    process.env.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    process.env.EXPO_PUBLIC_API_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    manifestExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_BASE_URL?.trim() ||
    appJsonExtra?.EXPO_PUBLIC_API_URL?.trim() ||
    '';

  return rawApiBaseUrl.replace(/\/+$/, '');
};

export default function RegisterScreen({ navigation }: any) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [estado, setEstado] = useState('');
  const [loading, setLoading] = useState(false);
  const [showEstadoModal, setShowEstadoModal] = useState(false);
  const selectedEstadoLabel =
    ESTADOS.find((item) => item.code === estado)?.label || '';

  const handleRegister = async () => {
    if (!selectedRole) {
      Alert.alert('Error', 'Por favor selecciona si eres huésped o anfitrión');
      return;
    }

    if (selectedRole !== UserRole.GUEST && selectedRole !== UserRole.HOST) {
      Alert.alert('Error', 'Rol inválido para registro.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedPhoneNumber = phoneNumber.trim();

    if (
      !normalizedFirstName ||
      !normalizedLastName ||
      !normalizedEmail ||
      !password ||
      !normalizedPhoneNumber ||
      !estado
    ) {
      Alert.alert('Error', 'Por favor completa todos los campos');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
      return;
    }

    setLoading(true);
    try {
      const apiBaseUrl = getApiBaseUrl();
      if (!apiBaseUrl) {
        throw new Error('Configuración faltante: EXPO_PUBLIC_API_BASE_URL o EXPO_PUBLIC_API_URL');
      }

      const response = await fetch(`${apiBaseUrl}/api/auth/register-mobile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: normalizedEmail,
          password,
          firstName: normalizedFirstName,
          lastName: normalizedLastName,
          phoneNumber: normalizedPhoneNumber,
          stateCode: estado,
          role: selectedRole,
        }),
      });

      const rawResponseText = await response.text();
      let result: any = null;
      try {
        result = rawResponseText ? JSON.parse(rawResponseText) : null;
      } catch {
        result = null;
      }

      if (!response.ok || result?.success === false) {
        const endpointUrl = `${apiBaseUrl}/api/auth/register-mobile`;
        const trimmedText = rawResponseText?.trim() || '';
        const plainTextMessage =
          trimmedText && !trimmedText.startsWith('<!DOCTYPE')
            ? trimmedText.slice(0, 220)
            : '';
        const backendMessage =
          typeof result?.message === 'string'
            ? result.message
            : plainTextMessage || 'No se pudo completar el registro.';

        if (response.status === 404) {
          throw new Error(
            `Endpoint no disponible (404): ${endpointUrl}. Debes desplegar ese endpoint en tu backend.`
          );
        }

        if (response.status === 400) {
          throw new Error(backendMessage || 'Datos inválidos.');
        }

        if (response.status === 409) {
          throw new Error(backendMessage || 'Ese correo ya está registrado.');
        }

        if (response.status === 500) {
          throw new Error(backendMessage || 'Error interno del servidor.');
        }

        throw new Error(backendMessage);
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      const signInMessage = String(signInError?.message || '').toLowerCase();
      const requiresEmailConfirmation =
        !!result?.requiresEmailConfirmation ||
        signInMessage.includes('email not confirmed');

      if (requiresEmailConfirmation) {
        Alert.alert(
          'Registro completado',
          'Tu cuenta fue creada y te enviamos un correo de bienvenida/confirmación. Revisa tu bandeja de entrada y spam.',
          [{ text: 'OK', onPress: () => navigation.navigate('Login', { isLogin: true }) }]
        );
        return;
      }

      if (signInError) {
        Alert.alert(
          'Registro completado',
          'Tu cuenta fue creada correctamente, pero no pudimos iniciar sesión automáticamente. Intenta iniciar sesión manualmente.',
          [{ text: 'OK', onPress: () => navigation.navigate('Login', { isLogin: true }) }]
        );
        return;
      }

      Alert.alert('Éxito', 'Cuenta creada correctamente. Bienvenido a Zerkka.');
    } catch (error: any) {
      const message = String(error?.message || '');
      if (message.includes('Network request failed')) {
        Alert.alert(
          'Error',
          'No pudimos conectar con el backend de registro. Verifica EXPO_PUBLIC_API_BASE_URL o EXPO_PUBLIC_API_URL y tu conexión.'
        );
      } else {
        Alert.alert('Error', message || 'Ocurrió un error al crear la cuenta');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require('../assets/zercalogo.webp')}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Role Selection */}
        <View style={styles.roleContainer}>
          <TouchableOpacity
            style={[
              styles.roleCard,
              selectedRole === UserRole.GUEST && styles.roleCardSelected,
            ]}
            onPress={() => setSelectedRole(UserRole.GUEST)}
          >
            <View style={[styles.roleIcon, { backgroundColor: '#FFF4E6' }]}>
              <Feather name="user" size={24} color="#FF7043" />
            </View>
            <View style={styles.roleTextContainer}>
              <Text style={styles.roleTitle}>Soy Huésped</Text>
              <Text style={styles.roleSubtitle}>Busca y reserva alojamientos vacacionales</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.roleCard,
              selectedRole === UserRole.HOST && styles.roleCardSelected,
            ]}
            onPress={() => setSelectedRole(UserRole.HOST)}
          >
            <View style={[styles.roleIcon, { backgroundColor: '#E8F5E9' }]}>
              <Feather name="home" size={24} color="#34C759" />
            </View>
            <View style={styles.roleTextContainer}>
              <Text style={styles.roleTitle}>Soy Anfitrión</Text>
              <Text style={styles.roleSubtitle}>Publica y gestiona tus propiedades</Text>
            </View>
            <Feather name="chevron-right" size={20} color="#94A3B8" />
          </TouchableOpacity>
        </View>

        {/* Form */}
        <View style={styles.form}>
          <View style={styles.rowInputs}>
            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.label}>Nombre</Text>
              <TextInput
                style={styles.input}
                placeholder="Juan"
                placeholderTextColor="#94a3b8"
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
              />
            </View>

            <View style={[styles.inputContainer, { flex: 1 }]}>
              <Text style={styles.label}>Apellido</Text>
              <TextInput
                style={styles.input}
                placeholder="Pérez"
                placeholderTextColor="#94a3b8"
                value={lastName}
                onChangeText={setLastName}
                autoCapitalize="words"
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Correo Electrónico</Text>
            <TextInput
              style={styles.input}
              placeholder="juan@ejemplo.com"
              placeholderTextColor="#94a3b8"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Contraseña</Text>
            <TextInput
              style={styles.input}
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#94a3b8"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Teléfono</Text>
            <TextInput
              style={styles.input}
              placeholder="0414-1234567"
              placeholderTextColor="#94a3b8"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Estado</Text>
            <TouchableOpacity
              style={styles.input}
              onPress={() => setShowEstadoModal(true)}
            >
              <Text style={[styles.inputText, !estado && { color: '#94a3b8' }]}>
                {selectedEstadoLabel || 'Seleccionar...'}
              </Text>
              <Feather name="chevron-down" size={20} color="#94a3b8" />
            </TouchableOpacity>
          </View>

          <Modal
            visible={showEstadoModal}
            transparent={true}
            animationType="slide"
          >
            <View style={styles.modalContainer}>
              <View style={styles.modalContent}>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Selecciona tu estado</Text>
                  <TouchableOpacity onPress={() => setShowEstadoModal(false)}>
                    <Feather name="x" size={24} color="#1E293B" />
                  </TouchableOpacity>
                </View>
                <FlatList
                  data={ESTADOS}
                  keyExtractor={(item) => item.code}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.estadoItem}
                      onPress={() => {
                        setEstado(item.code);
                        setShowEstadoModal(false);
                      }}
                    >
                      <Text style={styles.estadoItemText}>{item.label}</Text>
                      {estado === item.code && (
                        <Feather name="check" size={20} color="#FF7043" />
                      )}
                    </TouchableOpacity>
                  )}
                />
              </View>
            </View>
          </Modal>

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Cargando...' : 'Comenzar'}
            </Text>
          </TouchableOpacity>

          <Text style={styles.termsText}>
            Al continuar, aceptas nuestros Términos y Condiciones
          </Text>
        </View>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
        >
          <Text style={styles.backButtonText}>
            ¿Ya tienes cuenta? <Text style={styles.backButtonLink}>Inicia sesión</Text>
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    paddingTop: 50,
    paddingHorizontal: 20,
    alignItems: 'center',
    marginBottom: 30,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: {
    width: 120,
    height: 60,
  },
  roleContainer: {
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 12,
  },
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  roleCardSelected: {
    borderColor: '#FF7043',
    backgroundColor: '#FFF5F2',
  },
  roleIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
  },
  roleTextContainer: {
    flex: 1,
  },
  roleTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  roleSubtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  form: {
    paddingHorizontal: 20,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
  },
  inputContainer: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E3A8A',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 14,
    fontSize: 15,
    color: '#1E293B',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputText: {
    color: '#1E293B',
    fontSize: 15,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
  },
  estadoItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  estadoItemText: {
    fontSize: 15,
    color: '#1E293B',
  },
  button: {
    backgroundColor: '#FF7043',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#FF7043',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  termsText: {
    textAlign: 'center',
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 16,
    paddingHorizontal: 20,
  },
  backButton: {
    marginTop: 20,
    alignItems: 'center',
  },
  backButtonText: {
    fontSize: 14,
    color: '#64748b',
  },
  backButtonLink: {
    color: '#FF7043',
    fontWeight: '600',
  },
});
