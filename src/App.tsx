/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { Toast } from './components/Toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { StoreProvider, useStore } from './context/StoreContext';
import { useCapacitorAndroid } from './lib/useCapacitorAndroid';
import { AdminDashboardView } from './views/AdminDashboardView';
import { AuthView } from './views/AuthView';
import { HomeView } from './views/HomeView';
import { MerchantDashboardView } from './views/MerchantDashboardView';
import { OrderTrackingView } from './views/OrderTrackingView';
import { StorePublicView } from './views/StorePublicView';
import { PrivacyPolicyView } from './views/PrivacyPolicyView';
import { DataDeletionView } from './views/DataDeletionView';

const MainAppContent: React.FC = () => {
  const { activeView, isCartOpen, setIsCartOpen, navigateTo } = useStore();
  const { isAuthModalOpen, closeAuthModal } = useAuth();

  // Android Hardware Back Button & Deep Link Support
  useCapacitorAndroid({
    isCartOpen,
    setIsCartOpen,
    isAuthModalOpen,
    closeAuthModal,
    activeViewType: activeView.type,
    navigateToHome: () => navigateTo({ type: 'home' })
  });

  const renderActiveView = () => {
    switch (activeView.type) {
      case 'home':
        return <HomeView />;
      case 'store_public':
        return <StorePublicView slug={activeView.slug} />;
      case 'order_tracking':
        return <OrderTrackingView orderCode={activeView.orderCode} />;
      case 'merchant_dashboard':
        return <MerchantDashboardView initialTab={activeView.tab} />;
      case 'admin_dashboard':
        return <AdminDashboardView />;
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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 font-sans selection:bg-blue-600 selection:text-white">
      <Navbar />
      <main className="flex-1">
        {renderActiveView()}
      </main>
      <Footer />
      <CartDrawer />
      <AuthModal />
      <Toast />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <StoreProvider>
        <MainAppContent />
      </StoreProvider>
    </AuthProvider>
  );
}
