import React from 'react';

export type SkeletonViewType =
  | 'home'
  | 'store_public'
  | 'order_tracking'
  | 'merchant_dashboard'
  | 'admin_dashboard'
  | 'account'
  | 'auth'
  | 'privacy_policy'
  | 'data_deletion';

interface SkeletonBoxProps {
  className?: string;
  tone?: 'light' | 'dark';
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({ className = '', tone = 'light' }) => (
  <div
    aria-hidden="true"
    className={`${tone === 'dark' ? 'skeleton-shimmer-dark' : 'skeleton-shimmer'} ${className}`}
  />
);

/**
 * Ultra-slim 2px woven emerald/gold progress bar pinned at the viewport top edge.
 * Strictly pointer-events-none so it never blocks controls or inflates sticky header height.
 */
export const TopRouteProgressBar: React.FC<{ active?: boolean }> = ({ active = true }) => {
  if (!active) return null;
  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[70] h-[2.5px] bg-[#0F5132]/10 overflow-hidden pointer-events-none"
    >
      <div className="h-full w-full togo-woven-accent route-progress-indeterminate" />
    </div>
  );
};

/**
 * Reusable store showcase grid skeleton (matches HomeView 3-column store cards).
 */
export const StoreCardGridSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => (
  <div
    role="status"
    aria-busy="true"
    className="grid grid-cols-1 md:grid-cols-3 gap-6"
  >
    <span className="sr-only">Chargement des boutiques actives...</span>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden flex flex-col"
      >
        <SkeletonBox className="h-40 w-full rounded-none" />
        <div className="p-5 flex-1 flex flex-col space-y-3.5">
          <div className="flex items-start gap-3">
            <SkeletonBox className="w-12 h-12 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2 pt-0.5">
              <SkeletonBox className="h-4 w-3/4 rounded-md" />
              <SkeletonBox className="h-3 w-1/2 rounded-md" />
            </div>
          </div>
          <div className="space-y-1.5">
            <SkeletonBox className="h-3 w-full rounded-md" />
            <SkeletonBox className="h-3 w-5/6 rounded-md" />
          </div>
          <div className="mt-auto pt-3 border-t border-stone-100 flex items-center justify-between">
            <SkeletonBox className="h-3.5 w-28 rounded-md" />
            <SkeletonBox className="h-3.5 w-14 rounded-md" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

/**
 * Reusable product grid skeleton (matches StorePublicView 2-col mobile / 4-col desktop grid).
 */
export const ProductGridSkeleton: React.FC<{ count?: number }> = ({ count = 8 }) => (
  <div
    role="status"
    aria-busy="true"
    className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-6"
  >
    <span className="sr-only">Chargement des articles de la boutique...</span>
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white rounded-2xl border border-stone-200/80 overflow-hidden flex flex-col"
      >
        <SkeletonBox className="aspect-[4/3] w-full rounded-none" />
        <div className="p-3.5 sm:p-4 space-y-2.5 flex-1 flex flex-col">
          <SkeletonBox className="h-2.5 w-16 rounded" />
          <SkeletonBox className="h-4 w-11/12 rounded-md" />
          <SkeletonBox className="h-4 w-2/3 rounded-md" />
          <div className="mt-auto pt-2 flex items-center justify-between gap-2">
            <SkeletonBox className="h-5 w-20 rounded-md" />
            <SkeletonBox className="h-8 w-8 rounded-lg shrink-0" />
          </div>
        </div>
      </div>
    ))}
  </div>
);

export const HomeViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="space-y-16 pb-20 bg-[#FCFBF7]">
    <span className="sr-only">Chargement de MINISTORE Togo...</span>

    {/* Hero split skeleton */}
    <section className="relative bg-[#0B291B] overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <SkeletonBox tone="dark" className="h-4 w-48 rounded-md" />
            <div className="space-y-3">
              <SkeletonBox tone="dark" className="h-10 sm:h-12 w-full max-w-xl rounded-xl" />
              <SkeletonBox tone="dark" className="h-10 sm:h-12 w-4/5 max-w-lg rounded-xl" />
            </div>
            <div className="space-y-2 max-w-lg">
              <SkeletonBox tone="dark" className="h-4 w-full rounded-md" />
              <SkeletonBox tone="dark" className="h-4 w-5/6 rounded-md" />
            </div>
            <div className="flex flex-wrap gap-3 pt-2">
              <SkeletonBox tone="dark" className="h-12 w-48 rounded-xl" />
              <SkeletonBox tone="dark" className="h-12 w-40 rounded-xl" />
            </div>
          </div>
          <div className="lg:col-span-5">
            <SkeletonBox tone="dark" className="aspect-[4/3] w-full rounded-3xl" />
          </div>
        </div>
      </div>
    </section>

    {/* Stores grid skeleton */}
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2">
          <SkeletonBox className="h-3 w-28 rounded" />
          <SkeletonBox className="h-8 w-72 rounded-lg" />
          <SkeletonBox className="h-4 w-80 max-w-full rounded-md" />
        </div>
        <div className="flex items-center gap-2 overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonBox key={i} className="h-9 w-24 rounded-xl shrink-0" />
          ))}
        </div>
      </div>
      <StoreCardGridSkeleton count={3} />
    </section>
  </div>
);

export const StorePublicViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="min-h-screen bg-[#FCFBF7] pb-20">
    <span className="sr-only">Chargement de la boutique en ligne...</span>

    {/* Banner */}
    <div className="relative h-44 sm:h-64 bg-[#0B291B]/90 overflow-hidden">
      <SkeletonBox tone="dark" className="w-full h-full rounded-none" />
    </div>

    {/* Overlapping Profile Card */}
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-16 sm:-mt-20 relative z-20">
      <div className="bg-white rounded-2xl p-5 sm:p-6 border border-stone-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex items-start gap-4 flex-1">
          <SkeletonBox className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl shrink-0 border-2 border-white" />
          <div className="flex-1 space-y-2.5 pt-1">
            <SkeletonBox className="h-7 w-52 max-w-full rounded-lg" />
            <SkeletonBox className="h-3.5 w-64 max-w-full rounded-md" />
            <SkeletonBox className="h-3.5 w-96 max-w-full rounded-md" />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <SkeletonBox className="h-10 w-28 rounded-lg" />
          <SkeletonBox className="h-10 w-24 rounded-lg" />
          <SkeletonBox className="h-10 w-24 rounded-xl" />
        </div>
      </div>

      {/* Delivery terms bar */}
      <div className="mt-4 p-3.5 bg-[#FDF4DE]/60 border border-amber-200/60 rounded-xl flex items-center justify-between gap-4">
        <SkeletonBox className="h-4 w-72 max-w-full rounded-md" />
        <SkeletonBox className="h-3.5 w-44 hidden sm:block rounded-md" />
      </div>
    </div>

    {/* Search, category filters & catalog */}
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 overflow-hidden">
          <SkeletonBox className="h-8 w-36 rounded-xl shrink-0" />
          <SkeletonBox className="h-8 w-24 rounded-xl shrink-0" />
          <SkeletonBox className="h-8 w-28 rounded-xl shrink-0" />
        </div>
        <SkeletonBox className="h-9 w-full md:w-64 rounded-xl" />
      </div>
      <ProductGridSkeleton count={8} />
    </div>
  </div>
);

export const MerchantDashboardSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="min-h-screen bg-[#FCFBF7] pb-20">
    <span className="sr-only">Chargement de votre espace vendeur...</span>

    {/* Merchant Hub White Header */}
    <div className="bg-white border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-stone-100">
          <div className="flex items-center gap-2.5">
            <SkeletonBox className="w-8 h-8 rounded-lg" />
            <SkeletonBox className="h-3.5 w-48 rounded-md" />
          </div>
          <SkeletonBox className="h-5 w-28 rounded-md" />
        </div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <SkeletonBox className="w-14 h-14 rounded-xl shrink-0" />
            <div className="space-y-2">
              <SkeletonBox className="h-6 w-48 rounded-lg" />
              <SkeletonBox className="h-3.5 w-64 max-w-full rounded-md" />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <SkeletonBox className="h-9 w-32 rounded-xl" />
            <SkeletonBox className="h-9 w-28 rounded-xl" />
          </div>
        </div>

        {/* Tab strip */}
        <div className="flex items-center gap-2 pt-1 overflow-hidden">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonBox key={i} className="h-9 w-28 rounded-xl shrink-0" />
          ))}
        </div>
      </div>
    </div>

    {/* Body KPIs & Workspace */}
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-6 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-stone-200/80 p-5 space-y-3">
            <SkeletonBox className="h-3.5 w-24 rounded" />
            <SkeletonBox className="h-7 w-28 rounded-lg" />
            <SkeletonBox className="h-3 w-20 rounded" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-white rounded-2xl border border-stone-200/80 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <SkeletonBox className="h-5 w-52 rounded-md" />
            <SkeletonBox className="h-4 w-20 rounded-md" />
          </div>
          <SkeletonBox className="h-2 w-full rounded-full" />
          <div className="space-y-3 pt-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-4 py-3 border-t border-stone-100"
              >
                <div className="flex items-center gap-3 flex-1">
                  <SkeletonBox className="w-8 h-8 rounded-lg shrink-0" />
                  <div className="space-y-1.5 flex-1">
                    <SkeletonBox className="h-4 w-2/3 rounded-md" />
                    <SkeletonBox className="h-3 w-1/2 rounded-md" />
                  </div>
                </div>
                <SkeletonBox className="h-8 w-24 rounded-lg shrink-0" />
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-4 bg-white rounded-2xl border border-stone-200/80 p-6 space-y-4">
          <SkeletonBox className="h-5 w-40 rounded-md" />
          <SkeletonBox className="h-24 w-full rounded-xl" />
          <SkeletonBox className="h-3.5 w-full rounded-md" />
          <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
          <SkeletonBox className="h-10 w-full rounded-xl" />
        </div>
      </div>
    </div>
  </div>
);

export const AdminDashboardSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="min-h-screen bg-[#FCFBF7] pb-20">
    <span className="sr-only">Chargement de la console d’administration...</span>

    <div className="bg-slate-900 border-b border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <SkeletonBox tone="dark" className="w-11 h-11 rounded-xl" />
            <div className="space-y-2">
              <SkeletonBox tone="dark" className="h-5 w-52 rounded-md" />
              <SkeletonBox tone="dark" className="h-3 w-36 rounded" />
            </div>
          </div>
          <SkeletonBox tone="dark" className="h-9 w-36 rounded-lg" />
        </div>
        <div className="flex items-center gap-2">
          <SkeletonBox tone="dark" className="h-9 w-32 rounded-lg" />
          <SkeletonBox tone="dark" className="h-9 w-28 rounded-lg" />
          <SkeletonBox tone="dark" className="h-9 w-28 rounded-lg" />
        </div>
      </div>
    </div>

    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-stone-200/80 p-5 space-y-2.5">
            <SkeletonBox className="h-3.5 w-24 rounded" />
            <SkeletonBox className="h-7 w-24 rounded-lg" />
          </div>
        ))}
      </div>
      <div className="bg-white rounded-2xl border border-stone-200/80 p-6 space-y-4">
        <SkeletonBox className="h-5 w-60 rounded-md" />
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center justify-between py-3 border-t border-stone-100 gap-4">
            <SkeletonBox className="h-4 w-44 rounded-md" />
            <SkeletonBox className="h-4 w-28 rounded-md hidden sm:block" />
            <SkeletonBox className="h-8 w-24 rounded-lg" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const AccountViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="max-w-4xl mx-auto py-10 px-4 sm:px-6 space-y-6">
    <span className="sr-only">Chargement de votre compte...</span>

    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-stone-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4">
        <SkeletonBox className="w-16 h-16 rounded-2xl shrink-0" />
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-44 rounded-lg" />
          <SkeletonBox className="h-3.5 w-56 rounded-md" />
        </div>
      </div>
      <SkeletonBox className="h-10 w-36 rounded-xl" />
    </div>

    <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
      <div className="md:col-span-5 bg-white rounded-2xl p-6 border border-stone-200/80 space-y-4">
        <SkeletonBox className="h-5 w-40 rounded-md" />
        <div className="space-y-3">
          <SkeletonBox className="h-10 w-full rounded-xl" />
          <SkeletonBox className="h-10 w-full rounded-xl" />
          <SkeletonBox className="h-10 w-full rounded-xl" />
        </div>
      </div>
      <div className="md:col-span-7 bg-white rounded-2xl p-6 border border-stone-200/80 space-y-4">
        <SkeletonBox className="h-5 w-44 rounded-md" />
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="p-4 rounded-xl border border-stone-100 space-y-2">
            <div className="flex items-center justify-between">
              <SkeletonBox className="h-4 w-28 rounded" />
              <SkeletonBox className="h-4 w-20 rounded" />
            </div>
            <SkeletonBox className="h-3 w-48 rounded" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

/**
 * Reusable order tracking result skeleton shown while querying /orderTracking/{code}.
 */
export const OrderTrackingCardSkeleton: React.FC = () => (
  <div
    role="status"
    aria-busy="true"
    className="bg-white rounded-2xl border border-stone-200/90 shadow-sm overflow-hidden"
  >
    <span className="sr-only">Recherche de votre commande en cours...</span>
    <div className="p-5 bg-[#0F5132]/90 flex items-center justify-between gap-4">
      <div className="space-y-2">
        <SkeletonBox tone="dark" className="h-6 w-36 rounded-md" />
        <SkeletonBox tone="dark" className="h-3.5 w-48 rounded" />
      </div>
      <SkeletonBox tone="dark" className="h-9 w-36 rounded-lg" />
    </div>
    <div className="p-6 border-b border-stone-100 space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex sm:flex-col items-center gap-3 sm:gap-2">
            <SkeletonBox className="w-8 h-8 rounded-full shrink-0" />
            <div className="space-y-1 flex-1 sm:w-full">
              <SkeletonBox className="h-3 w-20 sm:mx-auto rounded" />
              <SkeletonBox className="h-2.5 w-24 sm:mx-auto rounded" />
            </div>
          </div>
        ))}
      </div>
    </div>
    <div className="p-6 space-y-3">
      <div className="flex justify-between">
        <SkeletonBox className="h-4 w-32 rounded" />
        <SkeletonBox className="h-5 w-24 rounded" />
      </div>
      <SkeletonBox className="h-3.5 w-64 max-w-full rounded" />
    </div>
  </div>
);

export const OrderTrackingViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="min-h-screen bg-[#FCFBF7] py-10 px-4 sm:px-6 lg:px-8">
    <span className="sr-only">Chargement du suivi de commande...</span>
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-3 flex flex-col items-center">
        <SkeletonBox className="w-14 h-14 rounded-2xl" />
        <SkeletonBox className="h-7 w-64 rounded-lg" />
        <SkeletonBox className="h-3.5 w-80 max-w-full rounded" />
        <div className="w-full max-w-md flex gap-2 pt-2">
          <SkeletonBox className="h-10 flex-1 rounded-xl" />
          <SkeletonBox className="h-10 w-24 rounded-xl" />
        </div>
      </div>
      <OrderTrackingCardSkeleton />
    </div>
  </div>
);

export const AuthViewSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="min-h-[75vh] bg-[#FCFBF7] py-12 px-4 flex items-center justify-center">
    <span className="sr-only">Chargement de la page de connexion...</span>
    <div className="w-full max-w-md bg-white rounded-3xl border border-stone-200/90 p-7 sm:p-9 space-y-6">
      <div className="flex flex-col items-center space-y-3">
        <SkeletonBox className="w-14 h-14 rounded-2xl" />
        <SkeletonBox className="h-6 w-48 rounded-lg" />
        <SkeletonBox className="h-3.5 w-64 rounded" />
      </div>
      <SkeletonBox className="h-11 w-full rounded-xl" />
      <div className="space-y-3 pt-1">
        <SkeletonBox className="h-11 w-full rounded-xl" />
        <SkeletonBox className="h-11 w-full rounded-xl" />
        <SkeletonBox className="h-11 w-full rounded-xl" />
      </div>
    </div>
  </div>
);

export const LegalDocumentSkeleton: React.FC = () => (
  <div role="status" aria-busy="true" className="max-w-3xl mx-auto py-12 px-4 sm:px-6 space-y-6">
    <span className="sr-only">Chargement du document...</span>
    <div className="space-y-3">
      <SkeletonBox className="h-3.5 w-28 rounded" />
      <SkeletonBox className="h-9 w-80 max-w-full rounded-lg" />
      <SkeletonBox className="h-3.5 w-44 rounded" />
    </div>
    <div className="bg-white rounded-2xl border border-stone-200/80 p-6 sm:p-8 space-y-5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="space-y-2.5">
          <SkeletonBox className="h-5 w-52 rounded-md" />
          <SkeletonBox className="h-3.5 w-full rounded" />
          <SkeletonBox className="h-3.5 w-11/12 rounded" />
          <SkeletonBox className="h-3.5 w-4/5 rounded" />
        </div>
      ))}
    </div>
  </div>
);

/**
 * Global route-aware skeleton fallback used by React.Suspense for lazy-loaded views.
 */
export const PageSkeleton: React.FC<{ viewType: SkeletonViewType; showTopBar?: boolean }> = ({
  viewType,
  showTopBar = true
}) => {
  const renderLayout = () => {
    switch (viewType) {
      case 'home':
        return <HomeViewSkeleton />;
      case 'store_public':
        return <StorePublicViewSkeleton />;
      case 'merchant_dashboard':
        return <MerchantDashboardSkeleton />;
      case 'admin_dashboard':
        return <AdminDashboardSkeleton />;
      case 'account':
        return <AccountViewSkeleton />;
      case 'order_tracking':
        return <OrderTrackingViewSkeleton />;
      case 'auth':
        return <AuthViewSkeleton />;
      case 'privacy_policy':
      case 'data_deletion':
        return <LegalDocumentSkeleton />;
      default:
        return <HomeViewSkeleton />;
    }
  };

  return (
    <>
      {showTopBar && <TopRouteProgressBar active />}
      {renderLayout()}
    </>
  );
};
