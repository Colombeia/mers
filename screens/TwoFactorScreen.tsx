import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

interface TwoFactorScreenProps {
  navigation?: any;
}

export default function TwoFactorScreen({ navigation }: TwoFactorScreenProps) {
  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [showSetupModal, setShowSetupModal] = useState(false);
  const [showBackupCodes, setShowBackupCodes] = useState(false);

  const backupCodes = [
    'XXXX-XXXX-XXXX',
    'XXXX-XXXX-XXXX',
    'XXXX-XXXX-XXXX',
    'XXXX-XXXX-XXXX',
    'XXXX-XXXX-XXXX',
  ];

  const handleToggle2FA = (value: boolean) => {
    if (value) {
      Alert.alert(
        'Verificación de Identidad',
        'Para activar la autenticación de dos factores, necesitamos verificar tu identidad.',
        [
          {
            text: 'Cancelar',
            onPress: () => setIs2FAEnabled(false),
            style: 'cancel',
          },
          {
            text: 'Continuar',
            onPress: () => {
              setIs2FAEnabled(true);
              setShowSetupModal(true);
            },
          },
        ]
      );
    } else {
      Alert.alert(
        'Desactivar 2FA',
        '¿Estás seguro? Tu cuenta será menos segura sin autenticación de dos factores.',
        [
          {
            text: 'Cancelar',
            onPress: () => setIs2FAEnabled(true),
            style: 'cancel',
          },
          {
            text: 'Desactivar',
            onPress: () => setIs2FAEnabled(false),
            style: 'destructive',
          },
        ]
      );
    }
  };

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation?.goBack()}
        >
          <Feather name="arrow-left" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Verificación de Dos Factores</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Estado Actual */}
      <View style={styles.statusSection}>
        <View style={styles.statusContent}>
          <View
            style={[
              styles.statusIcon,
              { backgroundColor: is2FAEnabled ? '#d1e7dd' : '#f8d7da' },
            ]}
          >
            <Feather
              name={is2FAEnabled ? 'check-circle' : 'alert-circle'}
              size={24}
              color={is2FAEnabled ? '#10b981' : '#e74c3c'}
            />
          </View>
          <View style={styles.statusText}>
            <Text style={styles.statusTitle}>
              {is2FAEnabled ? 'Activado' : 'Desactivado'}
            </Text>
            <Text style={styles.statusDescription}>
              {is2FAEnabled
                ? 'Tu cuenta está protegida con autenticación de dos factores'
                : 'Activa 2FA para proteger tu cuenta'}
            </Text>
          </View>
        </View>

        {/* Toggle */}
        <Switch
          value={is2FAEnabled}
          onValueChange={handleToggle2FA}
          trackColor={{ false: '#cbd5e1', true: '#86efac' }}
          thumbColor={is2FAEnabled ? '#10b981' : '#94a3b8'}
          style={styles.toggle}
        />
      </View>

      {/* Información */}
      <View style={styles.infoSection}>
        <View style={styles.infoItem}>
          <Feather name="smartphone" size={20} color="#3b82f6" />
          <View style={styles.infoText}>
            <Text style={styles.infoTitle}>Authenticator App</Text>
            <Text style={styles.infoDescription}>
              Usa una app como Google Authenticator, Authy o Microsoft Authenticator
            </Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <Feather name="key" size={20} color="#10b981" />
          <View style={styles.infoText}>
            <Text style={styles.infoTitle}>Códigos de Respaldo</Text>
            <Text style={styles.infoDescription}>
              Guarda códigos de respaldo en un lugar seguro para acceso de emergencia
            </Text>
          </View>
        </View>

        <View style={styles.infoItem}>
          <Feather name="lock" size={20} color="#ea580c" />
          <View style={styles.infoText}>
            <Text style={styles.infoTitle}>Mayor Seguridad</Text>
            <Text style={styles.infoDescription}>
              Requiere un segundo factor de verificación además de tu contraseña
            </Text>
          </View>
        </View>
      </View>

      {/* Ayuda */}
      <View style={styles.helpSection}>
        <Feather name="info" size={20} color="#3b82f6" />
        <Text style={styles.helpText}>
          La autenticación de dos factores añade una capa extra de seguridad a tu cuenta.
          Además de tu contraseña, necesitarás ingresar un código de verificación.
        </Text>
      </View>

      {/* Setup Modal */}
      <Modal visible={showSetupModal} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header Modal */}
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setShowSetupModal(false)}>
                <Feather name="x" size={24} color="#1e293b" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Configurar 2FA</Text>
              <View style={{ width: 24 }} />
            </View>

            {/* Step Indicator */}
            <View style={styles.stepIndicator}>
              <View style={[styles.step, styles.stepActive]}>
                <Text style={styles.stepNumber}>1</Text>
              </View>
              <View style={styles.stepLine} />
              <View style={styles.step}>
                <Text style={styles.stepNumber}>2</Text>
              </View>
            </View>

            {/* QR Code Placeholder */}
            <View style={styles.qrSection}>
              <Text style={styles.qrLabel}>Escanea este código QR</Text>
              <View style={styles.qrPlaceholder}>
                <Feather name="square" size={100} color="#cbd5e1" />
              </View>
              <Text style={styles.qrDescription}>
                Usa tu app de autenticación para escanear este código
              </Text>
            </View>

            {/* Botones */}
            <TouchableOpacity
              style={styles.nextButton}
              onPress={() => {
                setShowSetupModal(false);
                setShowBackupCodes(true);
              }}
            >
              <Text style={styles.nextButtonText}>Ver Códigos de Respaldo</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => setShowSetupModal(false)}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Backup Codes Modal */}
      <Modal visible={showBackupCodes} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {/* Header Modal */}
            <View style={styles.modalHeader}>
              <TouchableOpacity
                onPress={() => {
                  setShowBackupCodes(false);
                  setShowSetupModal(false);
                }}
              >
                <Feather name="x" size={24} color="#1e293b" />
              </TouchableOpacity>
              <Text style={styles.modalTitle}>Códigos de Respaldo</Text>
              <View style={{ width: 24 }} />
            </View>

            {/* Warning */}
            <View style={styles.warningBox}>
              <Feather name="alert-triangle" size={20} color="#ea580c" />
              <Text style={styles.warningText}>
                Guarda estos códigos en un lugar seguro. Los necesitarás si pierdes acceso a tu app de autenticación.
              </Text>
            </View>

            {/* Backup Codes List */}
            <View style={styles.codesContainer}>
              {backupCodes.map((code, index) => (
                <View key={index} style={styles.codeItem}>
                  <Text style={styles.codeNumber}>{code}</Text>
                  <TouchableOpacity>
                    <Feather name="copy" size={16} color="#3b82f6" />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Done Button */}
            <TouchableOpacity
              style={styles.doneButton}
              onPress={() => {
                setShowBackupCodes(false);
                Alert.alert('¡Éxito!', '2FA ha sido activado correctamente', [
                  {
                    text: 'OK',
                    onPress: () => {
                      setIs2FAEnabled(true);
                    },
                  },
                ]);
              }}
            >
              <Text style={styles.doneButtonText}>Entendido, continuar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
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
  statusSection: {
    backgroundColor: '#ffffff',
    marginTop: 12,
    marginHorizontal: 12,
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
  statusContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  statusText: {
    flex: 1,
  },
  statusTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  statusDescription: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
  },
  toggle: {
    marginLeft: 12,
  },
  infoSection: {
    backgroundColor: '#ffffff',
    marginTop: 12,
    marginHorizontal: 12,
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  infoItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  infoText: {
    flex: 1,
    marginLeft: 12,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 4,
  },
  infoDescription: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
  },
  helpSection: {
    backgroundColor: '#eff6ff',
    borderLeftWidth: 4,
    borderLeftColor: '#3b82f6',
    marginHorizontal: 12,
    marginTop: 16,
    marginBottom: 24,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  helpText: {
    fontSize: 13,
    color: '#1e40af',
    lineHeight: 18,
    marginLeft: 8,
    flex: 1,
  },
  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 16,
    paddingBottom: 32,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1e293b',
  },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
    justifyContent: 'center',
  },
  step: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepActive: {
    backgroundColor: '#3b82f6',
  },
  stepNumber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  stepLine: {
    width: 30,
    height: 2,
    backgroundColor: '#cbd5e1',
    marginHorizontal: 10,
  },
  qrSection: {
    alignItems: 'center',
    marginVertical: 20,
  },
  qrLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 16,
  },
  qrPlaceholder: {
    width: 180,
    height: 180,
    backgroundColor: '#f1f5f9',
    borderWidth: 2,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  qrDescription: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
  },
  nextButton: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 20,
    alignItems: 'center',
  },
  nextButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  cancelButton: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#64748b',
    fontSize: 16,
    fontWeight: '700',
  },
  warningBox: {
    backgroundColor: '#fef3c7',
    borderLeftWidth: 4,
    borderLeftColor: '#ea580c',
    padding: 12,
    marginVertical: 16,
    borderRadius: 6,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  warningText: {
    fontSize: 13,
    color: '#92400e',
    lineHeight: 18,
    marginLeft: 8,
    flex: 1,
  },
  codesContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 12,
    marginVertical: 16,
  },
  codeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  codeNumber: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    fontFamily: 'monospace',
  },
  doneButton: {
    backgroundColor: '#10b981',
    borderRadius: 8,
    paddingVertical: 12,
    marginTop: 20,
    alignItems: 'center',
  },
  doneButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
