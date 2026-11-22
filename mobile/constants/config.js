import { Platform } from 'react-native';
import Constants from 'expo-constants';

export const PRODUCTION_API_URL = 'https://react-native-project-1-l7gs.onrender.com/api';

const getLocalHost = () => {
  // If explicitly configured via environment variable
  if (process.env.EXPO_PUBLIC_API_URL) {
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // Default to deployed production backend on Render
  return PRODUCTION_API_URL;
};

export const API_BASE_URL = getLocalHost();
console.log('[BhojanSeva Mobile] API Base URL configured:', API_BASE_URL);

export const APP_INFO = {
  name: 'BhojanSeva',
  tagline: 'Share Food. Spread Hope. Reduce Waste.',
  version: '1.0.0',
};
