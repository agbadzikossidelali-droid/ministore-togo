import React from 'react';
import {
  Briefcase,
  Footprints,
  Hammer,
  Home,
  LayoutGrid,
  Package,
  Shirt,
  Smartphone,
  Sparkles,
  Utensils
} from 'lucide-react';
import { StoreSector } from '../types';

export const SECTOR_ICON_MAP: Record<StoreSector, React.FC<{ className?: string }>> = {
  vetements: Shirt,
  chaussures: Footprints,
  sacs: Briefcase,
  cosmetiques: Sparkles,
  electronique: Smartphone,
  alimentation: Utensils,
  maison: Home,
  materiaux: Hammer,
  autres: Package
};

export const SECTOR_FALLBACK_IMAGES: Record<StoreSector, string> = {
  vetements: '/assets/showcase/prod-wax-dress.jpg',
  chaussures: '/assets/showcase/showcase-wax-fashion.jpg',
  sacs: '/assets/showcase/prod-leather-bag.jpg',
  cosmetiques: '/assets/showcase/prod-woven-basket.jpg',
  electronique: '/assets/showcase/prod-tech-earbuds.jpg',
  alimentation: '/assets/showcase/prod-plateau-honey.jpg',
  maison: '/assets/showcase/prod-woven-basket.jpg',
  materiaux: '/assets/showcase/prod-tech-charger.jpg',
  autres: '/assets/showcase/prod-spices-pack.jpg'
};

export const ALL_CATEGORIES_ICON = LayoutGrid;
