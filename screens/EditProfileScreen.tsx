import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  SafeAreaView,
  Image,
  Modal,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { VENEZUELAN_BANKS, getBankName } from '../constants/banks';
import { User } from '../types';

interface EditProfileScreenProps {
  navigation: any;
}

export default function EditProfileScreen({ navigation }: EditProfileScreenProps) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [cedulaOrRif, setCedulaOrRif] = useState('');
  const [withdrawalBank, setWithdrawalBank] = useState('');
  const [withdrawalAccount, setWithdrawalAccount] = useState('');
  const [showBankPicker, setShowBankPicker] = useState(false);

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        const metadata = (userData.user.user_metadata as Record<string, unknown>) || {};
        const { data: userProfile } = await supabase
          .from('User')
          .select('*')
          .eq('id', userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
          setFirstName(userProfile.firstName || '');
          setLastName(userProfile.lastName || '');
          setPhoneNumber(userProfile.phoneNumber || '');
        }

        setCedulaOrRif(String(metadata.cedulaOrRif || ''));
        setWithdrawalBank(String(metadata.withdrawalBank || ''));
        setWithdrawalAccount(String(metadata.withdrawalAccount || ''));
      }
    } catch (error) {
      console.error('Error al cargar perfil:', error);
      Alert.alert('Error', 'No se pudo cargar el perfil');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Validación', 'El nombre y apellido son requeridos');
      return;
    }

    setSaving(true);
    try {
      const { error } = await supabase
        .from('User')
        .update({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phoneNumber: phoneNumber.trim() || null,
        })
        .eq('id', user?.id);

      if (error) {
        console.error('Error al actualizar perfil:', error);
        Alert.alert('Error', `No se pudo guardar los cambios: ${error.message}`);
        return;
      }

      const { error: metadataError } = await supabase.auth.updateUser({
        data: {
          cedulaOrRif: cedulaOrRif.trim(),
          withdrawalBank: withdrawalBank.trim(),
          withdrawalAccount: withdrawalAccount.trim(),
        },
      });

      if (metadataError) {
        console.warn('Error al guardar método de retiro en metadata:', metadataError);
      }

      Alert.alert('Éxito', 'Perfil actualizado correctamente', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Hubo un problema al guardar los cambios');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <AnimatedSplash />;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Logo */}
        <View style={styles.logoContainer}>
          <Image
            source={require('../assets/zercalogo.webp')}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Editar Perfil</Text>
          <Text style={styles.headerSubtitle}>Hola, Panel de Edición</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Formulario */}
        <View style={styles.form}>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu nombre"
              placeholderTextColor="#cbd5e1"
              value={firstName}
              onChangeText={setFirstName}
              editable={!saving}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Apellido</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu apellido"
              placeholderTextColor="#cbd5e1"
              value={lastName}
              onChangeText={setLastName}
              editable={!saving}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Cédula o RIF</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: V-12345678 o J-12345678-9"
              placeholderTextColor="#cbd5e1"
              value={cedulaOrRif}
              onChangeText={setCedulaOrRif}
              editable={!saving}
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Teléfono</Text>
            <TextInput
              style={styles.input}
              placeholder="Tu número de teléfono"
              placeholderTextColor="#cbd5e1"
              value={phoneNumber}
              onChangeText={setPhoneNumber}
              keyboardType="phone-pad"
              editable={!saving}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Banco de retiro</Text>
            <TouchableOpacity
              style={[styles.input, styles.selectorInput]}
              onPress={() => setShowBankPicker(true)}
              disabled={saving}
            >
              <Text style={[styles.selectorText, !withdrawalBank && styles.selectorPlaceholder]}>
                {withdrawalBank ? getBankName(withdrawalBank) : 'Selecciona un banco'}
              </Text>
              <Feather name="chevron-down" size={18} color="#64748b" />
            </TouchableOpacity>
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Cuenta de retiro</Text>
            <TextInput
              style={styles.input}
              placeholder="Ej: 0102-XXXX-XXXX-XXXX"
              placeholderTextColor="#cbd5e1"
              value={withdrawalAccount}
              onChangeText={setWithdrawalAccount}
              editable={!saving}
            />
          </View>

          {/* Botones de Acción */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => navigation.goBack()}
              disabled={saving}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveButton, saving && styles.saveButtonDisabled]}
              onPress={handleSaveProfile}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="check" size={20} color="#ffffff" />
                  <Text style={styles.saveButtonText}>Guardar Cambios</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        visible={showBankPicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowBankPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Selecciona banco de retiro</Text>
            <ScrollView style={styles.modalList}>
              {VENEZUELAN_BANKS.map((bank) => (
                <TouchableOpacity
                  key={`${bank.code}-${bank.value}`}
                  style={styles.bankItem}
                  onPress={() => {
                    setWithdrawalBank(bank.value);
                    setShowBankPicker(false);
                  }}
                >
                  <Text style={styles.bankItemText}>{`${bank.name} (${bank.code})`}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TouchableOpacity style={styles.modalCancel} onPress={() => setShowBankPicker(false)}>
              <Text style={styles.modalCancelText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  logo: {
    width: 150,
    height: 75,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  form: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1e293b',
    backgroundColor: '#ffffff',
  },
  selectorInput: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectorText: {
    fontSize: 16,
    color: '#1e293b',
    flex: 1,
    marginRight: 8,
  },
  selectorPlaceholder: {
    color: '#94a3b8',
  },
  disabledInputContainer: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#f8fafc',
  },
  disabledInputText: {
    fontSize: 16,
    color: '#64748b',
    marginBottom: 4,
  },
  helperText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 30,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748b',
  },
  saveButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#ea580c',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 16,
    maxHeight: '70%',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
  },
  modalList: {
    marginBottom: 12,
  },
  bankItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  bankItemText: {
    fontSize: 15,
    color: '#334155',
  },
  modalCancel: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  modalCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748b',
  },
});
