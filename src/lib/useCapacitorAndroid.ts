import { useEffect } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

interface CapacitorAndroidProps {
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  closeAuthModal: () => void;
  activeViewType: string;
  navigateToHome: () => void;
}

export function useCapacitorAndroid({
  isCartOpen,
  setIsCartOpen,
  isAuthModalOpen,
  closeAuthModal,
  activeViewType,
  navigateToHome
}: CapacitorAndroidProps) {
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    // 1. Android Hardware Back Button Handling
    const backListenerPromise = CapApp.addListener('backButton', ({ canGoBack }) => {
      if (isCartOpen) {
        setIsCartOpen(false);
        return;
      }

      if (isAuthModalOpen) {
        closeAuthModal();
        return;
      }

      if (activeViewType !== 'home') {
        navigateToHome();
        return;
      }

      if (canGoBack) {
        window.history.back();
      } else {
        CapApp.exitApp();
      }
    });

    // 2. Android Deep Link & OAuth URL listener
    const urlListenerPromise = CapApp.addListener('appUrlOpen', (event) => {
      console.log('App opened with URL on Android:', event.url);
      // Handles custom scheme redirects for OAuth (Google/Facebook)
      if (event.url.includes('com.ministore.togo') || event.url.includes('auth')) {
        // Deep link handled by Capacitor and Firebase Auth listeners
      }
    });

    return () => {
      backListenerPromise.then((handle) => handle.remove()).catch(() => {});
      urlListenerPromise.then((handle) => handle.remove()).catch(() => {});
    };
  }, [isCartOpen, setIsCartOpen, isAuthModalOpen, closeAuthModal, activeViewType, navigateToHome]);
}
