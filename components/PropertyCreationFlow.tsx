
import React, { useState } from 'react';
import {
  View, Text, ActivityIndicator, TextInput, ScrollView,
  TouchableOpacity, StyleSheet, Platform, Image, Alert, Modal,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { getPublicImageUrl, supabase } from '../lib/supabase';
import { AmenityStatus, PublishStatus } from '../types';
import {
  DEFAULT_CREATE_AMENITY_CATEGORIES,
  fetchCreateAmenities,
  fetchCreatePropertyTypes,
  MobileAmenityCategory,
  MobilePropertyType,
} from '../lib/mobileApi';
import OsmLeafletMap from './OsmLeafletMap';
import {
  findVenezuelaStateByName,
  getMunicipalityLabelForState,
  getMunicipalityValueForState,
  getStateCodeByName,
  getStateNameByCode,
  VENEZUELA_COUNTRY_NAME,
  VENEZUELA_STATES,
} from '../constants/venezuelaLocations';

const ORANGE = '#ea580c';
const TOTAL_STEPS = 4;
const DEFAULT_VENEZUELA_CENTER = { latitude: 8.2, longitude: -66.6 };
const propertyTypeIconMap: Record<string, any> = {
  home: 'home-outline',
  bed: 'bed-outline',
  star: 'star-outline',
  tent: 'tent',
  building: 'office-building-outline',
  apartment: 'office-building',
  cabin: 'home-variant-outline',
  glamping: 'tent',
  'full-house': 'home',
  'country-house': 'barn',
  'tiny-house': 'home-floor-1',
  luxury: 'diamond-stone',
  beach: 'beach',
  view: 'image-filter-hdr',
};

const CHECK_IN_TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hour24 = Math.floor(index / 2);
  const minute = index % 2 === 0 ? '00' : '30';
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = ((hour24 + 11) % 12) + 1;
  return `${hour12}:${minute} ${period}`;
});

const generateId = () =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    const value = char === 'x' ? random : (random & 0x3) | 0x8;
    return value.toString(16);
  });

function normalizeText(value: unknown) {
  const text = String(value || '').trim();

  if (!text) return '';
  if (!text.includes('Ã') && !text.includes('Â')) return text;

  try {
    const bytes = Uint8Array.from(text, (char) => char.charCodeAt(0));
    return new TextDecoder('utf-8').decode(bytes).trim() || text;
  } catch {
    return text;
  }
}

function normalizePhoneNumber(value: string) {
  const trimmed = String(value || '').trim();
  const hasLeadingPlus = trimmed.startsWith('+');
  const digitsOnly = trimmed.replace(/\D/g, '');
  return `${hasLeadingPlus ? '+' : ''}${digitsOnly}`.slice(0, 14);
}

function isVerifiedHostStatus(verificationStatus?: string | null) {
  const normalizedStatus = String(verificationStatus || '').trim().toUpperCase();
  return ['VERIFIED', 'APPROVED', 'ACTIVE', 'COMPLETED'].includes(normalizedStatus);
}

function isUserMetadataVerified(user: any) {
  const metadata = user?.user_metadata || {};
  const verificationCandidate =
    metadata.verificationStatus ??
    metadata.verification_status ??
    metadata.verification;

  if (isVerifiedHostStatus(String(verificationCandidate || ''))) {
    return true;
  }

  const boolCandidate = metadata.isVerified ?? metadata.is_verified;
  if (typeof boolCandidate === 'boolean') {
    return boolCandidate;
  }

  return false;
}

function getPropertyTypeIcon(iconKey?: string | null) {
  return propertyTypeIconMap[String(iconKey || '').trim()] || 'home-outline';
}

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

export default function PropertyCreationFlow({ homeId = null, onSaved }: { homeId?: string | null; onSaved?: () => void }) {
  const isEditing = !!homeId;
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState<MobilePropertyType[]>([]);
  const [amenityCategories, setAmenityCategories] = useState<MobileAmenityCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const [propertyData, setPropertyData] = useState({
    title: '', description: '', price: '',
    guests: 0, bedrooms: 0, bathrooms: 0, beds: 0,
    address: '', city: '', state: '', checkInTime: '', checkOutTime: '', contactNumber: '', stateCode: '', lat: '', lng: '', photo: '',
  });
  const [error, setError] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [showStateOptions, setShowStateOptions] = useState(false);
  const [showCityOptions, setShowCityOptions] = useState(false);
  const [showCheckInPicker, setShowCheckInPicker] = useState(false);
  const [showCheckOutPicker, setShowCheckOutPicker] = useState(false);

  const selectedState = React.useMemo(
    () => findVenezuelaStateByName(propertyData.state),
    [propertyData.state]
  );

  const availableCities = React.useMemo(
    () => selectedState?.cities || [],
    [selectedState]
  );

  const parsedLat = Number(propertyData.lat);
  const parsedLng = Number(propertyData.lng);
  const hasValidMapCoords = Number.isFinite(parsedLat) && Number.isFinite(parsedLng);
  const mapCenter = hasValidMapCoords
    ? { latitude: parsedLat, longitude: parsedLng }
    : selectedState
      ? { latitude: selectedState.latitude, longitude: selectedState.longitude }
      : DEFAULT_VENEZUELA_CENTER;
  const mapZoom = hasValidMapCoords ? 14 : selectedState ? 8 : 6;
  const mapMarkers = hasValidMapCoords
    ? [{ id: 'draft-location', latitude: parsedLat, longitude: parsedLng, variant: 'dot' as const }]
    : [];

  React.useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError('');

      let nextCategories: MobilePropertyType[] = [];
      let nextAmenityCategories: MobileAmenityCategory[] = [];
      let nextError = '';

      try {
        nextCategories = await fetchCreatePropertyTypes();
      } catch (apiError) {
        console.warn('Error cargando categorías desde backend web. Intentando fallback Supabase:', apiError);

        const { data: types, error: typesError } = await supabase
          .from('property_types')
          .select('id, name, icon')
          .order('name', { ascending: true });

        if (typesError) {
          nextError = 'No se pudieron cargar las categorías de propiedades.';
          console.warn('Error cargando categorías desde Supabase:', typesError);
        } else {
          nextCategories = (types || []).map((type: any) => ({
            id: Number(type.id),
            name: normalizeText(type.name),
            icon: type.icon || null,
          }));
        }
      }

      try {
        nextAmenityCategories = await fetchCreateAmenities();
      } catch (apiError) {
        console.warn('Error cargando servicios desde backend web. Intentando fallback Supabase:', apiError);

        const { data: amenitiesData, error: amenitiesError } = await supabase
          .from('Amenity')
          .select('id, name, iconKey, iconUrl, isActive, categoryId')
          .order('name', { ascending: true });

        if (amenitiesError) {
          if (!nextError) {
            nextError = 'No se pudieron cargar los servicios.';
          }
          console.warn('Error cargando servicios desde Supabase:', amenitiesError);
        } else {
          const activeAmenities = (amenitiesData || []).filter((amenity: any) => amenity?.isActive !== false);
          nextAmenityCategories = activeAmenities.length > 0
            ? [{
                id: 'default',
                name: 'Servicios',
                amenities: activeAmenities.map((amenity: any) => ({
                  id: String(amenity.id),
                  name: normalizeText(amenity.name),
                  iconKey: amenity.iconKey || null,
                  iconUrl: amenity.iconUrl || null,
                  categoryId: amenity.categoryId ? String(amenity.categoryId) : null,
                })),
              }]
            : [];
        }
      }

      if (nextAmenityCategories.length === 0) {
        console.warn('Usando catálogo fallback local de servicios para creación de propiedades.');
        nextAmenityCategories = DEFAULT_CREATE_AMENITY_CATEGORIES;
      }

      try {
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user?.id) {
          const { data: userProfile } = await supabase
            .from('User')
            .select('phoneNumber')
            .eq('id', authData.user.id)
            .maybeSingle();

          if (userProfile?.phoneNumber) {
            setPropertyData((prev) => ({
              ...prev,
              contactNumber: normalizePhoneNumber(String(userProfile.phoneNumber || prev.contactNumber || '')),
            }));
          }
        }
      } catch (profileError) {
        console.warn('No se pudo precargar phoneNumber del usuario para la propiedad.', profileError);
      }

      if (homeId) {
        try {
          const { data: existingHome, error: existingHomeError } = await supabase
            .from('Home')
            .select('*')
            .eq('id', homeId)
            .maybeSingle();

          if (existingHomeError) {
            console.warn('No se pudo cargar la propiedad a editar.', existingHomeError);
          } else if (existingHome) {
            const rawStateCode = String((existingHome as any).stateCode || '').trim();
            const rawStateName = String((existingHome as any).state || '').trim();
            const stateDisplay = rawStateName || getStateNameByCode(rawStateCode) || rawStateCode;
            const municipalityDisplay = getMunicipalityLabelForState(
              stateDisplay || rawStateCode,
              String((existingHome as any).municipality || (existingHome as any).city || '').trim()
            );
            const propertyTypeValue = Array.isArray((existingHome as any).propertyTypeId)
              ? Number((existingHome as any).propertyTypeId[0])
              : Number((existingHome as any).propertyTypeId);

            setPropertyData((prev) => ({
              ...prev,
              title: String((existingHome as any).title || ''),
              description: String((existingHome as any).description || ''),
              price: String((existingHome as any).price ?? ''),
              guests: Number((existingHome as any).guests || 0),
              bedrooms: Number((existingHome as any).bedrooms || 0),
              bathrooms: Number((existingHome as any).bathrooms || 0),
              beds: Number((existingHome as any).beds || (existingHome as any).bedrooms || 0),
              address: String((existingHome as any).exactAddress || (existingHome as any).address || (existingHome as any).location || ''),
              city: municipalityDisplay,
              state: stateDisplay,
              checkInTime: String((existingHome as any).checkInTime || (existingHome as any).checkinTime || ''),
              checkOutTime: String((existingHome as any).checkOutTime || (existingHome as any).checkoutTime || ''),
              contactNumber: normalizePhoneNumber(String((existingHome as any).contactNumber || prev.contactNumber || '')),
              stateCode: rawStateCode || prev.stateCode,
              lat: String((existingHome as any).latitude ?? (existingHome as any).lat ?? ''),
              lng: String((existingHome as any).longitude ?? (existingHome as any).lng ?? ''),
              photo: String((existingHome as any).photo || ''),
            }));

            if (Number.isFinite(propertyTypeValue) && propertyTypeValue > 0) {
              setSelectedCategory(propertyTypeValue);
            }

            const { data: amenityRows, error: amenityRowsError } = await supabase
              .from('HomeAmenity')
              .select('amenityId')
              .eq('homeId', homeId);

            if (!amenityRowsError && amenityRows) {
              setSelectedAmenities(
                amenityRows
                  .map((row: any) => String(row?.amenityId || '').trim())
                  .filter(Boolean)
              );
            }
          }
        } catch (editLoadError) {
          console.warn('No se pudieron precargar los datos de edición.', editLoadError);
        }
      }

      setCategories(nextCategories);
      setAmenityCategories(nextAmenityCategories);
      setError(nextError);
      setLoading(false);
    }
    fetchData();
  }, []);

  function set(field: string, value: any) {
    setPropertyData(prev => ({ ...prev, [field]: value }));
  }

  function handleStateSelect(stateName: string) {
    const state = findVenezuelaStateByName(stateName);
    if (!state) return;

    setPropertyData((prev) => ({
      ...prev,
      state: state.name,
      city: state.cities.includes(prev.city) ? prev.city : '',
      stateCode: state.code,
      lat: prev.lat || String(state.latitude),
      lng: prev.lng || String(state.longitude),
    }));

    setShowStateOptions(false);
    setShowCityOptions(false);
  }

  function handleCitySelect(cityName: string) {
    setPropertyData((prev) => ({ ...prev, city: cityName }));
    setShowCityOptions(false);
  }

  function validateStep(currentStep: number): string | null {
    if (currentStep === 1) {
      if (!selectedCategory) return 'Selecciona un tipo de propiedad para continuar.';
      return null;
    }

    if (currentStep === 2) {
      return null;
    }

    if (currentStep === 3) {
      if (!propertyData.title.trim()) return 'El nombre de la propiedad es obligatorio.';
      if (!propertyData.description.trim()) return 'La descripcion es obligatoria.';

      const parsedPrice = Number(propertyData.price);
      if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
        return 'Ingresa un precio por noche valido mayor a 0.';
      }

      if (propertyData.guests <= 0) return 'Indica al menos 1 huesped.';
      if (propertyData.bedrooms <= 0) return 'Indica al menos 1 dormitorio.';
      if (propertyData.bathrooms <= 0) return 'Indica al menos 1 baño.';
      if (propertyData.beds <= 0) return 'Indica al menos 1 cama.';

      return null;
    }

    if (currentStep === 4) {
      if (!propertyData.address.trim()) return 'La direccion exacta es obligatoria.';
      if (!propertyData.state.trim()) return 'Selecciona un estado.';
      if (!propertyData.city.trim()) return 'Selecciona un municipio.';
      if (!propertyData.checkInTime.trim()) return 'La hora de ingreso es obligatoria.';
      if (!propertyData.contactNumber.trim()) return 'Ingresa un número de contacto.';
      if (!propertyData.photo) return 'Debes subir al menos una imagen de la propiedad.';

      const lat = Number(propertyData.lat);
      const lng = Number(propertyData.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return 'Selecciona la ubicacion en el mapa para completar latitud y longitud.';
      }

      return null;
    }

    return null;
  }

  function handleNextStep() {
    const validationError = validateStep(step);
    if (validationError) {
      setError(validationError);
      Alert.alert('Datos incompletos', validationError);
      return;
    }

    setError('');
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  }

  async function handleUploadPhoto() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permiso requerido', 'Necesitamos acceso a tu galeria para subir una imagen.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.75,
    });

    if (result.canceled || !result.assets?.length) return;

    const asset = result.assets[0];
    const ext = asset.uri.split('.').pop()?.toLowerCase() || 'jpg';
    const mimeType = ext === 'png' ? 'image/png' : 'image/jpeg';

    setUploadingPhoto(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user?.id) {
        throw new Error('Debes iniciar sesion para subir una imagen.');
      }

      const timestamp = Date.now();
      const candidatePaths = [
        `homes/${user.id}-${timestamp}.${ext}`,
        `profiles/home-${user.id}-${timestamp}.${ext}`,
        `${user.id}/homes/${timestamp}.${ext}`,
        `${user.id}/profiles/home-${timestamp}.${ext}`,
      ];
      const response = await fetch(asset.uri);
      const blob = await response.blob();
      const arrayBuffer = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result as ArrayBuffer);
        reader.onerror = reject;
        reader.readAsArrayBuffer(blob);
      });

      let uploadedPath = '';
      let uploadError: any = null;
      for (const filePath of candidatePaths) {
        const result = await supabase.storage
          .from('images')
          .upload(filePath, arrayBuffer, { contentType: mimeType, upsert: true });

        if (!result.error) {
          uploadedPath = filePath;
          uploadError = null;
          break;
        }

        uploadError = result.error;

        const message = String(uploadError?.message || '').toLowerCase();
        const isRlsIssue =
          message.includes('row-level security') ||
          message.includes('violates row-level security');

        if (!isRlsIssue) {
          break;
        }
      }

      if (uploadError) throw uploadError;

      set('photo', uploadedPath);
    } catch (e: any) {
      const rawMessage = String(e?.message || '');
      const normalizedMessage = rawMessage.toLowerCase();
      if (
        normalizedMessage.includes('row-level security') ||
        normalizedMessage.includes('violates row-level security')
      ) {
        Alert.alert(
          'Permisos de almacenamiento',
          'Tu proyecto no permite subir imagenes en el bucket images con las rutas actuales. Aplica fix-storage-images-home-rls.sql en Supabase y vuelve a intentar.'
        );
      } else {
        Alert.alert('Error', rawMessage || 'No se pudo subir la imagen.');
      }
    } finally {
      setUploadingPhoto(false);
    }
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

      if (!selectedState) {
        throw new Error('Selecciona un estado valido de Venezuela.');
      }

      if (!propertyData.address.trim()) {
        throw new Error('Debes indicar la ubicacion exacta.');
      }

      if (!propertyData.city.trim()) {
        throw new Error('Debes indicar un municipio.');
      }

      if (!propertyData.checkInTime.trim()) {
        throw new Error('Debes indicar la hora de ingreso.');
      }

      if (!propertyData.photo) {
        throw new Error('Debes subir al menos una imagen de la propiedad.');
      }

      const selectedType = categories.find(c => c.id === selectedCategory);
      const parsedPrice = Number(propertyData.price);
      const latitudeValue = Number.isFinite(parsedLat) ? parsedLat : null;
      const longitudeValue = Number.isFinite(parsedLng) ? parsedLng : null;

      let nextPublishStatus = isUserMetadataVerified(user)
        ? PublishStatus.APPROVED
        : PublishStatus.PENDING_APPROVAL;
      try {
        const { data: userProfile, error: userProfileError } = await supabase
          .from('User')
          .select('verificationStatus')
          .eq('id', user.id)
          .maybeSingle();

        if (!userProfileError && isVerifiedHostStatus((userProfile as any)?.verificationStatus)) {
          nextPublishStatus = PublishStatus.APPROVED;
        }
      } catch (profileError) {
        console.warn('No se pudo validar verificationStatus del host. Se mantiene PENDING_APPROVAL.', profileError);
      }

      if (latitudeValue === null || longitudeValue === null) {
        throw new Error('Selecciona la ubicacion en el mapa para definir latitud y longitud.');
      }

      const normalizedState = propertyData.state.trim();
      const normalizedStateCode = String(propertyData.stateCode || getStateCodeByName(normalizedState)).trim();
      const normalizedMunicipality = propertyData.city.trim();
      const normalizedMunicipalityValue = getMunicipalityValueForState(normalizedState, normalizedMunicipality);
      const normalizedAddress = propertyData.address.trim();
      const normalizedCheckInTime = propertyData.checkInTime.trim();
      const normalizedCheckOutTime = propertyData.checkOutTime.trim();
      const normalizedContactNumber = normalizePhoneNumber(propertyData.contactNumber);

      const targetHomeId = homeId || generateId();

      const baseHomePayload = {
        id: targetHomeId,
        title: propertyData.title.trim() || null,
        description: propertyData.description.trim() || null,
        photo: propertyData.photo || null,
        price: Number.isFinite(parsedPrice) ? parsedPrice : 0,
        guests: propertyData.guests > 0 ? String(propertyData.guests) : '0',
        bedrooms: propertyData.bedrooms > 0 ? String(propertyData.bedrooms) : '0',
        bathrooms: propertyData.bathrooms > 0 ? String(propertyData.bathrooms) : '0',
        exactAddress: normalizedAddress || null,
        municipality: normalizedMunicipalityValue || null,
        checkInTime: normalizedCheckInTime || null,
        checkOutTime: normalizedCheckOutTime || null,
        contactNumber: normalizedContactNumber || null,
        stateCode: normalizedStateCode || null,
        country: normalizedStateCode || null,
        propertyTypeId: selectedCategory,
        categoryName: selectedType?.name ?? null,
        userId: user.id,
        addedCategory: true,
        addedAmenities: selectedAmenities.length > 0,
        addedDescription: true,
        addedLocation: true,
        publishStatus: nextPublishStatus,
      };

      const persistHome = async (coordsMode: 'modern' | 'legacy', categoryMode: 'scalar' | 'array') => {
        const categoryValue = selectedType?.name ?? null;
        const payloadWithCategory = {
          ...baseHomePayload,
          categoryName: categoryMode === 'array' ? (categoryValue ? [categoryValue] : []) : categoryValue,
          propertyTypeId: categoryMode === 'array'
            ? (selectedCategory !== null ? [selectedCategory] : [])
            : selectedCategory,
        };

        const payloadWithCoords = coordsMode === 'modern'
          ? { ...payloadWithCategory, latitude: latitudeValue, longitude: longitudeValue }
          : { ...payloadWithCategory, lat: latitudeValue, lng: longitudeValue };

        const query = supabase.from('Home');
        return isEditing
          ? query.update(payloadWithCoords).eq('id', targetHomeId).select().single()
          : query.insert([payloadWithCoords]).select().single();
      };

      let { data: property, error: propError } = await persistHome('modern', 'scalar');

      // Compatibilidad con entornos donde categoryName/propertyTypeId son arrays.
      if (propError?.message?.toLowerCase().includes('malformed array literal')) {
        const retryArrayResult = await persistHome('modern', 'array');
        property = retryArrayResult.data;
        propError = retryArrayResult.error;
      }

      // Compatibilidad con esquemas legacy que aun usan lat/lng.
      if (propError?.message?.includes("Could not find the 'latitude' column") || propError?.message?.includes("Could not find the 'longitude' column")) {
        const legacyScalarResult = await persistHome('legacy', 'scalar');
        property = legacyScalarResult.data;
        propError = legacyScalarResult.error;

        if (propError?.message?.toLowerCase().includes('malformed array literal')) {
          const legacyArrayResult = await persistHome('legacy', 'array');
          property = legacyArrayResult.data;
          propError = legacyArrayResult.error;
        }
      }

      if (propError) throw propError;

      // Compatibilidad: algunos entornos legacy leen city/state/address/location y variantes de check-in/check-out.
      // Se actualiza columna por columna para no romper todo si alguna no existe en ese schema.
      const legacyLocationEntries: Array<[string, any]> = [
        ['municipality', normalizedMunicipalityValue || null],
        ['stateCode', normalizedStateCode || null],
        ['country', normalizedStateCode || null],
        ['city', normalizedMunicipality || null],
        ['state', normalizedState || null],
        ['address', normalizedAddress || null],
        ['exactAddress', normalizedAddress || null],
        ['location', normalizedAddress || null],
        ['contactNumber', normalizedContactNumber || null],
        ['checkInTime', normalizedCheckInTime || null],
        ['checkinTime', normalizedCheckInTime || null],
        ['checkOutTime', normalizedCheckOutTime || null],
        ['checkoutTime', normalizedCheckOutTime || null],
      ];

      for (const [column, value] of legacyLocationEntries) {
        const { error: legacyUpdateError } = await supabase
          .from('Home')
          .update({ [column]: value })
          .eq('id', property.id);

        if (!legacyUpdateError) {
          continue;
        }

        const legacyMessage = String(legacyUpdateError.message || '').toLowerCase();
        const isMissingColumnError =
          legacyMessage.includes('could not find the') ||
          legacyMessage.includes('column') && legacyMessage.includes('does not exist');

        if (!isMissingColumnError) {
          console.warn(`No se pudo sincronizar la columna ${column} en Home.`, legacyUpdateError);
        }
      }

      const { error: deleteAmenitiesError } = await supabase
        .from('HomeAmenity')
        .delete()
        .eq('homeId', property.id);

      if (deleteAmenitiesError) {
        const deleteMessage = String(deleteAmenitiesError.message || '').toLowerCase();
        const isMissingRelation = deleteMessage.includes('does not exist') || deleteMessage.includes('could not find the');
        if (!isMissingRelation) {
          throw deleteAmenitiesError;
        }
      }

      if (selectedAmenities.length > 0) {
        const rows = selectedAmenities.map(amenityId => ({
          id: generateId(),
          homeId: property.id,
          amenityId,
          status: AmenityStatus.YES,
        }));
        const { error: amError } = await supabase.from('HomeAmenity').insert(rows);
        if (amError) throw amError;
      }
      setSubmitting(false);

      if (isEditing) {
        Alert.alert('Zerkka', '¡Propiedad actualizada correctamente!', [
          {
            text: 'OK',
            onPress: () => onSaved?.(),
          },
        ]);
        return;
      }

      setStep(1);
      setPropertyData({ title: '', description: '', price: '', guests: 0, bedrooms: 0, bathrooms: 0, beds: 0, address: '', city: '', state: '', checkInTime: '', checkOutTime: '', contactNumber: '', stateCode: '', lat: '', lng: '', photo: '' });
      setSelectedCategory(null);
      setSelectedAmenities([]);
      Alert.alert(
        'Zerkka',
        nextPublishStatus === PublishStatus.APPROVED
          ? '¡Propiedad publicada y aprobada correctamente!'
          : '¡Propiedad publicada correctamente! Quedo en revision.'
      );
    } catch (e: any) {
      const rawMessage = String(e?.message || '');
      const normalizedMessage = rawMessage.toLowerCase();

      if (
        normalizedMessage.includes('row-level security') ||
        normalizedMessage.includes('violates row-level security')
      ) {
        setError('Permisos RLS insuficientes para crear propiedad. Aplica fix-property-create-rls.sql en Supabase y vuelve a intentar.');
      } else {
        setError(rawMessage || 'Error al publicar');
      }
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
                  <MaterialCommunityIcons
                    name={getPropertyTypeIcon(cat.icon)}
                    size={24}
                    color={selectedCategory === cat.id ? '#fff' : '#64748b'}
                  />
                </View>
                <Text style={[s.categoryName, selectedCategory === cat.id && s.categoryNameActive]} numberOfLines={2}>
                  {normalizeText(cat.name)}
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
            {amenityCategories.length === 0 ? (
              <View style={s.emptyInfoBox}>
                <Feather name="info" size={16} color="#64748b" />
                <Text style={s.emptyInfoText}>
                  No hay servicios disponibles para mostrar.
                </Text>
              </View>
            ) : (
              amenityCategories.map(category => (
                <View key={category.id} style={s.amenitySection}>
                  <Text style={s.amenitySectionTitle}>{normalizeText(category.name)}</Text>
                  {category.amenities.map(am => {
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
                        <Text style={[s.amenityText, active && s.amenityTextActive]}>{normalizeText(am.name)}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))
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
            <Text style={s.inputLabel}>Precio por noche (EUR)</Text>
            <View style={s.priceRow}>
              <Text style={s.priceCurrency}>€</Text>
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
            <Text style={s.inputLabel}>Hora de ingreso</Text>
            <TouchableOpacity
              style={s.selectInput}
              onPress={() => setShowCheckInPicker(true)}
            >
              <Text style={propertyData.checkInTime ? s.selectValue : s.selectPlaceholder}>
                {propertyData.checkInTime || 'Seleccione una hora'}
              </Text>
              <Feather name="clock" size={16} color="#64748b" />
            </TouchableOpacity>
            <Text style={s.inputLabel}>Hora de salida</Text>
            <TouchableOpacity
              style={s.selectInput}
              onPress={() => setShowCheckOutPicker(true)}
            >
              <Text style={propertyData.checkOutTime ? s.selectValue : s.selectPlaceholder}>
                {propertyData.checkOutTime || 'Seleccione una hora'}
              </Text>
              <Feather name="clock" size={16} color="#64748b" />
            </TouchableOpacity>
            <Text style={s.inputLabel}>Número de contacto</Text>
            <TextInput
              placeholder="Ej: +584121234567"
              placeholderTextColor="#94a3b8"
              value={propertyData.contactNumber}
              onChangeText={t => set('contactNumber', normalizePhoneNumber(t))}
              keyboardType="phone-pad"
              style={s.input}
            />
            <View style={s.rowInputs}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.inputLabel}>Estado</Text>
                <TouchableOpacity
                  style={s.selectInput}
                  onPress={() => {
                    setShowStateOptions((prev) => !prev);
                    setShowCityOptions(false);
                  }}
                >
                  <Text style={propertyData.state ? s.selectValue : s.selectPlaceholder}>
                    {propertyData.state || 'Selecciona un estado'}
                  </Text>
                  <Feather name={showStateOptions ? 'chevron-up' : 'chevron-down'} size={16} color="#64748b" />
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.inputLabel}>Municipio</Text>
                <TouchableOpacity
                  style={[s.selectInput, !selectedState && s.selectInputDisabled]}
                  onPress={() => {
                    if (!selectedState) return;
                    setShowCityOptions((prev) => !prev);
                    setShowStateOptions(false);
                  }}
                  disabled={!selectedState}
                >
                  <Text style={propertyData.city ? s.selectValue : s.selectPlaceholder}>
                    {propertyData.city || 'Seleccione uno.'}
                  </Text>
                  <Feather name={showCityOptions ? 'chevron-up' : 'chevron-down'} size={16} color="#64748b" />
                </TouchableOpacity>
              </View>
            </View>

            {showStateOptions && (
              <ScrollView style={s.optionsPanel} nestedScrollEnabled>
                {VENEZUELA_STATES.map((state) => (
                  <TouchableOpacity
                    key={state.code}
                    style={[s.optionRow, propertyData.state === state.name && s.optionRowActive]}
                    onPress={() => handleStateSelect(state.name)}
                  >
                    <Text style={[s.optionText, propertyData.state === state.name && s.optionTextActive]}>{state.name}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            {showCityOptions && selectedState && (
              <ScrollView style={s.optionsPanel} nestedScrollEnabled>
                {availableCities.map((city) => (
                  <TouchableOpacity
                    key={city}
                    style={[s.optionRow, propertyData.city === city && s.optionRowActive]}
                    onPress={() => handleCitySelect(city)}
                  >
                    <Text style={[s.optionText, propertyData.city === city && s.optionTextActive]}>{city}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <Text style={s.inputLabel}>Subir imagen</Text>
            <TouchableOpacity style={s.uploadBox} onPress={handleUploadPhoto} disabled={uploadingPhoto}>
              {propertyData.photo ? (
                <Image
                  source={{ uri: getPublicImageUrl(propertyData.photo) || propertyData.photo }}
                  style={s.uploadPreview}
                />
              ) : (
                <View style={s.uploadPlaceholder}>
                  <Feather name="image" size={20} color="#64748b" />
                  <Text style={s.uploadPlaceholderText}>Sin imagen seleccionada</Text>
                </View>
              )}
              <View style={s.uploadActionRow}>
                {uploadingPhoto ? (
                  <ActivityIndicator size="small" color={ORANGE} />
                ) : (
                  <Feather name="upload" size={16} color={ORANGE} />
                )}
                <Text style={s.uploadActionText}>
                  {uploadingPhoto ? 'Subiendo...' : propertyData.photo ? 'Cambiar imagen' : 'Seleccionar imagen'}
                </Text>
              </View>
              <Text style={s.uploadHint}>La imagen es obligatoria. Si te equivocas, sube otra aqui mismo.</Text>
            </TouchableOpacity>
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
            <Text style={s.mapHint}>Toca el mapa para ubicar la propiedad como en la web.</Text>
            <View style={s.mapContainer}>
              <OsmLeafletMap
                center={mapCenter}
                zoom={mapZoom}
                markers={mapMarkers}
                onMapPress={(coords) => {
                  if (!coords) return;
                  set('lat', coords.latitude.toFixed(6));
                  set('lng', coords.longitude.toFixed(6));
                }}
              />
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
          onNext={step < TOTAL_STEPS ? handleNextStep : handlePublish}
          nextLabel={step === TOTAL_STEPS ? (isEditing ? 'Guardar cambios' : 'Publicar propiedad') : 'Siguiente'}
          nextDisabled={step === 1 && !selectedCategory}
          loading={submitting}
        />
      </View>

      <Modal
        visible={showCheckInPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCheckInPicker(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.timePickerCard}>
            <View style={s.timePickerHeader}>
              <Text style={s.timePickerTitle}>Selecciona hora de ingreso</Text>
              <TouchableOpacity onPress={() => setShowCheckInPicker(false)}>
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={s.timePickerList}>
              {CHECK_IN_TIME_OPTIONS.map((timeValue) => {
                const selected = propertyData.checkInTime === timeValue;
                return (
                  <TouchableOpacity
                    key={timeValue}
                    style={[s.timeOptionRow, selected && s.timeOptionRowActive]}
                    onPress={() => {
                      set('checkInTime', timeValue);
                      setShowCheckInPicker(false);
                    }}
                  >
                    <Text style={[s.timeOptionText, selected && s.timeOptionTextActive]}>{timeValue}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal
        visible={showCheckOutPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowCheckOutPicker(false)}
      >
        <View style={s.modalOverlay}>
          <View style={s.timePickerCard}>
            <View style={s.timePickerHeader}>
              <Text style={s.timePickerTitle}>Selecciona hora de salida</Text>
              <TouchableOpacity onPress={() => setShowCheckOutPicker(false)}>
                <Feather name="x" size={18} color="#64748b" />
              </TouchableOpacity>
            </View>

            <ScrollView style={s.timePickerList}>
              {CHECK_IN_TIME_OPTIONS.map((timeValue) => {
                const selected = propertyData.checkOutTime === timeValue;
                return (
                  <TouchableOpacity
                    key={timeValue}
                    style={[s.timeOptionRow, selected && s.timeOptionRowActive]}
                    onPress={() => {
                      set('checkOutTime', timeValue);
                      setShowCheckOutPicker(false);
                    }}
                  >
                    <Text style={[s.timeOptionText, selected && s.timeOptionTextActive]}>{timeValue}</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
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
  amenitySection: { gap: 10, marginBottom: 10 },
  amenitySectionTitle: { fontSize: 14, fontWeight: '700', color: '#334155', marginBottom: 2 },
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
  inputDisabled: { backgroundColor: '#f8fafc', color: '#64748b' },
  selectInput: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  selectInputDisabled: { backgroundColor: '#f8fafc' },
  selectPlaceholder: { color: '#94a3b8', fontSize: 15 },
  selectValue: { color: '#0f172a', fontSize: 15 },
  optionsPanel: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    backgroundColor: '#fff',
    maxHeight: 200,
  },
  optionRow: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f1f5f9' },
  optionRowActive: { backgroundColor: '#fff7ed' },
  optionText: { color: '#334155', fontSize: 14 },
  optionTextActive: { color: ORANGE, fontWeight: '700' },
  uploadBox: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  uploadPreview: {
    width: '100%',
    height: 170,
    borderRadius: 10,
    backgroundColor: '#e2e8f0',
  },
  uploadPlaceholder: {
    width: '100%',
    height: 130,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  uploadPlaceholderText: { color: '#64748b', fontSize: 13 },
  uploadActionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  uploadActionText: { color: ORANGE, fontWeight: '700', fontSize: 13 },
  uploadHint: { color: '#64748b', fontSize: 12 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  timePickerCard: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 20,
    maxHeight: '70%',
  },
  timePickerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  timePickerTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  timePickerList: { maxHeight: 420 },
  timeOptionRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  timeOptionRowActive: { backgroundColor: '#fff7ed' },
  timeOptionText: { fontSize: 15, color: '#334155' },
  timeOptionTextActive: { color: ORANGE, fontWeight: '700' },
  inputMultiline: { height: 100, textAlignVertical: 'top', paddingTop: 12 },
  priceRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1.5, borderColor: '#e2e8f0', borderRadius: 12, paddingLeft: 14 },
  priceCurrency: { fontSize: 18, fontWeight: '700', color: '#64748b', marginRight: 4 },
  priceInput: { flex: 1, borderWidth: 0, paddingLeft: 0 },
  rowInputs: { flexDirection: 'row' },
  mapHint: { marginTop: 12, marginBottom: 8, color: '#64748b', fontSize: 12 },
  mapContainer: {
    height: 220,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },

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
