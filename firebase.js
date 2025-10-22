// firebase.js

// ✅ Importar desde el CDN
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ✅ Tu configuración
const firebaseConfig = {
  apiKey: "AIzaSyBfAZqiFLgGIxsORckzkUAzTzz3CgJwCvc",
  authDomain: "ordle-cioffi.firebaseapp.com",
  projectId: "ordle-cioffi",
  storageBucket: "ordle-cioffi.appspot.com",
  messagingSenderId: "446027468107",
  appId: "1:446027468107:web:5fe50fbbfadb677699acce",
  measurementId: "G-GJ891NL4FB"
};

// ✅ Inicializar Firebase
const app = initializeApp(firebaseConfig);

// ✅ Exportar los servicios para usar en otros archivos
export const auth = getAuth(app);
export const db = getFirestore(app);