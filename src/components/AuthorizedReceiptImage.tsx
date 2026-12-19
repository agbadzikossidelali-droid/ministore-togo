import React, { useEffect, useState } from 'react';
import { ExternalLink, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isProtectedReceiptUrl } from '../lib/storageUpload';

interface AuthorizedReceiptImageProps {
  src: string;
  alt: string;
  className?: string;
  showOpenButton?: boolean;
  onErrorFallback?: () => void;
}

/**
 * Affiche en toute sécurité un justificatif de paiement Flooz / Mixx :
 * - Si l'URL est protégée (`/api/media/receipt?...`), charge l'image avec le jeton Firebase ID Token
 *   afin que seul le commerçant propriétaire ou le Super-Admin puisse y accéder.
 * - Reste rétrocompatible avec les éventuelles anciennes URLs HTTPS déjà enregistrées.
 */
export const AuthorizedReceiptImage: React.FC<AuthorizedReceiptImageProps> = ({
  src,
  alt,
  className = '',
  showOpenButton = false,
  onErrorFallback
}) => {
  const { firebaseUser } = useAuth();
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    isProtectedReceiptUrl(src) ? null : src
  );
  const [loading, setLoading] = useState<boolean>(isProtectedReceiptUrl(src));
  const [hasError, setHasError] = useState<boolean>(false);

  useEffect(() => {
    if (!src) {
      setResolvedUrl(null);
      setLoading(false);
      return;
    }

    if (!isProtectedReceiptUrl(src)) {
      setResolvedUrl(src);
      setLoading(false);
      setHasError(false);
      return;
    }

    let cancelled = false;
    let createdObjectUrl: string | null = null;

    async function loadProtectedReceipt() {
      if (!firebaseUser) {
        if (!cancelled) {
          setHasError(true);
          setLoading(false);
        }
        return;
      }

      setLoading(true);
      setHasError(false);
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch(src, {
          headers: {
            Authorization: `Bearer ${idToken}`
          }
        });
        if (!resp.ok) {
          throw new Error(`HTTP ${resp.status}`);
        }
        const blob = await resp.blob();
        createdObjectUrl = URL.createObjectURL(blob);
        if (!cancelled) {
          setResolvedUrl(createdObjectUrl);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setHasError(true);
          setLoading(false);
          onErrorFallback?.();
        }
      }
    }

    loadProtectedReceipt();

    return () => {
      cancelled = true;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [src, firebaseUser, onErrorFallback]);

  if (loading) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-500">
        Chargement sécurisé du justificatif...
      </div>
    );
  }

  if (hasError || !resolvedUrl) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center text-xs text-slate-600 space-y-1.5">
        <Lock className="w-4 h-4 text-slate-400 mx-auto" />
        <p>Aperçu du justificatif indisponible (accès protégé ou fichier inaccessible).</p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <img
        src={resolvedUrl}
        alt={alt}
        onError={() => {
          setHasError(true);
          onErrorFallback?.();
        }}
        className={className}
      />
      {showOpenButton && (
        <a
          href={resolvedUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-700 underline"
        >
          <span>Ouvrir le justificatif en taille réelle</span>
          <ExternalLink className="w-3 h-3" />
        </a>
      )}
    </div>
  );
};
