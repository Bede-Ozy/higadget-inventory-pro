import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: "AIzaSyCzSed3Qg5Li61gvRZThmfcQoVsADdRSF4",
  authDomain: "inventory-manager-pro-db855.firebaseapp.com",
  projectId: "inventory-manager-pro-db855",
  storageBucket: "inventory-manager-pro-db855.firebasestorage.app",
  messagingSenderId: "853570227210",
  appId: "1:853570227210:web:3f182a4761a8456fd723f3"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
