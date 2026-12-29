import { Capacitor, registerPlugin } from '@capacitor/core';
import { Geolocation } from '@capacitor/geolocation';
import type {
  BackgroundGeolocationPlugin,
  Location as BackgroundLocation,
} from '@capacitor-community/background-geolocation';

const BackgroundGeolocation =
  registerPlugin<BackgroundGeolocationPlugin>('BackgroundGeolocation');

export type LocationPermissionStatus = 'prompt' | 'granted' | 'denied' | 'unsupported';

export interface GpsPositionFix {
  lat: number;
  lng: number;
  ts: number;
  accuracyM: number | null;
  speedMps: number | null;
  altitudeM: number | null;
  source: 'background-native' | 'foreground-native' | 'web';
}

export interface ActiveGpsWatchHandle {
  mode: 'background-native' | 'foreground-native' | 'web';
  stop: () => Promise<void>;
}

function mapNativePermissionState(state?: string): LocationPermissionStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

function isDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  if (record.code === 'NOT_AUTHORIZED' || record.code === 1) return true;
  if (typeof record.message === 'string') {
    return /denied|not authorized|permission/i.test(record.message);
  }
  return false;
}

export async function checkLocationPermission(): Promise<LocationPermissionStatus> {
  if (Capacitor.isNativePlatform()) {
    try {
      const status = await Geolocation.checkPermissions();
      if (status.location === 'granted') return 'granted';
      if (status.location === 'denied' && status.coarseLocation === 'denied') return 'denied';
      if (status.location === 'denied') return 'denied';
      return mapNativePermissionState(status.location);
    } catch {
      return 'prompt';
    }
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    return 'unsupported';
  }
  if (navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      if (status.state === 'granted') return 'granted';
      if (status.state === 'denied') return 'denied';
      return 'prompt';
    } catch {
      return 'prompt';
    }
  }
  return 'prompt';
}

export async function requestLocationPermission(): Promise<LocationPermissionStatus> {
  if (Capacitor.isNativePlatform()) {
    try {
      const current = await Geolocation.checkPermissions();
      if (current.location === 'granted') return 'granted';
      const requested = await Geolocation.requestPermissions({ permissions: ['location'] });
      return mapNativePermissionState(requested.location);
    } catch {
      return 'denied';
    }
  }

  const current = await checkLocationPermission();
  if (current === 'granted' || current === 'denied' || current === 'unsupported') {
    return current;
  }

  // Trigger browser geolocation prompt explicitly when state is 'prompt'
  return new Promise<LocationPermissionStatus>((resolve) => {
    try {
      navigator.geolocation.getCurrentPosition(
        () => resolve('granted'),
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            resolve('denied');
          } else {
            resolve('granted');
          }
        },
        {
          enableHighAccuracy: false,
          maximumAge: 60000,
          timeout: 6000,
        }
      );
    } catch {
      resolve('unsupported');
    }
  });
}

export async function openAppLocationSettings(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    await BackgroundGeolocation.openSettings();
    return true;
  } catch {
    return false;
  }
}

export async function probeCurrentGpsFix(options: {
  onFix: (fix: GpsPositionFix, isCoarseInitial: boolean) => void;
  onPermissionChange?: (status: LocationPermissionStatus) => void;
}): Promise<void> {
  const { onFix, onPermissionChange } = options;

  if (Capacitor.isNativePlatform()) {
    let status = await checkLocationPermission();
    if (status === 'prompt') {
      status = await requestLocationPermission();
    }
    onPermissionChange?.(status);
    if (status === 'denied') return;

    // Fast coarse/cached lock followed by high-accuracy GPS fix
    void Geolocation.getCurrentPosition({
      enableHighAccuracy: false,
      maximumAge: 60000,
      timeout: 4500,
      enableLocationFallback: true,
    })
      .then((pos) => {
        onPermissionChange?.('granted');
        onFix(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            ts: pos.timestamp || Date.now(),
            accuracyM: pos.coords.accuracy ?? null,
            speedMps: pos.coords.speed ?? null,
            altitudeM: pos.coords.altitude ?? null,
            source: 'foreground-native',
          },
          true
        );
      })
      .catch(() => {
        // High-accuracy call below handles final status
      });

    try {
      const pos = await Geolocation.getCurrentPosition({
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 12000,
        enableLocationFallback: true,
      });
      onPermissionChange?.('granted');
      onFix(
        {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          ts: pos.timestamp || Date.now(),
          accuracyM: pos.coords.accuracy ?? null,
          speedMps: pos.coords.speed ?? null,
          altitudeM: pos.coords.altitude ?? null,
          source: 'foreground-native',
        },
        false
      );
    } catch (err) {
      const current = await checkLocationPermission();
      onPermissionChange?.(current === 'denied' || isDeniedError(err) ? 'denied' : current);
    }
    return;
  }

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onPermissionChange?.('unsupported');
    return;
  }

  try {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onPermissionChange?.('granted');
        onFix(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            ts: pos.timestamp || Date.now(),
            accuracyM: pos.coords.accuracy ?? null,
            speedMps: pos.coords.speed ?? null,
            altitudeM: pos.coords.altitude ?? null,
            source: 'web',
          },
          true
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onPermissionChange?.('denied');
        }
      },
      {
        enableHighAccuracy: false,
        maximumAge: 60000,
        timeout: 4500,
      }
    );

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onPermissionChange?.('granted');
        onFix(
          {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            ts: pos.timestamp || Date.now(),
            accuracyM: pos.coords.accuracy ?? null,
            speedMps: pos.coords.speed ?? null,
            altitudeM: pos.coords.altitude ?? null,
            source: 'web',
          },
          false
        );
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          onPermissionChange?.('denied');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 12000,
      }
    );
  } catch {
    onPermissionChange?.('unsupported');
  }
}

function startWebWatchWithCoarseFallback(params: {
  onFix: (fix: GpsPositionFix) => void;
  onPermissionChange?: (status: LocationPermissionStatus) => void;
  timeoutMs: number;
  maximumAgeMs: number;
}): ActiveGpsWatchHandle {
  const { onFix, onPermissionChange, timeoutMs, maximumAgeMs } = params;
  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onPermissionChange?.('unsupported');
    return { mode: 'web', stop: async () => {} };
  }

  let stopped = false;
  let lastHighAccAt = 0;
  let coarseWatchId: number | null = null;
  let fallbackTimer: number | null = null;

  const ensureCoarseFallback = () => {
    if (stopped || coarseWatchId !== null) return;
    coarseWatchId = navigator.geolocation.watchPosition(
      (pos) => {
        if (stopped) return;
        // Skip coarse updates if a fresh high-accuracy fix arrived within 15s
        if (lastHighAccAt > 0 && Date.now() - lastHighAccAt < 15_000) return;
        onPermissionChange?.('granted');
        onFix({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          ts: pos.timestamp || Date.now(),
          accuracyM: pos.coords.accuracy ?? null,
          speedMps: pos.coords.speed ?? null,
          altitudeM: pos.coords.altitude ?? null,
          source: 'web',
        });
      },
      (err) => {
        if (stopped) return;
        if (err.code === err.PERMISSION_DENIED) {
          onPermissionChange?.('denied');
        }
      },
      {
        enableHighAccuracy: false,
        maximumAge: Math.max(maximumAgeMs, 10_000),
        timeout: timeoutMs,
      }
    );
  };

  fallbackTimer = window.setTimeout(() => {
    if (!stopped && lastHighAccAt === 0) {
      ensureCoarseFallback();
    }
  }, 5000);

  const highAccWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (stopped) return;
      lastHighAccAt = Date.now();
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      onPermissionChange?.('granted');
      onFix({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        ts: pos.timestamp || Date.now(),
        accuracyM: pos.coords.accuracy ?? null,
        speedMps: pos.coords.speed ?? null,
        altitudeM: pos.coords.altitude ?? null,
        source: 'web',
      });
    },
    (err) => {
      if (stopped) return;
      if (err.code === err.PERMISSION_DENIED) {
        onPermissionChange?.('denied');
      } else {
        ensureCoarseFallback();
      }
    },
    {
      enableHighAccuracy: true,
      maximumAge: maximumAgeMs,
      timeout: timeoutMs,
    }
  );

  return {
    mode: 'web',
    stop: async () => {
      stopped = true;
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
      navigator.geolocation.clearWatch(highAccWatchId);
      if (coarseWatchId !== null) {
        navigator.geolocation.clearWatch(coarseWatchId);
        coarseWatchId = null;
      }
    },
  };
}

/**
 * Lightweight foreground-only watch used while on the map screen BEFORE pressing Start,
 * so the user's current blue dot stays locked on their real-time location.
 */
export async function startIdleLocationPreview(params: {
  onFix: (fix: GpsPositionFix) => void;
  onPermissionChange?: (status: LocationPermissionStatus) => void;
}): Promise<ActiveGpsWatchHandle> {
  const { onFix, onPermissionChange } = params;
  let stopped = false;

  void probeCurrentGpsFix({
    onPermissionChange,
    onFix: (fix) => {
      if (!stopped) onFix(fix);
    },
  });

  if (Capacitor.isNativePlatform()) {
    let status = await checkLocationPermission();
    if (status === 'prompt') {
      status = await requestLocationPermission();
    }
    onPermissionChange?.(status);
    if (status === 'denied') {
      return { mode: 'foreground-native', stop: async () => { stopped = true; } };
    }

    try {
      const watchId = await Geolocation.watchPosition(
        {
          enableHighAccuracy: true,
          maximumAge: 4000,
          timeout: 12000,
          minimumUpdateInterval: 2000,
          interval: 3000,
          enableLocationFallback: true,
        },
        (pos, err) => {
          if (stopped) return;
          if (err) {
            if (isDeniedError(err)) onPermissionChange?.('denied');
            return;
          }
          if (!pos) return;
          onPermissionChange?.('granted');
          onFix({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            ts: pos.timestamp || Date.now(),
            accuracyM: pos.coords.accuracy ?? null,
            speedMps: pos.coords.speed ?? null,
            altitudeM: pos.coords.altitude ?? null,
            source: 'foreground-native',
          });
        }
      );

      if (stopped) {
        await Geolocation.clearWatch({ id: watchId }).catch(() => {});
        return { mode: 'foreground-native', stop: async () => {} };
      }

      return {
        mode: 'foreground-native',
        stop: async () => {
          stopped = true;
          await Geolocation.clearWatch({ id: watchId }).catch(() => {});
        },
      };
    } catch {
      return { mode: 'foreground-native', stop: async () => { stopped = true; } };
    }
  }

  return startWebWatchWithCoarseFallback({
    onFix: (fix) => {
      if (!stopped) onFix(fix);
    },
    onPermissionChange,
    timeoutMs: 12000,
    maximumAgeMs: 4000,
  });
}

export async function startActiveGpsWatch(params: {
  activityLabel: string;
  onFix: (fix: GpsPositionFix) => void;
  onPermissionChange?: (status: LocationPermissionStatus) => void;
}): Promise<ActiveGpsWatchHandle> {
  const { activityLabel, onFix, onPermissionChange } = params;
  let stopped = false;

  if (Capacitor.isNativePlatform()) {
    let status = await checkLocationPermission();
    if (status !== 'granted') {
      status = await requestLocationPermission();
    }
    onPermissionChange?.(status);

    // Prefer native foreground-service / background-location watcher so GPS keeps running when locked
    try {
      const watcherId = await BackgroundGeolocation.addWatcher(
        {
          backgroundTitle: `Calothrix · ${activityLabel}`,
          backgroundMessage: `Recording your ${activityLabel.toLowerCase()} route in the background`,
          requestPermissions: true,
          stale: false,
          distanceFilter: 4,
        },
        (location?: BackgroundLocation, error?) => {
          if (stopped) return;
          if (error) {
            if (isDeniedError(error)) {
              onPermissionChange?.('denied');
            }
            return;
          }
          if (!location) return;
          onPermissionChange?.('granted');
          onFix({
            lat: location.latitude,
            lng: location.longitude,
            ts: location.time && location.time > 0 ? location.time : Date.now(),
            accuracyM: typeof location.accuracy === 'number' ? location.accuracy : null,
            speedMps: typeof location.speed === 'number' ? location.speed : null,
            altitudeM: typeof location.altitude === 'number' ? location.altitude : null,
            source: 'background-native',
          });
        }
      );

      if (stopped) {
        await BackgroundGeolocation.removeWatcher({ id: watcherId }).catch(() => {});
        return { mode: 'background-native', stop: async () => {} };
      }

      return {
        mode: 'background-native',
        stop: async () => {
          stopped = true;
          await BackgroundGeolocation.removeWatcher({ id: watcherId }).catch(() => {});
        },
      };
    } catch {
      // Fallback to native foreground Geolocation watchPosition if background service cannot start
      try {
        const watchId = await Geolocation.watchPosition(
          {
            enableHighAccuracy: true,
            maximumAge: 2000,
            timeout: 12000,
            minimumUpdateInterval: 1000,
            interval: 1500,
            enableLocationFallback: true,
          },
          (pos, err) => {
            if (stopped) return;
            if (err) {
              if (isDeniedError(err)) onPermissionChange?.('denied');
              return;
            }
            if (!pos) return;
            onPermissionChange?.('granted');
            onFix({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              ts: pos.timestamp || Date.now(),
              accuracyM: pos.coords.accuracy ?? null,
              speedMps: pos.coords.speed ?? null,
              altitudeM: pos.coords.altitude ?? null,
              source: 'foreground-native',
            });
          }
        );

        if (stopped) {
          await Geolocation.clearWatch({ id: watchId }).catch(() => {});
          return { mode: 'foreground-native', stop: async () => {} };
        }

        return {
          mode: 'foreground-native',
          stop: async () => {
            stopped = true;
            await Geolocation.clearWatch({ id: watchId }).catch(() => {});
          },
        };
      } catch (err) {
        if (isDeniedError(err)) onPermissionChange?.('denied');
        return { mode: 'foreground-native', stop: async () => { stopped = true; } };
      }
    }
  }

  return startWebWatchWithCoarseFallback({
    onFix,
    onPermissionChange,
    timeoutMs: 12000,
    maximumAgeMs: 2000,
  });
}
