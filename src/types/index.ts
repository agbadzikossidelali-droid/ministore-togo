export type UserRole = 'merchant' | 'customer' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  phoneNumber?: string;
  photoURL?: string;
  role: UserRole;
  ownedStoreIds: string[];
  createdAt: string;
  updatedAt: string;
}

export type StoreSector =
  | 'vetements'
  | 'chaussures'
  | 'sacs'
  | 'cosmetiques'
  | 'electronique'
  | 'alimentation'
  | 'maison'
  | 'materiaux'
  | 'autres';

export type SubscriptionPlan = 'free' | 'starter' | 'business';
export type SubscriptionStatus = 'active' | 'trial' | 'expired' | 'pending_verification';

export interface DeliveryZone {
  id: string;
  name: string; // Ex: "Lomé Intra-Muros (Tokoin, Déckon, Bè)", "Agoè & Banlieue Nord", "Intérieur (Kara, Sokodé)"
  feeXOF: number;
  estimatedTime: string; // Ex: "2h à 4h", "24h"
}

export interface StoreDeliverySettings {
  pickupEnabled: boolean;
  pickupAddress: string;
  homeDeliveryEnabled: boolean;
  zones: DeliveryZone[];
}

export interface StoreSubscription {
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  billingCycle?: 'monthly' | 'yearly';
  paymentStatus?: 'paid' | 'pending' | 'free';
  trialEndDate?: string;
  currentPeriodEnd?: string;
  maxProducts: number; // 10 (Free), 50 (Starter), 1000 (Business)
  monthlyPriceXOF: number;
  yearlyPriceXOF: number;
}

export interface StoreMetrics {
  totalOrders: number;
  totalRevenueXOF: number;
  viewsCount: number;
  ratingAvg: number;
  reviewCount: number;
}

export interface StorePrivateMetrics {
  storeId: string;
  ownerEmail?: string;
  totalOrders: number;
  totalRevenueXOF: number;
  updatedAt: string;
}

export interface OrderTrackingInfo {
  orderCode: string;
  orderId: string;
  storeId: string;
  storeName: string;
  status: OrderStatus;
  deliveryMode: DeliveryMode;
  totalXOF: number;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StoreSocialLinks {
  facebook?: string;
  instagram?: string;
  tiktok?: string;
}

export interface StoreBusinessHours {
  enabled: boolean;
  openTime: string; // "HH:MM", ex: "08:30"
  closeTime: string; // "HH:MM", ex: "19:00"
  days: number[]; // 0 (Dim) à 6 (Sam)
}

export interface StorePromoCode {
  code: string; // ex: "LOME10"
  discountType: 'percent' | 'fixed';
  discountValue: number; // % (1-90) ou FCFA
  minOrderXOF?: number;
  isActive: boolean;
}

export interface Store {
  id: string;
  ownerId: string;
  ownerEmail: string;
  name: string;
  slug: string; // Ex: "lome-glamour"
  description: string;
  sector: StoreSector;
  logoUrl?: string;
  bannerUrl?: string;
  whatsappNumber: string; // Format togolais +228...
  callNumber?: string;
  city: string; // Lomé, Kara, etc.
  neighborhood: string; // Quartier (Tokoin, Agoè...)
  addressDetails: string;
  deliverySettings: StoreDeliverySettings;
  subscription: StoreSubscription;
  metrics: StoreMetrics;
  floozNumber?: string; // Numéro Flooz perso du commerçant pour recevoir les paiements de commandes
  mixxNumber?: string; // Numéro Mixx perso du commerçant
  socialLinks?: StoreSocialLinks;
  businessHours?: StoreBusinessHours;
  freeDeliveryThresholdXOF?: number;
  promoCodes?: StorePromoCode[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductVariant {
  id: string;
  sku?: string;
  combination: Record<string, string>; // Ex: { "Taille": "M", "Couleur": "Bleu Roi" }
  stockQuantity: number;
  reservedQuantity: number;
  priceXOF?: number; // Prix spécifique si différent du prix de base
}

export interface ProductOption {
  name: string; // Ex: "Taille", "Couleur", "Pointure"
  values: string[]; // Ex: ["S", "M", "L", "XL"] ou ["38", "39", "40", "41", "42"]
}

export interface ProductImage {
  id: string;
  url: string;
  isMain: boolean;
}

export interface Product {
  id: string;
  storeId: string;
  title: string;
  description: string;
  category: string;
  priceXOF: number;
  compareAtPriceXOF?: number;
  isPublished: boolean;
  images: ProductImage[];
  hasVariants: boolean;
  options?: ProductOption[];
  variants?: ProductVariant[];
  stockQuantity: number; // Quantité totale ou globale si sans variantes
  reservedQuantity: number;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'delivered'
  | 'picked_up'
  | 'cancelled'
  | 'rejected';

export type OrderSource = 'web_internal' | 'whatsapp_direct';
export type DeliveryMode = 'pickup' | 'delivery';

export interface OrderItem {
  productId: string;
  variantId?: string;
  title: string;
  variantLabel?: string; // Ex: "Taille: L · Couleur: Rouge"
  unitPriceXOF: number;
  quantity: number;
  totalPriceXOF: number;
  imageUrl?: string;
}

export interface CustomerOrderInfo {
  fullName: string;
  phone: string;
  email?: string;
  city: string;
  neighborhood: string;
  deliveryAddress?: string;
  notes?: string;
}

export interface Order {
  id: string;
  orderCode: string; // Format: "MN-9842"
  storeId: string;
  customerId?: string;
  customerInfo: CustomerOrderInfo;
  items: OrderItem[];
  deliveryMode: DeliveryMode;
  deliveryFeeXOF: number;
  subtotalXOF: number;
  discountXOF?: number;
  promoCode?: string;
  totalXOF: number;
  status: OrderStatus;
  rejectionReason?: string;
  stockReserved: boolean;
  source: OrderSource;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  storeId: string;
  orderId: string;
  orderCode: string;
  customerName: string;
  rating: number; // 1 à 5
  comment: string;
  isPublished: boolean;
  createdAt: string;
}

export type PaymentProvider = 'moov_flooz' | 'yas_mixx';
export type PaymentStatus = 'submitted' | 'approved' | 'rejected';

export interface SubscriptionPayment {
  id: string;
  storeId: string;
  storeName: string;
  merchantId: string;
  merchantEmail: string;
  plan: 'starter' | 'business';
  period: 'monthly' | 'yearly';
  amountXOF: number; // 1 500, 15 000, 3 000 ou 30 000
  provider: PaymentProvider;
  senderPhoneNumber: string;
  transactionReference: string; // ID SMS
  screenshotProofUrl: string;
  status: PaymentStatus;
  rejectionReason?: string;
  reviewedByAdminId?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface CartItem {
  product: Product;
  selectedVariant?: ProductVariant;
  selectedOptions?: Record<string, string>;
  quantity: number;
  unitPriceXOF: number;
}

export interface WishlistItemSnapshot {
  productId: string;
  storeId: string;
  storeSlug?: string;
  storeName?: string;
  title: string;
  category: string;
  priceXOF: number;
  imageUrl: string;
  savedAt: string;
}

