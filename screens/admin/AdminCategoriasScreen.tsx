import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather } from '@expo/vector-icons';

const AdminCategoriasScreen = () => {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Feather name="grid" size={28} color="#8b5cf6" style={styles.icon} />
        <Text style={styles.title}>Categorías</Text>
        <Text style={styles.description}>Crea, modifica y elimina las categorías</Text>
      </View>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Aquí iría la gestión de categorías (listado, creación, edición, eliminación) */}
        <View style={styles.emptyState}>
          <Feather name="tag" size={48} color="#cbd5e1" />
          <Text style={styles.emptyText}>No hay categorías registradas</Text>
        </View>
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
    padding: 24,
    alignItems: 'center',
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  icon: {
    marginBottom: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#8b5cf6',
    marginBottom: 4,
  },
  description: {
    fontSize: 15,
    color: '#64748b',
    marginBottom: 12,
  },
  content: {
    padding: 16,
  },
  emptyState: {
    alignItems: 'center',
    marginTop: 48,
  },
  emptyText: {
    fontSize: 16,
    color: '#94a3b8',
    marginTop: 8,
  },
});

export default AdminCategoriasScreen;
