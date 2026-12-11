import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import { computeTrackStats, haversineKm } from '../geo';
import { LiveLocation, TrackPoint } from '../types';

const TRACK_STORAGE_KEY = 'peak:live_track_v1';

export type RecordingState = 'idle' | 'active' | 'paused';

export function useLiveLocation() {
  const [permission, setPermission] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [location, setLocation] = useState<LiveLocation | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [watching, setWatching] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recording, setRecording] = useState<RecordingState>('idle');
  const [track, setTrack] = useState<TrackPoint[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);

  const posSubRef = useRef<Location.LocationSubscription | null>(null);
  const headSubRef = useRef<Location.LocationSubscription | null>(null);
  const webWatchIdRef = useRef<number | null>(null);
  const recordingRef = useRef<RecordingState>('idle');
  const lastTickRef = useRef<number | null>(null);

  useEffect(() => {
    recordingRef.current = recording;
  }, [recording]);

  // Restore any interrupted live track on startup
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(TRACK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { track: TrackPoint[]; elapsedMs: number };
          if (Array.isArray(parsed.track) && parsed.track.length > 0) {
            setTrack(parsed.track);
            setElapsedMs(parsed.elapsedMs || 0);
            setRecording('paused');
          }
        }
      } catch {}
    })();
  }, []);

  // Persist recorded track periodically
  useEffect(() => {
    if (track.length === 0 && recording === 'idle') {
      AsyncStorage.removeItem(TRACK_STORAGE_KEY).catch(() => {});
    } else if (track.length > 0) {
      AsyncStorage.setItem(TRACK_STORAGE_KEY, JSON.stringify({ track, elapsedMs })).catch(() => {});
    }
  }, [track, recording, elapsedMs]);

  // Elapsed timer while actively recording
  useEffect(() => {
    if (recording !== 'active') {
      lastTickRef.current = null;
      return;
    }
    lastTickRef.current = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      if (lastTickRef.current !== null) {
        setElapsedMs((prev) => prev + (now - lastTickRef.current!));
      }
      lastTickRef.current = now;
    }, 1000);
    return () => clearInterval(timer);
  }, [recording]);

  const handleNewCoords = useCallback(
    (loc: LiveLocation) => {
      setLocation(loc);
      setError(null);

      if (recordingRef.current === 'active') {
        // Filter poor GPS fixes (> 60m accuracy) and tiny stationary jitter (< 5m)
        if (loc.accuracy !== null && loc.accuracy > 60) return;
        setTrack((prev) => {
          const last = prev[prev.length - 1];
          if (last) {
            const distM = haversineKm([last.lat, last.lon], [loc.lat, loc.lon]) * 1000;
            if (distM < 5) return prev;
          }
          return [
            ...prev,
            { lat: loc.lat, lon: loc.lon, alt: loc.altitude, ts: loc.timestamp },
          ];
        });
      }
    },
    []
  );

  const stopWatching = useCallback(() => {
    posSubRef.current?.remove();
    posSubRef.current = null;
    headSubRef.current?.remove();
    headSubRef.current = null;
    if (webWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(webWatchIdRef.current);
      webWatchIdRef.current = null;
    }
    setWatching(false);
  }, []);

  const startWatching = useCallback(async (): Promise<boolean> => {
    if (watching) return true;
    setError(null);

    if (Platform.OS === 'web') {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setError('Géolocalisation non supportée par ce navigateur.');
        setPermission('denied');
        return false;
      }
      setPermission('granted');
      setWatching(true);
      webWatchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          handleNewCoords({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            altitude: pos.coords.altitude,
            accuracy: pos.coords.accuracy,
            speed: pos.coords.speed,
            heading: pos.coords.heading,
            timestamp: pos.timestamp,
          });
        },
        (err) => {
          setError(`GPS indisponible : ${err.message}`);
          if (err.code === err.PERMISSION_DENIED) setPermission('denied');
        },
        { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 }
      );
      return true;
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermission('denied');
        setError('Autorisation GPS refusée. Activez la localisation dans les réglages.');
        return false;
      }
      setPermission('granted');

      // Quick initial fix if available
      const lastKnown = await Location.getLastKnownPositionAsync();
      if (lastKnown) {
        handleNewCoords({
          lat: lastKnown.coords.latitude,
          lon: lastKnown.coords.longitude,
          altitude: lastKnown.coords.altitude,
          accuracy: lastKnown.coords.accuracy,
          speed: lastKnown.coords.speed,
          heading: lastKnown.coords.heading,
          timestamp: lastKnown.timestamp,
        });
      }

      posSubRef.current = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.BestForNavigation,
          timeInterval: 2500,
          distanceInterval: 3,
        },
        (pos) => {
          handleNewCoords({
            lat: pos.coords.latitude,
            lon: pos.coords.longitude,
            altitude: pos.coords.altitude,
            accuracy: pos.coords.accuracy,
            speed: pos.coords.speed,
            heading: pos.coords.heading,
            timestamp: pos.timestamp,
          });
        }
      );

      // Compass heading (optional: some devices/simulators lack magnetometer)
      try {
        headSubRef.current = await Location.watchHeadingAsync((h) => {
          const deg = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
          if (Number.isFinite(deg)) setHeading(Math.round(deg));
        });
      } catch {}

      setWatching(true);
      return true;
    } catch {
      setError('Impossible de démarrer le suivi GPS.');
      return false;
    }
  }, [watching, handleNewCoords]);

  const refreshOnce = useCallback(async (): Promise<LiveLocation | null> => {
    setError(null);
    if (Platform.OS === 'web') {
      return new Promise((resolve) => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          setError('Géolocalisation non disponible.');
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            const loc: LiveLocation = {
              lat: pos.coords.latitude,
              lon: pos.coords.longitude,
              altitude: pos.coords.altitude,
              accuracy: pos.coords.accuracy,
              speed: pos.coords.speed,
              heading: pos.coords.heading,
              timestamp: pos.timestamp,
            };
            handleNewCoords(loc);
            resolve(loc);
          },
          (err) => {
            setError(`GPS impossible : ${err.message}`);
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 15000 }
        );
      });
    }

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermission('denied');
        setError('Autorisation GPS refusée.');
        return null;
      }
      setPermission('granted');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const loc: LiveLocation = {
        lat: pos.coords.latitude,
        lon: pos.coords.longitude,
        altitude: pos.coords.altitude,
        accuracy: pos.coords.accuracy,
        speed: pos.coords.speed,
        heading: pos.coords.heading,
        timestamp: pos.timestamp,
      };
      handleNewCoords(loc);
      return loc;
    } catch {
      setError('Position GPS impossible à obtenir.');
      return null;
    }
  }, [handleNewCoords]);

  const startRecording = useCallback(async () => {
    const ok = await startWatching();
    if (!ok) return false;
    setRecording('active');
    return true;
  }, [startWatching]);

  const pauseRecording = useCallback(() => {
    setRecording('paused');
  }, []);

  const resetRecording = useCallback(() => {
    setRecording('idle');
    setTrack([]);
    setElapsedMs(0);
    AsyncStorage.removeItem(TRACK_STORAGE_KEY).catch(() => {});
  }, []);

  // Cleanup on unmount
  useEffect(() => stopWatching, [stopWatching]);

  const stats = computeTrackStats(track);

  return {
    permission,
    location,
    heading: heading ?? location?.heading ?? null,
    watching,
    error,
    recording,
    track,
    elapsedMs,
    trackStats: stats,
    startWatching,
    stopWatching,
    refreshOnce,
    startRecording,
    pauseRecording,
    resetRecording,
  };
}
