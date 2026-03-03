import React from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  Alert,
  Image,
  Modal,
} from 'react-native';
import { Feather } from '@expo/vector-icons';

const AdminServiciosScreen = () => {
  const [services] = React.useState([
    { id: '1', nombre: 'Limpieza Premium', precio: 45, estado: 'activo' },
    { id: '2', nombre: 'Desayuno Incluído', precio: 25, estado: 'activo' },
    { id: '3', nombre: 'Transfer al Aeropuerto', precio: 80, estado: 'inactivo' },
    { id: '4', nombre: 'Guía Turístico', precio: 60, estado: 'activo' },
  ]);

  const [banners] = React.useState([
    { id: '1', titulo: 'Promoción Verano', imagen: 'https://via.placeholder.com/340x180', estado: 'activo' },
    { id: '2', titulo: 'Descuento Nuevos Usuarios', imagen: 'https://via.placeholder.com/340x180', estado: 'activo' },
    { id: '3', titulo: 'Black Friday', imagen: 'https://via.placeholder.com/340x180', estado: 'inactivo' },
  ]);

  const [showModalServ, setShowModalServ] = React.useState(false);
  const [showModalBan, setShowModalBan] = React.useState(false);

  const handleEditService = (id: string) => {
    Alert.alert('Editar Servicio', 'Abre el formulario para editar...', [
      { text: 'Cancelar', onPress: () => {}, style: 'cancel' },
      { text: 'Guardar', onPress: () => Alert.alert('✓', 'Servicio actualizado') }
    ]);
  };

  const handleEditBanner = (id: string) => {
    Alert.alert('Editar Banner', 'Abre el editor de banner...', [
      { text: 'Cancelar', onPress: () => {}, style: 'cancel' },
      { text: 'Guardar', onPress: () => Alert.alert('✓', 'Banner actualizado') }
    ]);
  };

  const handleAddService = () => {
    setShowModalServ(true);
  };

  const handleAddBanner = () => {
    setShowModalBan(true);
  };

  const ServiceCard = ({ service }: any) => (
    <View style={styles.serviceCard}>
      <View style={styles.serviceHeader}>
        <Text style={styles.serviceName}>{service.nombre}</Text>
        <View style={[styles.badge, { backgroundColor: service.estado === 'activo' ? '#10b98120' : '#ef444420' }]}>
          <Text style={[styles.badgeText, { color: service.estado === 'activo' ? '#059669' : '#dc2626' }]}>
            {service.estado === 'activo' ? 'Activo' : 'Inactivo'}
          </Text>
        </View>
      </View>
      <Text style={styles.price}>${service.precio}</Text>
      <TouchableOpacity style={styles.editBtn} onPress={() => handleEditService(service.id)}>
        <Feather name="edit-2" size={16} color="#3b82f6" />
        <Text style={styles.editBtnText}>Editar</Text>
      </TouchableOpacity>
    </View>
  );

  const BannerCardSmall = ({ banner }: any) => (
    <View style={styles.bannerCardSmall}>
      <View style={styles.bannerImageBox}>
        <Image
          source={{ uri: banner.imagen }}
          style={styles.bannerImage}
        />
        <View style={[styles.badgeBanner, { backgroundColor: banner.estado === 'activo' ? '#10b98120' : '#ef444420' }]}>
          <Text style={[styles.badgeTextSmall, { color: banner.estado === 'activo' ? '#059669' : '#dc2626' }]}>
            {banner.estado === 'activo' ? 'Activo' : 'Inactivo'}
          </Text>
        </View>
      </View>
      <Text style={styles.bannerTitle}>{banner.titulo}</Text>
      <TouchableOpacity style={styles.editBtn} onPress={() => handleEditBanner(banner.id)}>
        <Feather name="edit-2" size={16} color="#3b82f6" />
        <Text style={styles.editBtnText}>Editar</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Servicios & Banners</Text>
        <Text style={styles.subtitle}>Gestiona servicios y banners promocionales</Text>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Servicios Adicionales</Text>
          <TouchableOpacity style={styles.addBtn} onPress={handleAddService}>
            <Feather name="plus" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        {services.map((service) => (
          <ServiceCard key={service.id} service={service} />
        ))}

        <View style={[styles.sectionHeader, { marginTop: 28 }]}>
          <Text style={styles.sectionTitle}>Banners Promocionales</Text>
          <TouchableOpacity style={styles.addBtn} onPress={handleAddBanner}>
            <Feather name="plus" size={20} color="#ffffff" />
          </TouchableOpacity>
        </View>

        <View style={styles.bannerGrid}>
          {banners.map((banner) => (
            <BannerCardSmall key={banner.id} banner={banner} />
          ))}
        </View>

        <View style={styles.statsSection}>
          <View style={styles.statBox}>
            <View style={[styles.statIconBox, { backgroundColor: '#3b82f620' }]}>
              <Feather name="package" size={24} color="#3b82f6" />
            </View>
            <Text style={styles.statBoxTitle}>Servicios Activos</Text>
            <Text style={styles.statBoxValue}>3 de 4</Text>
          </View>
          <View style={styles.statBox}>
            <View style={[styles.statIconBox, { backgroundColor: '#f59e0b20' }]}>
              <Feather name="image" size={24} color="#f59e0b" />
            </View>
            <Text style={styles.statBoxTitle}>Banners Activos</Text>
            <Text style={styles.statBoxValue}>2 de 3</Text>
          </View>
        </View>
      </ScrollView>

      <Modal visible={showModalServ} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo Servicio</Text>
              <TouchableOpacity onPress={() => setShowModalServ(false)}>
                <Feather name="x" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Nombre del Servicio</Text>
            <View style={styles.input} />
            <Text style={styles.inputLabel}>Precio</Text>
            <View style={styles.input} />
            <TouchableOpacity style={styles.submitBtn} onPress={() => {
              setShowModalServ(false);
              Alert.alert('✓', 'Servicio creado correctamente');
            }}>
              <Text style={styles.submitBtnText}>Crear Servicio</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal visible={showModalBan} animationType="slide" transparent={true}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nuevo Banner</Text>
              <TouchableOpacity onPress={() => setShowModalBan(false)}>
                <Feather name="x" size={24} color="#64748b" />
              </TouchableOpacity>
            </View>
            <Text style={styles.inputLabel}>Título del Banner</Text>
            <View style={styles.input} />
            <Text style={styles.inputLabel}>Imagen</Text>
            <TouchableOpacity style={styles.imageInput}>
              <Feather name="image" size={24} color="#94a3b8" />
              <Text style={styles.imageInputText}>Seleccionar Imagen</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.submitBtn} onPress={() => {
              setShowModalBan(false);
              Alert.alert('✓', 'Banner creado correctamente');
            }}>
              <Text style={styles.submitBtnText}>Crear Banner</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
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
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  addBtn: {
    backgroundColor: '#3b82f6',
    width: 36,
    height: 36,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  serviceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 14,
    marginBottom: 10,
  },
  serviceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  serviceName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '600',
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
    color: '#3b82f6',
    marginBottom: 10,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 8,
    backgroundColor: '#f0f4ff',
    borderRadius: 6,
  },
  editBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#3b82f6',
  },
  bannerGrid: {
    gap: 12,
  },
  bannerCardSmall: {
    backgroundColor: '#ffffff',
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 10,
  },
  bannerImageBox: {
    position: 'relative',
    height: 160,
    backgroundColor: '#e2e8f0',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  badgeBanner: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeTextSmall: {
    fontSize: 11,
    fontWeight: '600',
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  statsSection: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 20,
    marginBottom: 30,
  },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
  },
  statIconBox: {
    width: 50,
    height: 50,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statBoxTitle: {
    fontSize: 12,
    color: '#64748b',
    textAlign: 'center',
    marginBottom: 4,
  },
  statBoxValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '80%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 6,
  },
  input: {
    height: 40,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    marginBottom: 14,
    paddingHorizontal: 12,
  },
  imageInput: {
    height: 100,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    borderRadius: 8,
    marginBottom: 14,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  imageInputText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  submitBtn: {
    backgroundColor: '#3b82f6',
    borderRadius: 8,
    paddingVertical: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
  },
});

export default AdminServiciosScreen;
