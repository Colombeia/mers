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

const AdminAprobacionesScreen = () => {
  const [propiedadesPendientes, setPropiedadesPendientes] = useState([
    { id: '1', titulo: 'Casa en la playa', anfitrion: 'Juan', precio: 150, ubicacion: 'Margarita', fechaSolicitud: '2024-02-28' },
    { id: '2', titulo: 'Apartamento lujo', anfitrion: 'María', precio: 250, ubicacion: 'CABA', fechaSolicitud: '2024-03-01' },
  ]);

  const handleAprobar = (id: string) => {
    Alert.alert('Propiedad Aprobada', 'La propiedad ha sido aprobada', [
      { text: 'OK', onPress: () => setPropiedadesPendientes(propiedadesPendientes.filter(p => p.id !== id)) }
    ]);
  };

  const handleRechazar = (id: string) => {
    Alert.alert('Propiedad Rechazada', 'La propiedad ha sido rechazada', [
      { text: 'OK', onPress: () => setPropiedadesPendientes(propiedadesPendientes.filter(p => p.id !== id)) }
    ]);
  };

  const renderPropiedad = ({ item }: any) => (
    <View style={styles.card}>
      <View style={[styles.propertyImage, { backgroundColor: '#e2e8f0' }]}>
        <Feather name="image" size={40} color="#cbd5e1" />
      </View>
      <View style={styles.propertyInfo}>
        <Text style={styles.propertyTitle}>{item.titulo}</Text>
        <Text style={styles.propertyHost}>Por: {item.anfitrion}</Text>
        <Text style={styles.propertyLocation}>{item.ubicacion} - ${item.precio}/noche</Text>
        <Text style={styles.propertyDate}>Solicitado: {item.fechaSolicitud}</Text>
      </View>
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#10b98120' }]}
          onPress={() => handleAprobar(item.id)}
        >
          <Feather name="check" size={20} color="#10b981" />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, { backgroundColor: '#ef444420' }]}
          onPress={() => handleRechazar(item.id)}
        >
          <Feather name="x" size={20} color="#ef4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Aprobaciones</Text>
        <Text style={styles.subtitle}>Propiedades pendientes de aprobación</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.alert}>
          <Feather name="alert-circle" size={20} color="#f59e0b" />
          <Text style={styles.alertText}>{propiedadesPendientes.length} propiedad(es) pendiente(s)</Text>
        </View>

        <FlatList
          data={propiedadesPendientes}
          renderItem={renderPropiedad}
          keyExtractor={item => item.id}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="check-circle" size={48} color="#cbd5e1" />
              <Text style={styles.emptyText}>Todas las propiedades han sido aprobadas</Text>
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
  alert: {
    backgroundColor: '#fef3c7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  alertText: {
    fontSize: 13,
    color: '#92400e',
    fontWeight: '500',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    gap: 12,
  },
  propertyImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  propertyInfo: {
    flex: 1,
  },
  propertyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  propertyHost: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 2,
  },
  propertyLocation: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 4,
  },
  propertyDate: {
    fontSize: 11,
    color: '#cbd5e1',
  },
  actions: {
    gap: 8,
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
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

export default AdminAprobacionesScreen;
