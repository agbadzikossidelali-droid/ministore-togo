import React from 'react';
import { MarketHomeSection } from '../components/home/MarketHomeSection';
import { MerchantHomeSection } from '../components/home/MerchantHomeSection';
import { PricingHomeSection } from '../components/home/PricingHomeSection';
import { useStore } from '../context/StoreContext';

interface HomeViewProps {
  initialSection?: 'market' | 'sell' | 'pricing';
}

export const HomeView: React.FC<HomeViewProps> = ({ initialSection = 'market' }) => {
  const { navigateTo } = useStore();
  const activeSection: 'market' | 'sell' | 'pricing' =
    initialSection === 'sell' || initialSection === 'pricing' ? initialSection : 'market';

  const handleNavigateSection = (section: 'market' | 'sell' | 'pricing') => {
    if (section === activeSection) return;
    navigateTo({ type: 'home', section });
  };

  return (
    <div className="bg-[#FCFBF7] min-h-[60vh]">
      {activeSection === 'pricing' ? (
        <PricingHomeSection
          onBackToMarket={() => handleNavigateSection('market')}
          onGoToSell={() => handleNavigateSection('sell')}
        />
      ) : activeSection === 'sell' ? (
        <MerchantHomeSection
          onBackToMarket={() => handleNavigateSection('market')}
          onGoToPricing={() => handleNavigateSection('pricing')}
        />
      ) : (
        <MarketHomeSection onNavigateSection={(section) => handleNavigateSection(section)} />
      )}
    </div>
  );
};
