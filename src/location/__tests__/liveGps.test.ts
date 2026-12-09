import { afterEach, expect, it, vi } from 'vitest';
import { PLACES_BY_ID } from '../../data/campusPlaces';
import { worldToPixel } from '../../pixel/worldToPixel';
import { useCampusStore } from '../../store/useCampusStore';
import { watchCampusGps } from '../watchCampusGps';

afterEach(() => vi.unstubAllGlobals());

function simulatedPhone() {
  let receive: PositionCallback;
  let fail: PositionErrorCallback;
  const clearWatch = vi.fn();
  vi.stubGlobal('window', { isSecureContext: true });
  vi.stubGlobal('navigator', { geolocation: {
    watchPosition: (success: PositionCallback, error: PositionErrorCallback) => {
      receive = success;
      fail = error;
      return 5;
    }, clearWatch,
  } });
  const status = vi.fn();
  useCampusStore.getState().setDemoMode(false);
  const stop = watchCampusGps(useCampusStore.getState().updateLiveFix, status);
  const start = Date.now() - 5000;
  const gate = PLACES_BY_ID.GATE.entrance;
  function send(eastDegrees = 0, accuracy = 5, offset = 0) {
    receive({ coords: { latitude: gate.lat, longitude: gate.lon + eastDegrees, accuracy },
      timestamp: start + offset } as GeolocationPosition);
  }
  return { send, status, stop, clearWatch, deny: () => fail({ code: 1 } as GeolocationPositionError) };
}

it('moves the pixel target during a walk that stays nearest the gate', () => {
  const phone = simulatedPhone();
  phone.send();
  const initial = useCampusStore.getState();
  phone.send(0.00006, 5, 2000);
  const next = useCampusStore.getState();
  expect(next.currentBlockId).toBe('GATE');
  expect(initial.currentBlockId).toBe(next.currentBlockId);
  expect(worldToPixel(initial.liveFix!.world).x).toBeCloseTo(948);
  expect(worldToPixel(next.liveFix!.world)).not.toEqual(worldToPixel(initial.liveFix!.world));
  phone.stop?.();
  expect(phone.clearWatch).toHaveBeenCalledWith(5);
  phone.send(0.00008, 4, 3000);
  expect(useCampusStore.getState().liveFix).toBe(next.liveFix);
});

it('keeps the last accepted fix during weak signal, off-campus fixes and denial', () => {
  const phone = simulatedPhone();
  phone.send();
  const fix = useCampusStore.getState().liveFix;
  phone.send(1, 80, 1000);
  expect(phone.status).toHaveBeenLastCalledWith(expect.stringContaining('Weak'));
  phone.send(1, 5, 2000);
  expect(phone.status).toHaveBeenLastCalledWith(expect.stringContaining('Outside'));
  phone.deny();
  expect(phone.status).toHaveBeenLastCalledWith(expect.stringContaining('access is off'));
  expect(useCampusStore.getState().liveFix).toBe(fix);
  expect(useCampusStore.getState().demoMode).toBe(false);
  useCampusStore.getState().setDemoMode(true);
  expect(useCampusStore.getState().liveFix).toBeNull();
});
