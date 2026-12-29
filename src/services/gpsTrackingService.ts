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
  return checkLocationPermission();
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

function isDeniedError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const record = err as { code?: unknown; message?: unknown };
  if (record.code === 'NOT_AUTHORIZED' || record.code === 1) return true;
  if (typeof record.message === 'string') {
    return /denied|not authorized|permission/i.test(record.message);
  }
  return false;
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

  if (typeof navigator === 'undefined' || !navigator.geolocation) {
    onPermissionChange?.('unsupported');
    return { mode: 'web', stop: async () => { stopped = true; } };
  }

  const webWatchId = navigator.geolocation.watchPosition(
    (pos) => {
      if (stopped) return;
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
      enableHighAccuracy: true,
      maximumAge: 2000,
      timeout: 12000,
    }
  );

  return {
    mode: 'web',
    stop: async () => {
      stopped = true;
      navigator.geolocation.clearWatch(webWatchId);
    },
  };
}
