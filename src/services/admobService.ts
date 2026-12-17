/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const DEFAULT_ANDROID_BANNER_ID = 'ca-app-pub-2941311272497431/5802919490';
const GOOGLE_TEST_BANNER_IOS = 'ca-app-pub-3940256099942544/2934735716';
const GOOGLE_TEST_PUBLISHER_PREFIX = 'ca-app-pub-3940256099942544/';
const VALID_AD_UNIT_PATTERN = /^ca-app-pub-\d{10,}\/\d{10,}$/;

export interface AdMobBannerSession {
  stop: () => Promise<void>;
}

function getCapacitorAdMobContext(): {
  isNative: boolean;
  platform: 'android' | 'ios' | 'web';
  AdMob: any | null;
} {
  if (typeof window === 'undefined') {
    return { isNative: false, platform: 'web', AdMob: null };
  }
  const cap = (window as any).Capacitor;
  const isNative = Boolean(
    cap?.isNativePlatform?.() ||
      window.location.protocol === 'capacitor:' ||
      window.location.protocol === 'ionic:'
  );
  const rawPlatform =
    typeof cap?.getPlatform === 'function' ? String(cap.getPlatform()) : '';
  const platform: 'android' | 'ios' | 'web' =
    rawPlatform === 'android' || rawPlatform === 'ios'
      ? rawPlatform
      : /iPhone|iPad|iPod/i.test(navigator.userAgent)
        ? 'ios'
        : /Android/i.test(navigator.userAgent)
          ? 'android'
          : 'web';
  const AdMob = cap?.Plugins?.AdMob || null;
  return { isNative, platform, AdMob };
}

function sanitizeAdUnitId(raw: string | undefined, fallbackId: string): string {
  const cleaned = (raw || '').trim().replace(/^['"`]+|['"`]+$/g, '').trim();
  if (VALID_AD_UNIT_PATTERN.test(cleaned)) {
    return cleaned;
  }
  return fallbackId;
}

function resolveBannerConfig(platform: 'android' | 'ios' | 'web'): {
  adId: string;
  isTesting: boolean;
} {
  const fallbackId =
    platform === 'ios' ? GOOGLE_TEST_BANNER_IOS : DEFAULT_ANDROID_BANNER_ID;
  const configuredId =
    platform === 'ios'
      ? import.meta.env.VITE_ADMOB_BANNER_IOS_ID
      : import.meta.env.VITE_ADMOB_BANNER_ANDROID_ID;

  const adId = sanitizeAdUnitId(configuredId, fallbackId);
  const forceTestingFlag =
    String(import.meta.env.VITE_ADMOB_TESTING || '').trim().toLowerCase() === 'true';
  const isGoogleTestUnit = adId.startsWith(GOOGLE_TEST_PUBLISHER_PREFIX);

  return {
    adId,
    isTesting: forceTestingFlag || isGoogleTestUnit,
  };
}

export async function startAdMobBanner(
  onHeightChange?: (heightPx: number) => void
): Promise<AdMobBannerSession> {
  const { isNative, platform, AdMob } = getCapacitorAdMobContext();
  if (!isNative || !AdMob || platform === 'web') {
    onHeightChange?.(0);
    return { stop: async () => {} };
  }

  let disposed = false;
  const listenerHandles: Array<{ remove?: () => Promise<void> | void }> = [];

  try {
    const { adId, isTesting } = resolveBannerConfig(platform);

    if (platform === 'ios' && typeof AdMob.trackingAuthorizationStatus === 'function') {
      try {
        const tracking = await AdMob.trackingAuthorizationStatus();
        if (tracking?.status === 'notDetermined' && typeof AdMob.requestTrackingAuthorization === 'function') {
          await AdMob.requestTrackingAuthorization();
        }
      } catch {
        // Proceed with non-personalized ads if ATT prompt is unavailable
      }
    }

    if (disposed) {
      return { stop: async () => {} };
    }

    await AdMob.initialize({
      initializeForTesting: isTesting,
    });

    if (typeof AdMob.addListener === 'function') {
      const sizeHandle = await AdMob.addListener(
        'bannerAdSizeChanged',
        (info: { width?: number; height?: number }) => {
          if (!disposed) {
            onHeightChange?.(typeof info?.height === 'number' && info.height > 0 ? info.height : 0);
          }
        }
      );
      if (sizeHandle) listenerHandles.push(sizeHandle);

      const loadedHandle = await AdMob.addListener('bannerAdLoaded', () => {
        if (!disposed) {
          onHeightChange?.(56);
        }
      });
      if (loadedHandle) listenerHandles.push(loadedHandle);

      const failHandle = await AdMob.addListener('bannerAdFailedToLoad', () => {
        if (!disposed) {
          onHeightChange?.(0);
        }
      });
      if (failHandle) listenerHandles.push(failHandle);
    }

    if (disposed) {
      return { stop: async () => {} };
    }

    await AdMob.showBanner({
      adId,
      adSize: 'ADAPTIVE_BANNER',
      position: 'BOTTOM_CENTER',
      margin: 0,
      isTesting,
    });
  } catch (err) {
    console.warn('AdMob banner initialization skipped:', err);
    onHeightChange?.(0);
  }

  return {
    stop: async () => {
      disposed = true;
      onHeightChange?.(0);
      for (const handle of listenerHandles) {
        try {
          await handle?.remove?.();
        } catch {
          // ignore listener cleanup errors
        }
      }
      try {
        if (typeof AdMob.removeBanner === 'function') {
          await AdMob.removeBanner();
        } else if (typeof AdMob.hideBanner === 'function') {
          await AdMob.hideBanner();
        }
      } catch {
        // ignore banner teardown errors
      }
    },
  };
}
