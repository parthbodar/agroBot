/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  X,
  MapPin,
  Navigation,
  ShieldCheck,
  RefreshCw,
  Trash2,
  Loader2,
  AlertCircle,
  Radio,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import {
  APIProvider,
  Map as GoogleMap,
  AdvancedMarker,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { LiveLocationData, LocationPermissionState } from '../services/geminiService';

const MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const GMP_ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];

function MapRecenter({ center }: { center: { lat: number; lng: number } }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
  }, [map, center.lat, center.lng]);
  return null;
}

interface LiveLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  locationPermission: LocationPermissionState;
  liveLocation: LiveLocationData | null;
  savedLocationLabel: string;
  isDetecting: boolean;
  isLiveTracking: boolean;
  errorMessage: string | null;
  onAllowAndDetect: () => Promise<void>;
  onToggleLiveTracking: (enabled: boolean) => void;
  onRevokeAndClear: () => Promise<void>;
  onDeclineForNow: () => void;
}

export default function LiveLocationModal({
  isOpen,
  onClose,
  locationPermission,
  liveLocation,
  savedLocationLabel,
  isDetecting,
  isLiveTracking,
  errorMessage,
  onAllowAndDetect,
  onToggleLiveTracking,
  onRevokeAndClear,
  onDeclineForNow,
}: LiveLocationModalProps) {
  const [isRevoking, setIsRevoking] = useState(false);

  if (!isOpen) return null;

  const hasCoordinates =
    liveLocation !== null &&
    typeof liveLocation.latitude === 'number' &&
    typeof liveLocation.longitude === 'number';

  const handleRevoke = async () => {
    setIsRevoking(true);
    try {
      await onRevokeAndClear();
    } finally {
      setIsRevoking(false);
    }
  };

  const formattedUpdatedAt = liveLocation?.updatedAt
    ? new Date(liveLocation.updatedAt).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[100] flex items-center justify-center p-2.5 min-[390px]:p-4 pt-safe pb-safe">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 16 }}
          transition={{ duration: 0.18 }}
          className="relative w-full max-w-xl bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] border border-black/10"
        >
          {/* Header */}
          <div className="p-4 min-[390px]:p-5 border-b border-black/8 flex items-center justify-between gap-3 bg-[#F8FAF6] shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-[#1F3A2B] text-emerald-300 flex items-center justify-center shrink-0">
                <Navigation className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-emerald-700">
                  Live Farm Location
                </p>
                <h2 className="text-lg min-[390px]:text-xl font-serif font-semibold text-[#102419] leading-tight truncate">
                  {hasCoordinates && locationPermission === 'granted'
                    ? 'Location Connected'
                    : 'Enable Location Access'}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Live Location"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center hover:bg-black/5 rounded-full transition-colors -mr-1 shrink-0"
            >
              <X className="w-5 h-5 text-black/50" />
            </button>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 min-[390px]:p-5 space-y-4 custom-scrollbar">
            {/* Permission Consent Banner when not yet granted */}
            {(!hasCoordinates || locationPermission !== 'granted') && (
              <div className="p-4 rounded-xl bg-[#F3F8F4] border border-[#1F3A2B]/12 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-semibold text-[#102419]">
                      Your permission is required
                    </h3>
                    <p className="text-xs text-[#3C4E43] leading-relaxed">
                      AgroBot only detects and saves your live GPS location when you explicitly allow it. Your town, region, and coordinates are saved to your account to tailor crop, soil, and pest recommendations.
                    </p>
                  </div>
                </div>

                <ul className="space-y-1.5 pl-1 text-xs text-[#2E4035]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Auto-fills your farm region in Soil Lab &amp; Specialist forms</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Tailors AI crop &amp; pest advice to your local climate zone</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Lock className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                    <span>Revoke permission or delete saved GPS data at any time</span>
                  </li>
                </ul>
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-start gap-2.5 text-red-900"
              >
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed space-y-1">
                  <p className="font-semibold">Location Access Needed</p>
                  <p className="text-red-800/90">{errorMessage}</p>
                </div>
              </div>
            )}

            {/* Interactive Google Map when coordinates exist */}
            {hasCoordinates && locationPermission === 'granted' && (
              <div className="space-y-3">
                <div className="w-full h-[210px] min-[390px]:h-[235px] sm:h-[260px] rounded-xl overflow-hidden border border-[#1F3A2B]/15 bg-[#EAF0EC] relative">
                  {MAPS_API_KEY ? (
                    <APIProvider apiKey={MAPS_API_KEY} libraries={['marker']}>
                      <GoogleMap
                        mapId="DEMO_MAP_ID"
                        defaultCenter={{
                          lat: liveLocation.latitude,
                          lng: liveLocation.longitude,
                        }}
                        defaultZoom={14}
                        gestureHandling="greedy"
                        streetViewControl={false}
                        mapTypeControl={false}
                        fullscreenControl={false}
                        internalUsageAttributionIds={GMP_ATTRIBUTION_IDS}
                        className="w-full h-full"
                      >
                        <MapRecenter
                          center={{
                            lat: liveLocation.latitude,
                            lng: liveLocation.longitude,
                          }}
                        />
                        <AdvancedMarker
                          position={{
                            lat: liveLocation.latitude,
                            lng: liveLocation.longitude,
                          }}
                          title={savedLocationLabel || 'Detected Farm Location'}
                        >
                          <Pin
                            background="#15803D"
                            borderColor="#14532D"
                            glyphColor="#FFFFFF"
                          />
                        </AdvancedMarker>
                      </GoogleMap>
                    </APIProvider>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-[#3C4E43]">
                      <MapPin className="w-7 h-7 text-emerald-700 mb-2" />
                      <p className="text-xs font-semibold text-[#102419]">
                        {liveLocation.latitude.toFixed(5)}, {liveLocation.longitude.toFixed(5)}
                      </p>
                      <p className="text-[11px] text-[#526058] mt-1">
                        Interactive map preview unavailable without a Google Maps API key.
                      </p>
                    </div>
                  )}
                </div>

                {/* Detected Location Details Card */}
                <div className="p-3.5 min-[390px]:p-4 rounded-xl bg-[#F8FAF6] border border-[#1F3A2B]/10 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <MapPin className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#102419] leading-snug break-words">
                          {savedLocationLabel || liveLocation.formattedAddress || 'Detected Location'}
                        </p>
                        {liveLocation.formattedAddress &&
                          liveLocation.formattedAddress !== savedLocationLabel && (
                            <p className="text-xs text-[#4B5B51] mt-0.5 leading-snug break-words">
                              {liveLocation.formattedAddress}
                            </p>
                          )}
                      </div>
                    </div>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
                      Synced
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-black/6 text-[11px] text-[#4B5B51] tabular-nums">
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-black/40 font-semibold">
                        Coordinates
                      </span>
                      <span className="font-medium text-[#14261C]">
                        {liveLocation.latitude.toFixed(5)}, {liveLocation.longitude.toFixed(5)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[10px] uppercase tracking-wider text-black/40 font-semibold">
                        Accuracy &amp; Synced
                      </span>
                      <span className="font-medium text-[#14261C]">
                        {liveLocation.accuracy ? `±${liveLocation.accuracy}m` : 'GPS'}
                        {formattedUpdatedAt ? ` · ${formattedUpdatedAt}` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Continuous Live Tracking Opt-In Toggle */}
                <div className="p-3.5 rounded-xl bg-white border border-[#1F3A2B]/12 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        isLiveTracking
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-black/5 text-black/45'
                      }`}
                    >
                      <Radio className={`w-4 h-4 ${isLiveTracking ? 'animate-pulse' : ''}`} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#102419]">
                        Live GPS Auto-Update
                      </p>
                      <p className="text-[11px] text-[#526058] leading-snug">
                        {isLiveTracking
                          ? 'Updating as you move across fields'
                          : 'Keep location updated while moving'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={isLiveTracking}
                    onClick={() => onToggleLiveTracking(!isLiveTracking)}
                    className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      isLiveTracking ? 'bg-emerald-600' : 'bg-black/20'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        isLiveTracking ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </div>
            )}

            {/* Compliance / Terms footer link */}
            <p className="text-[11px] text-[#5B6B61] leading-relaxed">
              Map display and address lookup use Google Maps Platform.{' '}
              <a
                href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="underline hover:text-[#1F3A2B]"
              >
                Google Maps Terms
              </a>
            </p>
          </div>

          {/* Footer Actions */}
          <div className="p-4 min-[390px]:p-5 border-t border-black/8 bg-[#F8FAF6] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 shrink-0">
            {hasCoordinates && locationPermission === 'granted' ? (
              <>
                <button
                  type="button"
                  onClick={handleRevoke}
                  disabled={isRevoking || isDetecting}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-white text-red-700 hover:bg-red-50 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  {isRevoking ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                  <span>Revoke &amp; Clear</span>
                </button>

                <button
                  type="button"
                  onClick={onAllowAndDetect}
                  disabled={isDetecting || isRevoking}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F3A2B] text-white hover:bg-[#14291E] text-xs font-semibold transition-colors shadow-sm disabled:opacity-60"
                >
                  {isDetecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Detecting GPS...</span>
                    </>
                  ) : (
                    <>
                      <RefreshCw className="w-4 h-4" />
                      <span>Refresh Live Location</span>
                    </>
                  )}
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onDeclineForNow();
                    onClose();
                  }}
                  disabled={isDetecting}
                  className="min-h-[44px] inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-black/12 bg-white text-[#3C4E43] hover:bg-black/5 text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  Not Now
                </button>

                <button
                  type="button"
                  onClick={onAllowAndDetect}
                  disabled={isDetecting}
                  className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#1F3A2B] text-white hover:bg-[#14291E] text-xs font-semibold transition-colors shadow-sm disabled:opacity-60"
                >
                  {isDetecting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Requesting Permission...</span>
                    </>
                  ) : (
                    <>
                      <Navigation className="w-4 h-4" />
                      <span>Allow &amp; Detect Live Location</span>
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
