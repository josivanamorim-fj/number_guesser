import {
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut as fbSignOut
} from 'https://www.gstatic.com/firebasejs/10.8.0/firebase-auth.js';
import { app } from './firebase-config.js';
import { devCredentials } from './config.js';

const auth = getAuth(app);

// Credenciais do dev account vêm do config.js (gitignored). Quando ausentes,
// o login dev simplesmente falha — preferível a hardcode no código público.
const DEV_EMAIL = devCredentials?.email || '';
const DEV_PASSWORD = devCredentials?.password || '';

export const signIn = async (username, isDeveloper = false) => {
  const credential = isDeveloper
    ? await signInWithEmailAndPassword(auth, DEV_EMAIL, DEV_PASSWORD)
    : await signInAnonymously(auth);

  await updateProfile(credential.user, { displayName: username });

  localStorage.setItem('username', username);
  localStorage.setItem('userType', isDeveloper ? 'developer' : 'player');
  localStorage.setItem('userUid', credential.user.uid);

  return credential.user;
};

export const signOut = async () => {
  try {
    await fbSignOut(auth);
  } finally {
    clearLocalState();
  }
};

/**
 * Limpa qualquer estado local relacionado à sessão do usuário, mesmo que o
 * Firebase já não tenha sessão (estado inconsistente após reload, etc).
 */
export const clearLocalState = () => {
  localStorage.removeItem('username');
  localStorage.removeItem('userType');
  localStorage.removeItem('userUid');
  localStorage.removeItem('currentRoom');
};

/**
 * Resolve com o usuário Firebase atual, ou rejeita se não houver sessão.
 * O listener é desinscrito após a primeira emissão.
 */
export const getCurrentUser = () =>
  new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      if (user) resolve(user);
      else reject(new Error('Usuário não autenticado'));
    });
  });

/**
 * Verifica se a sessão local + Firebase estão coerentes. Se há localStorage
 * mas Firebase não confirma o usuário, limpa o localStorage e retorna false.
 */
export const isAuthenticated = async () => {
  const username = localStorage.getItem('username');
  if (!username) return false;
  try {
    await getCurrentUser();
    return true;
  } catch {
    clearLocalState();
    return false;
  }
};
