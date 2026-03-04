import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { getUserSessions, deleteUserSession, deleteAllOtherSessions, getCurrentSession } from '../lib/sessions';
import { UserSession } from '../lib/sessions';

interface ActiveSessionsScreenProps {
  navigation?: any;
}

export default function ActiveSessionsScreen({ navigation }: ActiveSessionsScreenProps) {
  const [sessions, setSessions] = useState<UserSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingSessionId, setLoadingSessionId] = useState<string | null>(null);

  // Cargar sesiones al enfocar la pantalla
  useFocusEffect(
    React.useCallback(() => {
      loadSessions();
    }, [])
  );

  const loadSessions = async () => {
    setLoading(true);
    try {
      // Obtener todas las sesiones
      const allSessions = await getUserSessions();
      setSessions(allSessions);

      // Obtener sesión actual (si existe)
      const current = await getCurrentSession();
      if (current?.id) {
        setCurrentSessionId(current.id);
      } else {
        // Fallback: tomar la sesión más reciente
        setCurrentSessionId(allSessions.length > 0 ? allSessions[0].id : null);
      }
    } catch (error) {
      console.error('Error loading sessions:', error);
      Alert.alert('Error', 'No se pudieron cargar las sesiones');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = (sessionId: string, deviceName: string) => {
    Alert.alert(
      'Cerrar Sesión',
      `¿Estás seguro de que deseas cerrar la sesión en ${deviceName}?`,
      [
        {
          text: 'Cancelar',
          onPress: () => {},
          style: 'cancel',
        },
        {
          text: 'Cerrar Sesión',
          onPress: async () => {
            setLoadingSessionId(sessionId);
            try {
              const success = await deleteUserSession(sessionId);
              if (success) {
                // Recargar lista después de cerrar
                await loadSessions();
                Alert.alert('Éxito', `Sesión cerrada en ${deviceName}`);
              } else {
                Alert.alert('Error', 'No se pudo cerrar la sesión');
              }
            } catch (error) {
              console.error('Error:', error);
              Alert.alert('Error', 'Ocurrió un error');
            } finally {
              setLoadingSessionId(null);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const handleSignOutAllOthers = () => {
    Alert.alert(
      'Cerrar Todas las Sesiones',
      '¿Deseas cerrar sesión en todos los demás dispositivos?',
      [
        {
          text: 'Cancelar',
          onPress: () => {},
          style: 'cancel',
        },
        {
          text: 'Cerrar Todo',
          onPress: async () => {
            setLoadingSessionId('all');
            try {
              const success = await deleteAllOtherSessions();
              if (success) {
                await loadSessions();
                Alert.alert('¡Éxito!', 'Has cerrado sesión en todos los demás dispositivos');
              } else {
                Alert.alert('Error', 'No se pudo cerrar las sesiones');
              }
            } catch (error) {
              console.error('Error:', error);
              Alert.alert('Error', 'Ocurrió un error');
            } finally {
              setLoadingSessionId(null);
            }
          },
          style: 'destructive',
        },
      ]
    );
  };

  const getDeviceIcon = (os: string | null) => {
    if (!os) return 'smartphone';
    if (os.includes('Android')) return 'smartphone';
    if (os.includes('iOS')) return 'smartphone';
    if (os.includes('macOS')) return 'monitor';
    if (os.includes('Windows')) return 'monitor';
    return 'smartphone';
  };

  const getOSColor = (os: string | null) => {
    if (!os) return '#64748b';
    if (os.includes('Android')) return '#3b82f6';
    if (os.includes('iOS')) return '#1e293b';
    if (os.includes('macOS')) return '#64748b';
    if (os.includes('Windows')) return '#0ea5e9';
    return '#64748b';
  };

  /**
   * Formatea el tiempo relativo (ej: "Hace 2 horas")
   */
  const formatRelativeTime = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Ahora';
    if (diffMins < 60) return `Hace ${diffMins} min`;
    if (diffHours < 24) return `Hace ${diffHours}h`;
    if (diffDays < 30) return `Hace ${diffDays}d`;
    return date.toLocaleDateString('es-CO');
  };

  const otherSessions = sessions.filter((s) => s.id !== currentSessionId);

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation?.goBack()}
          >
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Sesiones Activas</Text>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.centerContent}>
          <ActivityIndicator size="large" color="#ea580c" />
        </View>
      </View>
    );
  }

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
        <Text style={styles.headerTitle}>Sesiones Activas</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Current Session */}
      {sessions.length > 0 && currentSessionId && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sesión Actual</Text>

          {sessions
            .filter((s) => s.id === currentSessionId)
            .map((session) => (
              <View key={session.id} style={styles.sessionCard}>
                <View style={styles.sessionHeader}>
                  <View
                    style={[
                      styles.deviceIcon,
                      { backgroundColor: getOSColor(session.os) + '15' },
                    ]}
                  >
                    <Feather
                      name={getDeviceIcon(session.os)}
                      size={24}
                      color={getOSColor(session.os)}
                    />
                  </View>

                  <View style={styles.sessionInfo}>
                    <View style={styles.deviceNameRow}>
                      <Text style={styles.deviceName}>{session.device_name || 'Mi dispositivo'}</Text>
                      <View style={styles.currentBadge}>
                        <Text style={styles.currentBadgeText}>Actual</Text>
                      </View>
                    </View>
                    <Text style={styles.osText}>
                      {session.os} • {session.browser}
                    </Text>
                  </View>
                </View>

                <View style={styles.sessionDetails}>
                  {session.location && (
                    <View style={styles.detailRow}>
                      <Feather name="map-pin" size={14} color="#64748b" />
                      <Text style={styles.detailText}>{session.location}</Text>
                    </View>
                  )}
                  {session.ip_address && (
                    <View style={styles.detailRow}>
                      <Feather name="wifi" size={14} color="#64748b" />
                      <Text style={styles.detailText}>{session.ip_address}</Text>
                    </View>
                  )}
                  <View style={styles.detailRow}>
                    <Feather name="clock" size={14} color="#64748b" />
                    <Text style={styles.detailText}>{formatRelativeTime(session.last_active)}</Text>
                  </View>
                </View>
              </View>
            ))}
        </View>
      )}

      {/* Other Sessions */}
      {otherSessions.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Otros Dispositivos</Text>

          {otherSessions.map((session) => (
            <View key={session.id} style={styles.sessionCard}>
              <View style={styles.sessionHeader}>
                <View
                  style={[
                    styles.deviceIcon,
                    { backgroundColor: getOSColor(session.os) + '15' },
                  ]}
                >
                  <Feather
                    name={getDeviceIcon(session.os)}
                    size={24}
                    color={getOSColor(session.os)}
                  />
                </View>

                <View style={styles.sessionInfo}>
                  <Text style={styles.deviceName}>{session.device_name || 'Dispositivo'}</Text>
                  <Text style={styles.osText}>
                    {session.os} • {session.browser}
                  </Text>
                </View>
              </View>

              <View style={styles.sessionDetails}>
                {session.location && (
                  <View style={styles.detailRow}>
                    <Feather name="map-pin" size={14} color="#64748b" />
                    <Text style={styles.detailText}>{session.location}</Text>
                  </View>
                )}
                {session.ip_address && (
                  <View style={styles.detailRow}>
                    <Feather name="wifi" size={14} color="#64748b" />
                    <Text style={styles.detailText}>{session.ip_address}</Text>
                  </View>
                )}
                <View style={styles.detailRow}>
                  <Feather name="clock" size={14} color="#64748b" />
                  <Text style={styles.detailText}>{formatRelativeTime(session.last_active)}</Text>
                </View>
              </View>

              <TouchableOpacity
                style={styles.signOutButton}
                onPress={() => handleSignOut(session.id, session.device_name || 'Dispositivo')}
                disabled={loadingSessionId === session.id}
              >
                {loadingSessionId === session.id ? (
                  <ActivityIndicator size="small" color="#ef4444" />
                ) : (
                  <>
                    <Feather name="log-out" size={16} color="#ef4444" />
                    <Text style={styles.signOutButtonText}>Cerrar Sesión</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          ))}

          {/* Sign Out All Button */}
          {otherSessions.length > 0 && (
            <TouchableOpacity
              style={styles.signOutAllButton}
              onPress={handleSignOutAllOthers}
              disabled={loadingSessionId === 'all'}
            >
              {loadingSessionId === 'all' ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.signOutAllButtonText}>
                  Cerrar Todas las Demás Sesiones
                </Text>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Empty State */}
      {sessions.length === 0 && !loading && (
        <View style={styles.emptyState}>
          <Feather name="smartphone" size={48} color="#cbd5e1" />
          <Text style={styles.emptyTitle}>Sin sesiones activas</Text>
          <Text style={styles.emptyText}>
            No hay otras sesiones activas en este momento
          </Text>
        </View>
      )}

      {/* Info Box */}
      <View style={styles.infoBox}>
        <Feather name="info" size={20} color="#3b82f6" />
        <Text style={styles.infoBoxText}>
          Revisa tu actividad de sesiones regularmente. Si ves un dispositivo que no reconoces, cierra su sesión inmediatamente.
        </Text>
      </View>

      <View style={styles.spacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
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
    marginHorizontal: 12,
    marginVertical: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 12,
  },
  sessionCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  deviceIcon: {
    width: 48,
    height: 48,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  sessionInfo: {
    flex: 1,
  },
  deviceNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  deviceName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1e293b',
    marginRight: 8,
  },
  currentBadge: {
    backgroundColor: '#d1e7dd',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  currentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#10b981',
  },
  osText: {
    fontSize: 12,
    color: '#64748b',
  },
  sessionDetails: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 6,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingVertical: 10,
  },
  signOutButtonText: {
    color: '#ef4444',
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  signOutAllButton: {
    backgroundColor: '#ef4444',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 12,
  },
  signOutAllButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  infoBox: {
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
  infoBoxText: {
    fontSize: 13,
    color: '#1e40af',
    lineHeight: 18,
    marginLeft: 8,
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    marginTop: 24,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
    marginTop: 12,
  },
  emptyText: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 6,
  },
  spacer: {
    height: 32,
  },
});
