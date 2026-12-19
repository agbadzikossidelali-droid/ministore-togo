import React, { useEffect, useState } from 'react';
import { Wifi, WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const handleOffline = () => {
      setIsOnline(false);
      setShowReconnected(false);
      if (timer) clearTimeout(timer);
    };

    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      timer = setTimeout(() => setShowReconnected(false), 3500);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);

    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (isOnline && !showReconnected) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className={`px-4 py-2 text-xs font-medium flex items-center justify-center gap-2 transition-colors ${
        isOnline
          ? 'bg-[#0F5132] text-white'
          : 'bg-amber-900 text-amber-50 border-b border-amber-700'
      }`}
    >
      {isOnline ? (
        <>
          <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          <span>Connexion rétablie · Synchronisation cloud active.</span>
        </>
      ) : (
        <>
          <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>Mode hors ligne · Les boutiques déjà consultées restent accessibles, les nouvelles commandes requièrent une connexion.</span>
        </>
      )}
    </div>
  );
};
