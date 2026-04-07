import React, { createContext, useContext } from 'react';
import { UserRole } from '../types';

export type ViewMode = 'host' | 'guest';

interface AppModeContextValue {
  userRole: UserRole | null;
  viewMode: ViewMode;
  setViewMode: (mode: ViewMode) => void;
}

export const AppModeContext = createContext<AppModeContextValue>({
  userRole: null,
  viewMode: 'guest',
  setViewMode: () => {},
});

export function useAppMode() {
  return useContext(AppModeContext);
}
