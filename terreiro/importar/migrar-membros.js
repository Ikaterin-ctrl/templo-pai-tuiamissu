// Migra os membros para o formato novo: documento membros/{uid} (o id é o uid do login).
// Também define o papel do pai, da mainha e do curimba.
//
// Uso (na pasta importar/, com a chave de serviço do Firebase NOVA ao lado):
//   node migrar-membros.js --chave ./chave.json --papel joao@email.com=pai --papel mainha@email.com=mainha --papel gabriel@email.com=curimba
// Por padrão só MOSTRA o que faria. Para gravar de verdade, acrescente --aplicar
//
// Rode ANTES de publicar as novas firestore.rules.

const admin = require("firebase-admin");
const args = process.argv.slice(2);
const pega = (nome) => args.flatMap((a, i) => a === nome ? [args[i + 1]] : []);
const chave = pega("--chave")[0];
const aplicar = args.includes("--aplicar");
const papeis = Object.fromEntries(pega("--papel").map(p => p.split("=").map(x => x.trim().toLowerCase())));

if (!chave) { console.error("Falta --chave ./arquivo-da-chave.json"); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(require(require("path").resolve(chave))) });
const db = admin.firestore();
const auth = admin.auth();

(async () => {
  console.log(aplicar ? "== GRAVANDO ==" : "== SIMULAÇÃO (nada será gravado; use --aplicar) ==");
  const snap = await db.collection("membros").get();
  for (const d of snap.docs) {
    const m = d.data();
    if (!m.email) { console.log(`• ${d.id}: sem e-mail, ignorado`); continue; }
    let u;
    try { u = await auth.getUserByEmail(m.email); }
    catch { console.log(`• ${m.email}: não tem conta de login — ignorado`); continue; }
    if (u.uid === d.id) { console.log(`• ${m.email}: já está no formato novo`); continue; }
    console.log(`• ${m.email}: ${d.id} → ${u.uid}`);
    if (aplicar) {
      await db.collection("membros").doc(u.uid).set({ ...m, aprovado: m.aprovado !== false, migradoEm: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });
      await d.ref.delete();
    }
  }
  for (const [email, role] of Object.entries(papeis)) {
    if (!["pai", "mainha", "curimba", "limpeza"].includes(role)) { console.log(`• papel inválido para ${email}: ${role}`); continue; }
    let u;
    try { u = await auth.getUserByEmail(email); }
    catch { console.log(`• ${email}: ainda não tem conta de login (aprove o pedido no painel primeiro)`); continue; }
    console.log(`• ${email} (${u.uid}) → papel ${role}`);
    if (aplicar) await db.collection("membros").doc(u.uid).set({ email, nome: u.displayName || email, role, aprovado: true }, { merge: true });
  }
  console.log("Pronto.");
})().catch(e => { console.error(e); process.exit(1); });
