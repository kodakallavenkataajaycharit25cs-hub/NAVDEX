import { gpsToWorld, WorldXZ } from '../navigation/projection';
import { GEOFENCE_RADIUS_M, smoothWorldPosition } from './locationEngine';

export interface LiveFix {
  world: WorldXZ;
  accuracy: number;
  timestamp: number;
}

export function watchCampusGps(onFix: (fix: LiveFix) => void, onStatus: (status: string) => void,
  onReading?: (position: GeolocationPosition) => void) {
  if (!window.isSecureContext || !navigator.geolocation) {
    onStatus('Open NAVDEX over HTTPS in a browser with location access.');
    return;
  }
  let active = true;
  let previous: LiveFix | null = null;
  onStatus('Finding your location…');
  const id = navigator.geolocation.watchPosition(position => {
    if (!active) return;
    onReading?.(position);
    const { latitude, longitude, accuracy } = position.coords;
    const timestamp = position.timestamp;
    if (previous && timestamp <= previous.timestamp) return;
    const raw = gpsToWorld({ lat: latitude, lon: longitude });
    const radius = Math.hypot(raw.x, raw.z);
    if (!Number.isFinite(radius + accuracy) || accuracy > 35 || Date.now() - timestamp > 15000) {
      onStatus('Weak or stale GPS signal. Move into an open area.');
      return;
    }
    if (radius > GEOFENCE_RADIUS_M) {
      onStatus(radius - accuracy > GEOFENCE_RADIUS_M ? 'Outside the campus map.' : 'Confirming your position near the campus boundary…');
      return;
    }
    const recent = previous && timestamp - previous.timestamp < 15000 ? previous.world : null;
    previous = { world: smoothWorldPosition(recent, raw), accuracy, timestamp };
    onFix(previous);
    onStatus('Live GPS');
  }, error => {
    if (!active) return;
    onStatus(error.code === 1 ? 'Location access is off. Allow it in site settings, then retry.'
      : error.code === 3 ? 'GPS timed out. Waiting for a signal…' : 'Location unavailable. Check device location settings.');
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 2000 });
  return () => { active = false; navigator.geolocation.clearWatch(id); };
}
