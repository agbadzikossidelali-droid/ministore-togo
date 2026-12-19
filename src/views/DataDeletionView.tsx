import React from 'react';
import { ArrowLeft, CheckCircle2, Clock, Mail, MessageSquare, ShieldAlert, Trash2, UserX } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { MINISTORE_LOGO_URL } from '../lib/togoData';

export const DataDeletionView: React.FC = () => {
  const { navigateTo } = useStore();

  const handleMailto = () => {
    const subject = encodeURIComponent('Demande de suppression de données - MINISTORE Togo');
    const body = encodeURIComponent(
      `Bonjour l'équipe MINISTORE Togo,\n\nJe souhaite supprimer mon compte et l'ensemble de mes données personnelles associées à mon adresse e-mail.\n\nAdresse e-mail de mon compte : \nNom ou boutique : \n\nMerci de me confirmer la suppression définitive dès que celle-ci sera effective.\n\nCordialement,`
    );
    window.location.href = `mailto:agbadzikossidelali@gmail.com?subject=${subject}&body=${body}`;
  };

  const handleWhatsApp = () => {
    const text = encodeURIComponent(
      `Bonjour MINISTORE Togo, je sollicite la suppression définitive de mon compte et de mes données personnelles associées à mon adresse e-mail : `
    );
    window.location.href = `https://wa.me/22897965138?text=${text}`;
  };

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
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold uppercase tracking-wider mb-2">
                <Trash2 className="w-3.5 h-3.5" />
                <span>Instructions Officielles Meta & Données Personnelles</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                Suppression des Données et du Compte
              </h1>
              <p className="text-xs text-slate-500 mt-1">
                Conformité Meta (Facebook Data Deletion Request) · MINISTORE Togo
              </p>
            </div>
          </div>

          {/* Banner */}
          <div className="mt-6 p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 space-y-2">
            <div className="font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Votre droit absolu à l'effacement de vos données</span>
            </div>
            <p className="leading-relaxed">
              Conformément aux conditions de la plateforme Meta (Facebook Login) et aux règles de protection des données,
              tout utilisateur de MINISTORE Togo peut à tout moment demander l'effacement complet et irréversible de ses données.
            </p>
          </div>
        </div>

        {/* Instructions Body */}
        <div className="bg-white rounded-3xl p-6 sm:p-10 border border-slate-200 shadow-sm space-y-8 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {/* Section 1 : How to request deletion */}
          <section className="space-y-4">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-rose-600 text-white text-xs flex items-center justify-center font-bold">1</span>
              <span>Comment demander la suppression de vos données</span>
            </h2>
            <p>
              Pour initier la suppression définitive de votre compte et de toutes les informations associées,
              vous disposez de deux méthodes directes sans formalité complexe :
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              {/* Option A: Email */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900 mb-2">
                    <Mail className="w-4 h-4 text-blue-600" />
                    <span>Option A : Par E-mail</span>
                  </div>
                  <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                    Envoyez une demande en précisant l'adresse e-mail avec laquelle vous vous connectez (Google, Facebook ou e-mail classique).
                  </p>
                  <p className="font-mono text-xs text-blue-700 bg-blue-50 py-1.5 px-3 rounded-lg border border-blue-100 mb-4 inline-block">
                    agbadzikossidelali@gmail.com
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleMailto}
                  className="w-full py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Envoyer un e-mail pré-rempli</span>
                </button>
              </div>

              {/* Option B: WhatsApp */}
              <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 font-bold text-slate-900 mb-2">
                    <MessageSquare className="w-4 h-4 text-emerald-600" />
                    <span>Option B : Par WhatsApp Direct</span>
                  </div>
                  <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                    Contactez directement l'administrateur technique de MINISTORE Togo sur WhatsApp en indiquant votre identifiant.
                  </p>
                  <p className="font-mono text-xs text-emerald-700 bg-emerald-50 py-1.5 px-3 rounded-lg border border-emerald-100 mb-4 inline-block">
                    +228 97 96 51 38
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleWhatsApp}
                  className="w-full py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Contacter sur WhatsApp (+228)</span>
                </button>
              </div>
            </div>
          </section>

          {/* Section 2 : What data is deleted */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-rose-600 text-white text-xs flex items-center justify-center font-bold">2</span>
              <span>Données supprimées lors du traitement</span>
            </h2>
            <p>
              Lorsque votre demande est validée, l'intégralité des données suivantes est immédiatement et définitivement purgée :
            </p>
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <ul className="list-disc list-inside space-y-1.5 text-slate-600">
                <li>
                  <strong className="text-slate-800">Compte et Identifiants :</strong> Votre compte d'authentification Firebase (Google, Facebook ou e-mail/mot de passe) et votre profil utilisateur stocké dans Firestore.
                </li>
                <li>
                  <strong className="text-slate-800">Boutiques et Catalogues (pour les commerçants) :</strong> L'ensemble de vos boutiques créées, vos catégories, vos fiches produits, descriptions, prix et variantes.
                </li>
                <li>
                  <strong className="text-slate-800">Fichiers multimédias :</strong> Toutes les photos de produits, logos, bannières et justificatifs hébergés dans notre espace de stockage cloud sécurisé (Cloudinary).
                </li>
                <li>
                  <strong className="text-slate-800">Historique des commandes et avis :</strong> Vos informations de livraison, avis clients et justificatifs archivés.
                </li>
              </ul>
            </div>
          </section>

          {/* Section 3 : Timing and Confirmation */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-rose-600 text-white text-xs flex items-center justify-center font-bold">3</span>
              <span>Délai d'Exécution et Confirmation Écrite</span>
            </h2>
            <div className="flex items-start gap-3 p-4 rounded-xl bg-blue-50/70 border border-blue-200 text-blue-900">
              <Clock className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold">Délai maximal de traitement : 48 heures ouvrées</p>
                <p className="text-blue-800 leading-relaxed">
                  L'administrateur traite manuellement la suppression complète de la base Cloud Firestore et du stockage Firebase.
                  Un accusé de confirmation écrite vous sera systématiquement renvoyé par e-mail ou WhatsApp dès que la purge est finalisée.
                </p>
              </div>
            </div>
          </section>

          {/* Section 4 : Deletion via Facebook Settings */}
          <section className="space-y-3 pt-6 border-t border-slate-100">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <span className="w-6 h-6 rounded-lg bg-rose-600 text-white text-xs flex items-center justify-center font-bold">4</span>
              <span>Suppression de l'accès depuis votre compte Facebook (Meta)</span>
            </h2>
            <p>
              Si vous vous êtes connecté à MINISTORE Togo via Facebook, vous pouvez également révoquer l'autorisation directement depuis votre application Facebook :
            </p>
            <ol className="list-decimal list-inside space-y-1 text-slate-600 pl-1">
              <li>Ouvrez l'application <strong>Facebook</strong> ou rendez-vous sur <span className="font-mono text-[11px]">facebook.com</span>.</li>
              <li>Allez dans <strong>Paramètres et confidentialité &gt; Paramètres</strong>.</li>
              <li>Dans la section <em>Autorisations</em>, cliquez sur <strong>Applications et sites web</strong>.</li>
              <li>Recherchez <strong>MINISTORE Togo</strong> et cliquez sur <strong>Supprimer</strong>.</li>
            </ol>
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
