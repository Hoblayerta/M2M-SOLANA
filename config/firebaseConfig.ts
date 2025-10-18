import { initializeApp } from 'firebase/app';
import { getAuth } from "firebase/auth";
import { getFirestore } from 'firebase/firestore';

// Firebase configuration object using environment variables
const firebaseConfig = {
  apiKey: "AIzaSyDrY3Hy-m4_3e8J1uUBPuh4fB5KU4nG2Rs",
  authDomain: "mesageapp-14a6a.firebaseapp.com",
  projectId: "mesageapp-14a6a",
  storageBucket: "mesageapp-14a6a.firebasestorage.app",
  messagingSenderId: "846417924555",
  appId: "1:846417924555:web:23a653a7eb27517c92264e",
  measurementId: "G-DJJCJCV4FB"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firestore database
export const db = getFirestore(app);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Export app instance for potential future use
export default app;