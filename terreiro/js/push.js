// Notificação no celular (Web Push via Firebase Cloud Messaging)
import { app, db, VAPID_KEY } from "./firebase-config.js";
import { doc, updateDoc, arrayUnion } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const instalado = () => window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

export const pushLigado = () => localStorage.getItem("terreiro_push") === "1" && "Notification" in window && Notification.permission === "granted";

// Devolve { ok:true } ou { ok:false, motivo:"ios_instalar" | "suporte" | "config" | "negado" | "erro" }
export async function ativarPush(uid) {
  if (ios() && !instalado()) return { ok: false, motivo: "ios_instalar" };
  if (!("Notification" in window) || !("serviceWorker" in navigator) || !("PushManager" in window)) return { ok: false, motivo: "suporte" };
  if (!VAPID_KEY) return { ok: false, motivo: "config" };
  try {
    const perm = await Notification.requestPermission();
    if (perm !== "granted") return { ok: false, motivo: "negado" };
    const { getMessaging, getToken } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js");
    const reg = await navigator.serviceWorker.ready;
    const token = await getToken(getMessaging(app), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
    if (!token) return { ok: false, motivo: "erro" };
    await updateDoc(doc(db, "membros", uid), { fcmTokens: arrayUnion(token) });
    localStorage.setItem("terreiro_push", "1");
    return { ok: true };
  } catch (e) { console.warn("Push:", e); return { ok: false, motivo: "erro" }; }
}

export const MOTIVOS_PUSH = {
  ios_instalar: "No iPhone, primeiro instale o app na tela inicial (Compartilhar > Adicionar à Tela de Início), abra por ele e ative de novo.",
  suporte: "Este aparelho ou navegador não aceita notificações.",
  config: "As notificações no celular ainda não foram configuradas pela direção do app.",
  negado: "A permissão foi negada. Para ativar, libere as notificações para este site nas configurações do navegador.",
  erro: "Não consegui ativar agora. Tente de novo mais tarde."
};
