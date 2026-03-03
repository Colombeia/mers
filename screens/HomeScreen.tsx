import React from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';

export default function HomeScreen() {
  return (
    <ScrollView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Bienvenido a Zerkka</Text>
        <Text style={styles.subtitle}>Descubre espacios únicos para hospedarte</Text>

        {/* Feature Cards */}
        <View style={styles.featuresContainer}>
          <View style={styles.featureCard}>
            <Feather name="home" size={32} color="#007AFF" />
            <Text style={styles.featureTitle}>Buscar Espacios</Text>
            <Text style={styles.featureText}>Encuentra el lugar perfecto</Text>
          </View>

          <View style={styles.featureCard}>
            <Feather name="heart" size={32} color="#FF3B30" />
            <Text style={styles.featureTitle}>Favoritos</Text>
            <Text style={styles.featureText}>Guarda tus favoritos</Text>
          </View>

          <View style={styles.featureCard}>
            <Feather name="calendar" size={32} color="#34C759" />
            <Text style={styles.featureTitle}>Reservas</Text>
            <Text style={styles.featureText}>Gestiona tus reservas</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#1E293B',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 16,
    color: '#64748B',
    marginBottom: 24,
  },
  featuresContainer: {
    gap: 12,
  },
  featureCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 4,
  },
  featureText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
  },
});

