import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  SafeAreaView,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { PublishStatus } from '../types';

interface CreatePropertyScreenProps {
  navigation: any;
}

export default function CreatePropertyScreen({ navigation }: CreatePropertyScreenProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [country, setCountry] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [price, setPrice] = useState('');
  const [guests, setGuests] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [bathrooms, setBathrooms] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreateProperty = async () => {
    if (!title.trim() || !description.trim() || !country.trim() || !municipality.trim() || !price) {
      Alert.alert('Validación', 'Por favor completa los campos requeridos');
      return;
    }

    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();

      if (!user?.id) {
        Alert.alert('Error', 'Debes iniciar sesión para crear una propiedad');
        return;
      }

      // Verificar si host está verificado
      const { data: userProfile } = await supabase
        .from('User')
        .select('verified')
        .eq('id', user.id)
        .maybeSingle();

      const isVerified = userProfile?.verified || false;
      const initialStatus = isVerified ? PublishStatus.APPROVED : PublishStatus.PENDING_APPROVAL;

      const { data, error } = await supabase
        .from('Home')
        .insert({
          title: title.trim(),
          description: description.trim(),
          country: country.trim(),
          municipality: municipality.trim(),
          price: parseFloat(price),
          guests: guests || null,
          bedrooms: bedrooms || null,
          bathrooms: bathrooms || null,
          userId: user.id,
          publishStatus: initialStatus,
          addedCategory: false,
          addedDescription: true,
          addedAmenities: false,
          addedLocation: true,
        });

      if (error) {
        console.error('Error creando propiedad:', error);
        Alert.alert('Error', `No se pudo crear la propiedad: ${error.message}`);
        return;
      }

      Alert.alert('Éxito', 'Propiedad creada correctamente', [
        {
          text: 'OK',
          onPress: () => navigation.goBack(),
        },
      ]);
    } catch (error: any) {
      console.error('Error inesperado:', error);
      Alert.alert('Error', 'Hubo un problema al crear la propiedad');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Feather name="arrow-left" size={24} color="#1e293b" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Crear Propiedad</Text>
          <Text style={styles.headerSubtitle}>Hola, Panel de Creación</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Formulario */}
        <View style={styles.form}>
          <View style={styles.formGroup}>
            <Text style={styles.label}>Título de la propiedad *</Text>
            <TextInput
              style={styles.input}
              placeholder="Casa colonial, Apartamento, etc."
              placeholderTextColor="#cbd5e1"
              value={title}
              onChangeText={setTitle}
              editable={!loading}
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Descripción *</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Describe tu propiedad..."
              placeholderTextColor="#cbd5e1"
              value={description}
              onChangeText={setDescription}
              multiline
              numberOfLines={4}
              editable={!loading}
            />
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>País *</Text>
              <TextInput
                style={styles.input}
                placeholder="Venezuela"
                placeholderTextColor="#cbd5e1"
                value={country}
                onChangeText={setCountry}
                editable={!loading}
              />
            </View>

            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>Municipio *</Text>
              <TextInput
                style={styles.input}
                placeholder="Caracas"
                placeholderTextColor="#cbd5e1"
                value={municipality}
                onChangeText={setMunicipality}
                editable={!loading}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>Precio/noche *</Text>
              <TextInput
                style={styles.input}
                placeholder="50"
                placeholderTextColor="#cbd5e1"
                value={price}
                onChangeText={setPrice}
                keyboardType="decimal-pad"
                editable={!loading}
              />
            </View>

            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>Huéspedes</Text>
              <TextInput
                style={styles.input}
                placeholder="4"
                placeholderTextColor="#cbd5e1"
                value={guests}
                onChangeText={setGuests}
                keyboardType="number-pad"
                editable={!loading}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>Habitaciones</Text>
              <TextInput
                style={styles.input}
                placeholder="2"
                placeholderTextColor="#cbd5e1"
                value={bedrooms}
                onChangeText={setBedrooms}
                keyboardType="number-pad"
                editable={!loading}
              />
            </View>

            <View style={[styles.formGroup, styles.halfWidth]}>
              <Text style={styles.label}>Baños</Text>
              <TextInput
                style={styles.input}
                placeholder="2"
                placeholderTextColor="#cbd5e1"
                value={bathrooms}
                onChangeText={setBathrooms}
                keyboardType="number-pad"
                editable={!loading}
              />
            </View>
          </View>

          {/* Info sobre estado */}
          <View style={styles.infoBox}>
            <Feather name="info" size={18} color="#3b82f6" />
            <Text style={styles.infoText}>
              Tu propiedad se guardará como borrador. Completa la categoría y otros detalles para poder publicarla.
            </Text>
          </View>

          {/* Botones de Acción */}
          <View style={styles.actionsContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => navigation.goBack()}
              disabled={loading}
            >
              <Text style={styles.cancelButtonText}>Cancelar</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.createButton, loading && styles.createButtonDisabled]}
              onPress={handleCreateProperty}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <>
                  <Feather name="plus" size={18} color="#ffffff" />
                  <Text style={styles.createButtonText}>Crear Propiedad</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#1e293b',
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  form: {
    padding: 20,
    paddingBottom: 40,
  },
  formGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: '#1e293b',
    backgroundColor: '#ffffff',
  },
  textArea: {
    textAlignVertical: 'top',
    paddingTop: 12,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  infoBox: {
    backgroundColor: '#dbeafe',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    gap: 10,
    marginVertical: 20,
  },
  infoText: {
    fontSize: 13,
    color: '#1e40af',
    flex: 1,
    lineHeight: 18,
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 24,
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748b',
  },
  createButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#ea580c',
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  createButtonDisabled: {
    opacity: 0.6,
  },
  createButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
