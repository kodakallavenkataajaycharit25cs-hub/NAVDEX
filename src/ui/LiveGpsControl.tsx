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
  const isLive = status === 'Live GPS' && age < 15;
  return <div className="pointer-events-auto relative flex min-h-[44px] items-center rounded-full bg-[#FFFDF9] px-3.5 text-xs text-[#1D2440] border border-[#1D2440]/10 shadow-pill">
    {demo ? <button className="inline-flex items-center gap-2 font-bold" onClick={() => setDemo(false)}><span className="h-2 w-2 rounded-full bg-[#5A4FE8]" /><span>Use my location</span></button> :
      <details>
        <summary className="cursor-pointer list-none font-bold inline-flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${isLive ? 'bg-[#16A34A]' : 'bg-[#F59E0B]'}`} /><span>{isLive ? 'GPS · ±' + Math.round(fix?.accuracy ?? 0) + ' m' : 'GPS · Check signal'}</span></summary>
        <div className="absolute left-0 top-full mt-2 w-64 rounded-2xl bg-[#FFFDF9] p-3 border border-[#1D2440]/10 shadow-pill">
          <p role="status">{status === 'Live GPS' && age >= 15 ? 'Waiting for a fresh location…' : status}</p>
          {fix && <p className="mt-1 text-[#5B6384]">Last map update {age} s ago · ±{Math.round(fix.accuracy)} m</p>}
          {reading && <p className="mt-1 text-[11px] text-[#5B6384]">Phone reading {reading.coords.latitude.toFixed(6)}, {reading.coords.longitude.toFixed(6)} · ±{Math.round(reading.coords.accuracy)} m · {new Date(reading.timestamp).toLocaleTimeString()}</p>}
          <button className="mr-3 py-2 font-bold text-[#5A4FE8]" onClick={() => setDemo(true)}>Stop GPS</button>
          <button className="py-2 underline text-[#1D2440]" onClick={() => retry(n => n + 1)}>Retry</button>
        </div>
      </details>}
  </div>;
}
