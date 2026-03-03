import React, { useState } from 'react';
import {
  ScrollView,
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  FlatList,
  TextInput,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const AdminUsuariosScreen = () => {
  const [searchText, setSearchText] = useState('');
  const [usuarios] = useState([
    { id: '1', email: 'usuario1@email.com', nombre: 'Juan', rol: 'guest', estado: 'activo', fechaRegistro: '2024-01-15' },
    { id: '2', email: 'usuario2@email.com', nombre: 'María', rol: 'host', estado: 'activo', fechaRegistro: '2024-01-20' },
    { id: '3', email: 'usuario3@email.com', nombre: 'Carlos', rol: 'guest', estado: 'inactivo', fechaRegistro: '2024-02-01' },
    { id: '4', email: 'usuario4@email.com', nombre: 'Ana', rol: 'host', estado: 'activo', fechaRegistro: '2024-02-10' },
  ]);

  const filteredUsuarios = usuarios.filter(u =>
    u.nombre.toLowerCase().includes(searchText.toLowerCase()) ||
    u.email.toLowerCase().includes(searchText.toLowerCase())
  );

  const getRolColor = (rol: string) => {
    return rol === 'host' ? '#10b981' : '#3b82f6';
  };

  const getEstadoColor = (estado: string) => {
    return estado === 'activo' ? '#10b981' : '#ef4444';
  };

  const renderUsuario = ({ item }: any) => (
    <View style={styles.usuarioCard}>
      <View style={styles.usuarioInfo}>
        <View style={styles.usuarioAvatar}>
          <Text style={styles.avatarText}>{item.nombre[0]}</Text>
        </View>
        <View style={styles.usuarioDetails}>
          <Text style={styles.usuarioNombre}>{item.nombre}</Text>
          <Text style={styles.usuarioEmail}>{item.email}</Text>
          <View style={styles.usuarioTags}>
            <View style={[styles.tag, { backgroundColor: `${getRolColor(item.rol)}20` }]}>
              <Text style={[styles.tagText, { color: getRolColor(item.rol) }]}>{item.rol}</Text>
            </View>
            <View style={[styles.tag, { backgroundColor: `${getEstadoColor(item.estado)}20` }]}>
              <Text style={[styles.tagText, { color: getEstadoColor(item.estado) }]}>{item.estado}</Text>
            </View>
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
        <Text style={styles.title}>Usuarios</Text>
        <Text style={styles.subtitle}>Gestiona todos los usuarios de la plataforma</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.searchBox}>
          <Feather name="search" size={18} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar usuario..."
            value={searchText}
            onChangeText={setSearchText}
            placeholderTextColor="#cbd5e1"
          />
        </View>

        <View style={styles.stats}>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>{usuarios.length}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Activos</Text>
            <Text style={styles.statValue}>{usuarios.filter(u => u.estado === 'activo').length}</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statLabel}>Hosts</Text>
            <Text style={styles.statValue}>{usuarios.filter(u => u.rol === 'host').length}</Text>
          </View>
        </View>

        <FlatList
          data={filteredUsuarios}
          renderItem={renderUsuario}
          keyExtractor={item => item.id}
          scrollEnabled={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Feather name="users" size={48} color="#cbd5e1" />
              <Text style={styles.emptyText}>No se encontraron usuarios</Text>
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
    color: '#3b82f6',
  },
  usuarioCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  usuarioInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  usuarioAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#3b82f6',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  usuarioDetails: {
    flex: 1,
  },
  usuarioNombre: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    marginBottom: 2,
  },
  usuarioEmail: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 6,
  },
  usuarioTags: {
    flexDirection: 'row',
    gap: 6,
  },
  tag: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  tagText: {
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

export default AdminUsuariosScreen;
