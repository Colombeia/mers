import React, { useState } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
  Alert,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { updatePaymentStatus } from '../../lib/supabase';
import { UserRole, PaymentStatus } from '../../types';

const AdminPagosScreen = () => {
  const [pagos] = useState([
    { id: '1', reserva: 'RES-001', huesped: 'Juan', monto: 150.00, metodo: 'pago_movil', estado: 'confirmado', fecha: '2024-03-01' },
    { id: '2', reserva: 'RES-002', huesped: 'María', monto: 200.00, metodo: 'transferencia', estado: 'pendiente', fecha: '2024-03-02' },
    { id: '3', reserva: 'RES-003', huesped: 'Carlos', monto: 120.00, metodo: 'tarjeta', estado: 'confirmado', fecha: '2024-02-28' },
    { id: '4', reserva: 'RES-004', huesped: 'Ana', monto: 180.00, metodo: 'zelle', estado: 'rechazado', fecha: '2024-02-25' },
  ]);

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'confirmado':
        return '#10b981';
      case 'pendiente':
        return '#f59e0b';
      case 'rechazado':
        return '#ef4444';
      default:
        return '#94a3b8';
    }
  };

  const getMetodoLabel = (metodo: string) => {
    switch (metodo) {
      case 'pago_movil':
        return 'Pago Móvil';
      case 'transferencia':
        return 'Transferencia';
      case 'tarjeta':
        return 'Tarjeta';
      case 'zelle':
        return 'Zelle';
      default:
        return metodo;
    }
  };

  // Simulación de usuario actual (debería venir de contexto/auth)
  const currentUser = { id: 'superadmin-id', role: UserRole.SUPERADMIN };

  const handleConfirmar = async (id: string) => {
    if (currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.SUPERADMIN) {
      Alert.alert('Acceso denegado', 'Solo administradores pueden aprobar pagos');
      return;
    }
    const error = await updatePaymentStatus(id, PaymentStatus.CONFIRMED, currentUser.id);
    if (error) {
      Alert.alert('Error', 'No se pudo confirmar el pago');
    } else {
      Alert.alert('Pago Confirmado', 'El pago ha sido confirmado correctamente');
      // Aquí podrías refrescar la lista de pagos si es necesario
    }
  };

  const handleRechazar = async (id: string) => {
    if (currentUser.role !== UserRole.ADMIN && currentUser.role !== UserRole.SUPERADMIN) {
      Alert.alert('Acceso denegado', 'Solo administradores pueden rechazar pagos');
      return;
    }
    const error = await updatePaymentStatus(id, PaymentStatus.REJECTED, currentUser.id);
    if (error) {
      Alert.alert('Error', 'No se pudo rechazar el pago');
    } else {
      Alert.alert('Pago Rechazado', 'El pago ha sido rechazado correctamente');
      // Aquí podrías refrescar la lista de pagos si es necesario
    }
  };

  const renderPago = ({ item }: any) => (
    <View style={styles.pagoCard}>
      <View style={[styles.pagoIconBox, { backgroundColor: `${getEstadoColor(item.estado)}20` }]}>
        <Feather name="dollar-sign" size={24} color={getEstadoColor(item.estado)} />
      </View>
      <View style={styles.pagoInfo}>
        <Text style={styles.pagoReserva}>{item.reserva}</Text>
        <Text style={styles.pagoHuesped}>{item.huesped}</Text>
        <Text style={styles.pagoMetodo}>{getMetodoLabel(item.metodo)}</Text>
      </View>
      <View style={styles.pagoRight}>
        <Text style={styles.pagoMonto}>${item.monto.toFixed(2)}</Text>
        <View style={[styles.estadoTag, { backgroundColor: `${getEstadoColor(item.estado)}20` }]}>
          <Text style={[styles.estadoText, { color: getEstadoColor(item.estado) }]}>{item.estado}</Text>
        </View>
        {item.estado === 'pendiente' && (
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
            <TouchableOpacity onPress={() => handleConfirmar(item.id)} style={{ backgroundColor: '#10b981', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={{ color: '#fff', fontWeight: '600' }}>Aprobar</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleRechazar(item.id)} style={{ backgroundColor: '#ef4444', borderRadius: 6, paddingHorizontal: 10, paddingVertical: 5 }}>
              <Text style={{ color: '#fff', fontWeight: '600' }}>Rechazar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </View>
  );

  const totalPendiente = pagos.filter(p => p.estado === 'pendiente').reduce((sum, p) => sum + p.monto, 0);
  const totalConfirmado = pagos.filter(p => p.estado === 'confirmado').reduce((sum, p) => sum + p.monto, 0);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Pagos & Reservas</Text>
        <Text style={styles.subtitle}>Hola, Panel de Pagos</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Confirmados</Text>
            <Text style={styles.statValue}>${totalConfirmado.toFixed(2)}</Text>
          </View>
          <View style={[styles.statCard, { backgroundColor: '#f59e0b20' }]}>
            <Text style={styles.statLabel}>Pendientes</Text>
            <Text style={[styles.statValue, { color: '#f59e0b' }]}>${totalPendiente.toFixed(2)}</Text>
          </View>
        </View>

        <FlatList
          data={pagos}
          renderItem={renderPago}
          keyExtractor={item => item.id}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="inbox" size={48} color="#cbd5e1" />
              <Text style={styles.emptyText}>No hay pagos registrados</Text>
            </View>
          }
        />
      </View>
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
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#10b98120',
    borderRadius: 10,
    padding: 12,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#10b981',
  },
  pagoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pagoIconBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pagoInfo: {
    flex: 1,
  },
  pagoReserva: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 2,
  },
  pagoHuesped: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  pagoMetodo: {
    fontSize: 11,
    color: '#94a3b8',
  },
  pagoRight: {
    alignItems: 'flex-end',
    gap: 6,
  },
  pagoMonto: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  estadoTag: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  estadoText: {
    fontSize: 11,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 12,
  },
});

export default AdminPagosScreen;
