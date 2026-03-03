import React, { useState } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  FlatList,
  TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const AdminPropiedadesScreen = () => {
  const [searchText, setSearchText] = useState('');
  const [propiedades] = useState([
    { id: '1', titulo: 'Casa en la playa', ubicacion: 'Margarita', precio: 150, estado: 'aprobada', anfitrion: 'Juan', registro: '2024-01-15' },
    { id: '2', titulo: 'Apartamento céntrico', ubicacion: 'CABA', precio: 200, estado: 'pendiente', anfitrion: 'María', registro: '2024-02-20' },
    { id: '3', titulo: 'Cabaña en montaña', ubicacion: 'Mérida', precio: 120, estado: 'aprobada', anfitrion: 'Carlos', registro: '2024-02-10' },
    { id: '4', titulo: 'Penthouse lujo', ubicacion: 'CCS', precio: 300, estado: 'rechazada', anfitrion: 'Ana', registro: '2024-01-05' },
  ]);

  const filteredPropiedades = propiedades.filter(p =>
    p.titulo.toLowerCase().includes(searchText.toLowerCase()) ||
    p.ubicacion.toLowerCase().includes(searchText.toLowerCase())
  );

  const getEstadoColor = (estado: string) => {
    switch (estado) {
      case 'aprobada':
        return '#10b981';
      case 'pendiente':
        return '#f59e0b';
      case 'rechazada':
        return '#ef4444';
      default:
        return '#94a3b8';
    }
  };

  const renderPropiedad = ({ item }: any) => (
    <View style={styles.propiedadCard}>
      <View style={[styles.propiedadImage, { backgroundColor: '#e2e8f0' }]}>
        <Feather name="image" size={32} color="#cbd5e1" />
      </View>
      <View style={styles.propiedadInfo}>
        <Text style={styles.propiedadTitulo}>{item.titulo}</Text>
        <View style={styles.propiedadDetails}>
          <Feather name="map-pin" size={14} color="#64748b" />
          <Text style={styles.propiedadUbicacion}>{item.ubicacion}</Text>
        </View>
        <Text style={styles.propiedadPrecio}>${item.precio}/noche</Text>
        <View style={styles.propiedadFooter}>
          <Text style={styles.propiedadAnfitrion}>Por: {item.anfitrion}</Text>
          <View style={[styles.estadoTag, { backgroundColor: `${getEstadoColor(item.estado)}20` }]}>
            <Text style={[styles.estadoText, { color: getEstadoColor(item.estado) }]}>{item.estado}</Text>
          </View>
        </View>
      </View>
      <TouchableOpacity style={styles.actionIcon}>
        <Feather name="more-vertical" size={20} color="#cbd5e1" />
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Propiedades</Text>
        <Text style={styles.subtitle}>Todas las propiedades publicadas</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.searchBox}>
          <Feather name="search" size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar propiedad..."
            value={searchText}
            onChangeText={setSearchText}
            placeholderTextColor="#cbd5e1"
          />
        </View>

        <View style={styles.stats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>{propiedades.length}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Aprobadas</Text>
            <Text style={styles.statValue}>{propiedades.filter(p => p.estado === 'aprobada').length}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Pendientes</Text>
            <Text style={styles.statValue}>{propiedades.filter(p => p.estado === 'pendiente').length}</Text>
          </View>
        </View>

        <FlatList
          data={filteredPropiedades}
          renderItem={renderPropiedad}
          keyExtractor={item => item.id}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="home" size={48} color="#cbd5e1" />
              <Text style={styles.emptyText}>No se encontraron propiedades</Text>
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
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 10,
    paddingHorizontal: 12,
    marginBottom: 16,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 10,
    fontSize: 16,
    color: '#0f172a',
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  statItem: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '700',
    color: '#10b981',
  },
  propiedadCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    gap: 12,
  },
  propiedadImage: {
    width: 80,
    height: 80,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  propiedadInfo: {
    flex: 1,
  },
  propiedadTitulo: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  propiedadDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 6,
  },
  propiedadUbicacion: {
    fontSize: 12,
    color: '#64748b',
  },
  propiedadPrecio: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f97316',
    marginBottom: 6,
  },
  propiedadFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  propiedadAnfitrion: {
    fontSize: 11,
    color: '#94a3b8',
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
  actionIcon: {
    padding: 8,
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

export default AdminPropiedadesScreen;
