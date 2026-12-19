import React from 'react';
import { ArrowLeft, CheckCircle2, Lock, Mail, MapPin, Phone, ShieldCheck, UserCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MINISTORE_LOGO_URL } from '../lib/togoData';

export const PrivacyPolicyView: React.FC = () => {
  const { navigateTo } = useStore();

  return (
    <div className="min-h-screen bg-[#FCFBF7] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Navigation back */}
        <div className="mb-6">
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home' })}
            className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F5132] hover:text-[#0A3822] bg-white px-3 py-2 rounded-xl border border-stone-200 shadow-xs transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Retour à l'accueil</span>
          </button>
        </div>

        {/* Header Card */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-stone-200 shadow-sm mb-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-6 border-b border-stone-100">
            <img
              src={MINISTORE_LOGO_URL}
              alt="Logo MINISTORE Togo"
              className="w-16 h-16 rounded-2xl object-contain bg-[#FDF4DE] p-2 border border-stone-200 shadow-xs shrink-0"
            />
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-[#0F5132] text-[11px] font-bold uppercase tracking-wider mb-2">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Document Officiel de Conformité</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Politique de Confidentialité
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                MINISTORE Togo · Plateforme e-commerce pour le Togo · Dernière mise à jour : Novembre 2026
              </p>
            </div>
          </div>

          {/* Quick Summary Banner */}
          <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Engagement de transparence et de respect de la vie privée</span>
            </div>
            <p className="leading-relaxed">
              MINISTORE Togo s'engage à protéger les données personnelles des commerçants et des acheteurs togolais.
              Nous ne vendons aucune donnée personnelle et nous ne stockons aucun mot de passe bancaire ni code secret Mobile Money.
            </p>
          </div>
        </div>

        {/* Content Sections */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-sm space-y-8 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {/* Section 1 */}
          <section className="space-y-3">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">1</span>
              <span>Responsable du Traitement</span>
            </h2>
            <p>
              La plateforme <strong>MINISTORE Togo</strong> est éditée et administrée par Délali Agbadzi,
              joignable pour toute question relative aux données personnelles :
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-mono text-[11px] text-slate-800">agbadzikossidelali@gmail.com</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="font-mono text-[11px] text-slate-800">+228 97 96 51 38</span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-blue-600 shrink-0" />
                <span className="text-slate-800">Lomé, Togo</span>
              </div>
            </div>
          </section>

          {/* Section 2 */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">2</span>
              <span>Données Réellement Collectées et Finalités</span>
            </h2>
            <p>
              Nous collectons uniquement les informations strictement nécessaires au bon fonctionnement
              de votre boutique et à la bonne livraison de vos commandes au Togo :
            </p>
            <div className="space-y-3 mt-2">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <h3 className="font-bold text-slate-900 mb-1">Pour les Commerçants :</h3>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Nom complet ou raison sociale de la boutique.</li>
                  <li>Adresse e-mail de connexion.</li>
                  <li>Numéro de téléphone togolais (WhatsApp et appels directs +228) pour recevoir les commandes clients.</li>
                  <li>Localisation géographique (ville : Lomé, Kara, etc. et quartier).</li>
                  <li>Catalogue de produits (titres, descriptions, prix en FCFA, stocks, variantes et photos téléversées).</li>
                  <li>Références de transaction SMS pour la validation des abonnements mensuels ou annuels (Flooz / Mixx).</li>
                </ul>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <h3 className="font-bold text-slate-900 mb-1">Pour les Acheteurs et Clients :</h3>
                <ul className="list-disc list-inside space-y-1 text-slate-600">
                  <li>Nom complet du destinataire.</li>
                  <li>Numéro de téléphone togolais pour coordonner la remise en main propre ou la livraison.</li>
                  <li>Ville, quartier et adresse ou repère de livraison au Togo.</li>
                  <li>Historique et code de commande unique (ex : MN-9842) pour le suivi en ligne.</li>
                </ul>
              </div>
            </div>
          </section>

          {/* Section 3 */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">3</span>
              <span>Authentification Tiers (Google & Facebook / Meta)</span>
            </h2>
            <p>
              Lorsque vous choisissez de vous connecter via <strong>Google Sign-In</strong> ou <strong>Facebook Login</strong> :
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-600">
              <li>Nous recevons uniquement votre identifiant public (UID), votre adresse e-mail publique et votre nom d'affichage.</li>
              <li>Nous ne recevons <strong>aucun mot de passe</strong> de vos comptes Google ou Meta.</li>
              <li>Ces données servent uniquement à vous identifier sur MINISTORE Togo et à rattacher vos boutiques ou commandes à votre compte.</li>
            </ul>
          </section>

          {/* Section 4 */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">4</span>
              <span>Données Financières et Paiements Mobile Money (Flooz & Mixx)</span>
            </h2>
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-amber-900 space-y-2">
              <div className="font-bold flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-700" />
                <span>Sécurité Financière Absolue</span>
              </div>
              <p className="leading-relaxed">
                MINISTORE Togo <strong>ne collecte, ne manipule et ne conserve aucun numéro de carte bancaire, aucun mot de passe secret, ni aucun code PIN Mobile Money</strong>.
              </p>
              <p className="leading-relaxed text-amber-800">
                Les paiements des commandes clients s'effectuent directement de gré à gré entre l'acheteur et le commerçant (à la livraison ou via transferts Flooz/Mixx directs).
                Pour les abonnements marchands, seul le numéro de référence SMS généré par votre opérateur (Moov ou Togocom) est vérifié pour activer votre vitrine.
              </p>
            </div>
          </section>

          {/* Section 5 */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">5</span>
              <span>Sécurité et Hébergement Cloud</span>
            </h2>
            <p>
              Les bases de données sont hébergées sur l'infrastructure Google Firebase (Cloud Firestore) et les médias sur un espace de stockage cloud sécurisé (Cloudinary, avec séparation stricte entre images publiques et justificatifs privés authentifiés),
              avec chiffrement des données en transit (HTTPS / TLS).
            </p>
            <p>
              L'isolation inter-boutiques est assurée par des règles de sécurité de niveau entreprise : aucun commerçant
              ne peut modifier, consulter ou altérer les produits, métriques ou données clients d'une autre boutique.
            </p>
          </section>

          {/* Section 6 */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-[#0F5132] text-white text-xs flex items-center justify-center font-bold">6</span>
              <span>Vos Droits et Suppression des Données</span>
            </h2>
            <p>
              Conformément à la réglementation sur la protection des données personnelles, vous disposez d'un droit
              d'accès, de rectification et de suppression totale de vos informations.
            </p>
            <p>
              Pour consulter la procédure détaillée de suppression de vos données personnelles ou de votre compte,
              veuillez visiter notre page dédiée :
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => navigateTo({ type: 'data_deletion' })}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-emerald-400" />
                <span>Instructions de suppression des données</span>
              </button>
            </div>
          </section>
        </div>

        {/* Bottom Back Button */}
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => navigateTo({ type: 'home' })}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            ← Revenir à la page d'accueil de MINISTORE Togo
          </button>
        </div>
      </div>
    </div>
  );
};
