// Configuração Firebase — Templo Pai Tuiamissu
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// VERSÃO DE VISITA: enquanto for true, o app abre direto, sem login, só leitura, com dados de exemplo.
// Para voltar ao login e aos dados reais, troque para false.
export const MODO_DEMO = false;

export const ADMIN_EMAIL = "catarina.costa.andrade.com@gmail.com";

const firebaseConfig = {
  apiKey: "AIzaSyDVM2sdW3qGgY4Lj7fOTaxtmkBqCUTwFRk",
  authDomain: "templopaituiamissu.firebaseapp.com",
  projectId: "templopaituiamissu",
  storageBucket: "templopaituiamissu.firebasestorage.app",
  messagingSenderId: "1032761780652",
  appId: "1:1032761780652:web:0e9eb6b228bf29a368f209"
};

// Chave pública do Web Push (Firebase Console > Configurações do projeto > Cloud Messaging > Certificados push da Web).
// Enquanto estiver vazia, o botão de notificação no celular explica que ainda não foi configurado.
export const VAPID_KEY = "";

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
auth.languageCode = "pt-BR";   // e-mails de confirmação e de recuperação de senha em português
// Guarda os dados no aparelho: depois do primeiro acesso, tudo abre sem internet
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() })
});
