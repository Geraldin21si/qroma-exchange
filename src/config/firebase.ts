import {
  initializeApp,
} from 'firebase/app'
import {
  getAuth,
  signInAnonymously,
} from 'firebase/auth'
import {
  initializeFirestore,
} from 'firebase/firestore'
import {
  getStorage,
} from 'firebase/storage'

const firebaseConfig = {
  apiKey:
    import.meta.env
      .VITE_FIREBASE_API_KEY,

  authDomain:
    import.meta.env
      .VITE_FIREBASE_AUTH_DOMAIN,

  projectId:
    import.meta.env
      .VITE_FIREBASE_PROJECT_ID,

  storageBucket:
    import.meta.env
      .VITE_FIREBASE_STORAGE_BUCKET,

  messagingSenderId:
    import.meta.env
      .VITE_FIREBASE_MESSAGING_SENDER_ID,

  appId:
    import.meta.env
      .VITE_FIREBASE_APP_ID,
}

const requiredValues = [
  firebaseConfig.apiKey,
  firebaseConfig.authDomain,
  firebaseConfig.projectId,
  firebaseConfig.storageBucket,
  firebaseConfig.messagingSenderId,
  firebaseConfig.appId,
]

if (
  requiredValues.some(
    (value) => !value,
  )
) {
  throw new Error(
    'Faltan variables de Firebase en .env.local',
  )
}

const app = initializeApp(
  firebaseConfig,
)

export const auth =
  getAuth(app)

export const db =
  initializeFirestore(
    app,
    {
      ignoreUndefinedProperties: true,
    },
  )

export const storage =
  getStorage(app)

export async function ensureFirebaseSession() {
  if (auth.currentUser) {
    return auth.currentUser
  }

  const credential =
    await signInAnonymously(auth)

  return credential.user
}

export default app
