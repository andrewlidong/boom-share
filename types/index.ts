export interface LocationData {
  lat: number;
  lng: number;
  accuracy: number;
  timestamp?: number;
}

export type ExpiryHours = 1 | 8 | 24;
