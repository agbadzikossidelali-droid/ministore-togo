import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useStore } from '../context/StoreContext';
import { formatLastSyncTime } from '../lib/offlineOrdersCache';

export const OfflineIndicator: React.FC = () => {
  const { t } = useLanguage();
  const {
    connectionStatus,
    isCheckingConnection,
    checkConnectionNow,
    activeMerchantStore,
    ordersLastSyncedAtByStore,
    orders
  } = useStore();

  const [showReconnected, setShowReconnected] = useState(false);
  const prevStatusRef = useRef(connectionStatus);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const prev = prevStatusRef.current;
    prevStatusRef.current = connectionStatus;

    if (prev !== 'online' && connectionStatus === 'online') {
      setShowReconnected(true);
      timer = setTimeout(() => setShowReconnected(false), 3500);
    } else if (connectionStatus !== 'online') {
      setShowReconnected(false);
    }

    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [connectionStatus]);

  if (connectionStatus === 'online' && !showReconnected) return null;

  const merchantStoreId = activeMerchantStore?.id;
  const cachedOrderCount = merchantStoreId
    ? orders.filter((o) => o.storeId === merchantStoreId).length
    : 0;
  const lastSyncFormatted = merchantStoreId
    ? formatLastSyncTime(ordersLastSyncedAtByStore[merchantStoreId])
    : '';

  const isReconnected = connectionStatus === 'online' && showReconnected;
  const isUnstable = connectionStatus === 'unstable';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`px-3 sm:px-4 py-2 text-xs font-medium transition-colors ${
        isReconnected
          ? 'bg-[#0F5132] text-white'
          : isUnstable
          ? 'bg-amber-800 text-amber-50 border-b border-amber-700'
          : 'bg-amber-950 text-amber-50 border-b border-amber-800'
      }`}
    >
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
        <div className="flex items-center gap-2 min-w-0">
          {isReconnected ? (
            <Wifi className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
          ) : isUnstable ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          ) : (
            <WifiOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          )}

          <span>
            {isReconnected
              ? t.offline.reconnected
              : isUnstable
              ? t.offline.unstable
              : t.offline.offline}
          </span>
        </div>

        {!isReconnected && (cachedOrderCount > 0 || lastSyncFormatted) && (
          <span className="text-[11px] text-amber-200/95 tabular-nums whitespace-nowrap">
            {cachedOrderCount > 0 ? `${cachedOrderCount} ${t.offline.cachedOrdersLabel}` : ''}
            {cachedOrderCount > 0 && lastSyncFormatted ? ' · ' : ''}
            {lastSyncFormatted ? `${t.offline.lastSyncPrefix} ${lastSyncFormatted}` : ''}
          </span>
        )}

        {!isReconnected && (
          <button
            type="button"
            onClick={() => {
              void checkConnectionNow();
            }}
            disabled={isCheckingConnection}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 disabled:opacity-60 text-[11px] font-semibold text-white transition-colors whitespace-nowrap cursor-pointer disabled:cursor-wait"
          >
            <RefreshCw className={`w-3 h-3 shrink-0 ${isCheckingConnection ? 'animate-spin' : ''}`} />
            <span>{isCheckingConnection ? t.offline.checkingBtn : t.offline.retryBtn}</span>
          </button>
        )}
      </div>
    </div>
  );
};
