/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LiveLocationData, resolveApiUrl } from './geminiService';

export type GeolocationErrorCode =
  | 'PERMISSION_DENIED'
  | 'POSITION_UNAVAILABLE'
  | 'TIMEOUT'
  | 'UNSUPPORTED'
  | 'UNKNOWN';

export class LocationDetectionError extends Error {
  code: GeolocationErrorCode;

  constructor(code: GeolocationErrorCode, message: string) {
    super(message);
    this.name = 'LocationDetectionError';
    this.code = code;
  }
}

export interface DetectedCoordinates {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

export interface ResolvedLocationResult {
  liveLocation: LiveLocationData;
  shortLocation: string;
}

interface CapacitorGeolocationPlugin {
  checkPermissions: () => Promise<{ location?: string; coarseLocation?: string }>;
  requestPermissions: (opts?: { permissions?: string[] }) => Promise<{ location?: string; coarseLocation?: string }>;
  getCurrentPosition: (opts?: {
    enableHighAccuracy?: boolean;
    timeout?: number;
    maximumAge?: number;
  }) => Promise<{ coords: { latitude: number; longitude: number; accuracy?: number } }>;
  watchPosition: (
    opts: { enableHighAccuracy?: boolean; timeout?: number; maximumAge?: number },
    callback: (
      position: { coords: { latitude: number; longitude: number; accuracy?: number } } | null,
      err?: any
    ) => void
  ) => Promise<string>;
  clearWatch: (opts: { id: string }) => Promise<void>;
}

function getNativeGeolocationPlugin(): CapacitorGeolocationPlugin | null {
  if (typeof window === 'undefined') return null;
  const cap = (window as any).Capacitor;
  if (!cap?.isNativePlatform?.()) return null;
  const plugin = cap?.Plugins?.Geolocation;
  if (plugin && typeof plugin.getCurrentPosition === 'function') {
    return plugin as CapacitorGeolocationPlugin;
  }
  return null;
}

export async function queryBrowserLocationPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
  const nativeGeo = getNativeGeolocationPlugin();
  if (nativeGeo) {
    try {
      const status = await nativeGeo.checkPermissions();
      const state = status?.location || status?.coarseLocation || 'prompt';
      if (state === 'granted' || state === 'denied') return state;
      return 'prompt';
    } catch {
      return 'prompt';
    }
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    return 'unsupported';
  }
  try {
    if ('permissions' in navigator && typeof navigator.permissions?.query === 'function') {
      const status = await navigator.permissions.query({ name: 'geolocation' as PermissionName });
      if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
        return status.state;
      }
    }
  } catch {
    // Safari / WebViews may not support permissions.query('geolocation')
  }
  return 'prompt';
}

function mapGeolocationError(error: any): LocationDetectionError {
  const msgLower = String(error?.message || '').toLowerCase();

  if (error?.code === 1 || msgLower.includes('denied') || msgLower.includes('permission')) {
    return new LocationDetectionError(
      'PERMISSION_DENIED',
      'Location access was denied. Enable Location permission for AgroBot in your phone Settings > Apps > AgroBot > Permissions (or browser settings) and try again.'
    );
  }
  if (error?.code === 2 || msgLower.includes('unavailable') || msgLower.includes('disabled') || msgLower.includes('location services')) {
    return new LocationDetectionError(
      'POSITION_UNAVAILABLE',
      'Unable to get a GPS lock. Please turn ON Location / GPS in your phone quick settings and try again.'
    );
  }
  if (error?.code === 3 || msgLower.includes('timeout') || msgLower.includes('timed out')) {
    return new LocationDetectionError(
      'TIMEOUT',
      'Location request timed out. Move near a window or open sky and tap Refresh.'
    );
  }
  return new LocationDetectionError(
    'UNKNOWN',
    error?.message || 'Could not detect your current location.'
  );
}

function getBrowserPositionOnce(enableHighAccuracy: boolean, timeoutMs: number): Promise<DetectedCoordinates> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      reject(
        new LocationDetectionError(
          'UNSUPPORTED',
          'Live GPS location is not supported on this device or browser.'
        )
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: Number(position.coords.latitude.toFixed(6)),
          longitude: Number(position.coords.longitude.toFixed(6)),
          accuracy:
            typeof position.coords.accuracy === 'number' && Number.isFinite(position.coords.accuracy)
              ? Math.round(position.coords.accuracy)
              : null,
        });
      },
      (error) => {
        reject(mapGeolocationError(error));
      },
      {
        enableHighAccuracy,
        timeout: timeoutMs,
        maximumAge: 15000,
      }
    );
  });
}

export async function detectDevicePosition(timeoutMs = 15000): Promise<DetectedCoordinates> {
  // Native Android / iOS Capacitor Geolocation (triggers real OS runtime permission prompt)
  const nativeGeo = getNativeGeolocationPlugin();
  if (nativeGeo) {
    try {
      const current = await nativeGeo.checkPermissions();
      const isGranted =
        current?.location === 'granted' || current?.coarseLocation === 'granted';
      if (!isGranted) {
        const requested = await nativeGeo.requestPermissions({
          permissions: ['location', 'coarseLocation'],
        });
        const grantedAfterRequest =
          requested?.location === 'granted' || requested?.coarseLocation === 'granted';
        if (!grantedAfterRequest) {
          throw new LocationDetectionError(
            'PERMISSION_DENIED',
            'Location permission was denied. Enable Location permission for AgroBot in your phone Settings > Apps > AgroBot > Permissions.'
          );
        }
      }

      try {
        const pos = await nativeGeo.getCurrentPosition({
          enableHighAccuracy: true,
          timeout: timeoutMs,
          maximumAge: 15000,
        });
        return {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy:
            typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
              ? Math.round(pos.coords.accuracy)
              : null,
        };
      } catch (highAccErr) {
        const mapped = mapGeolocationError(highAccErr);
        if (mapped.code === 'PERMISSION_DENIED') throw mapped;
        // Fallback to network/coarse location when indoors
        const pos = await nativeGeo.getCurrentPosition({
          enableHighAccuracy: false,
          timeout: timeoutMs,
          maximumAge: 30000,
        });
        return {
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy:
            typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy)
              ? Math.round(pos.coords.accuracy)
              : null,
        };
      }
    } catch (err) {
      if (err instanceof LocationDetectionError) throw err;
      throw mapGeolocationError(err);
    }
  }

  // Standard Web / PWA Geolocation with coarse fallback if high-accuracy times out indoors
  try {
    return await getBrowserPositionOnce(true, timeoutMs);
  } catch (err) {
    if (
      err instanceof LocationDetectionError &&
      (err.code === 'TIMEOUT' || err.code === 'POSITION_UNAVAILABLE')
    ) {
      return await getBrowserPositionOnce(false, timeoutMs);
    }
    throw err;
  }
}

export function watchDevicePosition(
  onUpdate: (coords: DetectedCoordinates) => void,
  onError: (err: LocationDetectionError) => void
): () => void {
  const nativeGeo = getNativeGeolocationPlugin();
  if (nativeGeo) {
    let cancelled = false;
    let watchId: string | null = null;

    nativeGeo
      .watchPosition(
        { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 },
        (position, err) => {
          if (cancelled) return;
          if (err) {
            onError(mapGeolocationError(err));
            return;
          }
          if (position?.coords) {
            onUpdate({
              latitude: Number(position.coords.latitude.toFixed(6)),
              longitude: Number(position.coords.longitude.toFixed(6)),
              accuracy:
                typeof position.coords.accuracy === 'number' &&
                Number.isFinite(position.coords.accuracy)
                  ? Math.round(position.coords.accuracy)
                  : null,
            });
          }
        }
      )
      .then((id) => {
        if (cancelled) {
          nativeGeo.clearWatch({ id }).catch(() => {});
        } else {
          watchId = id;
        }
      })
      .catch((err) => {
        if (!cancelled) onError(mapGeolocationError(err));
      });

    return () => {
      cancelled = true;
      if (watchId) {
        nativeGeo.clearWatch({ id: watchId }).catch(() => {});
      }
    };
  }

  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
    onError(
      new LocationDetectionError(
        'UNSUPPORTED',
        'Live GPS tracking is not supported on this device or browser.'
      )
    );
    return () => {};
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      onUpdate({
        latitude: Number(position.coords.latitude.toFixed(6)),
        longitude: Number(position.coords.longitude.toFixed(6)),
        accuracy:
          typeof position.coords.accuracy === 'number' && Number.isFinite(position.coords.accuracy)
            ? Math.round(position.coords.accuracy)
            : null,
      });
    },
    (error) => {
      onError(mapGeolocationError(error));
    },
    {
      enableHighAccuracy: true,
      timeout: 20000,
      maximumAge: 10000,
    }
  );

  return () => {
    navigator.geolocation.clearWatch(watchId);
  };
}

export async function reverseGeocodeCoords(
  coords: DetectedCoordinates
): Promise<ResolvedLocationResult> {
  const fallbackCoordString = `${coords.latitude.toFixed(4)}, ${coords.longitude.toFixed(4)}`;
  const nowIso = new Date().toISOString();

  try {
    const response = await fetch(resolveApiUrl('/api/location/reverse-geocode'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        latitude: coords.latitude,
        longitude: coords.longitude,
      }),
    });

    const data = await response.json().catch(() => null);

    if (
      response.status === 429 ||
      data?.code === 'RESOURCE_EXHAUSTED' ||
      data?.quotaExceeded === true
    ) {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      return {
        shortLocation: fallbackCoordString,
        liveLocation: {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          formattedAddress: fallbackCoordString,
          updatedAt: nowIso,
        },
      };
    }

    if (response.ok && data) {
      const shortLocation =
        (typeof data.shortLocation === 'string' && data.shortLocation.trim()) ||
        (typeof data.formattedAddress === 'string' && data.formattedAddress.trim()) ||
        fallbackCoordString;

      return {
        shortLocation,
        liveLocation: {
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          formattedAddress:
            (typeof data.formattedAddress === 'string' && data.formattedAddress.trim()) ||
            shortLocation,
          locality: typeof data.locality === 'string' ? data.locality : '',
          region: typeof data.region === 'string' ? data.region : '',
          country: typeof data.country === 'string' ? data.country : '',
          placeId: typeof data.placeId === 'string' ? data.placeId : '',
          updatedAt: nowIso,
        },
      };
    }
  } catch (err) {
    console.warn('Reverse geocoding unavailable, falling back to GPS coordinates:', err);
  }

  return {
    shortLocation: fallbackCoordString,
    liveLocation: {
      latitude: coords.latitude,
      longitude: coords.longitude,
      accuracy: coords.accuracy,
      formattedAddress: fallbackCoordString,
      updatedAt: nowIso,
    },
  };
}

export async function detectAndResolveLiveLocation(): Promise<ResolvedLocationResult> {
  const coords = await detectDevicePosition();
  return reverseGeocodeCoords(coords);
}

/**
 * Haversine distance in meters between two coordinate pairs (used to avoid noisy Firestore writes).
 */
export function distanceMeters(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
