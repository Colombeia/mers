import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  FlatList,
  Modal,
} from 'react-native';
import { AnimatedSplash } from '../components';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { Banner } from '../types';

export default function BanerDashboardScreen() {
  const [user, setUser] = useState<any>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    imagen: '',
    fechaInicio: '',
    fechaFin: '',
    emailCliente: '',
    telefonoCliente: '',
    costo: '',
    pago: 'pago',
    url: '',
  });

  useEffect(() => {
    loadBanerData();
  }, []);

  const loadBanerData = async () => {
    try {
      const { data: userData } = await supabase.auth.getUser();
      if (userData?.user?.id) {
        // Cargar datos del usuario
        const { data: userProfile } = await supabase
          .from('User')
          .select('*')
          .eq('id', userData.user.id)
          .single();

        if (userProfile) {
          setUser(userProfile);
        }

        // Cargar banners
        const { data: bannersData, error } = await supabase
          .from('banners')
          .select('*')
          .eq('userId', userData.user.id)
          .order('createdAt', { ascending: false });

        if (error) {
          console.log('Error cargando banners:', error.message);
        } else if (bannersData) {
          setBanners(bannersData);
        }
      }
    } catch (error) {
      console.error('Error al cargar datos del baner:', error);
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    if (!formData.imagen.trim()) {
      Alert.alert('Error', 'La URL de la imagen es requerida');
      return false;
    }
    if (!formData.fechaInicio.trim()) {
      Alert.alert('Error', 'La fecha de inicio es requerida (DD/MM/YYYY)');
      return false;
    }
    if (!formData.fechaFin.trim()) {
      Alert.alert('Error', 'La fecha de fin es requerida (DD/MM/YYYY)');
      return false;
    }
    if (!formData.emailCliente.trim()) {
      Alert.alert('Error', 'El email del cliente es requerido');
      return false;
    }
    if (!formData.telefonoCliente.trim()) {
      Alert.alert('Error', 'El teléfono del cliente es requerido');
      return false;
    }
    if (!formData.costo.trim()) {
      Alert.alert('Error', 'El costo es requerido');
      return false;
    }
    if (!formData.url.trim()) {
      Alert.alert('Error', 'La URL del banner es requerida');
      return false;
    }
    return true;
  };

  const handleCreateBanner = async () => {
    if (!validateForm()) return;

    try {
      const { data: userData } = await supabase.auth.getUser();
      
      const { data, error } = await supabase
        .from('banners')
        .insert([
          {
            imagen: formData.imagen,
            fechaInicio: formData.fechaInicio,
            fechaFin: formData.fechaFin,
            emailCliente: formData.emailCliente,
            telefonoCliente: formData.telefonoCliente,
            costo: parseFloat(formData.costo),
            pago: formData.pago,
            url: formData.url,
            userId: userData.user?.id,
          },
        ])
        .select();

      if (error) throw error;

      Alert.alert('Éxito', 'Banner creado correctamente');
      setFormData({
        imagen: '',
        fechaInicio: '',
        fechaFin: '',
        emailCliente: '',
        telefonoCliente: '',
        costo: '',
        pago: 'pago',
        url: '',
      });
      setShowForm(false);
      loadBanerData();
    } catch (error: any) {
      Alert.alert('Error', error.message || 'No se pudo crear el banner');
    }
  };

  const handleDeleteBanner = async (bannerId: string) => {
    Alert.alert('Eliminar Banner', '¿Estás seguro?', [
      { text: 'Cancelar', onPress: () => {} },
      {
        text: 'Eliminar',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('banners')
              .delete()
              .eq('id', bannerId);

            if (error) throw error;
            Alert.alert('Eliminado', 'Banner eliminado correctamente');
            loadBanerData();
          } catch (error: any) {
            Alert.alert('Error', error.message);
          }
        },
        style: 'destructive',
      },
    ]);
  };

  if (loading) return <AnimatedSplash />;

  const activeBanners = banners.filter((b) => {
    const today = new Date().toISOString().split('T')[0];
    const start = b.fechaInicio || b.startDate || '';
    const end = b.fechaFin || b.endDate || '';
    return !!start && !!end && start <= today && end >= today;
  });

  return (
    <ScrollView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.title}>Gestor de Banners</Text>
          <Text style={styles.subtitle}>Hola, Gestor de Banners</Text>
        </View>
      </View>

      {/* Stats Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Banners Totales</Text>
          <Text style={styles.statValue}>{banners.length}</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statLabel}>Activos Ahora</Text>
          <Text style={styles.statValue}>{activeBanners.length}</Text>
        </View>
      </View>

      {/* Create Banner Button */}
      <TouchableOpacity
        style={styles.createButton}
        onPress={() => setShowForm(!showForm)}
      >
        <Feather name="plus" size={24} color="#FFFFFF" />
        <Text style={styles.createButtonText}>Crear Nuevo Banner</Text>
      </TouchableOpacity>

      {/* Form Section */}
      {showForm && (
        <View style={styles.formSection}>
          <Text style={styles.formTitle}>Crear Banner</Text>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>URL de Imagen *</Text>
            <TextInput
              style={styles.input}
              placeholder="https://ejemplo.com/imagen.jpg"
              value={formData.imagen}
              onChangeText={(text) => setFormData({ ...formData, imagen: text })}
              placeholderTextColor="#94a3b8"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Fecha Inicio *</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                value={formData.fechaInicio}
                onChangeText={(text) => setFormData({ ...formData, fechaInicio: text })}
                placeholderTextColor="#94a3b8"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Fecha Fin *</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                value={formData.fechaFin}
                onChangeText={(text) => setFormData({ ...formData, fechaFin: text })}
                placeholderTextColor="#94a3b8"
              />
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email Cliente *</Text>
            <TextInput
              style={styles.input}
              placeholder="cliente@ejemplo.com"
              value={formData.emailCliente}
              onChangeText={(text) => setFormData({ ...formData, emailCliente: text })}
              placeholderTextColor="#94a3b8"
              keyboardType="email-address"
            />
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>Teléfono Cliente *</Text>
            <TextInput
              style={styles.input}
              placeholder="+58 xxx xxxxxx"
              value={formData.telefonoCliente}
              onChangeText={(text) => setFormData({ ...formData, telefonoCliente: text })}
              placeholderTextColor="#94a3b8"
              keyboardType="phone-pad"
            />
          </View>

          <View style={styles.rowInputs}>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Costo *</Text>
              <TextInput
                style={styles.input}
                placeholder="0.00"
                value={formData.costo}
                onChangeText={(text) => setFormData({ ...formData, costo: text })}
                placeholderTextColor="#94a3b8"
                keyboardType="decimal-pad"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 1 }]}>
              <Text style={styles.label}>Estado Pago</Text>
              <View style={styles.paymentStatusBox}>
                <Text style={styles.paymentStatusText}>{formData.pago}</Text>
              </View>
            </View>
          </View>

          <View style={styles.inputGroup}>
            <Text style={styles.label}>URL del Banner *</Text>
            <TextInput
              style={styles.input}
              placeholder="https://ejemplo.com"
              value={formData.url}
              onChangeText={(text) => setFormData({ ...formData, url: text })}
              placeholderTextColor="#94a3b8"
            />
          </View>

          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleCreateBanner}
          >
            <Text style={styles.submitButtonText}>Crear Banner</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelButton}
            onPress={() => setShowForm(false)}
          >
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Banners List */}
      <View style={styles.listSection}>
        <Text style={styles.sectionTitle}>Mis Banners</Text>
        
        {banners.length === 0 ? (
          <View style={styles.emptyState}>
            <Feather name="inbox" size={48} color="#CBD5E1" />
            <Text style={styles.emptyText}>No hay banners creados</Text>
            <Text style={styles.emptySubtext}>Crea tu primer banner para comenzar</Text>
          </View>
        ) : (
          <FlatList
            data={banners}
            keyExtractor={(item) => item.id}
            scrollEnabled={false}
            renderItem={({ item }) => {
              const today = new Date().toISOString().split('T')[0];
              const start = item.fechaInicio || item.startDate || '';
              const end = item.fechaFin || item.endDate || '';
              const isActive = !!start && !!end && start <= today && end >= today;
              const amount = Number(item.costo ?? item.cost ?? 0);

              return (
                <View style={styles.bannerCard}>
                  <View style={styles.bannerHeader}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.bannerLabel}>Cliente: <Text style={styles.bannerValue}>{item.emailCliente}</Text></Text>
                      <Text style={styles.bannerLabel}>Teléfono: <Text style={styles.bannerValue}>{item.telefonoCliente}</Text></Text>
                    </View>
                    <View style={[
                      styles.statusBadge,
                      { backgroundColor: isActive ? '#D1FAE5' : '#FEE2E2' }
                    ]}>
                      <Text style={[
                        styles.statusText,
                        { color: isActive ? '#065F46' : '#991B1B' }
                      ]}>
                        {isActive ? 'Activo' : 'Inactivo'}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.bannerDetails}>
                    <Text style={styles.bannerLabel}>Período: <Text style={styles.bannerValue}>{start || 'Sin fecha'} a {end || 'Sin fecha'}</Text></Text>
                    <Text style={styles.bannerLabel}>Costo: <Text style={styles.bannerValue}>€{amount.toFixed(2)}</Text></Text>
                    <Text style={styles.bannerLabel}>Pago: <Text style={styles.bannerValue}>{item.pago || 'pendiente'}</Text></Text>
                    <Text style={styles.bannerLabel} numberOfLines={1}>URL: <Text style={styles.bannerValue} numberOfLines={1}>{item.url}</Text></Text>
                  </View>

                  <View style={styles.bannerActions}>
                    <TouchableOpacity
                      style={styles.actionButton}
                      onPress={() => handleDeleteBanner(item.id)}
                    >
                      <Feather name="trash-2" size={18} color="#EF4444" />
                      <Text style={styles.actionText}>Eliminar</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FF7043',
    paddingVertical: 24,
    paddingHorizontal: 20,
  },
  headerContent: {
    paddingTop: 10,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
    color: '#FFE0D6',
  },
  statsContainer: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 20,
    gap: 12,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  statLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    marginBottom: 8,
  },
  statValue: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#FF7043',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FF7043',
    marginHorizontal: 16,
    marginBottom: 20,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: '#FF7043',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  createButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  formSection: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  formTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1E293B',
  },
  paymentStatusBox: {
    backgroundColor: '#FFF2ED',
    borderWidth: 1,
    borderColor: '#FFDED2',
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  paymentStatusText: {
    fontSize: 15,
    color: '#FF7043',
    fontWeight: '600',
  },
  submitButton: {
    backgroundColor: '#FF7043',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cancelButtonText: {
    color: '#64748B',
    fontSize: 15,
    fontWeight: '600',
  },
  listSection: {
    paddingHorizontal: 16,
    paddingBottom: 30,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#64748B',
    marginTop: 12,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
  bannerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  bannerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
    gap: 12,
  },
  bannerLabel: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
    marginBottom: 4,
  },
  bannerValue: {
    fontWeight: '600',
    color: '#1E293B',
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  bannerDetails: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  bannerActions: {
    flexDirection: 'row',
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  actionText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
  },
});
