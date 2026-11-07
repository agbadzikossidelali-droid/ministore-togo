import React, { useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  CheckCircle,
  Clock,
  ExternalLink,
  Eye,
  Filter,
  Package,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Store,
  Trash2,
  Users,
  X,
  XCircle,
  Zap,
  Copy
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatXOF, MINISTORE_LOGO_URL } from '../lib/togoData';
import { MINISTORE_PAYMENT_CONFIG } from '../config/paymentConfig';

export const AdminDashboardView: React.FC = () => {
  const {
    stores,
    payments,
    orders,
    approvePayment,
    rejectPayment,
    togglePilot,
    navigateTo
  } = useStore();

  const [activeTab, setActiveTab] = useState<'payments' | 'stores' | 'metrics'>('payments');
  const [rejectModalPaymentId, setRejectModalPaymentId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [copiedMoov, setCopiedMoov] = useState(false);
  const [copiedYas, setCopiedYas] = useState(false);

  const handleCopyNumber = (num: string, type: 'moov' | 'yas') => {
    navigator.clipboard?.writeText(num);
    if (type === 'moov') {
      setCopiedMoov(true);
      setTimeout(() => setCopiedMoov(false), 2000);
    } else {
      setCopiedYas(true);
      setTimeout(() => setCopiedYas(false), 2000);
    }
  };

  const pendingPayments = payments.filter((p) => p.status === 'submitted');
  const processedPayments = payments.filter((p) => p.status !== 'submitted');

  const totalStoreRevenue = stores.reduce((sum, s) => sum + s.metrics.totalRevenueXOF, 0);
  const totalSubRevenue = payments
    .filter((p) => p.status === 'approved')
    .reduce((sum, p) => sum + p.amountXOF, 0);

  const handleApprove = (paymentId: string) => {
    approvePayment(paymentId);
  };

  const handleRejectSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectModalPaymentId) return;
    rejectPayment(rejectModalPaymentId, rejectionReason || 'Référence de transfert non trouvée sur le relevé Flooz/Mixx.');
    setRejectModalPaymentId(null);
    setRejectionReason('');
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Top Banner */}
      <div className="bg-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="relative shrink-0">
                <img
                  src={MINISTORE_LOGO_URL}
                  alt="MINISTORE Togo"
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-contain bg-white p-1.5 shadow-lg border border-amber-400/40"
                />
                <span className="absolute -bottom-1 -right-1 bg-amber-500 text-slate-950 p-1 rounded-full shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5" />
                </span>
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Super-Admin Console</h1>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded border border-amber-400/30">
                    MINISTORE HQ Togo
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-1">
                  Vérification manuelle des paiements Flooz/Mixx, gestion des pilotes 30 jours et modération des boutiques.
                </p>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="flex items-center gap-4 text-xs font-mono">
              <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700">
                <p className="text-[10px] text-slate-400 uppercase">En attente Flooz/Mixx</p>
                <p className="text-lg font-bold text-amber-400">{pendingPayments.length}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-800 border border-slate-700">
                <p className="text-[10px] text-slate-400 uppercase">Boutiques Togo</p>
                <p className="text-lg font-bold text-blue-400">{stores.length}</p>
              </div>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 mt-6 border-t border-slate-800 pt-3 overflow-x-auto">
            <button
              onClick={() => setActiveTab('payments')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors ${
                activeTab === 'payments' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Zap className="w-4 h-4" />
              <span>Vérification Flooz & Mixx ({pendingPayments.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('stores')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors ${
                activeTab === 'stores' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Store className="w-4 h-4" />
              <span>Annuaire des Boutiques ({stores.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('metrics')}
              className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors ${
                activeTab === 'metrics' ? 'bg-amber-500 text-slate-950 font-bold' : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Statistiques Globales</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8">
        {/* TAB 1: PAYMENTS VERIFICATION */}
        {activeTab === 'payments' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Paiements en attente de vérification manuelle ({pendingPayments.length})
              </h3>
              <p className="text-xs text-slate-500">
                Vérifiez la concordance de l'ID de transaction avec votre relevé Flooz (*155#) ou Yas Mixx (*145#), puis validez en un clic.
              </p>
            </div>

            {/* Official Reception Accounts Reference */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 text-white shadow-sm">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-800">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded border border-emerald-500/30">
                    Comptes officiels de réception
                  </span>
                  <h4 className="text-sm font-bold text-white mt-1">Numéros de réception MINISTORE TOGO</h4>
                  <p className="text-xs text-slate-400">
                    Titulaire enregistré : <span className="font-semibold text-slate-200">{MINISTORE_PAYMENT_CONFIG.recipientName}</span>
                  </p>
                </div>
                <div className="text-xs text-slate-400">
                  <span className="text-amber-400 font-semibold">Conseil vérification :</span> Consultez vos SMS d'encaissement ou vos menus USSD pour valider les transferts reçus.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                {/* Moov Flooz Card */}
                <div className="bg-slate-800/80 border border-blue-500/30 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300">
                        {MINISTORE_PAYMENT_CONFIG.moovFlooz.operatorName}
                      </span>
                      <span className="text-xs text-slate-400">USSD: {MINISTORE_PAYMENT_CONFIG.moovFlooz.ussdCode}</span>
                    </div>
                    <p className="text-base font-mono font-bold text-white mt-1">
                      {MINISTORE_PAYMENT_CONFIG.moovFlooz.phoneFormatted}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyNumber(MINISTORE_PAYMENT_CONFIG.moovFlooz.phoneRaw, 'moov')}
                    className="p-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Copier le numéro Flooz"
                  >
                    {copiedMoov ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedMoov ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>

                {/* Yas Mixx Card */}
                <div className="bg-slate-800/80 border border-amber-500/30 rounded-xl p-3 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        {MINISTORE_PAYMENT_CONFIG.yasMixx.operatorName}
                      </span>
                      <span className="text-xs text-slate-400">USSD: {MINISTORE_PAYMENT_CONFIG.yasMixx.ussdCode}</span>
                    </div>
                    <p className="text-base font-mono font-bold text-white mt-1">
                      {MINISTORE_PAYMENT_CONFIG.yasMixx.phoneFormatted}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyNumber(MINISTORE_PAYMENT_CONFIG.yasMixx.phoneRaw, 'yas')}
                    className="p-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    title="Copier le numéro Mixx"
                  >
                    {copiedYas ? <Check className="w-3.5 h-3.5 text-emerald-950" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedYas ? 'Copié !' : 'Copier'}</span>
                  </button>
                </div>
              </div>
            </div>

            {pendingPayments.length === 0 ? (
              <div className="p-12 bg-white rounded-2xl border border-slate-200 text-center">
                <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-slate-900">Tous les paiements ont été traités !</p>
                <p className="text-xs text-slate-500">
                  Aucune demande de validation d'abonnement en attente pour le moment.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {pendingPayments.map((p) => (
                  <div
                    key={p.id}
                    className="p-5 bg-white rounded-2xl border border-amber-200 shadow-sm space-y-4 relative"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                          p.provider === 'moov_flooz' ? 'bg-blue-100 text-blue-800' : 'bg-amber-100 text-amber-800'
                        }`}>
                          {p.provider === 'moov_flooz' ? 'Moov Flooz' : 'Yas Mixx'}
                        </span>
                        <h4 className="text-base font-bold text-slate-900 mt-1">{p.storeName}</h4>
                        <p className="text-xs text-slate-500">{p.merchantEmail}</p>
                      </div>

                      <div className="text-right">
                        <span className="text-lg font-mono font-bold text-slate-900 tabular-nums">
                          {formatXOF(p.amountXOF)}
                        </span>
                        <p className="text-[11px] text-slate-500">
                          Plan {p.plan.toUpperCase()} ({p.period === 'yearly' ? 'Annuel' : 'Mensuel'})
                        </p>
                      </div>
                    </div>

                    {/* Transaction Details */}
                    <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-400">Réf. SMS déclarée :</span>
                        <span className="font-mono font-bold text-slate-900 select-all">{p.transactionReference}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Numéro émetteur :</span>
                        <span className="font-mono font-semibold text-slate-900">{p.senderPhoneNumber}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-400">Date soumission :</span>
                        <span className="text-slate-600">
                          {new Date(p.createdAt).toLocaleDateString('fr-TG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    {/* Proof screenshot trigger */}
                    {p.screenshotProofUrl && (
                      <div>
                        <button
                          type="button"
                          onClick={() => setPreviewProofUrl(p.screenshotProofUrl)}
                          className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Voir la capture d'écran du reçu</span>
                        </button>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="pt-2 flex items-center gap-2 border-t border-slate-100">
                      <button
                        onClick={() => handleApprove(p.id)}
                        className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg shadow-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Check className="w-4 h-4" />
                        <span>Valider le paiement</span>
                      </button>

                      <button
                        onClick={() => setRejectModalPaymentId(p.id)}
                        className="py-2 px-3 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                      >
                        Rejeter
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Processed Payments Log */}
            {processedPayments.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Historique des validations administratives
                </h4>
                <div className="divide-y divide-slate-100">
                  {processedPayments.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-900">{p.storeName}</span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            p.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                          }`}>
                            {p.status === 'approved' ? 'Validé' : 'Rejeté'}
                          </span>
                        </div>
                        <p className="text-slate-400 text-[11px] mt-0.5 font-mono">
                          Réf: {p.transactionReference} · {p.provider === 'moov_flooz' ? 'Flooz' : 'Mixx'}
                        </p>
                      </div>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {formatXOF(p.amountXOF)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: STORES DIRECTORY & PILOTS */}
        {activeTab === 'stores' && (
          <div className="space-y-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">Boutiques créées au Togo ({stores.length})</h3>
              <p className="text-xs text-slate-500">
                Activez le <strong>Pilote Gratuit 30 jours</strong> pour les commerçants partenaires ou inspectez leurs vitrines.
              </p>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xs">
              <div className="divide-y divide-slate-100">
                {stores.map((s) => {
                  const isTrial = s.subscription.status === 'trial';
                  return (
                    <div key={s.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-slate-900">{s.name}</h4>
                          <span className="text-[10px] font-semibold bg-slate-100 text-slate-700 px-2 py-0.5 rounded">
                            {s.city} ({s.neighborhood})
                          </span>
                          <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                            {s.subscription.plan}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          Propriétaire : {s.ownerEmail || 'Délali'} · WhatsApp : {s.whatsappNumber} · Ventes cumulées : {formatXOF(s.metrics.totalRevenueXOF)}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {/* Toggle 30 Days Trial Pilot */}
                        <button
                          onClick={() => togglePilot(s.id, !isTrial)}
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors ${
                            isTrial
                              ? 'bg-amber-100 text-amber-900 border border-amber-300'
                              : 'bg-slate-100 hover:bg-amber-50 text-slate-700 hover:text-amber-800'
                          }`}
                          title="Activer/Désactiver le pilote gratuit 30 jours"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                          <span>{isTrial ? 'Pilote 30j Actif' : 'Offrir Pilote 30j'}</span>
                        </button>

                        <button
                          onClick={() => navigateTo({ type: 'store_public', slug: s.slug })}
                          className="p-2 text-slate-600 hover:text-blue-600 hover:bg-slate-100 rounded-lg"
                          title="Voir la vitrine"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: PLATFORM METRICS */}
        {activeTab === 'metrics' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <div className="p-6 bg-white rounded-2xl border border-slate-200">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Volume Commercial Commerçants</span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-2 tabular-nums">
                  {formatXOF(totalStoreRevenue)}
                </p>
                <p className="text-xs text-emerald-600 mt-1">100% conservé par les vendeurs (0% de commission)</p>
              </div>

              <div className="p-6 bg-white rounded-2xl border border-slate-200">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Revenu Abonnements Flooz/Mixx</span>
                <p className="text-2xl font-extrabold font-mono text-blue-600 mt-2 tabular-nums">
                  {formatXOF(totalSubRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">Paiements validés par l'administration</p>
              </div>

              <div className="p-6 bg-white rounded-2xl border border-slate-200">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Total Commandes Traitées</span>
                <p className="text-2xl font-extrabold font-mono text-slate-900 mt-2 tabular-nums">
                  {orders.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">Plateforme et WhatsApp confondus</p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: REJECT PAYMENT */}
      {rejectModalPaymentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setRejectModalPaymentId(null)} className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 z-10 border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-2">Rejeter la preuve de paiement</h3>
            <form onSubmit={handleRejectSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Motif du rejet (visible par le commerçant) *
                </label>
                <textarea
                  required
                  rows={3}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Ex: Référence SMS introuvable sur le relevé Flooz..."
                  className="w-full p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-rose-600"
                />
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectModalPaymentId(null)}
                  className="px-4 py-2 border border-slate-200 text-slate-700 rounded-lg"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded-lg shadow-xs"
                >
                  Confirmer le rejet
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: PROOF SCREENSHOT PREVIEW */}
      {previewProofUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div onClick={() => setPreviewProofUrl(null)} className="fixed inset-0 bg-slate-900/70 backdrop-blur-xs" />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full p-5 z-10 border border-slate-200">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-sm font-bold text-slate-900">Capture du SMS de transfert</h4>
              <button onClick={() => setPreviewProofUrl(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewProofUrl}
              alt="Reçu de transfert"
              className="w-full h-auto rounded-lg max-h-[70vh] object-contain border border-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
