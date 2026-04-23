import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { getTwoFactorStatus, setTwoFactorEnabled } from '../lib/twoFactor';

interface TwoFactorScreenProps {
  navigation?: any;
}

export default function TwoFactorScreen({ navigation }: TwoFactorScreenProps) {
  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [toggling, setToggling] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const status = await getTwoFactorStatus();
      setIs2FAEnabled(status.enabled);
    } catch {
      // Si falla, asumir desactivado
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleToggle = async (value: boolean) => {
    if (value) {
      Alert.alert(
        'Activar verificacion de dos factores',
        'Al activarlo, recibiras un codigo de 6 digitos en tu correo cada vez que inicies sesion.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Activar',
            onPress: async () => {
              setToggling(true);
              const result = await setTwoFactorEnabled(true);
              setToggling(false);
              if (result.ok) {
                setIs2FAEnabled(true);
                Alert.alert('2FA Activado', 'Desde ahora recibiras un codigo de verificacion en tu correo al iniciar sesion.');
              } else {
                Alert.alert('Error', result.error || 'No se pudo activar la verificacion.');
              }
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Desactivar verificacion de dos factores',
        'Estas seguro? Tu cuenta sera menos segura sin este paso adicional.',
        [
          { text: 'Cancelar', style: 'cancel' },
          {
            text: 'Desactivar',
            style: 'destructive',
            onPress: async () => {
              setToggling(true);
              const result = await setTwoFactorEnabled(false);
              setToggling(false);
              if (result.ok) {
                setIs2FAEnabled(false);
              } else {
                Alert.alert('Error', result.error || 'No se pudo desactivar la verificacion.');
              }
            },
          },
        ]
      );
    }
  };

  if (loadingStatus) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centered}>
          <ActivityIndicator size="large" color="#ea580c" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation?.goBack()}>
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Verificacion de Dos Factores</Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.statusSection}>
          <View style={styles.statusContent}>
            <View style={[styles.statusIcon, { backgroundColor: is2FAEnabled ? '#d1fae5' : '#fee2e2' }]}>
              <Feather name={is2FAEnabled ? 'shield' : 'shield-off'} size={24} color={is2FAEnabled ? '#10b981' : '#ef4444'} />
            </View>
            <View style={styles.statusText}>
              <Text style={styles.statusTitle}>{is2FAEnabled ? 'Activado' : 'Desactivado'}</Text>
              <Text style={styles.statusDescription}>
                {is2FAEnabled
                  ? 'Recibiras un codigo por email al iniciar sesion'
                  : 'Activa 2FA para mayor seguridad en tu cuenta'}
              </Text>
            </View>
          </View>
          {toggling ? (
            <ActivityIndicator size="small" color="#ea580c" style={styles.toggle} />
          ) : (
            <Switch
              value={is2FAEnabled}
              onValueChange={handleToggle}
              trackColor={{ false: '#cbd5e1', true: '#86efac' }}
              thumbColor={is2FAEnabled ? '#10b981' : '#94a3b8'}
              style={styles.toggle}
            />
          )}
        </View>

        <View style={styles.infoSection}>
          <Text style={styles.infoSectionTitle}>Como funciona?</Text>
          <View style={styles.infoItem}>
            <View style={styles.infoStep}><Text style={styles.infoStepNumber}>1</Text></View>
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Inicias sesion con tu contrasena</Text>
              <Text style={styles.infoDescription}>Como siempre, ingresa tu correo y contrasena.</Text>
            </View>
          </View>
          <View style={styles.infoItem}>
            <View style={styles.infoStep}><Text style={styles.infoStepNumber}>2</Text></View>
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Recibes un codigo en tu correo</Text>
              <Text style={styles.infoDescription}>Te enviamos un codigo de 6 digitos con validez de 5 minutos.</Text>
            </View>
          </View>
          <View style={styles.infoItem}>
            <View style={styles.infoStep}><Text style={styles.infoStepNumber}>3</Text></View>
            <View style={styles.infoText}>
              <Text style={styles.infoTitle}>Ingresas el codigo</Text>
              <Text style={styles.infoDescription}>Solo tu tienes acceso al codigo, protegiendo tu cuenta.</Text>
            </View>
          </View>
        </View>

        <View style={styles.helpSection}>
          <Feather name="info" size={18} color="#1d4ed8" />
          <Text style={styles.helpText}>
            {is2FAEnabled
              ? 'Si pierdes acceso a tu correo, contacta a soporte para recuperar tu cuenta.'
              : 'Recomendamos activar esta funcion para proteger tu cuenta contra accesos no autorizados.'}
          </Text>
        </View>
        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: { padding: 8, marginLeft: -8 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#1e293b' },
  headerSpacer: { width: 40 },
  statusSection: {
    backgroundColor: '#ffffff',
    marginTop: 16,
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  statusContent: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  statusIcon: { width: 50, height: 50, borderRadius: 25, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  statusText: { flex: 1 },
  statusTitle: { fontSize: 16, fontWeight: '700', color: '#1e293b', marginBottom: 4 },
  statusDescription: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  toggle: { marginLeft: 12 },
  infoSection: {
    backgroundColor: '#ffffff',
    marginTop: 16,
    marginHorizontal: 16,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  infoSectionTitle: { fontSize: 15, fontWeight: '700', color: '#1e293b', marginBottom: 16 },
  infoItem: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 16 },
  infoStep: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#ea580c', justifyContent: 'center', alignItems: 'center', marginRight: 12, marginTop: 2 },
  infoStepNumber: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  infoText: { flex: 1 },
  infoTitle: { fontSize: 14, fontWeight: '700', color: '#1e293b', marginBottom: 2 },
  infoDescription: { fontSize: 13, color: '#64748b', lineHeight: 18 },
  helpSection: {
    backgroundColor: '#eff6ff',
    borderLeftWidth: 4,
    borderLeftColor: '#3b82f6',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  helpText: { fontSize: 13, color: '#1e40af', lineHeight: 18, marginLeft: 8, flex: 1 },
});
