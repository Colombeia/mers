import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const AdminConfiguracionScreen = () => {
  const handleSaveSettings = () => {
    Alert.alert('✓', 'Configuración guardada correctamente');
  };

  const SettingItem = ({ icon, label, value, onPress }: any) => (
    <TouchableOpacity style={styles.settingItem} onPress={onPress}>
      <View style={[styles.settingIcon, { backgroundColor: '#3b82f620' }]}>
        <Feather name={icon} size={20} color="#3b82f6" />
      </View>
      <View style={styles.settingContent}>
        <Text style={styles.settingLabel}>{label}</Text>
        <Text style={styles.settingValue}>{value}</Text>
      </View>
      <Feather name="chevron-right" size={20} color="#cbd5e1" />
    </TouchableOpacity>
  );

  const SectionTitle = ({ title }: any) => (
    <Text style={styles.sectionTitle}>{title}</Text>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Configuración</Text>
        <Text style={styles.subtitle}>Hola, Panel de Configuración</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <SectionTitle title="Información de la Plataforma" />
        <SettingItem
          icon="globe"
          label="Nombre de la Plataforma"
          value="Zerkka"
          onPress={() => Alert.alert('Editar', 'Nombre de la plataforma')}
        />
        <SettingItem
          icon="mail"
          label="Email de Soporte"
          value="support@zerkka.com"
          onPress={() => Alert.alert('Editar', 'Email de soporte')}
        />
        <SettingItem
          icon="phone"
          label="Teléfono de Contacto"
          value="+58 (414) 123-4567"
          onPress={() => Alert.alert('Editar', 'Teléfono de contacto')}
        />

        <SectionTitle title="Configuración de Comisiones" />
        <SettingItem
          icon="percent"
          label="Comisión por Reserva"
          value="15%"
          onPress={() => Alert.alert('Editar', 'Comisión por reserva')}
        />
        <SettingItem
          icon="dollar-sign"
          label="Comisión Mínima"
          value="$5.00"
          onPress={() => Alert.alert('Editar', 'Comisión mínima')}
        />

        <SectionTitle title="Seguridad" />
        <SettingItem
          icon="lock"
          label="Contraseña Admin"
          value="Cambiar contraseña"
          onPress={() => Alert.alert('Seguridad', 'Cambiar contraseña de administrador')}
        />
        <SettingItem
          icon="key"
          label="Autenticación de Dos Factores"
          value="Desactivada"
          onPress={() => Alert.alert('2FA', 'Activar autenticación de dos factores')}
        />

        <SectionTitle title="Respaldos y Mantenimiento" />
        <SettingItem
          icon="download-cloud"
          label="Último Respaldo"
          value="2024-03-02 03:00"
          onPress={() => Alert.alert('Respaldo', 'Crear respaldo manual')}
        />
        <SettingItem
          icon="tool"
          label="Modo Mantenimiento"
          value="Desactivado"
          onPress={() => Alert.alert('Mantenimiento', '¿Activar modo mantenimiento?')}
        />

        <SectionTitle title="Notificaciones" />
        <SettingItem
          icon="bell"
          label="Notificaciones de Nuevas Reservas"
          value="Activadas"
          onPress={() => Alert.alert('Notificaciones', 'Configurar preferencias')}
        />
        <SettingItem
          icon="alert-circle"
          label="Notificaciones de Pagos Pendientes"
          value="Activadas"
          onPress={() => Alert.alert('Notificaciones', 'Configurar preferencias')}
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleSaveSettings}>
          <Feather name="save" size={18} color="#ffffff" />
          <Text style={styles.saveButtonText}>Guardar Cambios</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
  },
  content: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 20,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  settingItem: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  settingIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  settingContent: {
    flex: 1,
  },
  settingLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  settingValue: {
    fontSize: 12,
    color: '#94a3b8',
  },
  saveButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
    marginBottom: 30,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});

export default AdminConfiguracionScreen;
