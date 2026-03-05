import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  FlatList,
  Image,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

interface NotificationScreenProps {
  navigation?: any;
}

interface Notification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  icon: string;
}

export default function NotificationsScreen({ navigation }: NotificationScreenProps) {
  const [newNotifications] = useState<Notification[]>([
    {
      id: '1',
      title: 'Nueva reserva',
      message: 'Tienes una nueva solicitud de reserva',
      timestamp: 'Hace 2 horas',
      icon: 'calendar',
    },
    {
      id: '2',
      title: 'Mensaje de anfitrión',
      message: 'El anfitrión te envió un mensaje',
      timestamp: 'Hace 5 horas',
      icon: 'message-circle',
    },
  ]);

  const [readNotifications] = useState<Notification[]>([
    {
      id: '3',
      title: 'Reserva confirmada',
      message: 'Tu reserva ha sido confirmada',
      timestamp: 'Hace 1 día',
      icon: 'check-circle',
    },
    {
      id: '4',
      title: 'Pago procesado',
      message: 'Tu pago fue procesado exitosamente',
      timestamp: 'Hace 2 días',
      icon: 'credit-card',
    },
  ]);

  const renderNotificationItem = (item: Notification) => (
    <TouchableOpacity key={item.id} style={styles.notificationItem}>
      <View style={styles.notificationIconContainer}>
        <Feather name={item.icon as any} size={20} color="#ea580c" />
      </View>
      <View style={styles.notificationContent}>
        <Text style={styles.notificationTitle}>{item.title}</Text>
        <Text style={styles.notificationMessage} numberOfLines={1}>
          {item.message}
        </Text>
        <Text style={styles.notificationTime}>{item.timestamp}</Text>
      </View>
      <Feather name="chevron-right" size={18} color="#cbd5e1" />
    </TouchableOpacity>
  );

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
      
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation?.goBack()}
        >
          <Feather name="arrow-left" size={24} color="#1e293b" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notificaciones</Text>
        <View style={styles.headerSpacer} />
      </View>

      {/* Nuevas Notificaciones */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Nuevas</Text>
          {newNotifications.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{newNotifications.length}</Text>
            </View>
          )}
        </View>

        {newNotifications.length > 0 ? (
          <View>
            {newNotifications.map((notification) => renderNotificationItem(notification))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Feather name="bell-off" size={40} color="#cbd5e1" />
            <Text style={styles.emptyText}>No hay notificaciones nuevas</Text>
          </View>
        )}
      </View>

      {/* Leídas */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Leídas</Text>
          {readNotifications.length > 0 && (
            <View style={styles.badgeRead}>
              <Text style={styles.badgeText}>{readNotifications.length}</Text>
            </View>
          )}
        </View>

        {readNotifications.length > 0 ? (
          <View>
            {readNotifications.map((notification) => renderNotificationItem(notification))}
          </View>
        ) : (
          <View style={styles.emptyState}>
            <Feather name="archive" size={40} color="#cbd5e1" />
            <Text style={styles.emptyText}>No hay notificaciones leídas</Text>
          </View>
        )}
      </View>

      {/* Spacer */}
      <View style={styles.spacer} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  logoContainer: {
    alignItems: 'center',
    paddingVertical: 12,
  },
  logo: {
    width: 100,
    height: 50,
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1e293b',
  },
  badge: {
    backgroundColor: '#ea580c',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 28,
    alignItems: 'center',
  },
  badgeRead: {
    backgroundColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 4,
    minWidth: 28,
    alignItems: 'center',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  notificationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  notificationIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#fff7ed',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 2,
  },
  notificationMessage: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 4,
  },
  notificationTime: {
    fontSize: 11,
    color: '#94a3b8',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyText: {
    fontSize: 14,
    color: '#94a3b8',
    marginTop: 10,
  },
  spacer: {
    height: 32,
  },
});
