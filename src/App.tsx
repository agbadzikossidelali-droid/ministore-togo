/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Component, Suspense, lazy, useCallback, useEffect, useRef } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { Navbar } from './components/Navbar';
import { NewOrderAlertBanner } from './components/NewOrderAlertBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PageSkeleton, TopRouteProgressBar } from './components/PageSkeleton';
import { Toast } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider, useLanguage } from './context/LanguageContext';
import { ActiveView, StoreProvider, useStore } from './context/StoreContext';
import { useCapacitorAndroid } from './lib/useCapacitorAndroid';
import { HomeView } from './views/HomeView';

// Code-split secondary views so initial load stays fast and Suspense renders route-matched skeletons
const StorePublicView = lazy(() =>
  import('./views/StorePublicView').then((m) => ({ default: m.StorePublicView }))
);
const OrderTrackingView = lazy(() =>
  import('./views/OrderTrackingView').then((m) => ({ default: m.OrderTrackingView }))
);
const MerchantDashboardView = lazy(() =>
  import('./views/MerchantDashboardView').then((m) => ({ default: m.MerchantDashboardView }))
);
const AdminDashboardView = lazy(() =>
  import('./views/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView }))
);
const AccountView = lazy(() =>
  import('./views/AccountView').then((m) => ({ default: m.AccountView }))
);
const AuthView = lazy(() =>
  import('./views/AuthView').then((m) => ({ default: m.AuthView }))
);
const PrivacyPolicyView = lazy(() =>
  import('./views/PrivacyPolicyView').then((m) => ({ default: m.PrivacyPolicyView }))
);
const DataDeletionView = lazy(() =>
  import('./views/DataDeletionView').then((m) => ({ default: m.DataDeletionView }))
);

const PAGE_EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
const PAGE_EASE_IN: [number, number, number, number] = [0.4, 0, 1, 1];

function getRouteTransitionKey(view: ActiveView): string {
  if (view.type === 'store_public') {
    return `store_public:${view.slug.toLowerCase()}`;
  }
  return view.type;
}

interface RouteErrorBoundaryProps {
  resetKey: string;
  onGoHome: () => void;
  title: string;
  description: string;
  reloadLabel: string;
  backHomeLabel: string;
  children: React.ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
}

class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): RouteErrorBoundaryState {
    return { hasError: true };
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="max-w-lg mx-auto py-20 px-4 text-center space-y-4">
          <div className="w-14 h-14 bg-[#F7F2E8] text-[#0F5132] rounded-2xl flex items-center justify-center mx-auto border border-stone-200">
            <RefreshCw className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-stone-900">
            {this.props.title}
          </h2>
          <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
            {this.props.description}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[42px] px-4 py-2 bg-[#0F5132] hover:bg-[#0A3822] text-white text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {this.props.reloadLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false });
                this.props.onGoHome();
              }}
              className="min-h-[42px] px-4 py-2 bg-white hover:bg-[#F7F2E8] text-stone-700 border border-stone-300 text-xs font-semibold rounded-xl transition-colors cursor-pointer"
            >
              {this.props.backHomeLabel}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

const MainAppContent: React.FC = () => {
  const { activeView, isCartOpen, setIsCartOpen, navigateTo, isLoadingStores } = useStore();
  const { isAuthModalOpen, closeAuthModal, authLoading } = useAuth();
  const { t } = useLanguage();

  const routeKey = getRouteTransitionKey(activeView);
  const previousRouteKeyRef = useRef<string>(routeKey);
  const shouldScrollTopRef = useRef<boolean>(false);

  useEffect(() => {
    if (previousRouteKeyRef.current !== routeKey) {
      shouldScrollTopRef.current = true;
      previousRouteKeyRef.current = routeKey;
    }
  }, [routeKey]);

  const handleExitComplete = useCallback(() => {
    if (shouldScrollTopRef.current) {
      shouldScrollTopRef.current = false;
      window.scrollTo(0, 0);
    }
  }, []);

  // Android Hardware Back Button & Deep Link Support
  useCapacitorAndroid({
    isCartOpen,
    setIsCartOpen,
    isAuthModalOpen,
    closeAuthModal,
    activeViewType: activeView.type,
    navigateToHome: () => navigateTo({ type: 'home' })
  });

  const isAuthProtectedView =
    activeView.type === 'merchant_dashboard' ||
    activeView.type === 'admin_dashboard' ||
    activeView.type === 'account';

  const showGlobalTopBar =
    (isAuthProtectedView && authLoading) ||
    (activeView.type === 'store_public' && isLoadingStores);

  const renderActiveView = () => {
    switch (activeView.type) {
      case 'home':
        return <HomeView initialSection={activeView.section || 'market'} />;
      case 'store_public':
        return <StorePublicView slug={activeView.slug} initialProductId={activeView.productId} />;
      case 'order_tracking':
        return <OrderTrackingView orderCode={activeView.orderCode} />;
      case 'merchant_dashboard':
        return <MerchantDashboardView initialTab={activeView.tab} />;
      case 'admin_dashboard':
        return <AdminDashboardView />;
      case 'account':
        return <AccountView />;
      case 'auth':
        return <AuthView initialMode={activeView.mode || 'login'} defaultRole={activeView.defaultRole} />;
      case 'privacy_policy':
        return <PrivacyPolicyView />;
      case 'data_deletion':
        return <DataDeletionView />;
      default:
        return <HomeView />;
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-[#FCFBF7] text-stone-900 font-sans selection:bg-[#0F5132] selection:text-white">
        <TopRouteProgressBar active={showGlobalTopBar} />
        <OfflineIndicator />
        <Navbar />
        <main className="flex-1 overflow-x-clip">
          <RouteErrorBoundary
            resetKey={routeKey}
            onGoHome={() => navigateTo({ type: 'home' })}
            title={t.common.errorBoundaryTitle}
            description={t.common.errorBoundaryDesc}
            reloadLabel={t.common.reloadPage}
            backHomeLabel={t.common.backHome}
          >
            <AnimatePresence mode="wait" initial={false} onExitComplete={handleExitComplete}>
              <motion.div
                key={routeKey}
                initial={{ opacity: 0, y: 8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.19, ease: PAGE_EASE_OUT }
                }}
                exit={{
                  opacity: 0,
                  y: -4,
                  transition: { duration: 0.11, ease: PAGE_EASE_IN }
                }}
                className="min-h-full"
              >
                <Suspense fallback={<PageSkeleton viewType={activeView.type} />}>
                  {renderActiveView()}
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </RouteErrorBoundary>
        </main>
        <Footer />
        <CartDrawer />
        <WishlistDrawer />
        <AuthModal />
        <NewOrderAlertBanner />
        <Toast />
      </div>
    </MotionConfig>
  );
};

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <StoreProvider>
          <MainAppContent />
        </StoreProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
