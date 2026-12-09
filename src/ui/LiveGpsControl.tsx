import { useEffect, useState } from 'react';
import { watchCampusGps } from '../location/watchCampusGps';
import { useCampusStore } from '../store/useCampusStore';

export function LiveGpsControl() {
  const demo = useCampusStore(s => s.demoMode);
  const fix = useCampusStore(s => s.liveFix);
  const setDemo = useCampusStore(s => s.setDemoMode);
  const updateFix = useCampusStore(s => s.updateLiveFix);
  const mode = useCampusStore(s => s.uiMode);
  const sheet = useCampusStore(s => s.activeSheet);
  const [attempt, retry] = useState(0);
  const [status, setStatus] = useState('Finding your location…');
  const [reading, setReading] = useState<GeolocationPosition | null>(null);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setReading(null);
    if (!demo) return watchCampusGps(updateFix, setStatus, setReading);
  }, [demo, attempt, updateFix]);
  useEffect(() => {
    if (demo) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [demo]);
  if (sheet !== 'none' || !['explore', 'walk', 'arrived'].includes(mode)) return null;
  const age = fix ? Math.max(0, Math.floor((now - fix.timestamp) / 1000)) : 0;
  return <div className="pointer-events-auto relative rounded-full bg-white px-3 py-2 text-xs shadow-pill">
    {demo ? <button className="font-bold" onClick={() => setDemo(false)}>Use my location</button> :
      <details>
        <summary className="cursor-pointer font-bold">{status === 'Live GPS' && age < 15 ? 'GPS · ±' + Math.round(fix?.accuracy ?? 0) + ' m' : 'GPS · Check signal'}</summary>
        <div className="absolute left-0 top-full mt-2 w-64 rounded-xl bg-white p-3 shadow-pill">
          <p role="status">{status === 'Live GPS' && age >= 15 ? 'Waiting for a fresh location…' : status}</p>
          {fix && <p>Last map update {age} s ago · ±{Math.round(fix.accuracy)} m</p>}
          {reading && <p>Phone reading {reading.coords.latitude.toFixed(6)}, {reading.coords.longitude.toFixed(6)} · ±{Math.round(reading.coords.accuracy)} m · {new Date(reading.timestamp).toLocaleTimeString()}</p>}
          <button className="mr-3 py-2 font-bold" onClick={() => setDemo(true)}>Stop GPS</button>
          <button className="py-2 underline" onClick={() => retry(n => n + 1)}>Retry</button>
        </div>
      </details>}
  </div>;
}
