import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  SafeAreaView,
  Image,
  Linking,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

interface PrivacySecurityScreenProps {
  navigation?: any;
}

export default function PrivacySecurityScreen({ navigation }: PrivacySecurityScreenProps) {
  const [showCity, setShowCity] = useState(true);
  const [showStayDuration, setShowStayDuration] = useState(true);
  const [allowAnalytics, setAllowAnalytics] = useState(false);

  const handleDeleteAccount = () => {
    Alert.alert(
      'Eliminar cuenta',
      'Serás redirigido a nuestra página web para completar el proceso de eliminación de cuenta.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          onPress: () => Linking.openURL('https://www.zerkka.app/eliminar-cuenta'),
        },
      ]
    );
  };
  return (
    <SafeAreaView style={styles.safeArea}>
    <ScrollView style={styles.container}>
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
          onPress={() => navigation?.goBack()}
        >
          <Feather name="arrow-left" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Privacidad y Seguridad</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Seguridad de Cuenta */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Seguridad de Cuenta</Text>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation?.navigate('ChangePassword')}
        >
          <View style={styles.menuIconContainer}>
            <Feather name="key" size={20} color="#ea580c" />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuText}>Cambiar Contraseña</Text>
            <Text style={styles.menuSubtext}>Actualiza tu contraseña regularmente</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation?.navigate('TwoFactor')}
        >
          <View style={styles.menuIconContainer}>
            <Feather name="shield" size={20} color="#10b981" />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuText}>Verificación de Dos Factores</Text>
            <Text style={styles.menuSubtext}>Añade una capa adicional de seguridad</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuItem}
          onPress={() => navigation?.navigate('ActiveSessions')}
        >
          <View style={styles.menuIconContainer}>
            <Feather name="smartphone" size={20} color="#3b82f6" />
          </View>
          <View style={styles.menuContent}>
            <Text style={styles.menuText}>Sesiones Activas</Text>
            <Text style={styles.menuSubtext}>Gestiona dispositivos conectados</Text>
          </View>
          <Feather name="chevron-right" size={20} color="#cbd5e1" />
        </TouchableOpacity>
      </View>

      {/* Información */}
      <View style={styles.infoBox}>
        <Feather name="info" size={16} color="#64748b" />
        <Text style={styles.infoText}>
          Tu seguridad es importante para nosotros. Mantén tu contraseña segura y revisa regularmente tu actividad de inicio de sesión.
        </Text>
      </View>

      {/* Visibilidad en reseñas */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Visibilidad en reseñas</Text>
        <Text style={styles.sectionDesc}>
          Controla qué información tuya se muestra cuando escribes una reseña. Los cambios aplican a todas tus reseñas, incluyendo las anteriores.
        </Text>
      </View>

      <View style={styles.toggleSection}>
        <View style={styles.toggleItem}>
          <View style={styles.toggleContent}>
            <Text style={styles.toggleTitle}>Mostrar mi estado o ciudad</Text>
            <Text style={styles.toggleSubtext}>Ej.: Caracas, Venezuela</Text>
          </View>
          <Switch
            value={showCity}
            onValueChange={setShowCity}
            trackColor={{ false: '#cbd5e1', true: '#86efac' }}
            thumbColor={showCity ? '#10b981' : '#94a3b8'}
          />
        </View>

        <View style={[styles.toggleItem, { borderBottomWidth: 0 }]}>
          <View style={styles.toggleContent}>
            <Text style={styles.toggleTitle}>Mostrar duración de mi estadía</Text>
            <Text style={styles.toggleSubtext}>Ej.: unos días, una semana, etc.</Text>
          </View>
          <Switch
            value={showStayDuration}
            onValueChange={setShowStayDuration}
            trackColor={{ false: '#cbd5e1', true: '#86efac' }}
            thumbColor={showStayDuration ? '#10b981' : '#94a3b8'}
          />
        </View>
      </View>

      {/* Protección de datos */}
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Protección de datos</Text>
      </View>

      <View style={styles.toggleSection}>
        <View style={styles.toggleItem}>
          <View style={styles.toggleContent}>
            <Text style={styles.toggleTitle}>Mejorar la experiencia personalizada</Text>
            <Text style={styles.toggleSubtext}>
              Cuando está activo, usamos tu actividad para ofrecerte sugerencias más relevantes dentro de la plataforma.
            </Text>
          </View>
          <Switch
            value={allowAnalytics}
            onValueChange={setAllowAnalytics}
            trackColor={{ false: '#cbd5e1', true: '#86efac' }}
            thumbColor={allowAnalytics ? '#10b981' : '#94a3b8'}
          />
        </View>
      </View>

      {/* Acciones de cuenta */}
      <View style={styles.actionSection}>
        <TouchableOpacity style={styles.actionButton} onPress={handleDeleteAccount}>
          <Text style={styles.actionButtonText}>Eliminar mi cuenta</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.spacer} />
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  logoContainer: {
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingTop: 8,
    paddingBottom: 4,
  },
  logo: {
    width: 150,
    height: 75,
  },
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
  backButton: {
    padding: 8,
    marginLeft: -8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  headerSpacer: {
    width: 40,
  },
  section: {
    backgroundColor: '#ffffff',
    marginTop: 12,
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  menuIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  menuContent: {
    flex: 1,
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  menuSubtext: {
    fontSize: 12,
    color: '#94a3b8',
  },
  infoBox: {
    marginHorizontal: 16,
    marginTop: 20,
    paddingHorizontal: 12,
    paddingVertical: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    flexDirection: 'row',
    gap: 10,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: '#64748b',
    lineHeight: 18,
  },
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 24,
    paddingBottom: 8,
  },
  sectionDesc: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 19,
    marginTop: 4,
  },
  toggleSection: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
    paddingHorizontal: 16,
  },
  toggleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
    gap: 12,
  },
  toggleContent: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  toggleSubtext: {
    fontSize: 12,
    color: '#94a3b8',
    lineHeight: 17,
  },
  actionSection: {
    paddingHorizontal: 16,
    paddingTop: 24,
  },
  actionButton: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: '#ffffff',
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#ef4444',
  },
  spacer: {
    height: 40,
  },
});
