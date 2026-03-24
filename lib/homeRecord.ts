import { Home } from '../types';

const toNumber = (value: unknown): number | null => {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

export const getHomeLatitude = (home: Home): number | null =>
  toNumber(home.lat ?? home.latitude ?? null);

export const getHomeLongitude = (home: Home): number | null =>
  toNumber(home.lng ?? home.longitude ?? null);
