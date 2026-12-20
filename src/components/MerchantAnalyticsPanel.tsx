import React, { useMemo, useState } from 'react';
import { BarChart3 } from 'lucide-react';
import type { Order } from '../types';
import { formatXOF } from '../lib/togoData';

interface MerchantAnalyticsPanelProps {
  orders: Order[];
}

interface DayBucket {
  key: string;
  label: string;
  revenueXOF: number;
  orderCount: number;
}

const VALID_SALE_STATUSES = new Set<Order['status']>([
  'confirmed',
  'preparing',
  'ready',
  'delivered',
  'picked_up'
]);
const CANCELLED_STATUSES = new Set<Order['status']>(['cancelled', 'rejected']);

export const MerchantAnalyticsPanel: React.FC<MerchantAnalyticsPanelProps> = ({ orders }) => {
  const [rangeDays, setRangeDays] = useState<7 | 30>(7);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const analytics = useMemo(() => {
    const now = new Date();
    const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    const startMs = todayStart - (rangeDays - 1) * 86400000;

    const buckets: DayBucket[] = [];
    const bucketByKey = new Map<string, DayBucket>();
    for (let i = 0; i < rangeDays; i++) {
      const d = new Date(startMs + i * 86400000);
      const key = d.toISOString().slice(0, 10);
      const label =
        rangeDays === 7
          ? d.toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'UTC' }).replace('.', '')
          : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });
      const bucket: DayBucket = { key, label, revenueXOF: 0, orderCount: 0 };
      buckets.push(bucket);
      bucketByKey.set(key, bucket);
    }

    let periodRevenueXOF = 0;
    let periodOrdersCount = 0;
    let confirmedCount = 0;
    let cancelledCount = 0;
    let pendingCount = 0;
    const productStats = new Map<string, { title: string; qty: number; revenueXOF: number }>();

    for (const ord of orders) {
      const ordDate = new Date(ord.createdAt);
      const ordMs = ordDate.getTime();
      if (!Number.isFinite(ordMs) || ordMs < startMs) continue;

      periodOrdersCount += 1;
      if (VALID_SALE_STATUSES.has(ord.status)) {
        confirmedCount += 1;
        periodRevenueXOF += ord.totalXOF;
      } else if (CANCELLED_STATUSES.has(ord.status)) {
        cancelledCount += 1;
      } else {
        pendingCount += 1;
      }

      const key = ordDate.toISOString().slice(0, 10);
      const bucket = bucketByKey.get(key);
      if (bucket) {
        bucket.orderCount += 1;
        if (!CANCELLED_STATUSES.has(ord.status)) {
          bucket.revenueXOF += ord.totalXOF;
        }
      }

      if (!CANCELLED_STATUSES.has(ord.status)) {
        for (const item of ord.items) {
          const existing = productStats.get(item.productId) || {
            title: item.title,
            qty: 0,
            revenueXOF: 0
          };
          existing.qty += item.quantity;
          existing.revenueXOF += item.totalPriceXOF;
          productStats.set(item.productId, existing);
        }
      }
    }

    const maxRevenue = Math.max(1000, ...buckets.map((b) => b.revenueXOF));
    const avgBasketXOF = confirmedCount > 0 ? Math.round(periodRevenueXOF / confirmedCount) : 0;
    const decidedTotal = confirmedCount + cancelledCount;
    const confirmRate = decidedTotal > 0 ? Math.round((confirmedCount / decidedTotal) * 100) : 0;
    const cancelRate = decidedTotal > 0 ? 100 - confirmRate : 0;

    const topProducts = Array.from(productStats.values())
      .sort((a, b) => b.revenueXOF - a.revenueXOF || b.qty - a.qty)
      .slice(0, 5);

    return {
      buckets,
      maxRevenue,
      periodRevenueXOF,
      periodOrdersCount,
      confirmedCount,
      cancelledCount,
      pendingCount,
      avgBasketXOF,
      confirmRate,
      cancelRate,
      decidedTotal,
      topProducts
    };
  }, [orders, rangeDays]);

  const activeBucket =
    hoveredIdx !== null && analytics.buckets[hoveredIdx]
      ? analytics.buckets[hoveredIdx]
      : analytics.buckets[analytics.buckets.length - 1];

  const chartWidth = 600;
  const chartHeight = 148;
  const topPad = 14;
  const bottomPad = 24;
  const usableHeight = chartHeight - topPad - bottomPad;
  const barSlot = chartWidth / Math.max(1, analytics.buckets.length);
  const barWidth = Math.max(6, Math.min(rangeDays === 7 ? 42 : 12, barSlot * 0.62));

  return (
    <section className="bg-white rounded-2xl border border-stone-200 p-5 sm:p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-stone-900 flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#0F5132]" />
            <span>Performances de ventes</span>
          </h3>
          <p className="text-xs text-stone-500 mt-0.5 tabular-nums">
            {analytics.periodOrdersCount} commande{analytics.periodOrdersCount > 1 ? 's' : ''} sur les{' '}
            {rangeDays} derniers jours · Panier moyen : {formatXOF(analytics.avgBasketXOF)}
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-stone-100 rounded-lg self-start sm:self-auto">
          {([7, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => {
                setRangeDays(days);
                setHoveredIdx(null);
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                rangeDays === days
                  ? 'bg-white text-stone-900 shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {days} jours
            </button>
          ))}
        </div>
      </div>

      {/* Period Summary Strip */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Daily Revenue Bar Chart (SVG — zero inline styles) */}
        <div className="lg:col-span-8 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-500">
              Volume des commandes ({rangeDays}j) :{' '}
              <strong className="font-mono text-stone-900 tabular-nums">
                {formatXOF(analytics.periodRevenueXOF)}
              </strong>
            </span>
            {activeBucket && (
              <span className="text-stone-600 font-mono tabular-nums whitespace-nowrap">
                {activeBucket.label} : {formatXOF(activeBucket.revenueXOF)} ({activeBucket.orderCount})
              </span>
            )}
          </div>

          <div className="w-full overflow-hidden rounded-xl bg-[#FCFBF7] border border-stone-100 p-3">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-36 sm:h-40"
              role="img"
              aria-label={`Graphique du chiffre d’affaires sur les ${rangeDays} derniers jours`}
            >
              {/* Baseline */}
              <line
                x1={0}
                y1={chartHeight - bottomPad}
                x2={chartWidth}
                y2={chartHeight - bottomPad}
                stroke="#e7e5e4"
                strokeWidth="1"
              />
              {analytics.buckets.map((bucket, idx) => {
                const heightRatio = Math.min(1, bucket.revenueXOF / analytics.maxRevenue);
                const h = bucket.revenueXOF > 0 ? Math.max(6, heightRatio * usableHeight) : 2;
                const x = idx * barSlot + (barSlot - barWidth) / 2;
                const y = chartHeight - bottomPad - h;
                const isActive = hoveredIdx === idx;
                const showLabel =
                  rangeDays === 7 || idx === 0 || idx === analytics.buckets.length - 1 || idx % 5 === 0;

                return (
                  <g
                    key={bucket.key}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onClick={() => setHoveredIdx(idx)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={idx * barSlot}
                      y={0}
                      width={barSlot}
                      height={chartHeight}
                      fill="transparent"
                    />
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={h}
                      rx={Math.min(4, barWidth / 2)}
                      fill={
                        bucket.revenueXOF > 0
                          ? isActive
                            ? '#0A3822'
                            : '#0F5132'
                          : '#e7e5e4'
                      }
                    />
                    {showLabel && (
                      <text
                        x={x + barWidth / 2}
                        y={chartHeight - 6}
                        textAnchor="middle"
                        fontSize={rangeDays === 7 ? '11' : '10'}
                        fill={isActive ? '#0F5132' : '#78716c'}
                      >
                        {bucket.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Confirmed vs Cancelled ratio bar */}
          <div className="pt-2 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600 tabular-nums">
              <span>
                Taux de confirmation :{' '}
                <strong className="text-[#0F5132] font-semibold">
                  {analytics.decidedTotal > 0 ? `${analytics.confirmRate}%` : '—'}
                </strong>{' '}
                ({analytics.confirmedCount} confirmée{analytics.confirmedCount > 1 ? 's' : ''})
              </span>
              <span>
                Annulées / refusées :{' '}
                <strong className="text-rose-700 font-semibold">
                  {analytics.decidedTotal > 0 ? `${analytics.cancelRate}%` : '—'}
                </strong>{' '}
                ({analytics.cancelledCount})
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden flex">
              {analytics.decidedTotal > 0 ? (
                <>
                  <svg className="h-full w-full" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true">
                    <rect x={0} y={0} width={analytics.confirmRate} height={8} fill="#0F5132" />
                    <rect x={analytics.confirmRate} y={0} width={analytics.cancelRate} height={8} fill="#dc2626" />
                  </svg>
                </>
              ) : null}
            </div>
          </div>
        </div>

        {/* Top Products */}
        <div className="lg:col-span-4 space-y-3 pt-4 lg:pt-0 lg:pl-5 border-t lg:border-t-0 lg:border-l border-stone-100">
          <h4 className="text-xs font-bold text-stone-900">Top produits commandés</h4>
          {analytics.topProducts.length === 0 ? (
            <p className="text-xs text-stone-500 leading-relaxed">
              Vos produits les plus demandés apparaîtront ici dès les premières commandes sur la période.
            </p>
          ) : (
            <div className="divide-y divide-stone-100">
              {analytics.topProducts.map((prod, idx) => (
                <div key={`${prod.title}-${idx}`} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-stone-900 truncate">
                      {idx + 1}. {prod.title}
                    </p>
                    <p className="text-[11px] text-stone-500 tabular-nums">
                      {prod.qty} unité{prod.qty > 1 ? 's' : ''} commandée{prod.qty > 1 ? 's' : ''}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-stone-900 tabular-nums whitespace-nowrap shrink-0">
                    {formatXOF(prod.revenueXOF)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
