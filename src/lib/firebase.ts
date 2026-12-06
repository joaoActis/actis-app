import { initializeApp } from 'firebase/app'
import { connectAuthEmulator, getAuth } from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore } from 'firebase/firestore'
import { connectStorageEmulator, getStorage } from 'firebase/storage'
import { aoMudarIdioma } from '../i18n/idioma'

export const EM_SIMULACAO = import.meta.env.VITE_USAR_EMULADORES === 'true'

const config = EM_SIMULACAO
  ? {
      apiKey: 'demo-chave',
      authDomain: 'demo-fisio.firebaseapp.com',
      projectId: 'demo-fisio',
      storageBucket: 'demo-fisio.appspot.com',
      appId: 'demo-app',
    }
  : {
      apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
      authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
      storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
      appId: import.meta.env.VITE_FIREBASE_APP_ID,
    }

export const app = initializeApp(config)
export const auth = getAuth(app)
aoMudarIdioma((locale) => (auth.languageCode = locale))
// Campos opcionais vazios (undefined) são simplesmente omitidos ao gravar.
export const db = initializeFirestore(app, { ignoreUndefinedProperties: true })
export const storage = getStorage(app)

if (EM_SIMULACAO) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  connectStorageEmulator(storage, '127.0.0.1', 9199)
}
