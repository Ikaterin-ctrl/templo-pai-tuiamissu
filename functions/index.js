// Funções do Firebase do Templo Pai Tuiamissu.
// 1) Quando nasce um documento em "notificacoes", manda a notificação para o(s) celular(es) da pessoa.
// 2) Quando alguém cria conta e fica esperando liberação, avisa pai, mãe pequena e Giuliana.
const { onDocumentCreated } = require("firebase-functions/v2/firestore");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();
const REGIAO = "southamerica-east1";
const GESTAO = ["pai", "mainha", "giuliana"];

exports.enviarPush = onDocumentCreated({ document: "notificacoes/{id}", region: REGIAO }, async (event) => {
  const n = event.data && event.data.data();
  if (!n || !n.uid) return;
  const ref = getFirestore().doc(`membros/${n.uid}`);
  const tokens = ((await ref.get()).data() || {}).fcmTokens || [];
  if (!tokens.length) return;
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    data: { titulo: "Templo Pai Tuiamissu", texto: String(n.texto || "").slice(0, 200), url: "dashboard.html" },
    webpush: { headers: { Urgency: "high" } },
  });
  const ruins = [];
  res.responses.forEach((r, i) => {
    const c = r.error && r.error.code;
    if (!r.success && (c === "messaging/registration-token-not-registered" || c === "messaging/invalid-registration-token")) ruins.push(tokens[i]);
  });
  if (ruins.length) await ref.update({ fcmTokens: FieldValue.arrayRemove(...ruins) });
});

exports.avisarPedidoDeAcesso = onDocumentCreated({ document: "membros/{uid}", region: REGIAO }, async (event) => {
  const m = event.data && event.data.data();
  if (!m || m.aprovado !== false) return;
  const db = getFirestore();
  const gestores = await db.collection("membros").where("role", "in", GESTAO).get();
  await Promise.all(gestores.docs.map((g) => db.collection("notificacoes").add({
    uid: g.id, texto: `${m.nome || "Alguém"} pediu acesso ao app. Abra a Gestão para liberar.`, lida: false, criadoEm: FieldValue.serverTimestamp(),
  })));
});
