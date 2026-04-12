
import React, { useState } from 'react';
import {
  View, Text, ActivityIndicator, TextInput, ScrollView,
  TouchableOpacity, StyleSheet, Platform,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { AmenityStatus, PublishStatus } from '../types';

const ORANGE = '#ea580c';
const TOTAL_STEPS = 4;

function StepIndicator({ current }: { current: number }) {
  return (
    <View style={s.stepRow}>
      {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
        <React.Fragment key={i}>
          <View style={[s.stepDot, i + 1 <= current ? s.stepDotActive : s.stepDotInactive]}>
            {i + 1 < current
              ? <Feather name="check" size={12} color="#fff" />
              : <Text style={[s.stepNum, i + 1 === current ? s.stepNumActive : s.stepNumInactive]}>{i + 1}</Text>
            }
          </View>
          {i < TOTAL_STEPS - 1 && (
            <View style={[s.stepLine, i + 1 < current ? s.stepLineActive : s.stepLineInactive]} />
          )}
        </React.Fragment>
      ))}
    </View>
  );
}

function Counter({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <View style={s.counterRow}>
      <Text style={s.counterLabel}>{label}</Text>
      <View style={s.counterControls}>
        <TouchableOpacity style={s.counterBtn} onPress={() => onChange(Math.max(0, value - 1))}>
          <Feather name="minus" size={16} color={value === 0 ? '#cbd5e1' : ORANGE} />
        </TouchableOpacity>
        <Text style={s.counterValue}>{value}</Text>
        <TouchableOpacity style={s.counterBtn} onPress={() => onChange(value + 1)}>
          <Feather name="plus" size={16} color={ORANGE} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

function NavButtons({ onBack, onNext, nextLabel = 'Siguiente', nextDisabled = false, loading = false }: {
  onBack?: () => void; onNext: () => void; nextLabel?: string; nextDisabled?: boolean; loading?: boolean;
}) {
  return (
    <View style={s.navRow}>
      {onBack ? (
        <TouchableOpacity style={s.backBtn} onPress={onBack}>
          <Feather name="arrow-left" size={18} color="#64748b" />
          <Text style={s.backBtnText}>Volver</Text>
        </TouchableOpacity>
      ) : <View style={{ flex: 1 }} />}
      <TouchableOpacity
        style={[s.nextBtn, nextDisabled && s.nextBtnDisabled]}
        onPress={onNext}
        disabled={nextDisabled || loading}
      >
        {loading
          ? <ActivityIndicator color="#fff" size="small" />
          : <Text style={s.nextBtnText}>{nextLabel}</Text>
        }
        {!loading && <Feather name="arrow-right" size={18} color="#fff" style={{ marginLeft: 6 }} />}
      </TouchableOpacity>
    </View>
  );
}

export default function PropertyCreationFlow() {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [amenities, setAmenities] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [propertyData, setPropertyData] = useState({
    title: '', description: '', price: '',
    guests: 0, bedrooms: 0, bathrooms: 0, beds: 0,
    address: '', city: '', state: '', country: '', lat: '', lng: '',
  });
  const [error, setError] = useState('');

  React.useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError('');

      const { data: types, error: typesError } = await supabase.from('property_types').select('*');
      if (typesError) {
        console.warn('Error cargando categorías de propiedades:', typesError);
      }

      const { data: ams, error: amenitiesError } = await supabase
        .from('Amenity')
        .select('id, name, iconKey, iconUrl, isActive, categoryId')
        .order('name', { ascending: true });

      if (amenitiesError) {
        const isPermissionError =
          String((amenitiesError as any)?.code || '') === '42501' ||
          String((amenitiesError as any)?.message || '').toLowerCase().includes('permission denied');

        setError(
          isPermissionError
            ? 'No hay permisos para leer servicios (tabla Amenity). Revisa policies de Supabase.'
            : 'No se pudieron cargar los servicios. Intenta de nuevo.'
        );
        console.warn('Error cargando servicios:', amenitiesError);
      }

      const activeAmenities = (ams || []).filter((amenity: any) => amenity?.isActive !== false);

      setCategories(types || []);
      setAmenities(activeAmenities);
      setLoading(false);
    }
    fetchData();
  }, []);

  function set(field: string, value: any) {
    setPropertyData(prev => ({ ...prev, [field]: value }));
  }

  async function handlePublish() {
    setSubmitting(true);
    setError('');
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.id) {
        throw new Error('Debes iniciar sesión para publicar una propiedad.');
      }

      const selectedType = categories.find(c => c.id === selectedCategory);
      const parsedPrice = Number(propertyData.price);
      const parsedLat = Number(propertyData.lat);
      const parsedLng = Number(propertyData.lng);

      const homePayload = {
        title: propertyData.title.trim() || null,
        description: propertyData.description.trim() || null,
        price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
        guests: propertyData.guests > 0 ? String(propertyData.guests) : '0',
        bedrooms: propertyData.bedrooms > 0 ? String(propertyData.bedrooms) : '0',
        bathrooms: propertyData.bathrooms > 0 ? String(propertyData.bathrooms) : '0',
        exactAddress: propertyData.address.trim() || null,
        municipality: propertyData.city.trim() || null,
        country: propertyData.country.trim() || null,
        lat: Number.isFinite(parsedLat) ? parsedLat : null,
        lng: Number.isFinite(parsedLng) ? parsedLng : null,
        propertyTypeId: selectedCategory,
        categoryName: selectedType?.name ?? null,
        userId: user.id,
        addedCategory: true,
        addedAmenities: selectedAmenities.length > 0,
        addedDescription: true,
        addedLocation: true,
        publishStatus: PublishStatus.PENDING_APPROVAL,
      };

      const { data: property, error: propError } = await supabase
        .from('Home')
        .insert([homePayload])
        .select().single();
      if (propError) throw propError;

      if (selectedAmenities.length > 0) {
        const rows = selectedAmenities.map(amenityId => ({
          homeId: property.id,
          amenityId,
          status: AmenityStatus.YES,
        }));
        const { error: amError } = await supabase.from('HomeAmenity').insert(rows);
        if (amError) throw amError;
      }
      setSubmitting(false);
      setStep(1);
      setPropertyData({ title: '', description: '', price: '', guests: 0, bedrooms: 0, bathrooms: 0, beds: 0, address: '', city: '', state: '', country: '', lat: '', lng: '' });
      setSelectedCategory(null);
      setSelectedAmenities([]);
      alert('¡Propiedad publicada correctamente!');
    } catch (e: any) {
      setError(e.message || 'Error al publicar');
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <View style={s.centered}>
        <ActivityIndicator size="large" color={ORANGE} />
        <Text style={s.loadingText}>Cargando información...</Text>
      </View>
    );
  }

  const stepTitles = [
    '¿Qué tipo de lugar es?',
    '¿Qué servicios ofrece?',
    'Cuéntanos sobre tu espacio',
    '¿Dónde está ubicado?',
  ];
  const stepSubtitles = [
    'Elige la categoría que mejor describa tu propiedad',
    'Selecciona todos los que apliquen',
    'Estos detalles ayudan a los huéspedes a decidir',
    'La dirección exacta solo se muestra tras reservar',
  ];

  return (
    <View style={s.container}>
      {/* Header con paso */}
      <View style={s.header}>
        <StepIndicator current={step} />
        <Text style={s.stepTitle}>{stepTitles[step - 1]}</Text>
        <Text style={s.stepSubtitle}>{stepSubtitles[step - 1]}</Text>
      </View>

      {/* Contenido */}
      <ScrollView style={s.scroll} contentContainerStyle={s.scrollContent} showsVerticalScrollIndicator={false}>

        {/* PASO 1: Categoría */}
        {step === 1 && (
          <View style={s.grid}>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[s.categoryCard, selectedCategory === cat.id && s.categoryCardActive]}
                onPress={() => setSelectedCategory(cat.id)}
              >
                <View style={[s.categoryIcon, selectedCategory === cat.id && s.categoryIconActive]}>
                  <Feather name="home" size={22} color={selectedCategory === cat.id ? '#fff' : '#64748b'} />
                </View>
                <Text style={[s.categoryName, selectedCategory === cat.id && s.categoryNameActive]} numberOfLines={2}>
                  {cat.name}
                </Text>
                {selectedCategory === cat.id && (
                  <View style={s.checkBadge}>
                    <Feather name="check" size={10} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        )}

        {/* PASO 2: Amenidades */}
        {step === 2 && (
          <View style={s.amenityList}>
            {amenities.length === 0 ? (
              <View style={s.emptyInfoBox}>
                <Feather name="info" size={16} color="#64748b" />
                <Text style={s.emptyInfoText}>
                  No hay servicios disponibles para mostrar.
                </Text>
              </View>
            ) : (
              amenities.map(am => {
                const amenityId = String(am.id);
                const active = selectedAmenities.includes(amenityId);
                return (
                  <TouchableOpacity
                    key={amenityId}
                    style={[s.amenityRow, active && s.amenityRowActive]}
                    onPress={() =>
                      setSelectedAmenities(prev =>
                        active ? prev.filter(id => id !== amenityId) : [...prev, amenityId]
                      )
                    }
                  >
                    <View style={[s.amenityDot, active && s.amenityDotActive]}>
                      <Feather name="check" size={14} color={active ? '#fff' : 'transparent'} />
                    </View>
                    <Text style={[s.amenityText, active && s.amenityTextActive]}>{am.name}</Text>
                  </TouchableOpacity>
                );
              })
            )}
            {error ? (
              <View style={s.errorBox}>
                <Feather name="alert-circle" size={16} color="#dc2626" />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        )}

        {/* PASO 3: Detalles */}
        {step === 3 && (
          <View>
            <Text style={s.inputLabel}>Nombre de la propiedad</Text>
            <TextInput
              placeholder="Ej: Apartamento acogedor en el centro"
              placeholderTextColor="#94a3b8"
              value={propertyData.title}
              onChangeText={t => set('title', t)}
              style={s.input}
            />
            <Text style={s.inputLabel}>Descripción</Text>
            <TextInput
              placeholder="Describe tu espacio, lo que lo hace especial..."
              placeholderTextColor="#94a3b8"
              value={propertyData.description}
              onChangeText={t => set('description', t)}
              multiline
              style={[s.input, s.inputMultiline]}
            />
            <Text style={s.inputLabel}>Precio por noche (USD)</Text>
            <View style={s.priceRow}>
              <Text style={s.priceCurrency}>$</Text>
              <TextInput
                placeholder="0"
                placeholderTextColor="#94a3b8"
                value={propertyData.price}
                onChangeText={t => set('price', t)}
                keyboardType="numeric"
                style={[s.input, s.priceInput]}
              />
            </View>

            <View style={s.divider} />
            <Text style={s.inputLabel}>Capacidad</Text>
            <Counter label="Huéspedes" value={propertyData.guests} onChange={v => set('guests', v)} />
            <Counter label="Dormitorios" value={propertyData.bedrooms} onChange={v => set('bedrooms', v)} />
            <Counter label="Baños" value={propertyData.bathrooms} onChange={v => set('bathrooms', v)} />
            <Counter label="Camas" value={propertyData.beds} onChange={v => set('beds', v)} />
          </View>
        )}

        {/* PASO 4: Ubicación */}
        {step === 4 && (
          <View>
            <Text style={s.inputLabel}>Dirección exacta</Text>
            <TextInput placeholder="Calle, número, apartamento..." placeholderTextColor="#94a3b8"
              value={propertyData.address} onChangeText={t => set('address', t)} style={s.input} />
            <View style={s.rowInputs}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.inputLabel}>Ciudad</Text>
                <TextInput placeholder="Ciudad" placeholderTextColor="#94a3b8"
                  value={propertyData.city} onChangeText={t => set('city', t)} style={s.input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Estado / Dpto.</Text>
                <TextInput placeholder="Estado" placeholderTextColor="#94a3b8"
                  value={propertyData.state} onChangeText={t => set('state', t)} style={s.input} />
              </View>
            </View>
            <Text style={s.inputLabel}>País</Text>
            <TextInput placeholder="País" placeholderTextColor="#94a3b8"
              value={propertyData.country} onChangeText={t => set('country', t)} style={s.input} />
            <View style={s.rowInputs}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.inputLabel}>Latitud</Text>
                <TextInput placeholder="0.000000" placeholderTextColor="#94a3b8" keyboardType="numeric"
                  value={propertyData.lat} onChangeText={t => set('lat', t)} style={s.input} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Longitud</Text>
                <TextInput placeholder="0.000000" placeholderTextColor="#94a3b8" keyboardType="numeric"
                  value={propertyData.lng} onChangeText={t => set('lng', t)} style={s.input} />
              </View>
            </View>
            {error ? (
              <View style={s.errorBox}>
                <Feather name="alert-circle" size={16} color="#dc2626" />
                <Text style={s.errorText}>{error}</Text>
              </View>
            ) : null}
          </View>
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Navegación inferior */}
      <View style={s.footer}>
        <NavButtons
          onBack={step > 1 ? () => setStep(step - 1) : undefined}
          onNext={step < TOTAL_STEPS ? () => setStep(step + 1) : handlePublish}
          nextLabel={step === TOTAL_STEPS ? 'Publicar propiedad' : 'Siguiente'}
          nextDisabled={step === 1 && !selectedCategory}
          loading={submitting}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  loadingText: { color: '#64748b', fontSize: 15 },

  // Header
  header: { backgroundColor: '#fff', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  stepTitle: { fontSize: 22, fontWeight: '700', color: '#0f172a', marginTop: 16, letterSpacing: -0.3 },
  stepSubtitle: { fontSize: 14, color: '#64748b', marginTop: 4 },

  // Step indicator
  stepRow: { flexDirection: 'row', alignItems: 'center' },
  stepDot: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  stepDotActive: { backgroundColor: ORANGE },
  stepDotInactive: { backgroundColor: '#e2e8f0' },
  stepNum: { fontSize: 12, fontWeight: '700' },
  stepNumActive: { color: '#fff' },
  stepNumInactive: { color: '#94a3b8' },
  stepLine: { flex: 1, height: 2, marginHorizontal: 4 },
  stepLineActive: { backgroundColor: ORANGE },
  stepLineInactive: { backgroundColor: '#e2e8f0' },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { padding: 20 },

  // Categorías grid
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  categoryCard: {
    width: '47%', backgroundColor: '#fff', borderRadius: 14, padding: 16,
    borderWidth: 2, borderColor: '#e2e8f0', alignItems: 'center', position: 'relative',
  },
  categoryCardActive: { borderColor: ORANGE, backgroundColor: '#fff7ed' },
  categoryIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#f1f5f9', justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  categoryIconActive: { backgroundColor: ORANGE },
  categoryName: { fontSize: 13, fontWeight: '600', color: '#334155', textAlign: 'center' },
  categoryNameActive: { color: ORANGE },
  checkBadge: { position: 'absolute', top: 8, right: 8, width: 18, height: 18, borderRadius: 9, backgroundColor: ORANGE, justifyContent: 'center', alignItems: 'center' },

  // Amenidades
  amenityList: { gap: 10 },
  emptyInfoBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#f8fafc',
    borderRadius: 10, padding: 12, borderWidth: 1, borderColor: '#e2e8f0',
  },
  emptyInfoText: { color: '#64748b', fontSize: 14, flex: 1 },
  amenityRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 12, padding: 16, borderWidth: 1.5, borderColor: '#e2e8f0', gap: 14 },
  amenityRowActive: { borderColor: ORANGE, backgroundColor: '#fff7ed' },
  amenityDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: '#cbd5e1', justifyContent: 'center', alignItems: 'center' },
  amenityDotActive: { backgroundColor: ORANGE, borderColor: ORANGE },
  amenityText: { fontSize: 15, color: '#334155', fontWeight: '500', flex: 1 },
  amenityTextActive: { color: ORANGE, fontWeight: '600' },

  // Inputs
  inputLabel: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6, marginTop: 14 },
  input: {
    backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12,
    paddingHorizontal: 14, paddingVertical: Platform.OS === 'ios' ? 14 : 10,
    fontSize: 15, color: '#0f172a',
  },
  inputMultiline: { height: 100, textAlignVertical: 'top', paddingTop: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingLeft: 14 },
  priceCurrency: { fontSize: 18, fontWeight: '700', color: '#64748b', marginRight: 4 },
  priceInput: { flex: 1, borderWidth: 0, paddingLeft: 0 },
  rowInputs: { flexDirection: 'row' },

  // Counter
  divider: { height: 1, backgroundColor: '#f1f5f9', marginVertical: 16 },
  counterRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  counterLabel: { flex: 1, fontSize: 15, color: '#334155', fontWeight: '500' },
  counterControls: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  counterBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, borderColor: '#e2e8f0', justifyContent: 'center', alignItems: 'center', backgroundColor: '#fff' },
  counterValue: { minWidth: 32, textAlign: 'center', fontSize: 16, fontWeight: '700', color: '#0f172a' },

  // Error
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#fef2f2', borderRadius: 10, padding: 12, marginTop: 12, borderWidth: 1, borderColor: '#fecaca' },
  errorText: { color: '#dc2626', flex: 1, fontSize: 14 },

  // Footer nav
  footer: { backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: '#f1f5f9', paddingHorizontal: 20, paddingVertical: 12 },
  navRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 14, borderRadius: 12, borderWidth: 1.5, borderColor: '#e2e8f0', justifyContent: 'center', backgroundColor: '#fff' },
  backBtnText: { fontSize: 15, fontWeight: '600', color: '#64748b' },
  nextBtn: { flex: 2, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, backgroundColor: ORANGE, paddingVertical: 14, borderRadius: 12 },
  nextBtnDisabled: { opacity: 0.4 },
  nextBtnText: { fontSize: 15, fontWeight: '700', color: '#fff' },
});
