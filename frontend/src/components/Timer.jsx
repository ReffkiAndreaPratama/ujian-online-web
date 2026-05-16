import React, { useEffect, useRef } from 'react';
import { Clock } from 'lucide-react';
import { formatTime } from '../utils/helpers';

export default function Timer({ timeRemaining, onTick, onExpire, paused = false }) {
  const timeRef   = useRef(timeRemaining);
  const intervalRef = useRef(null);
  const expiredRef  = useRef(false);

  useEffect(() => { timeRef.current = timeRemaining; }, [timeRemaining]);

  useEffect(() => {
    if (paused) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      timeRef.current -= 1;
      onTick(timeRef.current);
      if (timeRef.current <= 0 && !expiredRef.current) {
        expiredRef.current = true;
        clearInterval(intervalRef.current);
        onExpire();
      }
    }, 1000);
    return () => clearInterval(intervalRef.current);
  }, [paused, onTick, onExpire]);

  const isWarning = timeRemaining <= 300 && timeRemaining > 60;
  const isDanger  = timeRemaining <= 60;

  return (
    <div className={`
      flex items-center gap-2.5 px-4 py-2.5 rounded-xl font-mono font-bold text-base
      transition-all duration-300 select-none
      ${isDanger  ? 'bg-red-500 text-white timer-danger shadow-lg shadow-red-200'
      : isWarning ? 'bg-amber-50 text-amber-700 border border-amber-200'
      :             'bg-blue-50 text-blue-700 border border-blue-100'}
    `}>
      <Clock size={17} className={isDanger ? 'animate-pulse' : ''} />
      <span className="tabular-nums tracking-wider">{formatTime(timeRemaining)}</span>
    </div>
  );
}
