// ═══════════════════════════════════════════════════════
// firebase-config.js
// Conexión con tu proyecto Firebase (agromarket-uleam-5b6b9)
// ═══════════════════════════════════════════════════════

const firebaseConfig = {
  apiKey:            "AIzaSyBn9lQ9e95jPfGH5aiFru3a2mAXeVilmPc",
  authDomain:        "agromarket-uleam-5b6b9.firebaseapp.com",
  projectId:         "agromarket-uleam-5b6b9",
  storageBucket:     "agromarket-uleam-5b6b9.firebasestorage.app",
  messagingSenderId: "769436903274",
  appId:             "1:769436903274:web:a2b8cdfe48cbcb7b8d6713"
};

firebase.initializeApp(firebaseConfig);

const auth = firebase.auth();
const db   = firebase.firestore();

const DOMINIO = "@uleam.edu.ec";
