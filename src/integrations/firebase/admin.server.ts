// SECURITY: Server-only. Never import this from route files, components, or
// *.functions.ts files that ship to the client bundle -- only from other
// *.server.ts modules or dynamically inside server function handlers.
import { type App, cert, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

function createAdminApp(): App {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

  if (!projectId || !clientEmail || !privateKey) {
    const missing = [
      ...(!projectId ? ["FIREBASE_PROJECT_ID"] : []),
      ...(!clientEmail ? ["FIREBASE_CLIENT_EMAIL"] : []),
      ...(!privateKey ? ["FIREBASE_PRIVATE_KEY"] : []),
    ];
    throw new Error(`Missing Firebase Admin env variable(s): ${missing.join(", ")}`);
  }

  const existing = getApps();
  if (existing.length) return existing[0]!;

  return initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
}

let _app: App | undefined;
function app(): App {
  if (!_app) _app = createAdminApp();
  return _app;
}

// Lazily initialized so importing this module doesn't throw before env vars are loaded.
export const adminAuth = new Proxy({} as ReturnType<typeof getAuth>, {
  get(_, prop, receiver) {
    return Reflect.get(getAuth(app()), prop, receiver);
  },
});

export const adminDb = new Proxy({} as ReturnType<typeof getFirestore>, {
  get(_, prop, receiver) {
    return Reflect.get(getFirestore(app()), prop, receiver);
  },
});
