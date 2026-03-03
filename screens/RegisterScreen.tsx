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
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { UserRole } from '../types';

export default function RegisterScreen({ navigation }: any) {
  const [selectedRole, setSelectedRole] = useState<UserRole | null>(null);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [estado, setEstado] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [loading, setLoading] = useState(false);
  const [showEstadoModal, setShowEstadoModal] = useState(false);

  const estados = [
    'Amazonas', 'Anzoátegui', 'Apure', 'Aragua', 'Barinas',
    'Bolívar', 'Carabobo', 'Cojedes', 'Delta Amacuro', 'Distrito Capital',
    'Falcón', 'Guárico', 'Lara', 'Mérida', 'Miranda',
    'Monagas', 'Nueva Esparta', 'Portuguesa', 'Sucre', 'Táchira',
    'Trujillo', 'Vargas', 'Yaracuy', 'Zulia'
  ];

  const handleRegister = async () => {
    if (!selectedRole) {
      Alert.alert('Error', 'Por favor selecciona si eres huésped o anfitrión');
      return;
    }

    if (!firstName || !lastName || !email || !password || !phoneNumber || !estado || !municipio) {
      Alert.alert('Error', 'Por favor completa todos los campos');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres');
      return;
    }

    setLoading(true);
    try {
      // Registrar en Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (authError) throw authError;

      if (authData.user) {
        // Crear perfil de usuario en la tabla User
        const { error: profileError } = await supabase
          .from('User')
          .insert([
            {
              id: authData.user.id,
              email: email,
              firstName: firstName,
              lastName: lastName,
              phoneNumber: phoneNumber,
              role: selectedRole,
            },
          ]);

        if (profileError) {
          console.error('Error al crear perfil:', profileError);
          Alert.alert('Advertencia', 'Cuenta creada pero hubo un problema al guardar tu perfil. Por favor, intenta iniciar sesión.');
        } else {
          Alert.alert(
            'Éxito',
            'Cuenta creada correctamente. Revisa tu email para confirmar tu cuenta.',
            [{ text: 'OK', onPress: () => navigation.navigate('Login', { isLogin: true }) }]
          );
        }
      }
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Ocurrió un error al crear la cuenta');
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
            <View style={styles.logoBox}>
              <Text style={styles.logoText}>Z</Text>
            </View>
            <Text style={styles.brandName}>ZERKKA</Text>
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
                {estado || 'Seleccionar...'}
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
                  data={estados}
                  keyExtractor={(item) => item}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.estadoItem}
                      onPress={() => {
                        setEstado(item);
                        setShowEstadoModal(false);
                      }}
                    >
                      <Text style={styles.estadoItemText}>{item}</Text>
                      {estado === item && (
                        <Feather name="check" size={20} color="#FF7043" />
                      )}
                    </TouchableOpacity>
                  )}
                />
              </View>
            </View>
          </Modal>

          <View style={styles.inputContainer}>
            <Text style={styles.label}>Municipio</Text>
            <TextInput
              style={styles.input}
              placeholder="Seleccionar..."
              placeholderTextColor="#94a3b8"
              value={municipio}
              onChangeText={setMunicipio}
            />
          </View>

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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBox: {
    width: 50,
    height: 50,
    backgroundColor: '#FF7043',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoText: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  brandName: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#1E3A8A',
    letterSpacing: 1,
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
