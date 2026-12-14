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

export async function queryBrowserLocationPermission(): Promise<'granted' | 'denied' | 'prompt' | 'unsupported'> {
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
    // Safari / older WebViews may not support permissions.query('geolocation')
  }
  return 'prompt';
}

function mapGeolocationError(error: GeolocationPositionError): LocationDetectionError {
  switch (error.code) {
    case error.PERMISSION_DENIED:
      return new LocationDetectionError(
        'PERMISSION_DENIED',
        'Location access was denied. Enable Location Services in your browser or device settings to detect your live location.'
      );
    case error.POSITION_UNAVAILABLE:
      return new LocationDetectionError(
        'POSITION_UNAVAILABLE',
        'Unable to determine your GPS position right now. Check that GPS / Location Services are turned on.'
      );
    case error.TIMEOUT:
      return new LocationDetectionError(
        'TIMEOUT',
        'Location request timed out. Move to an open area or try again.'
      );
    default:
      return new LocationDetectionError(
        'UNKNOWN',
        error.message || 'Could not detect your current location.'
      );
  }
}

export function detectDevicePosition(timeoutMs = 15000): Promise<DetectedCoordinates> {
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
        enableHighAccuracy: true,
        timeout: timeoutMs,
        maximumAge: 15000,
      }
    );
  });
}

export function watchDevicePosition(
  onUpdate: (coords: DetectedCoordinates) => void,
  onError: (err: LocationDetectionError) => void
): () => void {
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
