import {
  Check,
  Cloud,
  CloudOff,
  Copy,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { CloudSyncStatus } from '../hooks/useFinanceStore';
import {
  buildMagicSyncLink,
  parseFirebaseConfigInput,
  type FirebaseWebConfig,
} from '../services/firebaseSync';
import { Modal } from './Modal';

interface CloudSyncModalProps {
  open: boolean;
  onClose: () => void;
  cloud: CloudSyncStatus;
  onConnectConfig: (config: FirebaseWebConfig) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onDisconnect: () => void;
  onForcePush: () => void;
}

const FIRESTORE_RULE_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}`;

export function CloudSyncModal({
  open,
  onClose,
  cloud,
  onConnectConfig,
  onSignIn,
  onSignOut,
  onDisconnect,
  onForcePush,
}: CloudSyncModalProps) {
  const [rawConfig, setRawConfig] = useState('');
  const [parseError, setParseError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedRules, setCopiedRules] = useState(false);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFirebaseConfigInput(rawConfig);
    if (!parsed) {
      setParseError(
        'Configuration non reconnue. Collez le bloc firebaseConfig (contenant apiKey, authDomain, projectId, appId).'
      );
      return;
    }
    setParseError('');
    setRawConfig('');
    onConnectConfig(parsed);
  };

  const handleCopyMagicLink = async () => {
    if (!cloud.config) return;
    const link = buildMagicSyncLink(cloud.config);
    await navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleCopyRules = async () => {
    await navigator.clipboard.writeText(FIRESTORE_RULE_SNIPPET);
    setCopiedRules(true);
    setTimeout(() => setCopiedRules(false), 2000);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Synchro PC ↔ Téléphone (Temps réel)"
      subtitle="Synchronisez gratuitement vos finances entre votre ordinateur et votre smartphone via votre propre espace privé Firebase."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4">
        {/* Status Banner */}
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border p-4"
          style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                cloud.status === 'synced'
                  ? 'bg-emerald-500/15 text-emerald-400'
                  : cloud.status === 'error'
                  ? 'bg-rose-500/15 text-rose-400'
                  : 'bg-indigo-500/15 text-indigo-400'
              }`}
            >
              {cloud.configured ? <Cloud className="h-5 w-5" /> : <CloudOff className="h-5 w-5" />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-bold">
                {cloud.status === 'synced'
                  ? 'Synchronisation temps réel active'
                  : cloud.status === 'syncing'
                  ? 'Synchronisation en cours...'
                  : cloud.configured && !cloud.user
                  ? 'Firebase configuré — Connectez-vous'
                  : cloud.status === 'error'
                  ? 'Erreur de synchronisation'
                  : 'Mode local uniquement'}
              </div>
              <div className="truncate text-xs" style={{ color: 'var(--text-secondary)' }}>
                {cloud.user
                  ? `Connecté en tant que ${cloud.user.email || cloud.user.displayName}`
                  : 'Vos données restent sur cet appareil tant que le Cloud n’est pas connecté.'}
              </div>
            </div>
          </div>
        </div>

        {cloud.errorMessage && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            {cloud.errorMessage}
          </div>
        )}

        {/* If Firebase is configured */}
        {cloud.configured ? (
          <div className="space-y-3">
            {!cloud.user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-sm transition-all hover:bg-indigo-500"
              >
                <LogIn className="h-4 w-4" />
                Se connecter avec Google
              </button>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={onForcePush}
                  className="surface-card surface-card-interactive flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
                  Forcer la synchro maintenant
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="surface-card surface-card-interactive flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold"
                >
                  <LogOut className="h-3.5 w-3.5 text-amber-400" />
                  Se déconnecter
                </button>
              </div>
            )}

            {/* Magic link for Phone */}
            <div
              className="rounded-2xl border p-4 space-y-2.5"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex items-center gap-2 text-xs font-bold">
                <Smartphone className="h-4 w-4 text-emerald-400" />
                Connecter votre téléphone en 1 clic
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Copiez ce lien magique et envoyez-le sur votre téléphone : il pré-configure Firebase automatiquement, il ne restera qu&apos;à cliquer sur « Se connecter avec Google ».
              </p>
              <button
                type="button"
                onClick={handleCopyMagicLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Lien magique copié !' : 'Copier le lien pour mon téléphone'}
              </button>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Supprimer la configuration Firebase de cet appareil ?')) {
                    onDisconnect();
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Réinitialiser la configuration Cloud
              </button>
            </div>
          </div>
        ) : (
          /* Setup Guide + Config Input */
          <div className="space-y-4">
            <div
              className="rounded-2xl border p-4 space-y-2 text-xs"
              style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-elevated)' }}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Configuration gratuite (2 minutes, 100 % privé)
              </div>
              <ol className="list-decimal space-y-1.5 pl-4" style={{ color: 'var(--text-secondary)' }}>
                <li>
                  Créez un projet gratuit sur{' '}
                  <a
                    href="https://console.firebase.google.com/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-indigo-400 underline"
                  >
                    console.firebase.google.com
                  </a>
                  .
                </li>
                <li>
                  Activez <strong>Authentication → Google</strong> (et ajoutez{' '}
                  <code className="rounded bg-slate-500/20 px-1">kevinrevo.github.io</code> dans
                  les domaines autorisés).
                </li>
                <li>
                  Créez une base <strong>Firestore Database</strong> et collez cette règle de
                  sécurité privée (seul votre compte y a accès) :
                </li>
              </ol>

              <div className="relative mt-2">
                <pre
                  className="overflow-x-auto rounded-xl p-3 text-[11px] leading-relaxed"
                  style={{ backgroundColor: 'var(--bg-input)', color: 'var(--text-secondary)' }}
                >
                  {FIRESTORE_RULE_SNIPPET}
                </pre>
                <button
                  type="button"
                  onClick={handleCopyRules}
                  className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-lg bg-slate-700/80 px-2 py-1 text-[10px] font-semibold text-white hover:bg-slate-600"
                >
                  {copiedRules ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedRules ? 'Copié' : 'Copier'}
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                  4. Collez votre <code className="font-semibold">firebaseConfig</code> (Paramètres du projet → Votre appli Web) :
                </label>
                <textarea
                  rows={5}
                  placeholder={`{\n  "apiKey": "AIza...",\n  "authDomain": "mon-finflow.firebaseapp.com",\n  "projectId": "mon-finflow",\n  "appId": "1:123456:web:abcdef"\n}`}
                  value={rawConfig}
                  onChange={(e) => {
                    setRawConfig(e.target.value);
                    if (parseError) setParseError('');
                  }}
                  className="input-field w-full rounded-xl p-3 font-mono text-xs"
                />
              </div>

              {parseError && <p className="text-xs font-medium text-rose-400">{parseError}</p>}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl px-4 py-2.5 text-sm font-medium hover:bg-slate-500/15"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Fermer
                </button>
                <button
                  type="submit"
                  disabled={!rawConfig.trim()}
                  className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-500 disabled:opacity-45"
                >
                  Activer la synchro Cloud
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
}
