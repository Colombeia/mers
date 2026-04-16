export interface VenezuelaStateOption {
  code: string;
  name: string;
  latitude: number;
  longitude: number;
  cities: string[];
}

export const VENEZUELA_STATES: VenezuelaStateOption[] = [
  { code: 'CC', name: 'Distrito Capital', latitude: 10.488, longitude: -66.879, cities: ['Caracas', 'El Paraiso', 'La Candelaria', 'Catia', 'La Pastora'] },
  { code: 'AM', name: 'Amazonas', latitude: 5.6605, longitude: -67.5836, cities: ['Puerto Ayacucho', 'San Fernando de Atabapo', 'Maroa', 'La Esmeralda'] },
  { code: 'AN', name: 'Anzoategui', latitude: 10.1333, longitude: -64.6833, cities: ['Barcelona', 'Puerto La Cruz', 'Lecheria', 'El Tigre', 'Anaco'] },
  { code: 'AP', name: 'Apure', latitude: 7.894, longitude: -67.4725, cities: ['San Fernando de Apure', 'Guasdualito', 'Biruaca', 'Elorza'] },
  { code: 'AR', name: 'Aragua', latitude: 10.2469, longitude: -67.5958, cities: ['Maracay', 'Turmero', 'La Victoria', 'Cagua', 'El Limon'] },
  { code: 'BA', name: 'Barinas', latitude: 8.6226, longitude: -70.2075, cities: ['Barinas', 'Ciudad Bolivia', 'Socopo', 'Barrancas'] },
  { code: 'BO', name: 'Bolivar', latitude: 8.1222, longitude: -63.5497, cities: ['Ciudad Bolivar', 'Puerto Ordaz', 'San Felix', 'Upata', 'Tumeremo'] },
  { code: 'CA', name: 'Carabobo', latitude: 10.162, longitude: -68.0077, cities: ['Valencia', 'Naguanagua', 'Puerto Cabello', 'Guacara', 'San Diego'] },
  { code: 'CO', name: 'Cojedes', latitude: 9.6222, longitude: -68.835, cities: ['San Carlos', 'Tinaquillo', 'El Baul', 'Libertad'] },
  { code: 'DA', name: 'Delta Amacuro', latitude: 8.8833, longitude: -61.8333, cities: ['Tucupita', 'Pedernales', 'Curiapo'] },
  { code: 'FA', name: 'Falcon', latitude: 11.4045, longitude: -69.6734, cities: ['Coro', 'Punto Fijo', 'Dabajuro', 'Churuguara'] },
  { code: 'GU', name: 'Guarico', latitude: 9.9037, longitude: -67.3543, cities: ['San Juan de los Morros', 'Calabozo', 'Valle de la Pascua', 'Zaraza'] },
  { code: 'LA', name: 'Lara', latitude: 10.0678, longitude: -69.3467, cities: ['Barquisimeto', 'Cabudare', 'Carora', 'Quibor', 'El Tocuyo'] },
  { code: 'ME', name: 'Merida', latitude: 8.5897, longitude: -71.1449, cities: ['Merida', 'El Vigia', 'Ejido', 'Tovar'] },
  { code: 'MI', name: 'Miranda', latitude: 10.276, longitude: -66.605, cities: ['Los Teques', 'Guarenas', 'Guatire', 'Ocumare del Tuy', 'Charallave'] },
  { code: 'MO', name: 'Monagas', latitude: 9.7489, longitude: -63.1767, cities: ['Maturin', 'Punta de Mata', 'Caripito', 'Temblador'] },
  { code: 'NE', name: 'Nueva Esparta', latitude: 11.0289, longitude: -63.8628, cities: ['Porlamar', 'Pampatar', 'La Asuncion', 'Juan Griego'] },
  { code: 'PO', name: 'Portuguesa', latitude: 9.5545, longitude: -69.1956, cities: ['Guanare', 'Acarigua', 'Araure', 'Turen'] },
  { code: 'SU', name: 'Sucre', latitude: 10.456, longitude: -64.1675, cities: ['Cumana', 'Carupano', 'Gueiria', 'Casanay'] },
  { code: 'TA', name: 'Tachira', latitude: 7.7669, longitude: -72.225, cities: ['Andres Bello', 'Antonio Romulo Costa', 'Ayacucho', 'Bolivar', 'Cardenas', 'Cordoba', 'Fernandez Feo', 'Francisco de Miranda', 'Garcia de Hevia', 'Guasimos', 'Independencia', 'Jauregui', 'Jose Maria Vargas', 'Junin', 'Libertad', 'Libertador', 'Lobatera', 'Michelena', 'Panamericano', 'Pedro Maria Urena', 'Rafael Urdaneta', 'Samuel Dario Maldonado', 'San Cristobal', 'Seboruco', 'Simon Rodriguez', 'Sucre', 'Torbes', 'Uribante', 'San Judas Tadeo'] },
  { code: 'TR', name: 'Trujillo', latitude: 9.37, longitude: -70.4347, cities: ['Trujillo', 'Valera', 'Bocono', 'Sabana de Mendoza'] },
  { code: 'VA', name: 'La Guaira', latitude: 10.6003, longitude: -66.9336, cities: ['La Guaira', 'Catia La Mar', 'Maiquetia', 'Naiguata'] },
  { code: 'YA', name: 'Yaracuy', latitude: 10.3399, longitude: -68.7447, cities: ['San Felipe', 'Chivacoa', 'Nirgua', 'Yaritagua'] },
  { code: 'ZU', name: 'Zulia', latitude: 10.6317, longitude: -71.6406, cities: ['Maracaibo', 'Cabimas', 'Ciudad Ojeda', 'Santa Rita', 'San Francisco'] },
];

export const VENEZUELA_COUNTRY_NAME = 'Venezuela';

const normalizeLocationName = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

const STATE_BY_NORMALIZED_NAME = VENEZUELA_STATES.reduce<Record<string, VenezuelaStateOption>>((acc, state) => {
  acc[normalizeLocationName(state.name)] = state;
  return acc;
}, {});

const STATE_BY_CODE = VENEZUELA_STATES.reduce<Record<string, VenezuelaStateOption>>((acc, state) => {
  acc[String(state.code || '').trim().toUpperCase()] = state;
  return acc;
}, {});

export const findVenezuelaStateByName = (name: string) =>
  STATE_BY_NORMALIZED_NAME[normalizeLocationName(name)] ?? null;

export const findVenezuelaStateByCode = (code: string) =>
  STATE_BY_CODE[String(code || '').trim().toUpperCase()] ?? null;

export const getStateCodeByName = (name: string) =>
  findVenezuelaStateByName(name)?.code ?? '';

export const getStateNameByCode = (code: string) =>
  findVenezuelaStateByCode(code)?.name ?? '';

export const toVenezuelaLocationValue = (value: string) =>
  normalizeLocationName(value)
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();

export const getMunicipalityValueForState = (stateName: string, cityName: string) => {
  const state = findVenezuelaStateByName(stateName) || findVenezuelaStateByCode(stateName);
  if (!state) return toVenezuelaLocationValue(cityName);

  const target = normalizeLocationName(cityName);
  const matchedCity = state.cities.find((city) => normalizeLocationName(city) === target);
  return toVenezuelaLocationValue(matchedCity || cityName);
};

export const getMunicipalityLabelForState = (stateName: string, municipalityValue: string) => {
  const state = findVenezuelaStateByName(stateName) || findVenezuelaStateByCode(stateName);
  if (!state) return municipalityValue;

  const target = toVenezuelaLocationValue(municipalityValue);
  const matchedCity = state.cities.find((city) => toVenezuelaLocationValue(city) === target);
  return matchedCity || municipalityValue;
};
export const isVenezuelaCityForState = (stateName: string, cityName: string) => {
  const state = findVenezuelaStateByName(stateName);
  if (!state) return false;

  const target = normalizeLocationName(cityName);
  return state.cities.some((city) => normalizeLocationName(city) === target);
};
