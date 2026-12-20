import type {
  CustomerOrderInfo,
  DeliveryMode,
  OrderItem,
  OrderSource,
  OrderStatus,
  Product,
  Store
} from '../types/index.ts';
import { evaluatePromoCode, isFreeDeliveryUnlocked } from './businessHours.ts';

export const MAX_QTY_PER_ORDER_LINE = 50;
export const MAX_LINES_PER_ORDER = 50;
export const MAX_TOTAL_QTY_PER_ORDER = 100;

export interface RawOrderItemInput {
  productId: string;
  variantId?: string;
  quantity: number;
  title?: string;
  variantLabel?: string;
  unitPriceXOF?: number;
  totalPriceXOF?: number;
  imageUrl?: string;
}

export interface RawOrderPreparationInput {
  storeId: string;
  customerId?: string;
  customerInfo: CustomerOrderInfo;
  items: RawOrderItemInput[];
  deliveryMode: DeliveryMode;
  deliveryZoneId?: string;
  deliveryFeeXOF?: number;
  subtotalXOF?: number;
  discountXOF?: number;
  promoCode?: string;
  totalXOF?: number;
  source?: OrderSource;
  clientRequestId?: string;
}

export interface VerifiedOrderComputation {
  storeId: string;
  storeName: string;
  items: OrderItem[];
  deliveryMode: DeliveryMode;
  deliveryZoneId?: string;
  deliveryFeeXOF: number;
  subtotalXOF: number;
  discountXOF: number;
  promoCode?: string;
  totalXOF: number;
  customerInfo: CustomerOrderInfo;
  source: OrderSource;
}

const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['preparing', 'ready', 'delivered', 'picked_up', 'cancelled', 'rejected'],
  preparing: ['ready', 'delivered', 'picked_up', 'cancelled'],
  ready: ['delivered', 'picked_up', 'cancelled'],
  delivered: [],
  picked_up: [],
  cancelled: [],
  rejected: []
};

export function isValidOrderStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  if (from === to) return false;
  return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Recalcule intégralement les prix, frais de livraison, quantités et stocks
 * depuis les documents autoritatifs `store` et `productsById` (jamais depuis le panier client).
 */
export function validateAndComputeOrder(params: {
  store: Store | undefined;
  productsById: Map<string, Product>;
  input: RawOrderPreparationInput;
  allowInactiveStore?: boolean;
}): VerifiedOrderComputation {
  const { store, productsById, input, allowInactiveStore = false } = params;

  if (!store) {
    throw new Error('Boutique introuvable pour cette commande.');
  }
  if (!allowInactiveStore && !store.isActive) {
    throw new Error(`La boutique "${store.name}" est actuellement en pause et n’accepte pas de commandes.`);
  }

  if (!input.customerInfo || !input.customerInfo.fullName?.trim()) {
    throw new Error('Le nom complet du client est requis.');
  }
  const phoneDigits = String(input.customerInfo.phone || '').replace(/\D/g, '');
  if (phoneDigits.length < 8 || phoneDigits.length > 15) {
    throw new Error('Numéro de téléphone client invalide.');
  }
  if (!input.customerInfo.city?.trim() || !input.customerInfo.neighborhood?.trim()) {
    throw new Error('La ville et le quartier de réception sont requis.');
  }

  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('La commande doit contenir au moins un article.');
  }
  if (input.items.length > MAX_LINES_PER_ORDER) {
    throw new Error(`Maximum ${MAX_LINES_PER_ORDER} lignes d'articles autorisées par commande.`);
  }

  if (input.deliveryMode !== 'delivery' && input.deliveryMode !== 'pickup') {
    throw new Error('Mode de réception invalide.');
  }

  const pickupEnabled = store.deliverySettings?.pickupEnabled !== false;
  const homeDeliveryEnabled = store.deliverySettings?.homeDeliveryEnabled !== false;

  if (input.deliveryMode === 'pickup' && !pickupEnabled) {
    throw new Error('Le retrait en boutique est désactivé pour cette boutique.');
  }
  if (input.deliveryMode === 'delivery' && !homeDeliveryEnabled) {
    throw new Error('La livraison à domicile est désactivée pour cette boutique.');
  }

  // Vérifier et agréger les quantités par couple (productId, variantId) pour empêcher le fractionnement frauduleux
  const aggregatedQty = new Map<string, number>();
  let totalQuantityCount = 0;

  for (const rawItem of input.items) {
    if (!rawItem || typeof rawItem.productId !== 'string' || !rawItem.productId.trim()) {
      throw new Error('Identifiant de produit manquant dans la commande.');
    }
    const qty = Number(rawItem.quantity);
    if (!Number.isFinite(qty) || !Number.isInteger(qty) || qty <= 0) {
      throw new Error('Quantité invalide : chaque article doit avoir une quantité entière strictement positive.');
    }
    if (qty > MAX_QTY_PER_ORDER_LINE) {
      throw new Error(`Quantité excessive (max ${MAX_QTY_PER_ORDER_LINE} unités par ligne d’article).`);
    }
    totalQuantityCount += qty;
    if (totalQuantityCount > MAX_TOTAL_QTY_PER_ORDER) {
      throw new Error(`Quantité totale excessive (max ${MAX_TOTAL_QTY_PER_ORDER} articles par commande).`);
    }

    const key = `${rawItem.productId}::${rawItem.variantId || ''}`;
    aggregatedQty.set(key, (aggregatedQty.get(key) || 0) + qty);
  }

  const verifiedItems: OrderItem[] = [];
  let subtotalXOF = 0;

  for (const rawItem of input.items) {
    const product = productsById.get(rawItem.productId);
    if (!product) {
      throw new Error(`Article introuvable (${rawItem.title || rawItem.productId}).`);
    }
    if (product.storeId !== store.id) {
      throw new Error(`Sécurité : l’article "${product.title}" n’appartient pas à cette boutique.`);
    }
    if (!product.isPublished) {
      throw new Error(`L’article "${product.title}" n’est plus disponible à la vente.`);
    }

    const qty = rawItem.quantity;
    const aggregateKey = `${rawItem.productId}::${rawItem.variantId || ''}`;
    const totalRequestedForKey = aggregatedQty.get(aggregateKey) || qty;

    let authoritativeUnitPrice = Number(product.priceXOF);
    let variantLabel: string | undefined;
    let availableStock = Number(product.stockQuantity);

    if (rawItem.variantId) {
      const variant = product.variants?.find((v) => v.id === rawItem.variantId);
      if (!variant) {
        throw new Error(`Variante sélectionnée introuvable pour "${product.title}".`);
      }
      authoritativeUnitPrice =
        typeof variant.priceXOF === 'number' && Number.isFinite(variant.priceXOF) && variant.priceXOF > 0
          ? variant.priceXOF
          : Number(product.priceXOF);
      availableStock = Number(variant.stockQuantity);
      variantLabel = Object.entries(variant.combination || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(' · ');
    } else if (product.hasVariants && product.variants && product.variants.length > 0) {
      throw new Error(`Veuillez sélectionner une variante valide pour "${product.title}".`);
    }

    if (!Number.isFinite(authoritativeUnitPrice) || authoritativeUnitPrice <= 0) {
      throw new Error(`Prix produit invalide pour "${product.title}".`);
    }
    if (!Number.isFinite(availableStock) || availableStock < totalRequestedForKey) {
      throw new Error(
        `Stock insuffisant pour "${product.title}"${variantLabel ? ` (${variantLabel})` : ''}. Disponible : ${Math.max(0, availableStock)}`
      );
    }

    const cleanUnitPrice = Math.round(authoritativeUnitPrice);
    const lineTotal = cleanUnitPrice * qty;
    subtotalXOF += lineTotal;

    verifiedItems.push({
      productId: product.id,
      ...(rawItem.variantId ? { variantId: rawItem.variantId } : {}),
      title: product.title.slice(0, 150),
      ...(variantLabel ? { variantLabel: variantLabel.slice(0, 120) } : {}),
      unitPriceXOF: cleanUnitPrice,
      quantity: qty,
      totalPriceXOF: lineTotal,
      ...(product.images?.[0]?.url ? { imageUrl: product.images[0].url } : {})
    });
  }

  // Frais de livraison recalculés depuis la configuration de la boutique
  let deliveryFeeXOF = 0;
  let resolvedZoneId: string | undefined;
  if (input.deliveryMode === 'delivery') {
    const zones = store.deliverySettings?.zones || [];
    if (zones.length > 0) {
      const matchedZone =
        (input.deliveryZoneId ? zones.find((z) => z.id === input.deliveryZoneId) : undefined) ||
        zones[0];
      if (input.deliveryZoneId && !zones.some((z) => z.id === input.deliveryZoneId)) {
        throw new Error('Zone de livraison sélectionnée invalide pour cette boutique.');
      }
      resolvedZoneId = matchedZone.id;
      deliveryFeeXOF = Math.max(0, Math.round(Number(matchedZone.feeXOF) || 0));
    } else {
      // Boutique sans zone personnalisée : forfait standard Togo 1000 FCFA (ou 0 si configuré)
      deliveryFeeXOF = 1000;
    }
  }

  // Code promo vérifié côté serveur depuis les codes actifs de la boutique
  const promoEval = evaluatePromoCode(store, subtotalXOF, input.promoCode);
  if (input.promoCode?.trim() && promoEval.errorMessage) {
    throw new Error(promoEval.errorMessage);
  }
  const discountXOF = promoEval.discountXOF;
  const appliedPromoCode = promoEval.appliedPromo?.code;
  const discountedSubtotalXOF = Math.max(0, subtotalXOF - discountXOF);

  // Livraison gratuite automatique si le seuil défini par la boutique est atteint
  if (input.deliveryMode === 'delivery' && isFreeDeliveryUnlocked(store, discountedSubtotalXOF)) {
    deliveryFeeXOF = 0;
  }

  const totalXOF = discountedSubtotalXOF + deliveryFeeXOF;
  if (subtotalXOF <= 0 || totalXOF <= 0) {
    throw new Error('Le montant total de la commande doit être strictement supérieur à 0 FCFA.');
  }

  const cleanCustomerInfo: CustomerOrderInfo = {
    fullName: input.customerInfo.fullName.trim().slice(0, 100),
    phone: input.customerInfo.phone.trim().slice(0, 30),
    ...(input.customerInfo.email?.trim()
      ? { email: input.customerInfo.email.trim().slice(0, 150) }
      : {}),
    city: input.customerInfo.city.trim().slice(0, 60),
    neighborhood: input.customerInfo.neighborhood.trim().slice(0, 100),
    ...(input.deliveryMode === 'delivery' && input.customerInfo.deliveryAddress?.trim()
      ? { deliveryAddress: input.customerInfo.deliveryAddress.trim().slice(0, 250) }
      : {}),
    ...(input.customerInfo.notes?.trim()
      ? { notes: input.customerInfo.notes.trim().slice(0, 300) }
      : {})
  };

  return {
    storeId: store.id,
    storeName: store.name,
    items: verifiedItems,
    deliveryMode: input.deliveryMode,
    deliveryZoneId: resolvedZoneId,
    deliveryFeeXOF,
    subtotalXOF,
    discountXOF,
    ...(appliedPromoCode ? { promoCode: appliedPromoCode } : {}),
    totalXOF,
    customerInfo: cleanCustomerInfo,
    source: input.source === 'whatsapp_direct' ? 'whatsapp_direct' : 'web_internal'
  };
}
