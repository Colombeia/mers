
import React, { useState } from 'react';
import { View, Text, Button, ActivityIndicator, TextInput, ScrollView, TouchableOpacity } from 'react-native';
import { supabase } from '../lib/supabase';

export default function PropertyCreationFlow() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [categories, setCategories] = useState([]);
  const [amenities, setAmenities] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [selectedAmenities, setSelectedAmenities] = useState([]);
  const [propertyData, setPropertyData] = useState({
    title: '',
    description: '',
    price: '',
    guests: 0,
    bedrooms: 0,
    bathrooms: 0,
    beds: 0,
    address: '',
    city: '',
    state: '',
    country: '',
    lat: '',
    lng: '',
    type_id: null,
  });
  const [error, setError] = useState('');

  React.useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const { data: types, error: typesError } = await supabase.from('property_types').select('*');
      const { data: ams, error: amsError } = await supabase.from('Amenity').select('*');
      console.log('PropertyType:', types, 'error:', typesError);
      console.log('Amenity:', ams, 'error:', amsError);
      setCategories(types || []);
      setAmenities(ams || []);
      setLoading(false);
    }
    fetchData();
  }, []);

  function nextStep() {
    setStep(step + 1);
  }
  function prevStep() {
    setStep(step - 1);
  }

  async function handlePublish() {
    setLoading(true);
    setError('');
    try {
      // Buscar el nombre de la categoría seleccionada
      const selectedType = categories.find(cat => cat.id === selectedCategory);
      const categoryName = selectedType ? selectedType.name : null;

      const { data: property, error: propError } = await supabase
        .from('properties')
        .insert([
          {
            ...propertyData,
            type_id: selectedCategory,
            categoryName, // Guardar el nombre de la categoría
          },
        ])
        .select()
        .single();
      if (propError) throw propError;
      if (selectedAmenities.length > 0) {
        const amenitiesRows = selectedAmenities.map((amenity_id) => ({
          property_id: property.id,
          amenity_id,
        }));
        const { error: amError } = await supabase
          .from('property_amenities')
          .insert(amenitiesRows);
        if (amError) throw amError;
      }
      setLoading(false);
      setStep(1);
      setPropertyData({
        title: '',
        description: '',
        price: '',
        guests: 0,
        bedrooms: 0,
        bathrooms: 0,
        beds: 0,
        address: '',
        city: '',
        state: '',
        country: '',
        lat: '',
        lng: '',
        type_id: null,
      });
      setSelectedCategory(null);
      setSelectedAmenities([]);
      alert('Propiedad publicada correctamente');
    } catch (e) {
      setError(e.message || 'Error al publicar');
      setLoading(false);
    }
  }

  if (loading) return <ActivityIndicator />;

  // Pantalla 1: Categoría
  if (step === 1) {
    return (
      <ScrollView style={{ padding: 16 }}>
        <Text style={{ fontWeight: 'bold', fontSize: 20, marginBottom: 12 }}>¿Cuál de estas describe mejor tu hogar?</Text>
        {categories.map((cat) => (
          <TouchableOpacity
            key={cat.id}
            style={{
              backgroundColor: selectedCategory === cat.id ? '#ff6600' : '#eee',
              padding: 12,
              marginBottom: 8,
              borderRadius: 8,
            }}
            onPress={() => setSelectedCategory(cat.id)}
          >
            <Text style={{ fontSize: 16 }}>{cat.name}</Text>
          </TouchableOpacity>
        ))}
        <Button title="Siguiente" onPress={nextStep} disabled={!selectedCategory} />
      </ScrollView>
    );
  }

  // Pantalla 2: Amenidades
  if (step === 2) {
    return (
      <ScrollView style={{ padding: 16 }}>
        <Text style={{ fontWeight: 'bold', fontSize: 20, marginBottom: 12 }}>¿Qué servicios ofrece tu lugar?</Text>
        {amenities.map((am) => (
          <TouchableOpacity
            key={am.id}
            style={{
              backgroundColor: selectedAmenities.includes(am.id) ? '#4caf50' : '#eee',
              padding: 12,
              marginBottom: 8,
              borderRadius: 8,
            }}
            onPress={() => {
              setSelectedAmenities((prev) =>
                prev.includes(am.id)
                  ? prev.filter((id) => id !== am.id)
                  : [...prev, am.id]
              );
            }}
          >
            <Text style={{ fontSize: 16 }}>{am.name}</Text>
          </TouchableOpacity>
        ))}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          <Button title="Volver" onPress={prevStep} />
          <Button title="Siguiente" onPress={nextStep} />
        </View>
      </ScrollView>
    );
  }

  // Pantalla 3: Descripción y detalles
  if (step === 3) {
    return (
      <ScrollView style={{ padding: 16 }}>
        <Text style={{ fontWeight: 'bold', fontSize: 20, marginBottom: 12 }}>Por favor describe tu hogar lo mejor que puedas.</Text>
        <TextInput
          placeholder="Nombre de tu propiedad..."
          value={propertyData.title}
          onChangeText={text => setPropertyData({ ...propertyData, title: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="Por favor describe tu hogar..."
          value={propertyData.description}
          onChangeText={text => setPropertyData({ ...propertyData, description: text })}
          multiline
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8, height: 80 }}
        />
        <TextInput
          placeholder="Precio por noche en USD"
          value={propertyData.price}
          onChangeText={text => setPropertyData({ ...propertyData, price: text })}
          keyboardType="numeric"
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ flex: 1 }}>Huéspedes</Text>
          <Button title="-" onPress={() => setPropertyData({ ...propertyData, guests: Math.max(0, propertyData.guests - 1) })} />
          <Text style={{ marginHorizontal: 8 }}>{propertyData.guests}</Text>
          <Button title="+" onPress={() => setPropertyData({ ...propertyData, guests: propertyData.guests + 1 })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ flex: 1 }}>Dormitorios</Text>
          <Button title="-" onPress={() => setPropertyData({ ...propertyData, bedrooms: Math.max(0, propertyData.bedrooms - 1) })} />
          <Text style={{ marginHorizontal: 8 }}>{propertyData.bedrooms}</Text>
          <Button title="+" onPress={() => setPropertyData({ ...propertyData, bedrooms: propertyData.bedrooms + 1 })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ flex: 1 }}>Baños</Text>
          <Button title="-" onPress={() => setPropertyData({ ...propertyData, bathrooms: Math.max(0, propertyData.bathrooms - 1) })} />
          <Text style={{ marginHorizontal: 8 }}>{propertyData.bathrooms}</Text>
          <Button title="+" onPress={() => setPropertyData({ ...propertyData, bathrooms: propertyData.bathrooms + 1 })} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
          <Text style={{ flex: 1 }}>Camas</Text>
          <Button title="-" onPress={() => setPropertyData({ ...propertyData, beds: Math.max(0, propertyData.beds - 1) })} />
          <Text style={{ marginHorizontal: 8 }}>{propertyData.beds}</Text>
          <Button title="+" onPress={() => setPropertyData({ ...propertyData, beds: propertyData.beds + 1 })} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          <Button title="Volver" onPress={prevStep} />
          <Button title="Siguiente" onPress={nextStep} />
        </View>
      </ScrollView>
    );
  }

  // Pantalla 4: Ubicación
  if (step === 4) {
    return (
      <ScrollView style={{ padding: 16 }}>
        <Text style={{ fontWeight: 'bold', fontSize: 20, marginBottom: 12 }}>¿Dónde está ubicado tu hogar?</Text>
        <TextInput
          placeholder="Dirección exacta"
          value={propertyData.address}
          onChangeText={text => setPropertyData({ ...propertyData, address: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="Ciudad"
          value={propertyData.city}
          onChangeText={text => setPropertyData({ ...propertyData, city: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="Estado"
          value={propertyData.state}
          onChangeText={text => setPropertyData({ ...propertyData, state: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="País"
          value={propertyData.country}
          onChangeText={text => setPropertyData({ ...propertyData, country: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="Coordenadas GPS (lat, lng)"
          value={propertyData.lat}
          onChangeText={text => setPropertyData({ ...propertyData, lat: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <TextInput
          placeholder="Coordenadas GPS (lng)"
          value={propertyData.lng}
          onChangeText={text => setPropertyData({ ...propertyData, lng: text })}
          style={{ borderWidth: 1, borderColor: '#ccc', borderRadius: 8, marginBottom: 8, padding: 8 }}
        />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 16 }}>
          <Button title="Volver" onPress={prevStep} />
          <Button title="Publicar" onPress={handlePublish} />
        </View>
        {error ? <Text style={{ color: 'red', marginTop: 8 }}>{error}</Text> : null}
      </ScrollView>
    );
  }

  return null;
}
