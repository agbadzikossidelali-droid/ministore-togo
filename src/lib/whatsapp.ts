import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import { Order, Product, ProductVariant } from '../types';
import { formatXOF } from './togoData';

/**
 * Nettoie le numéro pour le lien wa.me (doit contenir l'indicatif sans signe + ni espaces).
 * Au Togo : '90123456' -> '22890123456'
 */
export function cleanWhatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('228')) {
    return digits;
  }
  if (digits.length === 8) {
    return `228${digits}`;
  }
  return digits;
}

/**
 * Génère le message WhatsApp pour une demande directe sur un produit unique.
 */
export function generateDirectProductWhatsAppMessage(
  storeName: string,
  product: Product,
  selectedVariant?: ProductVariant,
  selectedOptions?: Record<string, string>,
  storeUrl?: string
): string {
  const variantParts: string[] = [];
  if (selectedOptions) {
    Object.entries(selectedOptions).forEach(([k, v]) => {
      variantParts.push(`${k}: ${v}`);
    });
  } else if (selectedVariant?.combination) {
    Object.entries(selectedVariant.combination).forEach(([k, v]) => {
      variantParts.push(`${k}: ${v}`);
    });
  }

  const variantStr = variantParts.length > 0 ? ` (${variantParts.join(', ')})` : '';
  const price = selectedVariant?.priceXOF || product.priceXOF;

  return [
    `Bonjour *${storeName}*,`,
    ``,
    `Je suis vivement intéressé(e) par cet article vu sur votre vitrine *MINISTORE* :`,
    `🛍️ *${product.title}*${variantStr}`,
    `💰 Prix : *${formatXOF(price)}*`,
    ``,
    `Pouvez-vous me confirmer la disponibilité et les modalités de livraison/retrait au Togo ?`,
    storeUrl ? `🔗 Lien : ${storeUrl}` : ''
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Génère le message WhatsApp complet pour une commande passée.
 */
export function generateOrderWhatsAppMessage(order: Order, storeName: string, trackingUrl: string): string {
  const itemsText = order.items
    .map((item) => {
      const variantText = item.variantLabel ? ` (${item.variantLabel})` : '';
      return `• ${item.quantity}x *${item.title}*${variantText} : ${formatXOF(item.totalPriceXOF)}`;
    })
    .join('\n');

  const deliveryText =
    order.deliveryMode === 'delivery'
      ? `🛵 *Livraison à domicile/bureau* à ${order.customerInfo.city} (${order.customerInfo.neighborhood})\n📍 Adresse : ${order.customerInfo.deliveryAddress || 'Non spécifiée'}\nFrais de livraison : ${formatXOF(order.deliveryFeeXOF)}`
      : `🏪 *Retrait direct en boutique* (Click & Collect)`;

  const notesText = order.customerInfo.notes ? `\n📝 Note du client : "${order.customerInfo.notes}"` : '';

  return [
    `Bonjour *${storeName}*,`,
    ``,
    `Je souhaite finaliser ma commande *#${order.orderCode}* initiée sur *MINISTORE* :`,
    ``,
    `📦 *ARTICLES COMMANDÉS :*`,
    itemsText,
    ``,
    `💵 *RÉCAPITULATIF :*`,
    `Sous-total : ${formatXOF(order.subtotalXOF)}`,
    deliveryText,
    `💰 *TOTAL À PAYER : ${formatXOF(order.totalXOF)}*`,
    ``,
    `👤 *COORDONNÉES CLIENT :*`,
    `Nom : ${order.customerInfo.fullName}`,
    `Téléphone : ${order.customerInfo.phone}${notesText}`,
    ``,
    `🔎 *SUIVI DE LA COMMANDE EN LIGNE :*`,
    `${trackingUrl}`,
    ``,
    `Merci de bien vouloir me confirmer la prise en charge !`
  ].join('\n');
}

/**
 * Ouvre WhatsApp avec un numéro et un message encodé (compatible Web & Android Capacitor).
 */
export function openWhatsAppChat(phone: string, message: string): void {
  const cleanPhone = cleanWhatsAppNumber(phone);
  const encodedMsg = encodeURIComponent(message);
  const url = `https://wa.me/${cleanPhone}?text=${encodedMsg}`;

  const fallbackOpenAnchor = () => {
    try {
      const link = document.createElement('a');
      link.href = url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      window.location.href = url;
    }
  };

  if (typeof window !== 'undefined' && Capacitor.isNativePlatform()) {
    Browser.open({ url }).catch(() => {
      fallbackOpenAnchor();
    });
    return;
  }

  fallbackOpenAnchor();
}
