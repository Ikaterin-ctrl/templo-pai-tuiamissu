import { auth, db, ADMIN_EMAIL, MODO_DEMO } from "./firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { GRUPOS_LIMPEZA, paraIso, deIso, diasAte, textoDias } from "./agenda.js";
import * as FS from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ── Camada de dados ──────────────────────────────────────────
// Em MODO_DEMO nada vai ao Firebase: lê dados de exemplo (js/demo-data.js) e bloqueia gravações.
const DEMO = MODO_DEMO ? (await import("./demo-data.js")).COLECOES : {};
const ORDEM_DEMO = { orixas: "nome", eventos: "data", limpeza: "data" };
const semEscrita = async () => { throw new Error("Versão de demonstração: somente leitura."); };
const serverTimestamp = FS.serverTimestamp;
const collection = MODO_DEMO ? (_db, nome) => ({ __colecao: nome }) : FS.collection;
const query      = MODO_DEMO ? (c) => c : FS.query;
const orderBy    = MODO_DEMO ? () => null : FS.orderBy;
const where      = MODO_DEMO ? () => null : FS.where;
const doc        = MODO_DEMO ? (_db, c, id) => ({ __colecao: c, id }) : FS.doc;
const getDocs    = MODO_DEMO ? async (c) => {
  const lista = [...(DEMO[c.__colecao] || [])];
  const campo = ORDEM_DEMO[c.__colecao];
  if (campo) lista.sort((a, b) => String(a[campo]).localeCompare(String(b[campo])));
  const docs = lista.map((d, i) => ({ id: "demo-" + c.__colecao + "-" + i, data: () => d }));
  return { docs, empty: !docs.length, size: docs.length };
} : FS.getDocs;
const getDoc     = MODO_DEMO ? async () => ({ exists: () => false, data: () => ({}) }) : FS.getDoc;
const addDoc     = MODO_DEMO ? semEscrita : FS.addDoc;
const updateDoc  = MODO_DEMO ? semEscrita : FS.updateDoc;
const deleteDoc  = MODO_DEMO ? semEscrita : FS.deleteDoc;
const setDoc     = MODO_DEMO ? semEscrita : FS.setDoc;

// ── Auth ────────────────────────────────────────────────────
let _currentUser = null;
let _isAdmin     = false;
let _userRole    = null;   // papel efetivo nas permissões ("admin" vale para pai, mainha e quem montou o app)
let _papel       = null;   // papel real da pessoa: pai, mainha, curimba, limpeza...
let _userNome    = "";

// Quem aprova acessos e edita tudo: o pai, a mainha e quem montou o app (ADMIN_EMAIL)
const PAPEIS_APROVADORES = ["pai", "mainha", "giuliana", "admin"];

// ── Pop-up "como instalar no celular" ──
let _eventoInstalar = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); _eventoInstalar = e; const b = document.getElementById("btn-instalar-agora"); if (b) b.hidden = false; });
function jaInstalado() { return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
function mostrarInstalar(forcar) {
  if (jaInstalado()) return;
  if (!forcar && localStorage.getItem("terreiro_instalar_nao") === "1") return;
  if (_eventoInstalar) document.getElementById("btn-instalar-agora").hidden = false;
  // abre aberto só o bloco do aparelho da pessoa; os outros ficam fechados, à mão
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const dentroDeApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|; wv\)|MicroMessenger|Snapchat|TikTok/i.test(ua);
  document.getElementById("instalar-alerta").hidden = !dentroDeApp;
  const alvo = ios ? "inst-ios" : android ? "inst-android" : "inst-pc";
  ["inst-android", "inst-ios", "inst-pc"].forEach(id => { document.getElementById(id).open = id === alvo; });
  openModal("modal-instalar");
}
document.getElementById("btn-instalar-agora")?.addEventListener("click", async () => {
  if (!_eventoInstalar) return;
  _eventoInstalar.prompt(); await _eventoInstalar.userChoice.catch(() => {}); _eventoInstalar = null; closeModal("modal-instalar");
});
document.getElementById("btn-instalar-fechar")?.addEventListener("click", () => {
  if (document.getElementById("instalar-nao-mostrar")?.checked) localStorage.setItem("terreiro_instalar_nao", "1");
  closeModal("modal-instalar");
});
document.getElementById("instalar-nao-mostrar")?.addEventListener("change", (e) => localStorage.setItem("terreiro_instalar_nao", e.target.checked ? "1" : "0"));
function iniciarVisita() {
  _currentUser = { uid: "demo", email: "", displayName: "Visita" };
  _papel = null; _userRole = null; _isAdmin = false; _userNome = "Visita";
  document.getElementById("user-name").textContent = localStorage.getItem("terreiro_meu_nome") || "Visita";
  ["logout-btn", "btn-notif"].forEach(id => { const e = document.getElementById(id); if (e) e.style.display = "none"; });
  const faixa = document.createElement("div");
  faixa.className = "demo-faixa";
  faixa.innerHTML = '<details><summary>Versão de demonstração</summary><p>Os pontos são os reais. A ordem dos grupos de limpeza e os avisos são exemplos. Você pode escrever e curtir na comunidade, mas isso fica só neste aparelho.</p></details>';
  document.getElementById("main-content")?.prepend(faixa);
  aplicarPermissoes();
  init();
  // veio da tela de login (botão Entrar): explica como instalar no celular
  let veio = false; try { veio = sessionStorage.getItem("terreiro_mostrar_instalar") === "1"; sessionStorage.removeItem("terreiro_mostrar_instalar"); } catch (e) {}
  if (veio) setTimeout(() => mostrarInstalar(false), 600);
}
if (MODO_DEMO) setTimeout(iniciarVisita, 0);   // depois que o arquivo inteiro for carregado
else onAuthStateChanged(auth, async (user) => {
  if (!user) { window.location.href = "index.html"; return; }
  _currentUser = user;
  let membro = null;
  try {
    const memDoc = await getDoc(doc(db, "membros", user.uid));
    membro = memDoc.exists() ? memDoc.data() : null;
  } catch (e) { membro = null; }
  // Conta sem cadastro de membro (ex.: criada antes): vira pedido pendente automaticamente
  if (!membro && user.email !== ADMIN_EMAIL) {
    try {
      await setDoc(doc(db, "membros", user.uid), {
        nome: user.displayName || user.email, email: user.email,
        aprovado: false, role: null, criadoEm: serverTimestamp()
      });
    } catch (e) { /* sem internet: tenta de novo no próximo acesso */ }
    membro = { aprovado: false };
  }
  const donaDoApp = user.email === ADMIN_EMAIL && user.emailVerified;
  if (user.email === ADMIN_EMAIL && !user.emailVerified) { mostrarConfirmarEmail(user); return; }
  if (!donaDoApp && membro?.aprovado !== true) { mostrarAguardandoAprovacao(user, membro); return; }
  _papel    = user.email === ADMIN_EMAIL ? (membro?.role || "admin") : (membro?.role || null);
  _userNome = membro?.nome || user.displayName || user.email;
  _isAdmin  = donaDoApp || PAPEIS_APROVADORES.includes(_papel);
  _userRole = _isAdmin ? "admin" : _papel;
  document.getElementById("user-name").textContent = _userNome;
  aplicarPermissoes();
  init();
  loadNotifBadge(user.uid);
  abrirPorHash();
  iniciarDepoisDoLogin(user);
});

// ── Depois do login: primeiro acesso guiado, instalar o app e aviso de pedidos esperando ──
function iniciarDepoisDoLogin(user) {
  if (_isAdmin) { document.getElementById("nav-gestao").hidden = false; document.getElementById("bmais-gestao").hidden = false; document.getElementById("tut-gestao").hidden = false; atualizarGestao(); }
  ["nav-gestao", "bmais-gestao"].forEach(id => document.getElementById(id)?.addEventListener("click", () => { window.location.href = "admin.html"; }));
  const chave = "terreiro_boasvindas_" + user.uid;
  if (localStorage.getItem(chave) !== "1") { setTimeout(() => abrirBoasVindas(chave), 500); return; }
  // quem já passou pelo primeiro acesso: lembra uma vez, neste aparelho, de como instalar
  if (localStorage.getItem("terreiro_instalar_visto") !== "1" && !jaInstalado()) {
    setTimeout(() => { localStorage.setItem("terreiro_instalar_visto", "1"); mostrarInstalar(false); }, 1500);
  }
}
async function atualizarGestao() {
  try {
    const [acessos, pedidos] = await Promise.all([
      getDocs(query(collection(db, "membros"), where("aprovado", "==", false))),
      getDocs(query(collection(db, "pedidos_mudanca"), where("status", "==", "pendente")))
    ]);
    const n = acessos.size + pedidos.size;
    ["nav-gestao", "bmais-gestao", "btn-bottom-mais"].forEach(id => {
      const el = document.getElementById(id); if (!el) return;
      el.querySelector(".contador-novo")?.remove();
      if (n && (id !== "btn-bottom-mais" || true)) { const s = document.createElement("span"); s.className = "contador-novo"; s.textContent = n; s.setAttribute("aria-label", n + " esperando"); el.appendChild(s); }
    });
  } catch (e) { /* sem internet ou sem permissão */ }
}
function abrirBoasVindas(chave) {
  const nomeEl = document.getElementById("bv-nome"), grupoEl = document.getElementById("bv-grupo");
  nomeEl.value = localStorage.getItem("terreiro_meu_nome") || _userNome || "";
  grupoEl.innerHTML = '<option value="">Ainda não sei</option>' + GRUPOS_LIMPEZA.map(g => `<option>${escHtml(g)}</option>`).join("");
  grupoEl.value = localStorage.getItem("terreiro_meu_grupo") || "";
  localStorage.setItem(chave, "1");   // conta como vista assim que abre: não volta a aparecer
  let passo = 1;
  const mostrar = () => {
    document.querySelectorAll("#modal-boasvindas .bv-passo").forEach(d => d.hidden = Number(d.dataset.passo) !== passo);
    document.getElementById("bv-passos").textContent = "Passo " + passo + " de 2";
    document.getElementById("bv-proximo").textContent = passo === 2 ? "Concluir" : "Continuar";
    document.getElementById("bv-pular").hidden = passo === 2;
  };
  const concluir = () => {
    localStorage.setItem(chave, "1"); closeModal("modal-boasvindas");
    if (!jaInstalado()) setTimeout(() => { localStorage.setItem("terreiro_instalar_visto", "1"); mostrarInstalar(false); }, 400);
    renderHomeVoce?.();
  };
  const salvar = () => {
    const nome = nomeEl.value.trim(); if (nome) { localStorage.setItem("terreiro_meu_nome", nome); document.getElementById("user-name").textContent = nome; }
    localStorage.setItem("terreiro_meu_grupo", grupoEl.value);
  };
  document.getElementById("bv-proximo").onclick = () => { if (passo === 1) salvar(); if (passo === 2) { concluir(); return; } passo++; mostrar(); };
  document.getElementById("bv-pular").onclick = () => { if (passo === 1) salvar(); passo++; mostrar(); };
  mostrar(); openModal("modal-boasvindas");
}
async function ativarAvisosNoCelular(idMsg) {
  const msg = document.getElementById(idMsg);
  const { ativarPush, MOTIVOS_PUSH } = await import("./push.js");
  msg.textContent = "Ativando...";
  const r = await ativarPush(_currentUser.uid);
  msg.textContent = r.ok ? "Pronto! Você vai receber os avisos neste aparelho." : MOTIVOS_PUSH[r.motivo];
}

// Atalhos do painel de gestão (perfil.html): dashboard.html#nova-gira abre a tela certa já com o formulário
const ATALHOS_HASH = {
  "nova-gira": ["dashboard", "btn-novo-evento"], "novo-ensinamento": ["ensinamentos", "btn-novo-ensinamento"],
  "novo-ponto": ["pontos", "btn-novo-ponto"], "nova-limpeza": ["limpeza", "btn-nova-limpeza"], "novo-aviso": ["avisos", "btn-novo-aviso"],
  pontos: ["pontos"], limpeza: ["limpeza"], avisos: ["avisos"], ensinamentos: ["ensinamentos"], calendario: ["dashboard"]
};
function abrirPorHash() {
  const alvo = ATALHOS_HASH[location.hash.slice(1)]; if (!alvo) return;
  navegarPara(alvo[0]);
  if (!alvo[1]) return;
  let n = 0; const t = setInterval(() => { const b = document.getElementById(alvo[1]); if ((b && b.offsetParent) || ++n > 20) { clearInterval(t); if (b && b.offsetParent) b.click(); } }, 150);
}

// ── A dona do app precisa confirmar o e-mail (as regras do banco exigem) ──
function mostrarConfirmarEmail(user) {
  const tela = document.createElement("div");
  tela.setAttribute("role", "status");
  tela.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem;background:var(--bg);";
  tela.innerHTML = `<div style="max-width:26rem;text-align:center;line-height:1.6;">
    <h1 style="font-size:1.4rem;margin-bottom:.75rem;">Confirme seu e-mail</h1>
    <p style="color:var(--text-dim);margin-bottom:1.25rem;">Enviamos um link para ${escHtml(user.email)}. Clique nele e depois toque em "Já confirmei". Isso protege o acesso de administradora.</p>
    <button class="btn btn-primary" id="btn-confirmei">Já confirmei</button>
    <button class="btn btn-secondary" id="btn-reenviar" style="margin-left:.5rem;">Reenviar e-mail</button>
    <button class="btn btn-danger" id="btn-confirmar-sair" style="margin-left:.5rem;">Sair</button>
    <p class="card-meta" id="confirmar-msg" style="margin-top:.8rem;"></p></div>`;
  document.body.appendChild(tela);
  document.getElementById("btn-confirmei").addEventListener("click", async () => { await user.reload(); if (user.emailVerified) { await user.getIdToken(true); window.location.reload(); } else document.getElementById("confirmar-msg").textContent = "Ainda não foi confirmado. Clique no link do e-mail e tente de novo."; });
  document.getElementById("btn-reenviar").addEventListener("click", async () => { try { const { sendEmailVerification } = await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js"); await sendEmailVerification(user); document.getElementById("confirmar-msg").textContent = "Enviado. Veja também o spam."; } catch (e) { document.getElementById("confirmar-msg").textContent = "Não foi possível reenviar agora. Tente em alguns minutos."; } });
  document.getElementById("btn-confirmar-sair").addEventListener("click", () => signOut(auth).then(() => { window.location.href = "index.html"; }));
}

// ── Conta criada, mas ainda sem liberação ───────────────────
function mostrarAguardandoAprovacao(user, membro) {
  const negado = !!membro?.negado;
  const tela = document.createElement("div");
  tela.setAttribute("role", "status");
  tela.style.cssText = "position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:1.5rem;background:var(--bg);";
  tela.innerHTML = `
    <div style="max-width:26rem;text-align:center;line-height:1.6;">
      <h1 style="font-size:1.4rem;margin-bottom:.75rem;">${negado ? "Acesso não liberado" : "Aguardando liberação"}</h1>
      <p style="color:var(--text-dim);margin-bottom:.5rem;">Sua conta (${escHtml(user.email)}) foi criada.</p>
      <p style="color:var(--text-dim);margin-bottom:1.5rem;">${negado
        ? "O pai ou a mainha não liberaram este acesso. Converse com eles na próxima gira."
        : "Assim que o pai ou a mainha liberarem, é só entrar de novo. Você não precisa fazer mais nada."}</p>
      <button class="btn btn-secondary" id="btn-pendente-atualizar">Já fui liberado, verificar</button>
      <button class="btn btn-danger" id="btn-pendente-sair" style="margin-left:.5rem;">Sair</button>
    </div>`;
  document.body.appendChild(tela);
  document.getElementById("btn-pendente-atualizar").addEventListener("click", () => window.location.reload());
  document.getElementById("btn-pendente-sair").addEventListener("click", () => signOut(auth).then(() => { window.location.href = "index.html"; }));
}

// ── Permissões ───────────────────────────────────────────────
const PERMISSOES = {
  "btn-novo-orixa":       ["admin"],
  "btn-nova-data":        ["admin"],
  "btn-novo-ensinamento": ["admin"],
  "btn-nova-erva":        ["admin"],
  "btn-nova-reza":        ["admin"],
  "btn-novo-ponto":       ["admin", "curimba"],
  "btn-nova-limpeza":     ["admin", "limpeza"],
  "btn-novo-evento":      ["admin"],
  "btn-novo-aviso":       ["admin", "curimba", "limpeza"],
  "btn-novo-grupo":       ["admin"],
};

function podeEditar(role, modulo) {
  if (role === "admin") return true;
  if (modulo === "curimba") return role === "curimba";
  if (modulo === "limpeza") return role === "limpeza";
  return false;
}

function aplicarPermissoes() {
  Object.entries(PERMISSOES).forEach(([id, roles]) => {
    const el = document.getElementById(id);
    if (el) el.style.display = roles.includes(_userRole) ? "" : "none";
  });
}

// ── Tema Claro / Noturno ─────────────────────────────────────
function initTema() {
  const salvo = localStorage.getItem("terreiro_tema") || "light";
  aplicarTema(salvo);

  const toggleDesktop = document.getElementById("theme-toggle-desktop");
  const toggleMobile = document.getElementById("theme-toggle-mobile");

  const alternar = () => {
    const atual = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    aplicarTema(atual);
    localStorage.setItem("terreiro_tema", atual);
  };

  if (toggleDesktop) toggleDesktop.addEventListener("click", alternar);
  if (toggleMobile) toggleMobile.addEventListener("click", alternar);
}

const ICONE_LUA = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 1 1 9.8 3.5a6.8 6.8 0 0 0 10.7 10.7z"/></svg>`;
const ICONE_SOL = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></svg>`;
function aplicarTema(tema) {
  const escuro = tema === "dark";
  if (escuro) document.documentElement.setAttribute("data-theme", "dark");
  else document.documentElement.removeAttribute("data-theme");
  // mostra o ícone do modo para o qual o botão leva: lua no claro, sol no escuro
  document.querySelectorAll(".theme-icon").forEach(i => i.textContent = "");
  document.querySelectorAll(".theme-label").forEach(l => { l.innerHTML = escuro ? ICONE_SOL : ICONE_LUA; });
  document.querySelectorAll(".theme-toggle-btn").forEach(b => {
    const t = escuro ? "Mudar para o modo dia" : "Mudar para o modo noite";
    b.setAttribute("aria-label", t); b.title = t;
    if (b.id === "theme-toggle-desktop") { let tx = b.querySelector(".tema-texto"); if (!tx) { tx = document.createElement("span"); tx.className = "tema-texto"; tx.style.marginLeft = ".4rem"; b.appendChild(tx); } tx.textContent = ""; }
  });
}
initTema();

// ── Sidebar / nav & Bottom Bar ──────────────────────────────
document.getElementById("logout-btn").addEventListener("click", () => {
  if (!confirm("Sair da sua conta neste aparelho?")) return;
  signOut(auth).then(() => (window.location.href = "index.html"));
});
document.getElementById("btn-perfil")?.addEventListener("click", () => navegarPara("perfil"));
document.getElementById("btn-notif").addEventListener("click", () => { window.location.href = "perfil.html"; });

function navegarPara(pageName) {
  document.querySelectorAll(".nav-item").forEach(n => {
    const match = n.dataset.page === pageName;
    n.classList.toggle("active", match);
    if (match) n.setAttribute("aria-current", "page");
    else n.removeAttribute("aria-current");
  });
  document.querySelectorAll(".bottom-nav-item").forEach(b => {
    b.classList.toggle("active", b.dataset.bpage === pageName);
  });
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const target = document.getElementById("page-" + pageName);
  if (target) target.classList.add("active");
  window.scrollTo({ top: 0 });
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebar-overlay").classList.remove("open");
  const menuBtn = document.getElementById("menu-toggle");
  if (menuBtn) menuBtn.setAttribute("aria-expanded", "false");
  document.getElementById("nav-consulta")?.toggleAttribute("open", document.getElementById("nav-consulta").open || !!document.querySelector('#nav-consulta .nav-item.active'));
  if (pageName === "perfil") renderPerfil();
  if (pageName === "velas") renderVelas();
  if (pageName === "avisos") marcarAvisosLidos();
  if (pageName === "dashboard") renderHomeVoce();
  if (pageName === "ensinamentos" && _ensCategoria) { _ensCategoria = ""; filtrarEnsinamentos(); }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll(".nav-item[data-page]").forEach(item => {
  item.addEventListener("click", () => navegarPara(item.dataset.page));
});

document.querySelectorAll(".bottom-nav-item[data-bpage]").forEach(item => {
  item.addEventListener("click", () => navegarPara(item.dataset.bpage));
});

document.getElementById("menu-toggle").addEventListener("click", () => {
  const open = document.getElementById("sidebar").classList.toggle("open");
  document.getElementById("sidebar-overlay").classList.toggle("open", open);
  document.getElementById("menu-toggle").setAttribute("aria-expanded", String(open));
});
document.getElementById("sidebar-overlay").addEventListener("click", () => {
  document.getElementById("sidebar").classList.remove("open");
  document.getElementById("sidebar-overlay").classList.remove("open");
  document.getElementById("menu-toggle").setAttribute("aria-expanded", "false");
});

// ── Helpers ──────────────────────────────────────────────────
function openModal(id)  { const o = document.getElementById(id); o.classList.add("open"); o.querySelector(".modal")?.scrollTo?.(0, 0); }
function closeModal(id) { document.getElementById(id).classList.remove("open"); }
function fmtDate(str) {
  if (!str) return "";
  const [y, m, d] = str.split("-");
  return `${d}/${m}/${y}`;
}

// ── Notificações badge ───────────────────────────────────────
async function loadNotifBadge(uid) {
  try {
    const snap = await getDocs(query(collection(db, "notificacoes"), where("uid","==",uid), where("lida","==",false)));
    const badge = document.getElementById("notif-badge");
    if (snap.size > 0) { badge.textContent = snap.size > 9 ? "9+" : snap.size; badge.hidden = false; }
    else { badge.hidden = true; }
  } catch (e) { /* silencioso */ }
}

// ── INIT ─────────────────────────────────────────────────────
async function init() {
  try {
    initDashboardAxeWidgets();
    await Promise.all([
      loadOrixas(), loadDatas(), loadPontos().then(() => { montarFiltroLinhas(); atualizarPastasUI(); renderHomeVoce(); }), loadComunidade(), loadEventos(),
      loadLimpeza(), loadEnsinamentos(), loadErvas(), loadRezas(), loadGrupos(), loadAvisos()
    ]);
  } catch (err) {
    console.error("Erro ao carregar:", err);
    document.querySelectorAll('[aria-live="polite"]').forEach(el => {
      if (el.innerHTML.includes("Carregando"))
        el.innerHTML = `<p style="color:#8b1a1a; font-size:0.875rem;">Erro: ${err.code || err.message}</p>`;
    });
  }
}

// ══════════════════════════════════════════════════
// MURAL DE AVISOS
// ══════════════════════════════════════════════════
let _avisos = [];
const TIPOS_AVISO = {
  geral:  { rotulo: "Aviso",       icone: "" },
  ponto:  { rotulo: "Ponto novo",  icone: "" },
  gira:   { rotulo: "Gira",        icone: "" },
  limpeza:{ rotulo: "Limpeza",     icone: "" },
  urgente:{ rotulo: "Urgente",     icone: "" },
};
const escHtml = (t) => String(t ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));

function podeAvisar() { return _userRole === "admin" || _userRole === "curimba" || _userRole === "limpeza"; }

async function publicarAviso({ titulo, texto, tipo = "geral", fixado = false }) {
  if (!podeAvisar() || !_currentUser) return;
  try {
    await addDoc(collection(db, "avisos"), {
      titulo, texto, tipo, fixado,
      autorUid: _currentUser.uid, autorNome: _userNome, autorPapel: _papel || "",
      criadoEm: serverTimestamp()
    });
    await loadAvisos();
  } catch (e) { console.warn("Não foi possível publicar o aviso:", e); }
}

async function loadAvisos() {
  try {
    const snap = await getDocs(query(collection(db, "avisos"), orderBy("criadoEm", "desc")));
    _avisos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn("Avisos indisponíveis:", e); _avisos = []; }
  _avisos.sort((a, b) => (b.fixado ? 1 : 0) - (a.fixado ? 1 : 0));
  calcularAvisosNovos();
  renderAvisos();
}

function fmtAviso(a) {
  const d = a.criadoEm?.toDate ? a.criadoEm.toDate() : null;
  return d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) + " · " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "agora";
}

let _idsAvisosNovos = new Set(), _avisosLidos = false;
const CHAVE_AVISOS_VISTO = "terreiro_avisos_visto";
function calcularAvisosNovos() {
  const visto = Number(localStorage.getItem(CHAVE_AVISOS_VISTO) || 0);
  _idsAvisosNovos = new Set(_avisos.filter(a => { const d = a.criadoEm?.toDate ? a.criadoEm.toDate().getTime() : 0; return d > visto; }).map(a => a.id));
}
function marcarAvisosLidos() {
  localStorage.setItem(CHAVE_AVISOS_VISTO, String(Date.now())); _avisosLidos = true; atualizarContadorAvisos();
}
function atualizarContadorAvisos() {
  const n = _avisosLidos ? 0 : _idsAvisosNovos.size;
  document.getElementById("btn-bottom-mais")?.classList.toggle("tem-aviso-novo", n > 0);
  document.querySelectorAll('.nav-item[data-page="avisos"], .bottom-mais-item[data-bpage="avisos"]').forEach(el => {
    el.querySelector(".contador-novo")?.remove();
    if (n) { const s = document.createElement("span"); s.className = "contador-novo"; s.textContent = n; s.setAttribute("aria-label", `${n} novos`); el.appendChild(s); }
  });
}
function pontoDoAviso(a) {
  if (a.tipo !== "ponto") return null;
  const nome = _normTitulo((a.titulo || "").replace(/^ponto novo:?\s*/i, ""));
  return nome ? _pontos.find(p => _normTitulo(p.titulo) === nome) : null;
}

function cardAviso(a, comAcoes) {
  const t = TIPOS_AVISO[a.tipo] || TIPOS_AVISO.geral;
  const meu = _currentUser && a.autorUid === _currentUser.uid;
  const pode = comAcoes && (_userRole === "admin" || (podeAvisar() && meu));
  const novo = _idsAvisosNovos.has(a.id);
  const ponto = pontoDoAviso(a);
  return `
    <div class="card aviso-card ${a.fixado ? "aviso-fixado" : ""}" tabindex="0" role="button" aria-expanded="false">
      <div class="aviso-topo">
        <span class="aviso-tipo aviso-${escHtml(a.tipo || "geral")}">${t.rotulo}</span>
        ${a.fixado ? `<span class="aviso-selo">Fixado</span>` : ""}${novo ? `<span class="aviso-selo aviso-selo-novo">Novo</span>` : ""}
        <span class="card-meta aviso-quando">${tempoRelativo(a.criadoEm)}</span>
      </div>
      <div class="card-title">${escHtml(a.titulo)}</div>
      ${a.texto ? `<p class="aviso-texto" style="white-space:pre-wrap; font-size:.95rem; margin-top:.3rem;">${escHtml(a.texto)}</p>` : ""}
      <div class="card-meta" style="margin-top:.4rem;">${escHtml(a.autorNome || "")}${a.autorPapel ? " (" + escHtml(a.autorPapel) + ")" : ""}</div>
      ${(ponto || pode) ? `<div style="display:flex; gap:.4rem; flex-wrap:wrap; margin-top:.6rem;">
        ${ponto ? `<button class="btn btn-secondary btn-sm" data-abrir-ponto-aviso="${escHtml(ponto.id)}">Abrir o ponto</button>` : ""}
        ${pode ? `<button class="btn btn-secondary btn-sm" data-edit-aviso="${a.id}">Editar</button>
        <button class="btn btn-danger btn-sm" data-del-aviso="${a.id}">Excluir</button>` : ""}</div>` : ""}
    </div>`;
}
// toque no aviso abre/fecha o texto completo (botões de dentro não contam)
document.addEventListener("click", (e) => {
  const c = e.target.closest(".aviso-card");
  if (!c || e.target.closest("button")) return;
  const aberto = c.classList.toggle("aberto"); c.setAttribute("aria-expanded", String(aberto));
});
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.classList?.contains("aviso-card")) { e.preventDefault(); e.target.click(); }
});
function renderAvisos() {
  const el = document.getElementById("lista-avisos");
  if (el) {
    el.innerHTML = _avisos.length ? _avisos.map(a => cardAviso(a, true)).join("")
      : `<div class="empty-state"><p>Nenhum aviso por enquanto.</p>${podeAvisar() ? `<button type="button" class="btn btn-primary" id="btn-aviso-vazio">Publicar o primeiro aviso</button>` : ""}</div>`;
    el.querySelectorAll("[data-edit-aviso]").forEach(b => b.addEventListener("click", () => editarAviso(b.dataset.editAviso)));
    el.querySelectorAll("[data-del-aviso]").forEach(b => b.addEventListener("click", () => deletarAviso(b.dataset.delAviso)));
  }
  const home = document.getElementById("avisos-home");
  if (home) {
    const topo = _avisos.slice(0, 3);
    home.hidden = !topo.length;
    home.innerHTML = topo.length ? `
      <div style="display:flex; justify-content:space-between; align-items:baseline; margin-bottom:.5rem;">
        <h2 style="font-size:1.05rem;">Mural de avisos</h2>
        <button class="btn btn-secondary btn-sm" id="btn-ver-avisos">Ver todos${_avisos.length > topo.length ? " (" + _avisos.length + ")" : ""}</button>
      </div>
      <div class="grid-2">${topo.map(a => cardAviso(a, false)).join("")}</div>` : "";
    document.getElementById("btn-ver-avisos")?.addEventListener("click", () => navegarPara("avisos"));
  }
  document.querySelectorAll("[data-abrir-ponto-aviso]").forEach(b => b.addEventListener("click", (ev) => {
    ev.stopPropagation(); const p = _pontos.find(x => x.id === b.dataset.abrirPontoAviso); if (p) abrirVerPonto(p);
  }));
  atualizarContadorAvisos();
}

document.addEventListener("click", (e) => { if (e.target.closest("#btn-aviso-vazio")) document.getElementById("btn-novo-aviso")?.click(); });
document.getElementById("btn-novo-aviso")?.addEventListener("click", () => {
  document.getElementById("modal-aviso-title").textContent = "Novo aviso";
  document.getElementById("aviso-id").value = "";
  document.getElementById("aviso-titulo").value = "";
  document.getElementById("aviso-texto").value = "";
  document.getElementById("aviso-tipo").value = "geral";
  document.getElementById("aviso-fixado").checked = false;
  openModal("modal-aviso");
});
document.getElementById("btn-cancelar-aviso")?.addEventListener("click", () => closeModal("modal-aviso"));
document.getElementById("btn-salvar-aviso")?.addEventListener("click", async () => {
  const id = document.getElementById("aviso-id").value;
  const data = {
    titulo: document.getElementById("aviso-titulo").value.trim(),
    texto:  document.getElementById("aviso-texto").value.trim(),
    tipo:   document.getElementById("aviso-tipo").value,
    fixado: document.getElementById("aviso-fixado").checked,
  };
  const notificar = !id && document.getElementById("aviso-notificar")?.checked;
  if (!data.titulo) { alert("Escreva o título do aviso."); return; }
  try {
    if (id) await updateDoc(doc(db, "avisos", id), data);
    else await addDoc(collection(db, "avisos"), { ...data, autorUid: _currentUser.uid, autorNome: _userNome, autorPapel: _papel || "", criadoEm: serverTimestamp() });
    if (notificar) await notificarTodos("Novo aviso: " + data.titulo);
    closeModal("modal-aviso"); await loadAvisos();
  } catch (e) { alert("Não foi possível salvar o aviso: " + (e.code || e.message)); }
});
// Quem pode publicar aviso pode também avisar todo mundo: cria uma notificação para cada membro liberado
async function notificarTodos(texto) {
  try {
    const snap = await getDocs(collection(db, "membros"));
    await Promise.all(snap.docs.filter(d => d.data().aprovado === true && d.id !== _currentUser.uid)
      .map(d => addDoc(collection(db, "notificacoes"), { uid: d.id, texto, lida: false, criadoEm: serverTimestamp() })));
  } catch (e) { /* o aviso já foi publicado; só a notificação falhou */ }
}
function editarAviso(id) {
  const a = _avisos.find(x => x.id === id); if (!a) return;
  document.getElementById("modal-aviso-title").textContent = "Editar aviso";
  document.getElementById("aviso-id").value = a.id;
  document.getElementById("aviso-titulo").value = a.titulo || "";
  document.getElementById("aviso-texto").value = a.texto || "";
  document.getElementById("aviso-tipo").value = a.tipo || "geral";
  document.getElementById("aviso-fixado").checked = !!a.fixado;
  openModal("modal-aviso");
}
async function deletarAviso(id) {
  const a = _avisos.find(x => x.id === id);
  if (!a || !confirm(`Excluir o aviso "${a.titulo}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "avisos", id)); await loadAvisos();
}


// ══════════════════════════════════════════════════
// CALENDÁRIO DO TOPO (mês) + LIMPEZA POR GRUPO
// ══════════════════════════════════════════════════
let _emBreveAberto = false;
let _mesCal = (() => { const d = new Date(); d.setDate(1); d.setHours(0, 0, 0, 0); return d; })();
const MESES_CAL = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];
const SEMANA_CURTA = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const SEMANA_NOME = ["domingo","segunda","terça","quarta","quinta","sexta","sábado"];

// Grupo da limpeza numa data: um registro de limpeza com "grupo" naquela data tem prioridade sobre o revezamento.
// (não há mais escala automática: giras e limpezas só aparecem quando alguém cadastra)
(() => { const sel = document.getElementById("limpeza-grupo"); if (sel) GRUPOS_LIMPEZA.forEach(g => sel.add(new Option(g, g))); })();

// O que acontece num dia: gira, limpeza (grupo da semana), dia de orixá/data sagrada e eventos cadastrados.
function itensDoDia(iso) {
  const itens = [];
  _limpeza.filter(l => l.data === iso).forEach(l => itens.push({ k: "limpeza", t: l.grupo ? "Limpeza: grupo " + l.grupo : "Limpeza: " + l.tarefa }));
  const [, m, d] = iso.split("-");
  _datas.filter(x => x.data === `${d}/${m}`).forEach(x => itens.push({ k: "orixa", t: x.nome }));
  _eventos.filter(e => e.data === iso).forEach(e => {
    const cat = categorizarTipoEvento(e.tipo);
    itens.push({ k: cat === "orixa" ? "orixa" : cat === "gira" ? "gira" : "evento", t: e.nome });
  });
  return itens;
}

function renderCalendarioHome() {
  const el = document.getElementById("cal-home");
  if (!el) return;
  const hoje = paraIso(new Date());
  const ano = _mesCal.getFullYear(), mes = _mesCal.getMonth();
  const primeiroDia = new Date(ano, mes, 1).getDay();
  const diasNoMes = new Date(ano, mes + 1, 0).getDate();

  let celulas = "";
  for (let i = 0; i < primeiroDia; i++) celulas += "<td></td>";
  for (let dia = 1; dia <= diasNoMes; dia++) {
    const iso = paraIso(new Date(ano, mes, dia));
    const itens = itensDoDia(iso);
    const rotulo = itens.map(i => i.t).join("; ");
    celulas += `<td><button type="button" class="cal-dia${iso === hoje ? " hoje" : ""}" data-iso="${iso}"
        aria-label="${dia} de ${MESES_CAL[mes]}${rotulo ? ": " + escHtml(rotulo) : ""}">
        <span class="cal-num">${dia}</span>
        <span class="cal-marcas">${itens.map(i => `<i class="cal-dot cal-${i.k}"></i>`).join("")}</span></button></td>`;
    if ((primeiroDia + dia) % 7 === 0 && dia < diasNoMes) celulas += "</tr><tr>";
  }

  // "Esta semana": próximos itens dos próximos 21 dias, um de cada tipo
  const proximos = {};
  for (let n = 0; n < 60 && Object.keys(proximos).length < 3; n++) {
    const d = new Date(); d.setDate(d.getDate() + n);
    const iso = paraIso(d);
    itensDoDia(iso).forEach(i => { const tipo = i.k === "evento" ? "orixa" : i.k; if (!proximos[tipo]) proximos[tipo] = { ...i, iso, n }; });
  }
  const ordem = ["gira", "limpeza", "orixa"];
  const rotuloTipo = { gira: "Próxima gira", limpeza: "Limpeza", orixa: "Próximo dia sagrado" };
  const lado = ordem.filter(k => proximos[k]).map(k => {
    const p = proximos[k]; const d = deIso(p.iso);
    return `<li><span class="cal-dot cal-${k}"></span>
      <div><strong>${rotuloTipo[k]}</strong><span>${escHtml(p.t.replace(/^Limpeza: /, ""))}</span>
      <small>${SEMANA_NOME[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} · ${textoDias(p.n)}</small></div></li>`;
  }).join("");

  el.innerHTML = `
    <div class="cal-grade">
      <div class="cal-topo">
        <button type="button" class="cal-nav" id="cal-ant" aria-label="Mês anterior">&lsaquo;</button>
        <h2>${MESES_CAL[mes]} ${ano}</h2>
        <button type="button" class="cal-nav" id="cal-prox" aria-label="Próximo mês">&rsaquo;</button>
      </div>
      <table class="cal-tabela">
        <thead><tr>${SEMANA_CURTA.map((s, i) => `<th scope="col" abbr="${SEMANA_NOME[i]}">${s}</th>`).join("")}</tr></thead>
        <tbody><tr>${celulas}</tr></tbody>
      </table>
      <p class="cal-detalhe" id="cal-detalhe">Toque num dia para ver o que tem.</p>
      <div class="cal-legenda"><span><i class="cal-dot cal-gira"></i>Gira</span><span><i class="cal-dot cal-limpeza"></i>Limpeza</span><span><i class="cal-dot cal-orixa"></i>Dia de orixá</span></div>
    </div>
    <details class="cal-lado" id="cal-em-breve" ${_emBreveAberto ? "open" : ""}>
      <summary>Em breve</summary>
      <ul class="cal-lista">${lado || "<li>Nada marcado por enquanto.</li>"}</ul>
      ${_isAdmin ? `<button type="button" class="btn btn-secondary btn-sm" id="btn-novo-evento">+ Novo evento (exceção ou festa)</button>` : ""}
    </details>`;

  document.getElementById("cal-em-breve").addEventListener("toggle", (e) => { _emBreveAberto = e.target.open; });
  document.getElementById("btn-novo-evento")?.addEventListener("click", abrirNovoEvento);
  document.getElementById("cal-ant").addEventListener("click", () => { _mesCal = new Date(ano, mes - 1, 1); renderCalendarioHome(); });
  document.getElementById("cal-prox").addEventListener("click", () => { _mesCal = new Date(ano, mes + 1, 1); renderCalendarioHome(); });
  el.querySelectorAll(".cal-dia").forEach(b => b.addEventListener("click", () => {
    const iso = b.dataset.iso, d = deIso(iso), itens = itensDoDia(iso);
    document.getElementById("cal-detalhe").textContent =
      `${SEMANA_NOME[d.getDay()]}, ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}: ` +
      (itens.length ? itens.map(i => i.t).join(" · ") : "nada marcado");
  }));
}

// Escala da limpeza: só o que foi cadastrado (tarefas de limpeza com grupo e data)
function renderEscalaGrupos() {
  const el = document.getElementById("escala-grupos");
  if (!el) return;
  const hoje = paraIso(new Date());
  const lista = _limpeza.filter(l => l.grupo && l.data && l.data >= hoje).sort((a, b) => a.data.localeCompare(b.data)).slice(0, 8);
  const linhas = lista.map((l, i) => { const d = deIso(l.data);
    return `<li class="${i === 0 ? "agora" : ""}"><span>${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} · ${SEMANA_NOME[d.getDay()]}</span>
      <strong>Grupo ${escHtml(l.grupo)}</strong><small>${i === 0 ? textoDias(diasAte(l.data)) : ""}</small></li>`; });
  el.innerHTML = `<div class="escala-card"><h2>Grupo da semana</h2>
    ${linhas.length ? `<ul class="escala-lista">${linhas.join("")}</ul>` : `<p class="card-meta">Nenhuma limpeza marcada por enquanto. Quando a casa voltar, a escala aparece aqui.</p>`}</div>`;
}

// Seção sem nada cadastrado some do menu para a corrente; quem gere o app continua vendo para poder cadastrar
function secaoVazia(pagina, vazio) {
  const esconder = vazio && !_isAdmin;
  document.querySelectorAll(`.nav-item[data-page="${pagina}"], .bottom-mais-item[data-bpage="${pagina}"]`).forEach(el => { el.hidden = esconder; });
}
function atualizarAgenda() { renderCalendarioHome(); renderEscalaGrupos(); renderHomeVoce(); }

// ── "Para você" na tela inicial ──
const CHAVE_ULTIMO = "terreiro_ultimo_aberto";
function lembrarUltimo(tipo, id, titulo) { try { localStorage.setItem(CHAVE_ULTIMO, JSON.stringify({ tipo, id, titulo })); } catch (e) {} }
function renderHomeVoce() {
  const el = document.getElementById("home-voce"); if (!el) return;
  const linha = (rot, txt, attr) => `<button class="home-linha" ${attr}><span class="home-rot">${rot}</span><span class="home-txt">${txt}</span><span class="home-seta" aria-hidden="true">›</span></button>`;
  const linhas = [];
  const grupo = localStorage.getItem(CHAVE_GRUPO) || "";
  const hoje = paraIso(new Date());
  if (!grupo) {
    linhas.push(linha("Limpeza", "Escolha o seu grupo para ver quando é a sua vez", 'data-acao="perfil"'));
  } else {
    const prox = proximaLimpezaDoGrupo(grupo);
    const txt = !prox ? `Grupo ${escHtml(grupo)}` : (prox === hoje ? `Hoje é a vez do seu grupo (${escHtml(grupo)})` : `Seu grupo (${escHtml(grupo)}) limpa ${textoDias(diasAte(prox)).toLowerCase()}, ${prox.split("-").reverse().slice(0, 2).join("/")}`);
    linhas.push(linha("Limpeza", txt, 'data-acao="perfil"'));
  }
  const decorar = getPastas().find(p => /decor/i.test(p.nome));
  const idsD = (decorar?.pontos || []).filter(id => _pontos.some(p => p.id === id));
  if (idsD.length) {
    const p = _pontos.find(x => x.id === idsD[new Date().getDate() % idsD.length]);
    linhas.push(linha("Para decorar", escHtml(p.titulo), `data-abrir-ponto="${escHtml(p.id)}"`));
  } else if (_pontos.length) {
    linhas.push(linha("Para decorar", "Salve pontos na pasta “Quero decorar” (toque na ★ do ponto)", 'data-ir="pontos"'));
  }
  let ult = null; try { ult = JSON.parse(localStorage.getItem(CHAVE_ULTIMO) || "null"); } catch (e) {}
  if (ult && ult.titulo) linhas.push(linha("Continuar", escHtml(ult.titulo), 'data-ultimo="1"'));
  el.innerHTML = `<h2 class="home-titulo">Para você</h2><div class="home-lista">${linhas.join("")}</div>`;
  el.querySelectorAll("[data-acao='perfil']").forEach(b => b.addEventListener("click", () => navegarPara("perfil")));
  el.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => navegarPara(b.dataset.ir)));
  el.querySelectorAll("[data-abrir-ponto]").forEach(b => b.addEventListener("click", () => { const p = _pontos.find(x => x.id === b.dataset.abrirPonto); if (p) abrirVerPonto(p); }));
  el.querySelector("[data-ultimo]")?.addEventListener("click", () => {
    if (ult.tipo === "ponto") { const p = _pontos.find(x => x.id === ult.id); if (p) abrirVerPonto(p); }
    else { navegarPara("ensinamentos"); setTimeout(() => document.querySelector(`#lista-ensinamentos [data-id="${ult.id}"]`)?.click(), 150); }
  });
}


// ══════════════════════════════════════════════════
// MEU PERFIL: meu grupo de limpeza e pontos salvos
// ══════════════════════════════════════════════════
// Por enquanto fica guardado neste aparelho; com o login, passa a ficar na conta de cada pessoa.
const CHAVE_GRUPO = "terreiro_meu_grupo", CHAVE_NOME = "terreiro_meu_nome";

const CHAVE_FOTO = "terreiro_minha_foto";
function reduzirFoto(arquivo, lado = 256) {
  return new Promise((ok, erro) => {
    const img = new Image(), url = URL.createObjectURL(arquivo);
    img.onload = () => {
      const c = document.createElement("canvas"); c.width = c.height = lado;
      const k = Math.max(lado / img.width, lado / img.height), w = img.width * k, h = img.height * k;
      c.getContext("2d").drawImage(img, (lado - w) / 2, (lado - h) / 2, w, h);   // recorte quadrado centralizado
      URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); erro(new Error("Imagem inválida")); };
    img.src = url;
  });
}

function proximaLimpezaDoGrupo(grupo) {
  const hoje = paraIso(new Date());
  const l = _limpeza.filter(x => x.grupo === grupo && x.data && x.data >= hoje).sort((x, y) => x.data.localeCompare(y.data))[0];
  return l ? l.data : null;
}

function abrirVerPonto(p) {
  _pontoAtivo = p; lembrarUltimo("ponto", p.id, p.titulo);
  document.getElementById("ver-ponto-titulo").textContent = p.titulo;
  document.getElementById("ver-ponto-orixa").textContent = p.orixa || "";
  document.getElementById("ver-ponto-linha").textContent = p.linha ? "Linha: " + p.linha : "";
  document.getElementById("ver-ponto-letra").textContent = p.letra || "";
  document.getElementById("ver-ponto-obs").textContent = p.obs ? "Obs: " + p.obs : "";
  const favBtn = document.getElementById("btn-fav-ponto");
  const isFav = getFavPontos().includes(p.id);
  favBtn.classList.toggle("active", isFav); favBtn.textContent = isFav ? "★" : "☆";
  const pode = podeEditar(_userRole, "curimba") && !String(p.id).startsWith("base-");
  ["btn-editar-ponto-modal", "btn-deletar-ponto-modal"].forEach(id => { document.getElementById(id).style.display = pode ? "" : "none"; });
  openModal("modal-ver-ponto");
}

const _pastasAbertas = new Set();
function avisoSalvo(msg) {
  let t = document.getElementById("aviso-salvo");
  if (!t) { t = document.createElement("div"); t.id = "aviso-salvo"; t.setAttribute("role", "status"); t.setAttribute("aria-live", "polite"); document.body.appendChild(t); }
  t.textContent = typeof msg === "string" ? msg : "Salvo ✓"; t.classList.add("on");
  clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove("on"), 1800);
}

function renderPerfil() {
  const el = document.getElementById("perfil-conteudo");
  if (!el) return;
  const nome = localStorage.getItem(CHAVE_NOME) || (_currentUser && _currentUser.displayName !== "Visita" ? _currentUser.displayName : "") || "";
  const grupo = localStorage.getItem(CHAVE_GRUPO) || "";
  const proxima = grupo ? proximaLimpezaDoGrupo(grupo) : null;
  const favs = getFavPontos();
  const salvos = favs.map(id => _pontos.find(p => p.id === id)).filter(Boolean);
  const hoje = paraIso(new Date());

  const foto = localStorage.getItem(CHAVE_FOTO) || "";
  const inicial = (nome || "?").trim().charAt(0).toUpperCase() || "?";
  const pastas = getPastas();
  const NOME_PAPEL = { pai: "Pai da casa", mainha: "Mãe pequena", giuliana: "Giuliana", curimba: "Curimba", limpeza: "Limpeza" };
  const rotuloPapel = _isAdmin && !_papel ? "Direção do app" : (NOME_PAPEL[_papel] || "");
  const blocoConta = MODO_DEMO ? "" : `
    <div class="perfil-bloco perfil-conta-bloco">
      ${rotuloPapel ? `<p class="perfil-destaque"><strong>${escHtml(rotuloPapel)}</strong></p>` : ""}
      <div class="perfil-conta-botoes">
        ${_isAdmin ? `<a class="btn btn-primary" href="admin.html">Painel de gestão: aprovar acessos e membros</a>` : ""}
        <a class="btn btn-secondary" href="perfil.html">Minha conta: senha, e-mail, telefone</a>
        <button type="button" class="btn btn-secondary" id="perfil-instalar">Como instalar o app no celular</button>
      </div>
    </div>`;
  el.innerHTML = blocoConta + `
    <div class="perfil-bloco perfil-foto-bloco">
      ${foto ? `<img class="perfil-foto" src="${foto}" alt="Sua foto">` : `<div class="perfil-foto perfil-foto-vazia" aria-hidden="true">${escHtml(inicial)}</div>`}
      <div class="perfil-foto-acoes">
        <label class="btn btn-secondary btn-sm" for="perfil-foto-input">${foto ? "Trocar foto" : "Adicionar foto"}</label>
        <input type="file" id="perfil-foto-input" accept="image/*" hidden>
        ${foto ? `<button type="button" class="btn btn-secondary btn-sm" id="perfil-foto-tirar">Remover</button>` : ""}
      </div>
    </div>
    <div class="perfil-bloco">
      <label class="perfil-rotulo" for="perfil-nome">Como você gosta de ser chamado(a)</label>
      <input id="perfil-nome" class="perfil-input" type="text" value="${escHtml(nome)}" placeholder="Seu nome ou apelido" autocomplete="name">
    </div>
    <div class="perfil-bloco">
      <label class="perfil-rotulo" for="perfil-grupo">Meu grupo de limpeza</label>
      <select id="perfil-grupo" class="perfil-input">
        <option value="">Ainda não escolhi</option>
        ${GRUPOS_LIMPEZA.map(g => `<option ${g === grupo ? "selected" : ""}>${escHtml(g)}</option>`).join("")}
      </select>
      ${grupo ? `<p class="perfil-destaque">${proxima
        ? (proxima === hoje ? "Hoje o seu grupo é responsável pela limpeza." : `Próxima limpeza do grupo ${escHtml(grupo)}: <strong>${SEMANA_NOME[deIso(proxima).getDay()]}, ${fmtDate(proxima)}</strong> (${textoDias(diasAte(proxima))}).`)
        : "Seu grupo não aparece nas próximas semanas."}</p>` : `<p class="card-meta">Escolha o seu grupo para ver quando é a sua vez.</p>`}
    </div>
    <div class="perfil-bloco">
      <h2 class="perfil-titulo">Minhas pastas de pontos</h2>
      ${pastas.map(p => {
        const itens = p.pontos.map(id => _pontos.find(x => x.id === id)).filter(Boolean);
        return `<details class="pasta" data-pasta-det="${escHtml(p.id)}" ${_pastasAbertas.has(p.id) ? "open" : ""}>
          <summary><span class="pasta-nome">${escHtml(p.nome)}</span><span class="card-meta">${itens.length} ${itens.length === 1 ? "ponto" : "pontos"}</span></summary>
          ${itens.length ? itens.map(pt => `
            <div class="perfil-ponto">
              <button type="button" class="perfil-ponto-abrir" data-ponto="${escHtml(pt.id)}"><strong>${escHtml(pt.titulo)}</strong><small>${escHtml(pt.orixa || pt.linha || "")}</small></button>
              <button type="button" class="btn btn-secondary btn-sm" data-tirar="${escHtml(p.id)}|${escHtml(pt.id)}" aria-label="Tirar ${escHtml(pt.titulo)} da pasta ${escHtml(p.nome)}">Tirar</button>
            </div>`).join("") : `<p class="card-meta" style="padding:.4rem 0;">Pasta vazia. Em Pontos, abra um ponto e toque na estrela para guardá-lo aqui.</p>`}
          <div class="pasta-acoes">
            <button type="button" class="btn btn-secondary btn-sm" data-renomear="${escHtml(p.id)}">Renomear</button>
            <button type="button" class="btn btn-danger btn-sm" data-apagar="${escHtml(p.id)}">Apagar pasta</button>
          </div>
        </details>`;
      }).join("") || `<p class="card-meta">Nenhuma pasta ainda. Crie a primeira abaixo.</p>`}
      <div class="pasta-nova">
        <input type="text" id="perfil-nova-pasta" class="perfil-input" placeholder="Nova pasta (ex.: Pontos de Xangô)" aria-label="Nome da nova pasta" maxlength="40">
        <button type="button" class="btn btn-secondary" id="perfil-criar-pasta">Criar</button>
      </div>
      <button type="button" class="btn btn-secondary" id="perfil-ver-pontos" style="margin-top:.75rem;">Ver todos os pontos</button>
    </div>
    <p class="card-meta">${_currentUser && _currentUser.email ? "" : "Na versão de demonstração, estas escolhas ficam guardadas só neste aparelho."}</p>`;

  document.getElementById("perfil-nome").addEventListener("change", (e) => {
    const v = e.target.value.trim(); localStorage.setItem(CHAVE_NOME, v);
    if (v) document.getElementById("user-name").textContent = v;
    avisoSalvo();
  });
  document.getElementById("perfil-grupo").addEventListener("change", (e) => { localStorage.setItem(CHAVE_GRUPO, e.target.value); renderPerfil(); avisoSalvo(); });
  el.querySelectorAll("[data-ponto]").forEach(b => b.addEventListener("click", () => { const p = _pontos.find(x => x.id === b.dataset.ponto); if (p) abrirVerPonto(p); }));
  el.querySelectorAll("[data-tirar]").forEach(b => b.addEventListener("click", () => { const [pa, po] = b.dataset.tirar.split("|"); alternarNaPasta(pa, po); }));
  el.querySelectorAll("details[data-pasta-det]").forEach(d => d.addEventListener("toggle", () => { d.open ? _pastasAbertas.add(d.dataset.pastaDet) : _pastasAbertas.delete(d.dataset.pastaDet); }));
  el.querySelectorAll("[data-renomear]").forEach(b => b.addEventListener("click", () => {
    const ps = getPastas(), p = ps.find(x => x.id === b.dataset.renomear); const n = prompt("Novo nome da pasta:", p.nome);
    if (n && n.trim()) { p.nome = n.trim().slice(0, 40); salvarPastas(ps); }
  }));
  el.querySelectorAll("[data-apagar]").forEach(b => b.addEventListener("click", () => {
    const ps = getPastas(), p = ps.find(x => x.id === b.dataset.apagar);
    if (confirm(`Apagar a pasta "${p.nome}"? Os pontos continuam em Pontos Cantados.`)) salvarPastas(ps.filter(x => x.id !== p.id));
  }));
  const criar = () => { const i = document.getElementById("perfil-nova-pasta"); const nova = criarPasta(i.value); if (nova) _pastasAbertas.add(nova.id); };
  document.getElementById("perfil-criar-pasta").addEventListener("click", criar);
  document.getElementById("perfil-nova-pasta").addEventListener("keydown", (e) => { if (e.key === "Enter") criar(); });
  document.getElementById("perfil-foto-input").addEventListener("change", async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { localStorage.setItem(CHAVE_FOTO, await reduzirFoto(f)); renderPerfil(); } catch (err) { alert("Não consegui usar essa imagem. Tente outra."); }
  });
  document.getElementById("perfil-foto-tirar")?.addEventListener("click", () => { localStorage.removeItem(CHAVE_FOTO); renderPerfil(); });
  document.getElementById("perfil-ver-pontos").addEventListener("click", () => navegarPara("pontos"));
  document.getElementById("perfil-instalar")?.addEventListener("click", () => mostrarInstalar(true));
}


// ══════════════════════════════════════════════════
// COMUNIDADE: mensagens curtas de todos os membros
// ══════════════════════════════════════════════════
let _posts = [];
const LIMITE_POST = 400;
const CHAVE_DEMO_POSTS = "terreiro_demo_posts", CHAVE_DEMO_CURTIDAS = "terreiro_demo_curtidas";
const lerDemo = (k, vazio) => { try { return JSON.parse(localStorage.getItem(k)) || vazio; } catch (e) { return vazio; } };
const NOMES_PAPEL = { pai: "Pai da casa", mainha: "Mãe pequena", giuliana: "Giuliana", admin: "Direção", curimba: "Curimba", limpeza: "Limpeza" };

async function loadComunidade() {
  try {
    const snap = await getDocs(query(collection(db, "comunidade"), orderBy("criadoEm", "desc")));
    _posts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn("Comunidade indisponível:", e); _posts = []; }
  if (MODO_DEMO) {   // na demonstração dá para experimentar: o que você escreve e curte fica só neste aparelho
    const meus = lerDemo(CHAVE_DEMO_POSTS, []).map(p => ({ ...p, criadoEm: { toDate: () => new Date(p.quando) } }));
    const curtidos = lerDemo(CHAVE_DEMO_CURTIDAS, []);
    _posts = [...meus, ..._posts].map(p => curtidos.includes(p.id) ? { ...p, curtidas: [...(p.curtidas || []), "demo"] } : p);
  }
  renderComunidade();
}

function tempoRelativo(ts) {
  const d = ts?.toDate ? ts.toDate() : null; if (!d) return "agora";
  const min = Math.round((Date.now() - d.getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  if (min < 60 * 24) return `há ${Math.round(min / 60)} h`;
  if (min < 60 * 48) return "ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

function renderComunidade() {
  const el = document.getElementById("comunidade-feed"); if (!el) return;
  const uid = _currentUser?.uid;
  el.innerHTML = _posts.length ? _posts.map(p => {
    const curtidas = p.curtidas || [], curtiu = uid && curtidas.includes(uid);
    const pode = MODO_DEMO ? String(p.id).startsWith("local-") : (_userRole === "admin" || (uid && p.autorUid === uid));
    return `<article class="post">
      <div class="post-avatar" aria-hidden="true">${escHtml((p.autorNome || "?").charAt(0).toUpperCase())}</div>
      <div class="post-corpo">
        <div class="post-topo"><strong>${escHtml(p.autorNome || "Alguém da casa")}</strong>${p.autorPapel ? `<span class="card-meta">${escHtml(NOMES_PAPEL[p.autorPapel] || p.autorPapel)}</span>` : ""}<span class="card-meta">· ${tempoRelativo(p.criadoEm)}</span></div>
        <p class="post-texto">${escHtml(p.texto)}</p>
        <div class="post-acoes">
          <button type="button" class="post-btn ${curtiu ? "ativo" : ""}" data-curtir="${escHtml(p.id)}" aria-pressed="${!!curtiu}">${curtiu ? "★" : "☆"} Curtir${curtidas.length ? " (" + curtidas.length + ")" : ""}</button>
          ${pode ? `<button type="button" class="post-btn" data-excluir-post="${escHtml(p.id)}">Excluir</button>` : ""}
        </div>
      </div>
    </article>`;
  }).join("") : `<div class="empty-state"><p>Ainda não há mensagens. Seja o primeiro a escrever.</p></div>`;
  el.querySelectorAll("[data-curtir]").forEach(b => b.addEventListener("click", () => curtirPost(b.dataset.curtir)));
  el.querySelectorAll("[data-excluir-post]").forEach(b => b.addEventListener("click", () => excluirPost(b.dataset.excluirPost)));
}

async function publicarPost() {
  const campo = document.getElementById("post-texto"); const texto = campo.value.trim();
  if (!texto) return;
  if (MODO_DEMO) {
    const lista = lerDemo(CHAVE_DEMO_POSTS, []);
    lista.unshift({ id: "local-" + Date.now(), texto: texto.slice(0, LIMITE_POST), curtidas: [], autorNome: localStorage.getItem(CHAVE_NOME) || "Você", autorPapel: "", quando: new Date().toISOString() });
    localStorage.setItem(CHAVE_DEMO_POSTS, JSON.stringify(lista.slice(0, 30)));
    campo.value = ""; atualizarContadorPost(); await loadComunidade(); return;
  }
  if (!_currentUser) return;
  const btn = document.getElementById("btn-publicar-post"); btn.disabled = true;
  try {
    await addDoc(collection(db, "comunidade"), {
      texto: texto.slice(0, LIMITE_POST), curtidas: [],
      autorUid: _currentUser.uid, autorNome: _userNome || "Alguém da casa", autorPapel: _papel || "",
      criadoEm: serverTimestamp()
    });
    campo.value = ""; atualizarContadorPost(); await loadComunidade();
  } catch (e) { alert("Não consegui publicar agora. Tente de novo."); console.warn(e); }
  btn.disabled = false;
}
async function curtirPost(id) {
  if (MODO_DEMO) {
    const l = lerDemo(CHAVE_DEMO_CURTIDAS, []); const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); else l.push(id);
    localStorage.setItem(CHAVE_DEMO_CURTIDAS, JSON.stringify(l)); await loadComunidade(); return;
  }
  if (!_currentUser) return;
  const p = _posts.find(x => x.id === id); if (!p) return;
  const curtiu = (p.curtidas || []).includes(_currentUser.uid);
  try { await updateDoc(doc(db, "comunidade", id), { curtidas: curtiu ? FS.arrayRemove(_currentUser.uid) : FS.arrayUnion(_currentUser.uid) }); await loadComunidade(); }
  catch (e) { console.warn(e); }
}
async function excluirPost(id) {
  if (!confirm("Excluir esta mensagem?")) return;
  if (MODO_DEMO) { localStorage.setItem(CHAVE_DEMO_POSTS, JSON.stringify(lerDemo(CHAVE_DEMO_POSTS, []).filter(p => p.id !== id))); await loadComunidade(); return; }
  try { await deleteDoc(doc(db, "comunidade", id)); await loadComunidade(); } catch (e) { alert("Não foi possível excluir."); }
}
function atualizarContadorPost() {
  const t = document.getElementById("post-texto"); if (!t) return;
  document.getElementById("post-contador").textContent = `${t.value.length}/${LIMITE_POST}`;
}
document.getElementById("post-texto")?.addEventListener("input", atualizarContadorPost);
document.getElementById("btn-publicar-post")?.addEventListener("click", publicarPost);

// ══════════════════════════════════════════════════
// ORIXÁS
// ══════════════════════════════════════════════════
let _orixas = [], _orixaAtivo = null;

async function loadOrixas() {
  const snap = await getDocs(query(collection(db, "orixas"), orderBy("nome", "asc")));
  _orixas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderOrixasTabs(_orixas);
}

const COR_HEX = { "branco": "#f4f1ea", "azul escuro": "#1f3a63", "azul": "#3c6fb0", "preto": "#222222", "prata": "#b8bcc2", "rosa": "#e6a1b5", "dourado": "#c9a227", "amarelo": "#e2c230", "vermelho": "#b33a32", "laranja": "#d9772b", "verde": "#4b8a5a", "roxo": "#6b4a8a", "violeta": "#6b4a8a", "lilás": "#a98bc4", "marrom": "#6b4a32", "cinza": "#8a8d91", "vinho": "#6d1f2c", "coral": "#e0735f" };
function coresDoOrixa(texto) {
  const t = (texto || "").toLowerCase(); const achadas = [];
  Object.keys(COR_HEX).sort((a, b) => b.length - a.length).forEach(nome => {
    const i = t.indexOf(nome); if (i < 0) return;
    if (nome === "azul" && t.includes("azul escuro")) return;
    achadas.push([i, nome]);
  });
  return achadas.sort((a, b) => a[0] - b[0]).map(x => x[1]).slice(0, 4);
}
const bolinhasCores = (texto) => coresDoOrixa(texto).map(c => `<i class="cor-bolinha" style="background:${COR_HEX[c]}" title="${c}"></i>`).join("");

function renderOrixasTabs(lista) {
  const bar = document.getElementById("orixa-tabs-bar");
  const panel = document.getElementById("orixa-detalhe-panel");
  const bloco = document.getElementById("orixa-lista-bloco");
  if (!lista.length) {
    bar.innerHTML = `<div class="empty-state"><p>Nenhum Orixá cadastrado ainda.</p></div>`;
    panel.hidden = true; return;
  }
  const q = (document.getElementById("search-orixas")?.value || "").toLowerCase().trim();
  const vis = lista.filter(o => !q || [o.nome, o.dominios, o.elemento, o.saudacao, o.santo].some(v => (v || "").toLowerCase().includes(q)));
  bar.innerHTML = vis.map(o => `
    <button type="button" class="orixa-card" data-id="${o.id}">
      <span class="orixa-card-nome">${escHtml(o.nome)}</span>
      <span class="orixa-card-sub">${escHtml(o.dominios ? o.dominios.split(/[.;]/)[0] : (o.elemento || o.saudacao || ""))}</span>
      <span class="orixa-card-cores">${bolinhasCores(o.cores)}</span>
    </button>`).join("") || `<p class="card-meta">Nenhum orixá encontrado.</p>`;
  bar.querySelectorAll(".orixa-card").forEach(btn => btn.addEventListener("click", () => {
    const o = _orixas.find(x => x.id === btn.dataset.id); if (o) abrirOrixa(o);
  }));
  if (!_orixaAtivo || panel.hidden) bloco.hidden = false;
}

function abrirOrixa(o) {
  mostrarDetalhesOrixa(o);
  document.getElementById("orixa-lista-bloco").hidden = true;
  window.scrollTo({ top: 0 });
}
function irOrixa(delta) {
  const i = _orixas.findIndex(x => x.id === _orixaAtivo?.id); if (i < 0) return;
  abrirOrixa(_orixas[(i + delta + _orixas.length) % _orixas.length]);
}
document.getElementById("orixa-voltar")?.addEventListener("click", () => {
  document.getElementById("orixa-detalhe-panel").hidden = true;
  document.getElementById("orixa-lista-bloco").hidden = false;
  window.scrollTo({ top: 0 });
});
document.getElementById("orixa-ant")?.addEventListener("click", () => irOrixa(-1));
document.getElementById("orixa-prox")?.addEventListener("click", () => irOrixa(1));
document.getElementById("search-orixas")?.addEventListener("input", () => renderOrixasTabs(_orixas));

function mostrarDetalhesOrixa(o) {
  _orixaAtivo = o;
  const panel = document.getElementById("orixa-detalhe-panel");
  document.getElementById("orixa-det-nome").textContent = o.nome;
  document.getElementById("orixa-det-saudacao").textContent = o.saudacao || "";
  document.getElementById("orixa-det-dominios").textContent = o.dominios || "—";
  document.getElementById("orixa-det-desc").textContent = o.desc || "—";
  document.getElementById("orixa-det-grid").innerHTML = [
    o.trono      ? `<div class="orixa-info-item"><div class="info-label">Trono</div><div class="info-value">${o.trono}</div></div>` : "",
    o.cores      ? `<div class="orixa-info-item"><div class="info-label">Cores</div><div class="info-value">${o.cores}</div></div>` : "",
    o.dia        ? `<div class="orixa-info-item"><div class="info-label">Dia</div><div class="info-value">${o.dia}</div></div>` : "",
    o.elemento   ? `<div class="orixa-info-item"><div class="info-label">Elemento</div><div class="info-value">${o.elemento}</div></div>` : "",
    o.oferendas  ? `<div class="orixa-info-item"><div class="info-label">Oferendas</div><div class="info-value">${o.oferendas}</div></div>` : "",
    o.dataFestiva? `<div class="orixa-info-item"><div class="info-label">Data Festiva</div><div class="info-value">${o.dataFestiva}</div></div>` : "",
    o.santo      ? `<div class="orixa-info-item"><div class="info-label">Santo Católico</div><div class="info-value">${o.santo}</div></div>` : "",
  ].join("");
  document.getElementById("orixa-det-cores").innerHTML = bolinhasCores(o.cores);
  document.getElementById("orixa-det-acoes").style.display = _isAdmin ? "flex" : "none";

  // Relações inteligentes com Ervas e Pontos
  renderRelacoesOrixa(o.nome);

  panel.hidden = false;
}

function renderRelacoesOrixa(nomeOrixa) {
  const ervasEl = document.getElementById("orixa-det-ervas-list");
  const pontosEl = document.getElementById("orixa-det-pontos-list");
  if (!ervasEl || !pontosEl) return;

  const nomeNorm = (nomeOrixa || "").toLowerCase().trim();

  // 1. Filtrar Ervas associadas
  const ervasRel = _ervas.filter(e => {
    const o = (e.orixa || "").toLowerCase();
    const primeiro = nomeNorm.split(/[\s(]/)[0];
    return primeiro.length > 2 && o.includes(primeiro);
  });

  if (ervasRel.length) {
    ervasEl.innerHTML = ervasRel.slice(0, 12).map(e => `
      <div class="card" style="cursor:pointer; padding:0.75rem;" data-rel-erva="${e.id}">
        <strong style="font-size:0.88rem; color:var(--gold);">${e.nome}</strong>
        <p style="font-size:0.875rem; color:var(--muted);">${e.categoria || "Banho / Defumação"}</p>
      </div>
    `).join("");
    ervasEl.querySelectorAll("[data-rel-erva]").forEach(c => {
      c.addEventListener("click", () => {
        const erva = _ervas.find(x => x.id === c.dataset.relErva);
        if (erva) {
          _ervaAtiva = erva;
          document.getElementById("ver-erva-nome").textContent = erva.nome;
          document.getElementById("ver-erva-meta").textContent = [erva.categoria, erva.orixa].filter(Boolean).join(" · ");
          document.getElementById("ver-erva-ingredientes").textContent = erva.ingredientes||"—";
          document.getElementById("ver-erva-modo").textContent = erva.modo||"—";
          document.getElementById("ver-erva-obs").textContent = erva.obs||"";
          mostrarFotoErva(erva);
          openModal("modal-ver-erva");
        }
      });
    });
  } else {
    ervasEl.innerHTML = `<p style="font-size:0.875rem; color:var(--muted);">Nenhum banho cadastrado especificamente para este Orixá.</p>`;
  }

  // 2. Filtrar Pontos associados
  const pontosRel = _pontos.filter(p => {
    const o = (p.orixa || "").toLowerCase();
    const l = (p.linha || "").toLowerCase();
    const t = (p.titulo || "").toLowerCase();
    const letTxt = (p.letra || "").toLowerCase();
    return o.includes(nomeNorm) || l.includes(nomeNorm) || t.includes(nomeNorm) || letTxt.includes(nomeNorm);
  });

  if (pontosRel.length) {
    pontosEl.innerHTML = pontosRel.slice(0, 4).map(p => `
      <div class="card" style="cursor:pointer; padding:0.75rem;" data-rel-ponto="${p.id}">
        <strong style="font-size:0.88rem; color:var(--gold);">${p.titulo}</strong>
        <p style="font-size:0.875rem; color:var(--muted);">${p.linha || "Ponto Cantado"}</p>
      </div>
    `).join("");
    pontosEl.querySelectorAll("[data-rel-ponto]").forEach(c => {
      c.addEventListener("click", () => {
        const ponto = _pontos.find(x => x.id === c.dataset.relPonto);
        if (ponto) {
          _pontoAtivo = ponto;
          document.getElementById("ver-ponto-titulo").textContent = ponto.titulo;
          document.getElementById("ver-ponto-orixa").textContent = ponto.orixa||"";
          document.getElementById("ver-ponto-linha").textContent = ponto.linha ? "Linha: "+ponto.linha : "";
          document.getElementById("ver-ponto-letra").textContent = ponto.letra||"";
          document.getElementById("ver-ponto-obs").textContent = ponto.obs ? "Obs: "+ponto.obs : "";
          openModal("modal-ver-ponto");
        }
      });
    });
  } else {
    pontosEl.innerHTML = `<p style="font-size:0.875rem; color:var(--muted);">Nenhum ponto cadastrado para este Orixá.</p>`;
  }
}

document.getElementById("btn-novo-orixa").addEventListener("click", () => {
  document.getElementById("modal-orixa-title").textContent = "Novo Orixá";
  ["orixa-id","orixa-nome","orixa-saudacao","orixa-trono","orixa-cores","orixa-elemento","orixa-oferendas","orixa-data-festiva","orixa-santo","orixa-dominios","orixa-desc"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("orixa-dia").value = "";
  openModal("modal-orixa");
});
document.getElementById("btn-cancelar-orixa").addEventListener("click", () => closeModal("modal-orixa"));
document.getElementById("btn-salvar-orixa").addEventListener("click", async () => {
  const id = document.getElementById("orixa-id").value;
  const data = {
    nome: document.getElementById("orixa-nome").value.trim(),
    saudacao: document.getElementById("orixa-saudacao").value.trim(),
    trono: document.getElementById("orixa-trono").value.trim(),
    dia: document.getElementById("orixa-dia").value,
    cores: document.getElementById("orixa-cores").value.trim(),
    elemento: document.getElementById("orixa-elemento").value.trim(),
    oferendas: document.getElementById("orixa-oferendas").value.trim(),
    dataFestiva: document.getElementById("orixa-data-festiva").value.trim(),
    santo: document.getElementById("orixa-santo").value.trim(),
    dominios: document.getElementById("orixa-dominios").value.trim(),
    desc: document.getElementById("orixa-desc").value.trim(),
  };
  if (!data.nome) { alert("Informe o nome do Orixá."); return; }
  id ? await updateDoc(doc(db, "orixas", id), data) : await addDoc(collection(db, "orixas"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-orixa"); await loadOrixas();
});
document.getElementById("btn-editar-orixa-detalhe").addEventListener("click", () => {
  const o = _orixaAtivo; if (!o) return;
  document.getElementById("modal-orixa-title").textContent = "Editar Orixá";
  document.getElementById("orixa-id").value = o.id;
  document.getElementById("orixa-nome").value = o.nome;
  document.getElementById("orixa-saudacao").value = o.saudacao || "";
  document.getElementById("orixa-trono").value = o.trono || "";
  document.getElementById("orixa-dia").value = o.dia || "";
  document.getElementById("orixa-cores").value = o.cores || "";
  document.getElementById("orixa-elemento").value = o.elemento || "";
  document.getElementById("orixa-oferendas").value = o.oferendas || "";
  document.getElementById("orixa-data-festiva").value = o.dataFestiva || "";
  document.getElementById("orixa-santo").value = o.santo || "";
  document.getElementById("orixa-dominios").value = o.dominios || "";
  document.getElementById("orixa-desc").value = o.desc || "";
  openModal("modal-orixa");
});
document.getElementById("btn-deletar-orixa-detalhe").addEventListener("click", async () => {
  if (!_orixaAtivo || !confirm(`Excluir "${_orixaAtivo.nome}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "orixas", _orixaAtivo.id)); await loadOrixas();
});

// ══════════════════════════════════════════════════
// DATAS SAGRADAS
// ══════════════════════════════════════════════════
const DATAS_VISIVEL = false;   // mude para true quando as datas sagradas estiverem conferidas
let _datas = [];
const MESES = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

async function loadDatas() {
  const snap = await getDocs(query(collection(db, "datasagradas"), orderBy("criadoEm", "desc")));
  _datas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  _datas.forEach(x => { if (/^Ano Novo de Umbanda/i.test(x.nome || "")) x.nome = "Ano Novo"; });   // nome mostrado: só "Ano Novo"
  if (!DATAS_VISIVEL) _datas = [];   // escondidas por enquanto: os dados continuam guardados
  document.querySelectorAll('.nav-item[data-page="datas"], .bottom-mais-item[data-bpage="datas"]').forEach(el => { el.hidden = !DATAS_VISIVEL; });
  if (DATAS_VISIVEL) secaoVazia("datas", !_datas.length);
  const bl = document.getElementById("btn-limpar-datas"); if (bl) bl.hidden = !(_isAdmin && _datas.length);
  renderDatas();
  atualizarAgenda();
}

function parseMes(dataStr) {
  if (!dataStr) return 99;
  const parts = dataStr.split("/");
  return parts.length >= 2 ? parseInt(parts[1], 10) : 99;
}

function renderDatas() {
  const el = document.getElementById("lista-datas");
  if (!_datas.length) { el.innerHTML = `<div class="empty-state"><p>Nenhuma data sagrada cadastrada ainda.</p></div>`; return; }
  const grupos = {};
  _datas.forEach(d => { const mes = parseMes(d.data); if (!grupos[mes]) grupos[mes] = []; grupos[mes].push(d); });
  Object.values(grupos).forEach(l => l.sort((x, y) => (parseInt(String(x.data).split("/")[0], 10) || 0) - (parseInt(String(y.data).split("/")[0], 10) || 0)));   // dentro do mês, pelo dia
  el.innerHTML = Object.keys(grupos).map(Number).sort((a,b)=>a-b).map(mes => `
    <div class="datas-mes-grupo">
      <div class="datas-mes-titulo">${mes <= 12 ? MESES[mes-1] : "Sem mês definido"}</div>
      ${grupos[mes].map(d => `
        <div class="data-item">
          <div class="data-badge">${d.data || "—"}</div>
          <div class="data-info">
            <strong>${d.nome}</strong>
            <span>${[d.orixa, d.santo, d.tipo].filter(Boolean).join(" · ")}</span>
            ${d.desc ? `<p style="font-size:0.875rem;color:var(--muted);margin-top:.2rem;">${d.desc}</p>` : ""}
          </div>
          ${_isAdmin ? `<details class="data-menu">
            <summary aria-label="Mais opções de ${escHtml(d.nome || "")}">⋯</summary>
            <div class="data-menu-lista">
              <button type="button" data-edit-dt="${d.id}">Editar</button>
              <button type="button" class="apagar" data-del-dt="${d.id}">Apagar</button>
            </div>
          </details>` : ""}
        </div>
      `).join("")}
    </div>
  `).join("");
  el.querySelectorAll("[data-edit-dt]").forEach(btn => btn.addEventListener("click", () => editarData(btn.dataset.editDt)));
  el.querySelectorAll("[data-del-dt]").forEach(btn => btn.addEventListener("click", () => deletarData(btn.dataset.delDt)));
}

document.getElementById("btn-limpar-datas")?.addEventListener("click", async () => {
  const n = _datas.length; if (!n) return;
  const r = prompt(`Isto apaga as ${n} datas sagradas para todos e não dá para desfazer.\nPara confirmar, digite APAGAR:`);
  if ((r || "").trim().toUpperCase() !== "APAGAR") return;
  const b = document.getElementById("btn-limpar-datas"); b.disabled = true; b.textContent = "Apagando...";
  try { for (const d of [..._datas]) await deleteDoc(doc(db, "datasagradas", d.id)); } catch (e) { alert("Parou no meio: " + (e.code || e.message) + ". Toque de novo para continuar."); }
  b.disabled = false; b.textContent = "Apagar todas as datas…";
  await loadDatas();
});
document.getElementById("btn-nova-data").addEventListener("click", () => {
  document.getElementById("modal-data-title").textContent = "Nova Data Sagrada";
  ["data-id","data-nome","data-data","data-santo","data-desc"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("data-orixa").value = ""; document.getElementById("data-tipo").value = "";
  openModal("modal-data");
});
document.getElementById("btn-cancelar-data").addEventListener("click", () => closeModal("modal-data"));
document.getElementById("btn-salvar-data").addEventListener("click", async () => {
  const id = document.getElementById("data-id").value;
  const data = {
    nome: document.getElementById("data-nome").value.trim(),
    data: document.getElementById("data-data").value.trim(),
    orixa: document.getElementById("data-orixa").value,
    santo: document.getElementById("data-santo").value.trim(),
    tipo: document.getElementById("data-tipo").value,
    desc: document.getElementById("data-desc").value.trim(),
  };
  if (!data.nome) { alert("Informe o nome da data."); return; }
  id ? await updateDoc(doc(db, "datasagradas", id), data) : await addDoc(collection(db, "datasagradas"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-data"); await loadDatas();
});
function editarData(id) {
  const d = _datas.find(x => x.id === id); if (!d) return;
  document.getElementById("modal-data-title").textContent = "Editar Data Sagrada";
  document.getElementById("data-id").value = d.id; document.getElementById("data-nome").value = d.nome;
  document.getElementById("data-data").value = d.data||""; document.getElementById("data-orixa").value = d.orixa||"";
  document.getElementById("data-santo").value = d.santo||""; document.getElementById("data-tipo").value = d.tipo||"";
  document.getElementById("data-desc").value = d.desc||""; openModal("modal-data");
}
async function deletarData(id) {
  const d = _datas.find(x => x.id === id);
  if (!d || !confirm(`Excluir "${d.nome}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "datasagradas", id)); await loadDatas();
}

// ══════════════════════════════════════════════════
// PONTOS CANTADOS
// ══════════════════════════════════════════════════
let _pontos = [], _pontoAtivo = null;
let _linhaPontoAtiva = "";
let _fontSizePonto = 1.1; // rem

// Pastas de pontos: cada pessoa cria as suas (ex.: "Pontos que gosto", "Quero decorar").
// Ficam neste aparelho; com o login, passam para a conta.
const CHAVE_PASTAS = "terreiro_pastas";
function getPastas() {
  try { const p = JSON.parse(localStorage.getItem(CHAVE_PASTAS)); if (Array.isArray(p)) return p; } catch (e) {}
  let antigos = [];
  try { antigos = JSON.parse(localStorage.getItem("terreiro_fav_pontos") || "[]"); } catch (e) {}
  const iniciais = [
    { id: "p" + Date.now(), nome: "Pontos que gosto", pontos: antigos },
    { id: "p" + (Date.now() + 1), nome: "Quero decorar", pontos: [] }
  ];
  localStorage.setItem(CHAVE_PASTAS, JSON.stringify(iniciais));
  return iniciais;
}
function salvarPastas(pastas) {
  localStorage.setItem(CHAVE_PASTAS, JSON.stringify(pastas));
  atualizarPastasUI();
}
function getFavPontos() { return [...new Set(getPastas().flatMap(p => p.pontos))]; }   // guardado em qualquer pasta
function criarPasta(nome) {
  nome = (nome || "").trim(); if (!nome) return null;
  const pastas = getPastas(); const nova = { id: "p" + Date.now() + Math.floor(Math.random() * 1000), nome, pontos: [] };
  pastas.push(nova); salvarPastas(pastas); return nova;
}
function alternarNaPasta(pastaId, pontoId) {
  const pastas = getPastas(); const p = pastas.find(x => x.id === pastaId); if (!p) return;
  p.pontos = p.pontos.includes(pontoId) ? p.pontos.filter(x => x !== pontoId) : [...p.pontos, pontoId];
  salvarPastas(pastas);
}
function atualizarPastasUI() {
  if (typeof renderPerfil === "function") renderPerfil();
  const sel = document.getElementById("filtro-pasta-pontos");
  if (sel) {
    const atual = _pastaFiltro;
    sel.innerHTML = `<option value="">Todos os pontos</option>` + getPastas().map(p => `<option value="${escHtml(p.id)}">${escHtml(p.nome)} (${p.pontos.length})</option>`).join("");
    sel.value = getPastas().some(p => p.id === atual) ? atual : ""; _pastaFiltro = sel.value;
  }
  if (_pontoAtivo) { const b = document.getElementById("btn-fav-ponto"); if (b) { const f = getFavPontos().includes(_pontoAtivo.id); b.classList.toggle("active", f); b.textContent = f ? "★" : "☆"; } }
  if (_pontos.length) filtrarPontos();
  renderListaPastasModal();
}
function renderListaPastasModal() {
  const box = document.getElementById("pastas-lista");
  if (!box || !_pontoAtivo || !document.getElementById("modal-pastas").classList.contains("open")) return;
  box.innerHTML = getPastas().map(p => `<label class="pasta-opcao"><input type="checkbox" data-pasta="${escHtml(p.id)}" ${p.pontos.includes(_pontoAtivo.id) ? "checked" : ""}><span>${escHtml(p.nome)}</span></label>`).join("")
    || `<p class="card-meta">Você ainda não tem pastas. Crie uma abaixo.</p>`;
  box.querySelectorAll("input[data-pasta]").forEach(i => i.addEventListener("change", () => alternarNaPasta(i.dataset.pasta, _pontoAtivo.id)));
}
let _pastaFiltro = "";

const _normTitulo = t => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

async function loadPontos() {
  // 1) pontos cadastrados no banco (precisam de login; funcionam offline pelo cache do Firestore)
  let doBanco = [];
  try {
    const snap = await getDocs(query(collection(db, "pontos"), orderBy("criadoEm", "desc")));
    doBanco = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn("Pontos do banco indisponíveis:", e); }

  // 2) pontos que já vêm junto com o app (data/pontos.json) — ficam no cache e abrem sem internet
  let base = [];
  try {
    const r = await fetch("data/pontos.json");
    if (r.ok) base = (await r.json()).pontos || [];
  } catch (e) { console.warn("pontos.json indisponível:", e); }

  const jaTem = new Set(doBanco.map(p => _normTitulo(p.titulo)));
  _pontos = [...doBanco, ...base.filter(p => !jaTem.has(_normTitulo(p.titulo)))];
  filtrarPontos();
}

function renderPontos(lista) {
  const el = document.getElementById("lista-pontos");
  const cont = document.getElementById("pontos-contagem");
  if (cont) cont.textContent = `${lista.length} ${lista.length === 1 ? "ponto" : "pontos"}${lista.length !== _pontos.length ? " de " + _pontos.length : ""}`;
  const favs = getFavPontos();
  if (!lista.length) {
    el.innerHTML = `<div class="empty-state"><p>${_pastaFiltro ? "Nenhum ponto nesta pasta (com este filtro)." : "Nenhum ponto encontrado."}</p></div>`;
    return;
  }
  el.innerHTML = lista.map(p => {
    const isFav = favs.includes(p.id);
    return `
    <div class="card" style="cursor:pointer;" data-id="${p.id}" data-tipo="ponto">
      <div style="display:flex; justify-content:space-between; align-items:flex-start;">
        <div class="card-title">${p.titulo}</div>
        <button type="button" class="ponto-star${isFav ? " on" : ""}" data-star="${escHtml(p.id)}" aria-label="${isFav ? "Gerenciar pastas deste ponto" : "Guardar ponto"}" aria-pressed="${isFav}">${isFav ? '★' : '☆'}</button>
      </div>
      <div class="card-meta">${[p.orixa, p.linha].filter(Boolean).join(" · ")}</div>
      <div class="ponto-letra">${(p.letra||"").substring(0,120)}${(p.letra||"").length>120?"...":""}</div>
    </div>
  `}).join("");

  el.querySelectorAll("[data-star]").forEach(b => b.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const p = _pontos.find(x => x.id === b.dataset.star); if (!p) return;
    if (getFavPontos().includes(p.id)) { _pontoAtivo = p; document.getElementById("pastas-ponto").textContent = p.titulo; openModal("modal-pastas"); renderListaPastasModal(); return; }
    const pasta = getPastas()[0]; if (!pasta) return;
    alternarNaPasta(pasta.id, p.id); avisoSalvo("Guardado em " + pasta.nome + " ✓");
  }));
  el.querySelectorAll("[data-tipo='ponto']").forEach(card => {
    card.addEventListener("click", () => {
      const p = _pontos.find(x => x.id === card.dataset.id); if (!p) return;
      _pontoAtivo = p; lembrarUltimo("ponto", p.id, p.titulo);
      document.getElementById("ver-ponto-titulo").textContent = p.titulo;
      document.getElementById("ver-ponto-orixa").textContent = p.orixa||"";
      document.getElementById("ver-ponto-linha").textContent = p.linha ? "Linha: "+p.linha : "";
      document.getElementById("ver-ponto-letra").textContent = p.letra||"";
      document.getElementById("ver-ponto-obs").textContent = p.obs ? "Obs: "+p.obs : "";
      
      const favBtn = document.getElementById("btn-fav-ponto");
      const isFav = getFavPontos().includes(p.id);
      favBtn.classList.toggle("active", isFav);
      favBtn.textContent = isFav ? "★" : "☆";

      const pode = podeEditar(_userRole, "curimba") && !String(p.id).startsWith("base-");
      ["btn-editar-ponto-modal","btn-deletar-ponto-modal"].forEach(id => { document.getElementById(id).style.display = pode ? "" : "none"; });
      openModal("modal-ver-ponto");
    });
  });
}

function filtrarPontos() {
  const q = (document.getElementById("search-pontos")?.value || "").toLowerCase();
  const favs = getFavPontos();
  
  let resultado = _pontos.filter(p => {
    const matchBusca = !q || (p.titulo||"").toLowerCase().includes(q) ||
                             (p.orixa||"").toLowerCase().includes(q) ||
                             (p.linha||"").toLowerCase().includes(q) ||
                             (p.letra||"").toLowerCase().includes(q);
    
    const matchFav = !_pastaFiltro || (getPastas().find(x => x.id === _pastaFiltro)?.pontos || []).includes(p.id);

    let matchLinha = true;
    if (_linhaPontoAtiva && p.categoria) {
      matchLinha = p.categoria === _linhaPontoAtiva;
    } else if (_linhaPontoAtiva) {
      const textoCompleto = `${p.orixa||""} ${p.linha||""} ${p.titulo||""}`.toLowerCase();
      if (_linhaPontoAtiva === "Abertura / Defumação") {
        matchLinha = textoCompleto.includes("abertura") || textoCompleto.includes("defuma") || textoCompleto.includes("hino") || textoCompleto.includes("chamada");
      } else if (_linhaPontoAtiva === "Exu & Pomba Gira") {
        matchLinha = textoCompleto.includes("exu") || textoCompleto.includes("pomba") || textoCompleto.includes("laroyê") || textoCompleto.includes("tranca") || textoCompleto.includes("marabô");
      } else if (_linhaPontoAtiva === "Oxóssi & Caboclos") {
        matchLinha = textoCompleto.includes("oxóssi") || textoCompleto.includes("oxossi") || textoCompleto.includes("caboclo") || textoCompleto.includes("mata") || textoCompleto.includes("pena");
      } else if (_linhaPontoAtiva === "Xangô & Iansã") {
        matchLinha = textoCompleto.includes("xangô") || textoCompleto.includes("xango") || textoCompleto.includes("iansã") || textoCompleto.includes("iansa") || textoCompleto.includes("oyá") || textoCompleto.includes("trovão");
      } else if (_linhaPontoAtiva === "Iemanjá & Oxum") {
        matchLinha = textoCompleto.includes("iemanjá") || textoCompleto.includes("iemanja") || textoCompleto.includes("oxum") || textoCompleto.includes("mar") || textoCompleto.includes("rio") || textoCompleto.includes("sereia");
      } else if (_linhaPontoAtiva === "Pretos Velhos") {
        matchLinha = textoCompleto.includes("preto") || textoCompleto.includes("preta") || textoCompleto.includes("vovó") || textoCompleto.includes("vovô") || textoCompleto.includes("congo") || textoCompleto.includes("angola") || textoCompleto.includes("aruanda");
      } else if (_linhaPontoAtiva === "Baianos & Boiadeiros") {
        matchLinha = textoCompleto.includes("baiano") || textoCompleto.includes("baiana") || textoCompleto.includes("boiadeiro") || textoCompleto.includes("laço") || textoCompleto.includes("sertão") || textoCompleto.includes("zé");
      } else if (_linhaPontoAtiva === "Marinheiros") {
        matchLinha = textoCompleto.includes("marinheiro") || textoCompleto.includes("marujo") || textoCompleto.includes("maré") || textoCompleto.includes("navio");
      } else if (_linhaPontoAtiva === "Encerramento") {
        matchLinha = textoCompleto.includes("subida") || textoCompleto.includes("despedida") || textoCompleto.includes("encerramento") || textoCompleto.includes("fechamento");
      } else {
        matchLinha = textoCompleto.includes(_linhaPontoAtiva.toLowerCase());
      }
    }

    return matchBusca && matchFav && matchLinha;
  });

  renderPontos(resultado);
}

// Filtro por linha: lista montada com as categorias que existem de verdade
function montarFiltroLinhas() {
  const sel = document.getElementById("filtro-linha-pontos"); if (!sel) return;
  const cont = {}; _pontos.forEach(p => { if (p.categoria) cont[p.categoria] = (cont[p.categoria] || 0) + 1; });
  const ordem = Object.keys(cont).sort((a, b) => a.localeCompare(b, "pt-BR"));
  sel.innerHTML = `<option value="">Todas as linhas</option>` + ordem.map(c => `<option value="${escHtml(c)}">${escHtml(c)} (${cont[c]})</option>`).join("");
  sel.value = ordem.includes(_linhaPontoAtiva) ? _linhaPontoAtiva : ""; _linhaPontoAtiva = sel.value;
}
document.getElementById("filtro-linha-pontos")?.addEventListener("change", (e) => { _linhaPontoAtiva = e.target.value; filtrarPontos(); });
document.getElementById("search-pontos")?.setAttribute("enterkeyhint", "search");

const btnFavPonto = document.getElementById("btn-fav-ponto");
if (btnFavPonto) {
  btnFavPonto.addEventListener("click", () => {
    if (!_pontoAtivo) return;
    document.getElementById("pastas-ponto").textContent = _pontoAtivo.titulo;
    openModal("modal-pastas"); renderListaPastasModal();
  });
}
document.getElementById("pastas-criar")?.addEventListener("click", () => {
  const inp = document.getElementById("pastas-nova-nome"); const nova = criarPasta(inp.value);
  if (nova && _pontoAtivo) alternarNaPasta(nova.id, _pontoAtivo.id);   // já guarda o ponto aberto na pasta nova
  inp.value = ""; renderListaPastasModal();
});
document.getElementById("pastas-pronto")?.addEventListener("click", () => closeModal("modal-pastas"));
document.getElementById("filtro-pasta-pontos")?.addEventListener("change", (e) => { _pastaFiltro = e.target.value; filtrarPontos(); });

// Controles de fonte da letra do ponto
document.getElementById("btn-fonte-maior")?.addEventListener("click", () => {
  if (_fontSizePonto < 1.8) {
    _fontSizePonto += 0.15;
    document.getElementById("ver-ponto-letra").style.fontSize = `${_fontSizePonto}rem`;
  }
});
document.getElementById("btn-fonte-menor")?.addEventListener("click", () => {
  if (_fontSizePonto > 0.85) {
    _fontSizePonto -= 0.15;
    document.getElementById("ver-ponto-letra").style.fontSize = `${_fontSizePonto}rem`;
  }
});

// ── Wake Lock (Manter Tela Acesa durante o Ponto) ──
let _wakeLock = null;
const btnWakeLock = document.getElementById("btn-wake-lock");
if (btnWakeLock) {
  btnWakeLock.addEventListener("click", async () => {
    if ('wakeLock' in navigator) {
      try {
        if (_wakeLock !== null) {
          await _wakeLock.release();
          _wakeLock = null;
          btnWakeLock.classList.remove("active");
          document.getElementById("label-wake-lock").textContent = "Manter Tela Acesa";
        } else {
          _wakeLock = await navigator.wakeLock.request('screen');
          btnWakeLock.classList.add("active");
          document.getElementById("label-wake-lock").textContent = "Tela Acesa (Ativo)";
          _wakeLock.addEventListener('release', () => {
            _wakeLock = null;
            btnWakeLock.classList.remove("active");
            document.getElementById("label-wake-lock").textContent = "Manter Tela Acesa";
          });
        }
      } catch (err) {
        console.warn("Wake lock error:", err);
      }
    } else {
      alert("Seu navegador não suporta a função de manter a tela acesa.");
    }
  });
}

// ── Auto-Scroll da Letra do Ponto ──
let _autoScrollTimer = null;
const btnAutoScroll = document.getElementById("btn-auto-scroll");
if (btnAutoScroll) {
  btnAutoScroll.addEventListener("click", () => {
    const modalEl = document.querySelector("#modal-ver-ponto .modal");
    if (!modalEl) return;
    if (_autoScrollTimer) {
      clearInterval(_autoScrollTimer);
      _autoScrollTimer = null;
      btnAutoScroll.classList.remove("active");
      document.getElementById("label-auto-scroll").textContent = "Auto-Scroll";
    } else {
      btnAutoScroll.classList.add("active");
      document.getElementById("label-auto-scroll").textContent = "Pausar Scroll";
      _autoScrollTimer = setInterval(() => {
        modalEl.scrollTop += 1;
        if (modalEl.scrollTop + modalEl.clientHeight >= modalEl.scrollHeight) {
          clearInterval(_autoScrollTimer);
          _autoScrollTimer = null;
          btnAutoScroll.classList.remove("active");
          document.getElementById("label-auto-scroll").textContent = "Auto-Scroll";
        }
      }, 50);
    }
  });
}

// ── Compartilhar no WhatsApp ──
const btnShareWhatsapp = document.getElementById("btn-share-whatsapp");
if (btnShareWhatsapp) {
  btnShareWhatsapp.addEventListener("click", () => {
    if (!_pontoAtivo) return;
    const msg = `*${_pontoAtivo.titulo}*\n${_pontoAtivo.orixa ? "Orixá: " + _pontoAtivo.orixa + "\n" : ""}${_pontoAtivo.linha ? "Linha: " + _pontoAtivo.linha + "\n\n" : "\n"}${_pontoAtivo.letra}\n\n_Templo Pai Tuiamissu — Umbanda Sagrada_`;
    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
    window.open(url, "_blank");
  });
}

document.getElementById("search-pontos")?.addEventListener("input", filtrarPontos);
document.getElementById("btn-novo-ponto").addEventListener("click", () => {
  document.getElementById("modal-ponto-title").textContent = "Novo Ponto Cantado";
  ["ponto-id","ponto-titulo","ponto-linha","ponto-letra","ponto-obs"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("ponto-orixa").value = ""; openModal("modal-ponto");
});
document.getElementById("btn-cancelar-ponto").addEventListener("click", () => closeModal("modal-ponto"));
document.getElementById("btn-salvar-ponto").addEventListener("click", async () => {
  const id = document.getElementById("ponto-id").value;
  const data = {
    titulo: document.getElementById("ponto-titulo").value.trim(),
    orixa: document.getElementById("ponto-orixa").value,
    linha: document.getElementById("ponto-linha").value.trim(),
    letra: document.getElementById("ponto-letra").value.trim(),
    obs: document.getElementById("ponto-obs").value.trim(),
  };
  if (!data.titulo) { alert("Informe o título do ponto."); return; }
  id ? await updateDoc(doc(db, "pontos", id), data) : await addDoc(collection(db, "pontos"), { ...data, criadoEm: serverTimestamp() });
  if (!id) await publicarAviso({ titulo: "Ponto novo: " + data.titulo, texto: [data.orixa, data.linha].filter(Boolean).join(" · ") + (data.orixa || data.linha ? "\n" : "") + "Já está na aba Pontos Cantados.", tipo: "ponto" });
  closeModal("modal-ponto"); closeModal("modal-ver-ponto"); await loadPontos();
});
document.getElementById("btn-fechar-ver-ponto").addEventListener("click", () => closeModal("modal-ver-ponto"));
document.getElementById("btn-editar-ponto-modal").addEventListener("click", () => {
  const p = _pontoAtivo; if (!p) return;
  document.getElementById("modal-ponto-title").textContent = "Editar Ponto";
  document.getElementById("ponto-id").value = p.id; document.getElementById("ponto-titulo").value = p.titulo;
  document.getElementById("ponto-orixa").value = p.orixa||""; document.getElementById("ponto-linha").value = p.linha||"";
  document.getElementById("ponto-letra").value = p.letra||""; document.getElementById("ponto-obs").value = p.obs||"";
  closeModal("modal-ver-ponto"); openModal("modal-ponto");
});
document.getElementById("btn-deletar-ponto-modal").addEventListener("click", async () => {
  if (!_pontoAtivo || !confirm(`Excluir "${_pontoAtivo.titulo}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "pontos", _pontoAtivo.id)); closeModal("modal-ver-ponto"); await loadPontos();
});

// ══════════════════════════════════════════════════
// CALENDÁRIO UNIFICADO (Giras, Orixás, Limpezas, Aniversários)
// ══════════════════════════════════════════════════
let _eventos = [];
let _calTipoAtivo = "";
let _calVerMais = false;

async function loadEventos() {
  const snap = await getDocs(query(collection(db, "eventos"), orderBy("data", "asc")));
  _eventos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderCalendarioUnificado();
  renderProximosEventos();
  atualizarAgenda();
}

function getBadgeCalendario(tipo) {
  const t = (tipo || "").toLowerCase();
  if (t.includes("gira") || t.includes("festa")) return `<span class="cal-badge cal-badge-gira">${tipo}</span>`;
  if (t.includes("orixá") || t.includes("orixa")) return `<span class="cal-badge cal-badge-orixa">${tipo}</span>`;
  if (t.includes("limpeza") || t.includes("mutirão")) return `<span class="cal-badge cal-badge-limpeza">${tipo}</span>`;
  if (t.includes("aniversário") || t.includes("aniversario")) return `<span class="cal-badge cal-badge-aniversario">${tipo}</span>`;
  return `<span class="cal-badge" style="background:rgba(0,0,0,0.06); color:var(--text);">${tipo || "Evento"}</span>`;
}

// As giras da casa são sempre às segundas: aparecem sozinhas nas próximas semanas,
// sem ninguém precisar cadastrar uma a uma. Um evento de gira cadastrado na mesma data tem prioridade.
const NOME_GIRA_SEMANAL = "Gira de segunda";
function eventosComGiras(semanas = 12) {
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const cadastradas = new Set(_eventos.filter(e => categorizarTipoEvento(e.tipo) === "gira").map(e => e.data));
  return [..._eventos].sort((a, b) => (a.data || "").localeCompare(b.data || ""));
}

function renderCalendarioUnificado() {
  const el = document.getElementById("lista-eventos");
  if (!el) return;

  // Unifica eventos diretos com as tarefas de limpeza e datas de orixás
  let unificados = [];

  // 1. Eventos cadastrados
  eventosComGiras().forEach(ev => {
    unificados.push({
      id: ev.id,
      nome: ev.nome,
      data: ev.data,
      tipo: ev.tipo || "Gira",
      categoriaCal: categorizarTipoEvento(ev.tipo),
      desc: ev.desc || "",
      editavel: !ev.virtual
    });
  });

  // 2. Tarefas de limpeza como eventos do calendário
  _limpeza.forEach(lp => {
    if (lp.data) {
      unificados.push({
        id: "lp_" + lp.id,
        nome: `Limpeza: ${lp.tarefa}`,
        data: lp.data,
        tipo: "Limpeza",
        categoriaCal: "limpeza",
        desc: `${lp.resp ? "Responsável: " + lp.resp + " · " : ""}${lp.feito ? "Status: Concluído" : "Status: Pendente"}${lp.obs ? " · " + lp.obs : ""}`,
        editavel: false
      });
    }
  });

  // Ordenar cronologicamente
  unificados.sort((a, b) => (a.data || "").localeCompare(b.data || ""));

  // Filtrar por tipo
  if (_calTipoAtivo) {
    unificados = unificados.filter(item => item.categoriaCal === _calTipoAtivo);
  }

  if (!unificados.length) {
    el.innerHTML = `<div class="empty-state"><p>Nenhum evento encontrado nesta categoria.</p></div>`;
    return;
  }

  // um cartão por dia, com tudo o que acontece nele
  const porDia = new Map();
  unificados.forEach(ev => { if (!porDia.has(ev.data)) porDia.set(ev.data, []); porDia.get(ev.data).push(ev); });
  let dias = [...porDia.entries()];
  const total = dias.length;
  if (!_calVerMais) dias = dias.slice(0, 6);
  el.innerHTML = dias.map(([data, evs]) => {
    const d = deIso(data);
    const titulo = data ? `${SEMANA_NOME[d.getDay()]}, ${fmtDate(data)}` : "Sem data";
    return `<div class="card cal-card-dia">
      <div class="cal-card-data">${titulo}</div>
      ${evs.map(ev => `<div class="cal-linha">
        <div class="cal-linha-texto">
          <div class="cal-linha-nome"><strong>${ev.nome}</strong> ${getBadgeCalendario(ev.tipo)}</div>
          ${ev.desc ? `<p class="cal-linha-desc">${ev.desc}</p>` : ""}
        </div>
        ${(ev.editavel && _isAdmin) ? `<div class="cal-linha-acoes">
          <button class="btn btn-secondary btn-sm" data-edit-ev="${ev.id}">Editar</button>
          <button class="btn btn-danger btn-sm" data-del-ev="${ev.id}" aria-label="Excluir">✕</button>
        </div>` : ""}
      </div>`).join("")}
    </div>`;
  }).join("") + (total > 6 ? `<button type="button" class="btn btn-secondary cal-ver-mais" id="cal-ver-mais">${_calVerMais ? "Mostrar menos" : "Ver mais datas (" + (total - 6) + ")"}</button>` : "");
  document.getElementById("cal-ver-mais")?.addEventListener("click", () => { _calVerMais = !_calVerMais; renderCalendarioUnificado(); });

  el.querySelectorAll("[data-edit-ev]").forEach(btn => btn.addEventListener("click", () => editarEvento(btn.dataset.editEv)));
  el.querySelectorAll("[data-del-ev]").forEach(btn => btn.addEventListener("click", () => deletarEvento(btn.dataset.delEv)));
}

function categorizarTipoEvento(tipo) {
  const t = (tipo || "").toLowerCase();
  if (t.includes("gira") || t.includes("festa")) return "gira";
  if (t.includes("orixá") || t.includes("orixa")) return "orixa";
  if (t.includes("limpeza") || t.includes("mutirão")) return "limpeza";
  if (t.includes("aniversário") || t.includes("aniversario")) return "aniversario";
  return "gira";
}

// Filtros do Calendário
document.querySelectorAll("#calendario-filtros-bar .filter-pill").forEach(pill => {
  pill.addEventListener("click", () => {
    document.querySelectorAll("#calendario-filtros-bar .filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    _calTipoAtivo = pill.dataset.calTipo;
    renderCalendarioUnificado();
  });
});

function renderProximosEventos() {
  const el = document.getElementById("proximos-eventos");
  if (!el) return;
  const hoje = paraIso(new Date());
  const giras = eventosComGiras().filter(e => e.data >= hoje && categorizarTipoEvento(e.tipo) === "gira").slice(0, 4);
  if (!giras.length) { el.innerHTML = `<p style="color:var(--muted);font-size:.875rem;">Sem giras marcadas.</p>`; return; }
  el.innerHTML = giras.map(ev => {
    const d = deIso(ev.data);
    const limpa = "";
    return `<div class="gira-linha">
      <span class="gira-data"><b>${String(d.getDate()).padStart(2,"0")}</b>/${String(d.getMonth()+1).padStart(2,"0")}</span>
      <span class="gira-info"><strong>${escHtml(ev.nome)}</strong><small>${SEMANA_NOME[d.getDay()]} · ${textoDias(diasAte(ev.data))}${limpa ? " · " + limpa : ""}</small></span>
    </div>`;
  }).join("");
}

function abrirNovoEvento() {
  document.getElementById("modal-evento-title").textContent = "Novo Evento";
  ["evento-id","evento-nome","evento-desc"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("evento-data").value = ""; document.getElementById("evento-tipo").value = "";
  openModal("modal-evento");
}
document.getElementById("btn-cancelar-evento").addEventListener("click", () => closeModal("modal-evento"));
document.getElementById("btn-salvar-evento").addEventListener("click", async () => {
  const id = document.getElementById("evento-id").value;
  const data = {
    nome: document.getElementById("evento-nome").value.trim(),
    data: document.getElementById("evento-data").value,
    tipo: document.getElementById("evento-tipo").value,
    desc: document.getElementById("evento-desc").value.trim(),
  };
  if (!data.nome) { alert("Informe o nome do evento."); return; }
  id ? await updateDoc(doc(db, "eventos", id), data) : await addDoc(collection(db, "eventos"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-evento"); await loadEventos();
});
function editarEvento(id) {
  const ev = _eventos.find(x => x.id === id); if (!ev) return;
  document.getElementById("modal-evento-title").textContent = "Editar Evento";
  document.getElementById("evento-id").value = ev.id; document.getElementById("evento-nome").value = ev.nome;
  document.getElementById("evento-data").value = ev.data||""; document.getElementById("evento-tipo").value = ev.tipo||"";
  document.getElementById("evento-desc").value = ev.desc||""; openModal("modal-evento");
}
async function deletarEvento(id) {
  const ev = _eventos.find(x => x.id === id);
  if (!ev || !confirm(`Excluir "${ev.nome}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "eventos", id)); await loadEventos();
}

// ══════════════════════════════════════════════════
// LIMPEZA
// ══════════════════════════════════════════════════
let _limpeza = [];
let _apenasMinhasTarefas = false;

async function loadLimpeza() {
  const snap = await getDocs(query(collection(db, "limpeza"), orderBy("data", "asc")));
  _limpeza = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderLimpeza();
  renderMinhasEscalasHome();
  renderCalendarioUnificado();   // a limpeza também aparece no calendário
  atualizarAgenda();
}

function renderMinhasEscalasHome() {
  const el = document.getElementById("minhas-escalas-home");
  if (!el) return;
  if (!_currentUser) {
    el.innerHTML = `<p style="color:var(--muted);font-size:0.875rem;">Faça login para ver suas escalas.</p>`;
    return;
  }
  const userEmail = (_currentUser.email || "").toLowerCase();
  const minhas = _limpeza.filter(t => !t.feito && (t.resp || "").toLowerCase().includes(userEmail));
  if (!minhas.length) {
    el.innerHTML = `<p style="color:var(--muted);font-size:0.875rem;">Nenhuma tarefa pendente atribuída a você. Axé!</p>`;
    return;
  }
  el.innerHTML = minhas.slice(0, 4).map(t => `
    <div class="event-item">
      <div class="event-date">${fmtDate(t.data) || "Geral"}</div>
      <div class="event-info">
        <strong>${t.tarefa}</strong>
        <span>${t.freq || "Escala de Limpeza"}</span>
      </div>
    </div>
  `).join("");
}

function renderLimpeza() {
  const el = document.getElementById("lista-limpeza");
  let filtrada = _limpeza;
  if (_apenasMinhasTarefas && _currentUser) {
    const userEmail = (_currentUser.email || "").toLowerCase();
    filtrada = _limpeza.filter(t => (t.resp || "").toLowerCase().includes(userEmail));
  }
  if (!filtrada.length) {
    el.innerHTML = `<div class="empty-state"><p>${_apenasMinhasTarefas ? "Você não tem escalas de limpeza atribuídas no momento." : "Nenhuma tarefa cadastrada ainda."}</p></div>`;
    return;
  }
  el.innerHTML = filtrada.map(t => `
    <div class="card" style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;">
      <div style="flex:1;">
        <div class="card-title">${t.tarefa}</div>
        <div class="card-meta">${t.resp ? t.resp+" · " : ""}${fmtDate(t.data)}${t.freq ? " · "+t.freq : ""}</div>
        ${t.obs ? `<p style="font-size:0.875rem;color:var(--muted);">${t.obs}</p>` : ""}
      </div>
      <div style="display:flex;flex-direction:column;align-items:flex-end;gap:.5rem;flex-shrink:0;">
        <button class="btn limpe-status ${t.feito ? "status-feito":"status-pendente"}" data-toggle="${t.id}">
          ${t.feito ? "✓ Feito" : "Pendente"}
        </button>
        ${podeEditar(_userRole,"limpeza") ? `<div style="display:flex;gap:.4rem;">
          <button class="btn btn-secondary" style="font-size:0.875rem;padding:.3rem .55rem;" data-edit-lp="${t.id}">Editar</button>
          <button class="btn btn-danger" style="font-size:0.875rem;padding:.3rem .55rem;" data-del-lp="${t.id}">✕</button>
        </div>` : ""}
      </div>
    </div>
  `).join("");
  el.querySelectorAll("[data-toggle]").forEach(btn => {
    btn.addEventListener("click", async () => {
      const t = _limpeza.find(x => x.id === btn.dataset.toggle); if (!t) return;
      await updateDoc(doc(db, "limpeza", t.id), { feito: !t.feito }); await loadLimpeza();
    });
  });
  el.querySelectorAll("[data-edit-lp]").forEach(btn => btn.addEventListener("click", () => editarLimpeza(btn.dataset.editLp)));
  el.querySelectorAll("[data-del-lp]").forEach(btn => btn.addEventListener("click", () => deletarLimpeza(btn.dataset.delLp)));
}

const btnMinhasTarefas = document.getElementById("btn-filtro-minhas-tarefas");
if (btnMinhasTarefas) {
  btnMinhasTarefas.addEventListener("click", () => {
    _apenasMinhasTarefas = !_apenasMinhasTarefas;
    btnMinhasTarefas.classList.toggle("active", _apenasMinhasTarefas);
    btnMinhasTarefas.classList.toggle("btn-primary", _apenasMinhasTarefas);
    btnMinhasTarefas.classList.toggle("btn-secondary", !_apenasMinhasTarefas);
    renderLimpeza();
  });
}

document.getElementById("btn-nova-limpeza").addEventListener("click", () => {
  document.getElementById("modal-limpeza-title").textContent = "Nova Tarefa de Limpeza";
  ["limpeza-id","limpeza-tarefa","limpeza-resp","limpeza-obs","limpeza-grupo"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("limpeza-data").value = ""; document.getElementById("limpeza-freq").value = "";
  openModal("modal-limpeza");
});
document.getElementById("btn-cancelar-limpeza").addEventListener("click", () => closeModal("modal-limpeza"));
document.getElementById("btn-salvar-limpeza").addEventListener("click", async () => {
  const id = document.getElementById("limpeza-id").value;
  const data = {
    tarefa: document.getElementById("limpeza-tarefa").value.trim(),
    resp:   document.getElementById("limpeza-resp").value.trim(),
    data:   document.getElementById("limpeza-data").value,
    grupo:  document.getElementById("limpeza-grupo").value,
    freq:   document.getElementById("limpeza-freq").value,
    obs:    document.getElementById("limpeza-obs").value.trim(),
  };
  if (!data.tarefa) { alert("Informe a tarefa."); return; }
  id ? await updateDoc(doc(db, "limpeza", id), data) : await addDoc(collection(db, "limpeza"), { ...data, feito: false, criadoEm: serverTimestamp() });
  if (data.resp) await notificarResponsavel(data.resp, data.tarefa, data.data);
  closeModal("modal-limpeza"); await loadLimpeza();
});
async function notificarResponsavel(email, tarefa, dataStr) {
  try {
    const snap = await getDocs(query(collection(db, "membros"), where("email","==",email)));
    if (snap.empty) return;
    const uid = snap.docs[0].id;
    await addDoc(collection(db, "notificacoes"), {
      uid, texto: `Tarefa de limpeza atribuída: "${tarefa}"${dataStr ? " para "+fmtDate(dataStr) : ""}.`, lida: false, criadoEm: serverTimestamp()
    });
    if (_currentUser && _currentUser.uid === uid) loadNotifBadge(uid);
  } catch (e) { /* silencioso */ }
}
function editarLimpeza(id) {
  const t = _limpeza.find(x => x.id === id); if (!t) return;
  document.getElementById("modal-limpeza-title").textContent = "Editar Tarefa";
  document.getElementById("limpeza-id").value = t.id; document.getElementById("limpeza-tarefa").value = t.tarefa;
  document.getElementById("limpeza-resp").value = t.resp||""; document.getElementById("limpeza-data").value = t.data||""; document.getElementById("limpeza-grupo").value = t.grupo||"";
  document.getElementById("limpeza-freq").value = t.freq||""; document.getElementById("limpeza-obs").value = t.obs||"";
  openModal("modal-limpeza");
}
async function deletarLimpeza(id) {
  const t = _limpeza.find(x => x.id === id);
  if (!t || !confirm(`Excluir "${t.tarefa}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "limpeza", id)); await loadLimpeza();
}

// ══════════════════════════════════════════════════
// ENSINAMENTOS COM SUBCATEGORIAS
// ══════════════════════════════════════════════════
let _ensinamentos = [], _ensinamentoAtivo = null;
let _subcatEnsinamentoAtiva = "";

async function loadEnsinamentos() {
  let doBanco = [];
  try {
    const snap = await getDocs(query(collection(db, "ensinamentos"), orderBy("criadoEm", "desc")));
    doBanco = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (e) { console.warn("Ensinamentos do banco indisponíveis:", e); }
  // os textos do grupo ficam no banco (só a corrente liberada lê); mais novos primeiro pela data da publicação
  doBanco.forEach(e => { if (e.categoria === CAT_PAI2) e.categoria = CAT_PAI; });   // uma só seção do Pai Yolando
  _ensinamentos = doBanco.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
  filtrarEnsinamentos();
}

const fmtDataIso = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? d.split("-").reverse().join("/") : "";
let _ensLimite = 10;
function previaEnsinamento(e) {
  const tit = (e.titulo || "").trim().toLowerCase();
  const linhas = (e.conteudo || "").split(/\n+/).map(l => l.trim()).filter(l => l && l.toLowerCase() !== tit && !/^https?:\/\//.test(l));
  const stem = tit.replace(/[….\s]+$/, "");
  if (linhas.length > 1 && stem.length > 20 && linhas[0].toLowerCase().startsWith(stem)) linhas.shift();   // título cortado do 1º parágrafo: não repete
  let t = linhas.join(" ").replace(/\s+/g, " ");
  if (t.length <= 170) return t;
  t = t.slice(0, 170); const i = t.lastIndexOf(" ");
  return (i > 90 ? t.slice(0, i) : t).replace(/[,;:.\s]+$/, "") + "…";
}
function minutosLeitura(e) { return Math.max(1, Math.round((e.conteudo || "").split(/\s+/).length / 180)); }
function renderEnsinamentos(lista, modo = "indice") {
  const el = document.getElementById("lista-ensinamentos");
  if (!el) return;
  const card = (e, comCat) => `
    <article class="ens-card" role="button" tabindex="0" data-id="${escHtml(e.id)}" data-tipo="ensinamento">
      <h3 class="ens-titulo">${escHtml(e.titulo)}</h3>
      <div class="ens-meta">${escHtml([e.categoria || "Geral", e.autor, fmtDataIso(e.data)].filter(Boolean).join(" · "))}</div>
      <p class="ens-previa">${escHtml(previaEnsinamento(e))}</p>
    </article>`;
  if (modo === "indice") {
    // tela inicial: só as categorias, como quadradinhos
    const grupos = {};
    lista.forEach(e => (grupos[e.categoria || "Geral"] ||= []).push(e));
    el.innerHTML = `<div class="ens-categorias">${Object.keys(grupos).sort((x, y) => ordemCat(x) - ordemCat(y) || x.localeCompare(y, "pt-BR")).map(c => `
      <button class="ens-categoria${ordemCat(c) < 1 ? " ens-categoria-pai" : ""}" data-cat="${escHtml(c)}"><b>${escHtml(c)}</b><span>${grupos[c].length} ${grupos[c].length === 1 ? "texto" : "textos"}</span></button>`).join("")}</div>`;
    el.querySelectorAll(".ens-categoria").forEach(b => b.addEventListener("click", () => abrirCategoriaEns(b.dataset.cat)));
  } else if (modo === "pagina") {
    // página de uma categoria: voltar + cartões
    el.innerHTML = `<button class="btn btn-secondary btn-sm" id="btn-ens-voltar">← Todas as categorias</button>
      <h2 class="ens-pagina-titulo">${escHtml(_ensCategoria)}</h2>
      <p class="card-meta" style="margin-bottom:.75rem;">${lista.length} ${lista.length === 1 ? "texto" : "textos"}</p>
      <div class="ens-cartoes">${lista.map(e => card(e, false)).join("")}</div>`;
    document.getElementById("btn-ens-voltar").addEventListener("click", () => { _ensCategoria = ""; filtrarEnsinamentos(); });
  } else {
    if (!lista.length) { el.innerHTML = `<div class="empty-state"><p>Nenhum ensinamento encontrado.</p></div>`; return; }
    const visiveis = lista.slice(0, _ensLimite);
    el.innerHTML = `<div class="ens-cartoes">${visiveis.map(e => card(e, true)).join("")}</div>` +
      (lista.length > visiveis.length ? `<button class="btn btn-secondary btn-full" id="btn-ens-mais" style="margin-top:.75rem;">Ver mais (${lista.length - visiveis.length})</button>` : "");
    document.getElementById("btn-ens-mais")?.addEventListener("click", () => { _ensLimite += 10; renderEnsinamentos(lista, "busca"); });
  }

  el.querySelectorAll("[data-tipo='ensinamento']").forEach(card => {
    card.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); card.click(); } });
    card.addEventListener("click", () => {
      const e = _ensinamentos.find(x => x.id === card.dataset.id); if (!e) return;
      _ensinamentoAtivo = e; lembrarUltimo("ensinamento", e.id, e.titulo);
      document.getElementById("ver-ensinamento-titulo").textContent = e.titulo;
      const catEl = document.getElementById("ver-ensinamento-cat");
      catEl.textContent = [e.categoria, fmtDataIso(e.data)].filter(Boolean).join(" · ");
      const autorEl = document.getElementById("ver-ensinamento-autor");
      if (autorEl) { autorEl.textContent = e.autor || ""; autorEl.style.display = e.autor ? "" : "none"; autorEl.className = "card-meta"; }
      
      const fotoEl = document.getElementById("ver-ensinamento-foto");
      if (fotoEl) {
        if (e.foto) {
          fotoEl.src = e.foto;
          fotoEl.style.display = "block";
        } else {
          fotoEl.style.display = "none";
        }
      }

      document.getElementById("ver-ensinamento-conteudo").textContent = e.conteudo||"";
      ["btn-editar-ensinamento-modal","btn-deletar-ensinamento-modal"].forEach(id => {
        document.getElementById(id).style.display = _isAdmin ? "" : "none";
      });
      openModal("modal-ver-ensinamento");
    });
  });
}

const CAT_PAI = "Ensinamentos do Pai Yolando", CAT_PAI2 = "Compartilhados pelo Pai Yolando";
const ordemCat = (c) => c === CAT_PAI ? 0 : c === "Outros textos do grupo" ? 3 : 2;   // seção especial: o que o Pai Yolando deixou escrito
let _ensCategoria = "";
function filtrarEnsinamentos() {
  const norm = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const q = norm(document.getElementById("search-ensinamentos")?.value || "").trim();
  const c = document.getElementById("ensinamentos-contagem");
  let resultado = _ensinamentos;
  if (q) resultado = _ensinamentos.filter(e => norm(e.titulo).includes(q) || norm(e.conteudo).includes(q) || norm(e.autor).includes(q));
  else if (_ensCategoria) resultado = _ensinamentos.filter(e => e.categoria === _ensCategoria);
  if (c) c.textContent = q ? `${resultado.length} ${resultado.length === 1 ? "resultado" : "resultados"} para a busca` : (_ensCategoria ? "" : `${_ensinamentos.length} ensinamentos em ${new Set(_ensinamentos.map(e => e.categoria)).size} categorias`);
  renderEnsinamentos(resultado, q ? "busca" : (_ensCategoria ? "pagina" : "indice"));
}
function abrirCategoriaEns(cat) { _ensCategoria = cat; _ensLimite = 1000; filtrarEnsinamentos(); window.scrollTo(0, 0); document.getElementById("main-content")?.scrollTo?.(0, 0); }

// Subcategorias de Ensinamentos
document.querySelectorAll("#ensinamentos-subcats-bar .filter-pill").forEach(pill => {
  pill.addEventListener("click", () => {
    document.querySelectorAll("#ensinamentos-subcats-bar .filter-pill").forEach(p => p.classList.remove("active"));
    pill.classList.add("active");
    _subcatEnsinamentoAtiva = pill.dataset.subcat;
    filtrarEnsinamentos();
  });
});

document.getElementById("search-ensinamentos")?.addEventListener("input", () => { _ensLimite = 10; filtrarEnsinamentos(); });
document.getElementById("btn-novo-ensinamento").addEventListener("click", () => {
  document.getElementById("modal-ensinamento-title").textContent = "Novo Ensinamento & História";
  ["ensinamento-id","ensinamento-titulo","ensinamento-conteudo","ensinamento-foto"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.value = "";
  });
  document.getElementById("ensinamento-cat").value = ""; openModal("modal-ensinamento");
});
document.getElementById("btn-cancelar-ensinamento").addEventListener("click", () => closeModal("modal-ensinamento"));
document.getElementById("btn-salvar-ensinamento").addEventListener("click", async () => {
  const id = document.getElementById("ensinamento-id").value;
  const data = {
    titulo: document.getElementById("ensinamento-titulo").value.trim(),
    categoria: document.getElementById("ensinamento-cat").value,
    foto: (document.getElementById("ensinamento-foto")?.value || "").trim(),
    conteudo: document.getElementById("ensinamento-conteudo").value.trim(),
  };
  if (!data.titulo) { alert("Informe o título."); return; }
  id ? await updateDoc(doc(db, "ensinamentos", id), data) : await addDoc(collection(db, "ensinamentos"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-ensinamento"); closeModal("modal-ver-ensinamento"); await loadEnsinamentos();
});
document.getElementById("btn-fechar-ver-ensinamento").addEventListener("click", () => closeModal("modal-ver-ensinamento"));
document.getElementById("btn-editar-ensinamento-modal").addEventListener("click", () => {
  const e = _ensinamentoAtivo; if (!e) return;
  document.getElementById("modal-ensinamento-title").textContent = "Editar Ensinamento & História";
  document.getElementById("ensinamento-id").value = e.id;
  document.getElementById("ensinamento-titulo").value = e.titulo;
  document.getElementById("ensinamento-cat").value = e.categoria||"";
  const fotoInput = document.getElementById("ensinamento-foto");
  if (fotoInput) fotoInput.value = e.foto || "";
  document.getElementById("ensinamento-conteudo").value = e.conteudo||"";
  closeModal("modal-ver-ensinamento"); openModal("modal-ensinamento");
});
document.getElementById("btn-deletar-ensinamento-modal").addEventListener("click", async () => {
  if (!_ensinamentoAtivo || !confirm(`Excluir "${_ensinamentoAtivo.titulo}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "ensinamentos", _ensinamentoAtivo.id)); closeModal("modal-ver-ensinamento"); await loadEnsinamentos();
});

// ══════════════════════════════════════════════════
// ERVAS & BANHOS
// ══════════════════════════════════════════════════
let _ervas = [], _ervaAtiva = null;


// ── Tipos de banho (do compilado "Ervas e Banhos de Ervas - Nosso Terreiro") ──
// Só o que está escrito no compilado. "tipo" liga o banho às ervas quentes/mornas/frias.
const TIPOS_BANHO = [
  { id: "descarrego", nome: "Banho de descarrego", tipo: "Quente",
    desc: "Feito com ervas quentes, que limpam e eliminam energias negativas. Usado em banhos de descarrego e no dia da gira.",
    nota: "Em um dos posts, orienta-se não jogar sobre a cabeça. Faça do pescoço para baixo." },
  { id: "energizacao", nome: "Banho de energização (equilíbrio)", tipo: "Morna",
    desc: "Feito com ervas mornas, que reenergizam depois da limpeza. Pode ser usado no dia a dia, e as ervas podem ser usadas sozinhas, sem combinação." },
  { id: "especifico", nome: "Banho com ervas frias (específico)", tipo: "Fria",
    desc: "Feito com ervas frias, que atuam depois de limpar e equilibrar: mediunidade, bons fluidos, prosperidade, fitoterapia.",
    nota: "Um post orienta preparar o banho de sábado, antes da gira, com duas ervas frias." }
];
const _norm = (t) => (t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function ervasDoBanho(b) {
  if (b.ervas) return b.ervas.map(n => _ervas.find(e => _norm(e.nome) === _norm(n))).filter(Boolean);
  return _ervas.filter(e => (e.categoria || "").includes(b.tipo));
}
function banhosDaErva(e) {
  return TIPOS_BANHO.filter(b => b.ervas ? b.ervas.some(n => _norm(n) === _norm(e.nome)) : (e.categoria || "").includes(b.tipo)).map(b => b.nome);
}
function renderBanhos() {
  const el = document.getElementById("lista-banhos"); if (!el) return;
  const q = _norm(document.getElementById("search-banhos")?.value || "").trim();
  const tipo = document.getElementById("filtro-banhos")?.value || "";
  const vis = TIPOS_BANHO.map(b => ({ b, ervas: ervasDoBanho(b) })).filter(({ b, ervas }) =>
    (!tipo || b.tipo === tipo || ervas.some(e => (e.categoria || "").includes(tipo))) &&
    (!q || _norm(b.nome + " " + b.desc).includes(q) || ervas.some(e => _norm(e.nome).includes(q))));
  if (!vis.length) { el.innerHTML = `<p class="card-meta" style="padding-bottom:1rem;">Nenhum banho encontrado.</p>`; return; }
  el.innerHTML = vis.map(({ b, ervas }) => {
    return `<details class="orixa-acordeao banho-tipo" ${(q || tipo) ? "open" : ""}>
      <summary>${escHtml(b.nome)} <span class="card-meta">${ervas.length} ervas</span></summary>
      <p>${escHtml(b.desc)}</p>
      ${b.nota ? `<p class="card-meta" style="padding-bottom:.75rem;">${escHtml(b.nota)}</p>` : ""}
      <div class="banho-ervas">${ervas.filter(e => (!tipo || (e.categoria || "").includes(tipo)) && (!q || _norm(e.nome).includes(q) || _norm(b.nome + " " + b.desc).includes(q))).map(e => `<button type="button" class="banho-erva" data-erva="${escHtml(e.id)}">${escHtml(e.nome)}</button>`).join("")}</div>
    </details>`;
  }).join("");
  el.querySelectorAll("[data-erva]").forEach(b => b.addEventListener("click", () => {
    const e = _ervas.find(x => x.id === b.dataset.erva); if (!e) return;
    _ervaAtiva = e;
    document.getElementById("ver-erva-nome").textContent = e.nome;
    document.getElementById("ver-erva-meta").textContent = [e.categoria, e.orixa].filter(Boolean).join(" · ");
    document.getElementById("ver-erva-ingredientes").textContent = e.ingredientes || "—";
    document.getElementById("ver-erva-modo").textContent = e.modo || "—";
    document.getElementById("ver-erva-obs").textContent = e.obs || "";
    ["btn-editar-erva-modal", "btn-deletar-erva-modal"].forEach(id => { document.getElementById(id).style.display = _isAdmin ? "" : "none"; });
    mostrarFotoErva(e); openModal("modal-ver-erva");
  }));
}
document.getElementById("search-banhos")?.addEventListener("input", renderBanhos);
document.getElementById("filtro-banhos")?.addEventListener("change", renderBanhos);
document.querySelectorAll(".banhos-aba").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll(".banhos-aba").forEach(x => { x.classList.toggle("active", x === b); x.setAttribute("aria-selected", String(x === b)); });
  document.getElementById("banhos-layout").dataset.aba = b.dataset.aba;
}));

async function loadErvas() {
  const snap = await getDocs(query(collection(db, "ervas"), orderBy("criadoEm", "desc")));
  _ervas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  renderErvas(_ervas);
  montarFiltroOrixaErvas();
  renderBanhos();
}

function renderErvas(lista) {
  const el = document.getElementById("lista-ervas");
  if (!lista.length) { el.innerHTML = `<div class="empty-state"><p>Nenhuma erva encontrada.</p></div>`; return; }
  el.innerHTML = lista.map(e => `
    <div class="card erva-card" style="cursor:pointer;" data-id="${e.id}" data-tipo="erva">
      ${e.foto ? `<img class="erva-miniatura" src="${escHtml(e.foto)}" alt="" loading="lazy">` : `<div class="erva-miniatura erva-sem-foto" aria-hidden="true">${escHtml((e.nome || "?").charAt(0).toUpperCase())}</div>`}
      <div class="erva-card-texto">
      <div class="card-title">${e.nome}</div>
      <div class="card-meta">${[e.categoria, e.orixa].filter(Boolean).join(" · ")}</div>
      ${e.ingredientes ? `<p style="font-size:0.875rem;color:var(--muted);margin-top:.4rem;">${e.ingredientes.substring(0,100)}${e.ingredientes.length>100?"...":""}</p>` : ""}
      ${e.categoria ? `<span class="erva-tag">${e.categoria}</span>` : ""}
      </div>
    </div>
  `).join("");
  el.querySelectorAll("[data-tipo='erva']").forEach(card => {
    card.addEventListener("click", () => {
      const e = _ervas.find(x => x.id === card.dataset.id); if (!e) return;
      _ervaAtiva = e;
      document.getElementById("ver-erva-nome").textContent = e.nome;
      document.getElementById("ver-erva-meta").textContent = [e.categoria, e.orixa].filter(Boolean).join(" · ");
      document.getElementById("ver-erva-ingredientes").textContent = e.ingredientes||"—";
      document.getElementById("ver-erva-modo").textContent = e.modo||"—";
      document.getElementById("ver-erva-obs").textContent = e.obs||"";
      ["btn-editar-erva-modal","btn-deletar-erva-modal"].forEach(id => { document.getElementById(id).style.display = _isAdmin ? "" : "none"; });
      mostrarFotoErva(e);
      openModal("modal-ver-erva");
    });
  });
}

function mostrarFotoErva(e) {
  const ocultar = (id, vazio) => { const el = document.getElementById(id); if (el?.parentElement) el.parentElement.hidden = vazio; };
  ocultar("ver-erva-ingredientes", !e.ingredientes); ocultar("ver-erva-modo", !e.modo);
  const usos = banhosDaErva(e); document.getElementById("ver-erva-usos").textContent = usos.join("; ");
  ocultar("ver-erva-usos", !usos.length);
  const fig = document.getElementById("ver-erva-fig");
  fig.hidden = !e.foto;
  if (e.foto) {
    document.getElementById("ver-erva-foto").src = e.foto; document.getElementById("ver-erva-foto").alt = e.nome;
    document.getElementById("ver-erva-credito").textContent = e.fotoCredito ? "Foto: " + e.fotoCredito : "";
  }
}
let _ervaFotoNova = null;   // null = não mexeu; "" = remover; texto = nova foto
function mostrarPrevFotoErva(src) {
  const img = document.getElementById("erva-foto-prev");
  img.hidden = !src; if (src) img.src = src;
  document.getElementById("erva-foto-tirar").hidden = !src;
}
document.getElementById("erva-foto-input")?.addEventListener("change", async (ev) => {
  const f = ev.target.files[0]; if (!f) return;
  try { _ervaFotoNova = await reduzirFoto(f, 640); mostrarPrevFotoErva(_ervaFotoNova); } catch (e) { alert("Não consegui usar essa imagem."); }
});
document.getElementById("erva-foto-tirar")?.addEventListener("click", () => { _ervaFotoNova = ""; document.getElementById("erva-foto-input").value = ""; mostrarPrevFotoErva(""); });

function montarFiltroOrixaErvas() {
  const sel = document.getElementById("filtro-ervas-orixa"); if (!sel) return;
  const nomes = [...new Set(_ervas.flatMap(e => (e.orixa || "").split(",").map(x => x.trim()).filter(Boolean)))].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const atual = sel.value;
  sel.innerHTML = `<option value="">Todos os orixás</option>` + nomes.map(n => `<option>${escHtml(n)}</option>`).join("");
  sel.value = nomes.includes(atual) ? atual : "";
}
function filtrarErvas() {
  const cat = document.getElementById("filtro-ervas").value.toLowerCase();
  const ori = document.getElementById("filtro-ervas-orixa")?.value || "";
  const q = _norm(document.getElementById("search-ervas").value);
  renderErvas(_ervas.filter(e => (!cat || (e.categoria||"").toLowerCase().includes(cat)) &&
    (!ori || (e.orixa || "").split(",").map(x => x.trim()).includes(ori)) &&
    (!q || _norm(e.nome).includes(q) || _norm(e.ingredientes).includes(q))));
}
document.getElementById("filtro-ervas-orixa")?.addEventListener("change", filtrarErvas);
document.getElementById("filtro-ervas").addEventListener("change", filtrarErvas);
document.getElementById("search-ervas").addEventListener("input", filtrarErvas);

document.getElementById("btn-nova-erva").addEventListener("click", () => {
  document.getElementById("modal-erva-title").textContent = "Nova Erva / Banho";
  ["erva-id","erva-nome","erva-ingredientes","erva-modo","erva-obs"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("erva-cat").value = ""; document.getElementById("erva-orixa").value = "";
  _ervaFotoNova = null; mostrarPrevFotoErva(""); document.getElementById("erva-foto-credito").value = "";
  openModal("modal-erva");
});
document.getElementById("btn-cancelar-erva").addEventListener("click", () => closeModal("modal-erva"));
document.getElementById("btn-salvar-erva").addEventListener("click", async () => {
  const id = document.getElementById("erva-id").value;
  const data = {
    nome: document.getElementById("erva-nome").value.trim(),
    categoria: document.getElementById("erva-cat").value,
    orixa: document.getElementById("erva-orixa").value,
    ingredientes: document.getElementById("erva-ingredientes").value.trim(),
    modo: document.getElementById("erva-modo").value.trim(),
    obs: document.getElementById("erva-obs").value.trim(),
    fotoCredito: document.getElementById("erva-foto-credito").value.trim(),
  };
  if (_ervaFotoNova !== null) data.foto = _ervaFotoNova;
  if (!data.nome) { alert("Informe o nome."); return; }
  id ? await updateDoc(doc(db, "ervas", id), data) : await addDoc(collection(db, "ervas"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-erva"); closeModal("modal-ver-erva"); await loadErvas();
});
document.getElementById("btn-fechar-ver-erva").addEventListener("click", () => closeModal("modal-ver-erva"));
document.getElementById("btn-editar-erva-modal").addEventListener("click", () => {
  const e = _ervaAtiva; if (!e) return;
  document.getElementById("modal-erva-title").textContent = "Editar Erva / Banho";
  _ervaFotoNova = null; mostrarPrevFotoErva(e.foto || ""); document.getElementById("erva-foto-credito").value = e.fotoCredito || "";
  document.getElementById("erva-id").value = e.id; document.getElementById("erva-nome").value = e.nome;
  document.getElementById("erva-cat").value = e.categoria||""; document.getElementById("erva-orixa").value = e.orixa||"";
  document.getElementById("erva-ingredientes").value = e.ingredientes||""; document.getElementById("erva-modo").value = e.modo||"";
  document.getElementById("erva-obs").value = e.obs||""; closeModal("modal-ver-erva"); openModal("modal-erva");
});
document.getElementById("btn-deletar-erva-modal").addEventListener("click", async () => {
  if (!_ervaAtiva || !confirm(`Excluir "${_ervaAtiva.nome}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "ervas", _ervaAtiva.id)); closeModal("modal-ver-erva"); await loadErvas();
});

// ══════════════════════════════════════════════════
// REZAS & ORAÇÕES
// ══════════════════════════════════════════════════
let _rezas = [], _rezaAtiva = null;

async function loadRezas() {
  const snap = await getDocs(query(collection(db, "rezas"), orderBy("criadoEm", "desc")));
  _rezas = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  secaoVazia("rezas", !_rezas.length);
  renderRezas(_rezas);
}

function renderRezas(lista) {
  const el = document.getElementById("lista-rezas");
  if (!lista.length) { el.innerHTML = `<div class="empty-state"><p>Nenhuma reza ou oração cadastrada ainda.</p></div>`; return; }
  el.innerHTML = lista.map(r => `
    <div class="card" style="cursor:pointer;margin-bottom:.75rem;" data-id="${r.id}" data-tipo="reza">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;">
        <div>
          <div class="card-title">${r.titulo}</div>
          <div class="card-meta">${[r.categoria,r.orixa].filter(Boolean).join(" · ")}</div>
        </div>
        ${r.categoria ? `<span class="erva-tag">${r.categoria}</span>` : ""}
      </div>
      <div class="reza-card-texto">${(r.texto||"").substring(0,160)}${(r.texto||"").length>160?"...":""}</div>
    </div>
  `).join("");
  el.querySelectorAll("[data-tipo='reza']").forEach(card => {
    card.addEventListener("click", () => {
      const r = _rezas.find(x => x.id === card.dataset.id); if (!r) return;
      _rezaAtiva = r;
      document.getElementById("ver-reza-titulo").textContent = r.titulo;
      document.getElementById("ver-reza-meta").textContent = [r.categoria,r.orixa].filter(Boolean).join(" · ");
      document.getElementById("ver-reza-texto").textContent = r.texto||"";
      document.getElementById("ver-reza-ocasiao").textContent = r.ocasiao ? "Quando usar: "+r.ocasiao : "";
      ["btn-editar-reza-modal","btn-deletar-reza-modal"].forEach(id => { document.getElementById(id).style.display = _isAdmin ? "" : "none"; });
      openModal("modal-ver-reza");
    });
  });
}

function filtrarRezas() {
  const cat = document.getElementById("filtro-rezas").value.toLowerCase();
  const q = document.getElementById("search-rezas").value.toLowerCase();
  renderRezas(_rezas.filter(r => (!cat || (r.categoria||"").toLowerCase().includes(cat)) && (!q || r.titulo.toLowerCase().includes(q) || (r.texto||"").toLowerCase().includes(q))));
}
document.getElementById("filtro-rezas").addEventListener("change", filtrarRezas);
document.getElementById("search-rezas").addEventListener("input", filtrarRezas);

document.getElementById("btn-nova-reza").addEventListener("click", () => {
  document.getElementById("modal-reza-title").textContent = "Nova Reza / Oração";
  ["reza-id","reza-titulo","reza-texto","reza-ocasiao"].forEach(id => document.getElementById(id).value = "");
  document.getElementById("reza-cat").value = ""; document.getElementById("reza-orixa").value = "";
  openModal("modal-reza");
});
document.getElementById("btn-cancelar-reza").addEventListener("click", () => closeModal("modal-reza"));
document.getElementById("btn-salvar-reza").addEventListener("click", async () => {
  const id = document.getElementById("reza-id").value;
  const data = {
    titulo: document.getElementById("reza-titulo").value.trim(),
    categoria: document.getElementById("reza-cat").value,
    orixa: document.getElementById("reza-orixa").value,
    texto: document.getElementById("reza-texto").value.trim(),
    ocasiao: document.getElementById("reza-ocasiao").value.trim(),
  };
  if (!data.titulo) { alert("Informe o título."); return; }
  id ? await updateDoc(doc(db, "rezas", id), data) : await addDoc(collection(db, "rezas"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-reza"); closeModal("modal-ver-reza"); await loadRezas();
});
document.getElementById("btn-fechar-ver-reza").addEventListener("click", () => closeModal("modal-ver-reza"));
document.getElementById("btn-editar-reza-modal").addEventListener("click", () => {
  const r = _rezaAtiva; if (!r) return;
  document.getElementById("modal-reza-title").textContent = "Editar Reza / Oração";
  document.getElementById("reza-id").value = r.id; document.getElementById("reza-titulo").value = r.titulo;
  document.getElementById("reza-cat").value = r.categoria||""; document.getElementById("reza-orixa").value = r.orixa||"";
  document.getElementById("reza-texto").value = r.texto||""; document.getElementById("reza-ocasiao").value = r.ocasiao||"";
  closeModal("modal-ver-reza"); openModal("modal-reza");
});
document.getElementById("btn-deletar-reza-modal").addEventListener("click", async () => {
  if (!_rezaAtiva || !confirm(`Excluir "${_rezaAtiva.titulo}"? Não dá para desfazer.`)) return;
  await deleteDoc(doc(db, "rezas", _rezaAtiva.id)); closeModal("modal-ver-reza"); await loadRezas();
});

// ══════════════════════════════════════════════════
// GRUPOS
// ══════════════════════════════════════════════════
let _grupos = [], _grupoAtivo = null, _grupoMembros = [];

async function loadGrupos() {
  const snap = await getDocs(query(collection(db, "grupos"), orderBy("criadoEm", "desc")));
  _grupos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  secaoVazia("grupos", !_grupos.length);
  renderGrupos();
}

function renderGrupos() {
  const el = document.getElementById("lista-grupos");
  if (!_grupos.length) { el.innerHTML = `<div class="empty-state"><p>Nenhum grupo criado ainda.</p></div>`; return; }
  el.innerHTML = _grupos.map(g => `
    <div class="card" style="cursor:pointer;" data-id="${g.id}" data-tipo="grupo">
      <div class="card-title">${g.nome}</div>
      ${g.desc ? `<div class="card-meta">${g.desc}</div>` : ""}
      <p style="font-size:0.875rem;color:var(--muted);margin-top:.4rem;">${(g.membrosEmails||[]).length} membro(s)</p>
    </div>
  `).join("");
  el.querySelectorAll("[data-tipo='grupo']").forEach(card => {
    card.addEventListener("click", () => {
      const g = _grupos.find(x => x.id === card.dataset.id); if (!g) return;
      abrirModalEditarGrupo(g);
    });
  });
}

function renderGrupoMembros() {
  const ul = document.getElementById("grupo-membros-lista");
  ul.innerHTML = _grupoMembros.map((m, i) => `
    <li style="display:flex;align-items:center;justify-content:space-between;padding:.3rem 0;border-bottom:1px solid var(--border);font-size:0.875rem;">
      <span>${m.email}</span>
      <button class="btn btn-danger" style="padding:.2rem .5rem;font-size:0.875rem;" data-rm-idx="${i}">✕</button>
    </li>
  `).join("");
  ul.querySelectorAll("[data-rm-idx]").forEach(btn => {
    btn.addEventListener("click", () => { _grupoMembros.splice(parseInt(btn.dataset.rmIdx,10),1); renderGrupoMembros(); });
  });
}

document.getElementById("btn-grupo-add-membro").addEventListener("click", async () => {
  const inp = document.getElementById("grupo-email-add");
  const email = inp.value.trim().toLowerCase();
  if (!email) return;
  if (_grupoMembros.find(m => m.email === email)) { alert("E-mail já na lista."); return; }
  let uid = null;
  try {
    const snap = await getDocs(query(collection(db, "membros"), where("email","==",email)));
    if (!snap.empty) uid = snap.docs[0].id;
  } catch (e) { /* silencioso */ }
  _grupoMembros.push({ email, uid });
  inp.value = "";
  renderGrupoMembros();
});

document.getElementById("btn-novo-grupo").addEventListener("click", () => {
  _grupoAtivo = null; _grupoMembros = [];
  document.getElementById("modal-grupo-title").textContent = "Novo Grupo";
  ["grupo-id","grupo-nome","grupo-desc","grupo-email-add"].forEach(id => document.getElementById(id).value = "");
  renderGrupoMembros(); openModal("modal-grupo");
});

function abrirModalEditarGrupo(g) {
  _grupoAtivo = g;
  _grupoMembros = (g.membrosEmails||[]).map((email,i) => ({ email, uid: (g.membrosUids||[])[i]||null }));
  document.getElementById("modal-grupo-title").textContent = "Editar Grupo";
  document.getElementById("grupo-id").value = g.id; document.getElementById("grupo-nome").value = g.nome;
  document.getElementById("grupo-desc").value = g.desc||""; document.getElementById("grupo-email-add").value = "";
  renderGrupoMembros(); openModal("modal-grupo");
}

document.getElementById("btn-cancelar-grupo").addEventListener("click", () => closeModal("modal-grupo"));
document.getElementById("btn-salvar-grupo").addEventListener("click", async () => {
  const id = document.getElementById("grupo-id").value;
  const nome = document.getElementById("grupo-nome").value.trim();
  if (!nome) { alert("Informe o nome do grupo."); return; }
  const data = {
    nome, desc: document.getElementById("grupo-desc").value.trim(),
    membrosEmails: _grupoMembros.map(m => m.email),
    membrosUids: _grupoMembros.map(m => m.uid||null),
  };
  id ? await updateDoc(doc(db, "grupos", id), data) : await addDoc(collection(db, "grupos"), { ...data, criadoEm: serverTimestamp() });
  closeModal("modal-grupo"); await loadGrupos();
});

// ══════════════════════════════════════════════════
// NOVO: REGÊNCIA DO DIA, FASE DA LUA & SABEDORIA
// ══════════════════════════════════════════════════

const DIAS_ORIXAS = [
  { dia: "Domingo", orixa: "Nanã & Oxalá", icon: "", cor: "Branco e Lilás" },
  { dia: "Segunda-feira", orixa: "Exu & Omulu / Obaluaê", icon: "", cor: "Preto, Vermelho e Branco/Preto" },
  { dia: "Terça-feira", orixa: "Ogum", icon: "", cor: "Azul escuro ou Vermelho" },
  { dia: "Quarta-feira", orixa: "Xangô & Iansã", icon: "", cor: "Marrom e Amarelo/Coral" },
  { dia: "Quinta-feira", orixa: "Oxóssi & Logunan", icon: "", cor: "Verde" },
  { dia: "Sexta-feira", orixa: "Oxalá", icon: "", cor: "Branco Imaculado" },
  { dia: "Sábado", orixa: "Iemanjá & Oxum", icon: "", cor: "Azul claro e Dourado" }
];

const FRASES_SABEDORIA = [
  "O silêncio é a prece que a alma faz quando busca a sabedoria dos mais velhos.",
  "Quem tem fé em seus guias nunca caminha sozinho no escuro.",
  "A Umbanda é a manifestação do espírito para a caridade com amor e humildade.",
  "Firme o seu pensamento no bem, pois o que você emana retorna multiplicado.",
  "Na força das matas e no cantar das águas encontramos o alento do coração.",
  "Respeite o chão sagrado que pisa e a espiritualidade abrirá todos os seus caminhos.",
  "A paciência é o maior fundamento de quem veste branco e busca a evolução."
];

function calcularFaseDaLua(date = new Date()) {
  // Cálculo simplificado de fase lunar baseado no ciclo sinódico (29.53 dias)
  const d = date.getDate();
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  let c = 0, e = 0, jd = 0, b = 0;
  if (m < 3) {
    // Ajuste de anos bissextos
  }
  // Algoritmo de Conway
  const year = y - (12 - m < 0 ? 0 : 0);
  const cycle = (year - 2000) * 11;
  const epact = (cycle + m + d) % 30;
  
  if (epact >= 0 && epact <= 3) return { nome: "Lua Nova", icon: "", dica: "Ideal para novos começos, plantio espiritual e firmezas de início." };
  if (epact > 3 && epact < 13) return { nome: "Lua Crescente", icon: "", dica: "Excelente para banhos de prosperidade, atração e fortalecimento de projetos." };
  if (epact >= 13 && epact <= 17) return { nome: "Lua Cheia", icon: "", dica: "Poder máximo! Excelente para consagrações, banhos de amor e firmezas com Iemanjá e Oxum." };
  return { nome: "Lua Minguante", icon: "", dica: "Perfeita para banhos de descarrego, banir energias densas e limpeza profunda." };
}

function initDashboardAxeWidgets() {
  const hoje = new Date();
  const diaSemana = hoje.getDay(); // 0 a 6
  const regencia = DIAS_ORIXAS[diaSemana];
  const lua = calcularFaseDaLua(hoje);

  // 1. Orixá do dia
  const elOrixaName = document.getElementById("today-orixa-name");
  const elOrixaIcon = document.getElementById("today-orixa-icon");
  if (elOrixaName && regencia) {
    elOrixaName.textContent = regencia.orixa;
    if (elOrixaIcon) elOrixaIcon.textContent = regencia.icon;
  }

  // 2. Fase da Lua
  const elMoonName = document.getElementById("today-moon-name");
  const elMoonIcon = document.getElementById("today-moon-icon");
  if (elMoonName && lua) {
    elMoonName.textContent = lua.nome;
    if (elMoonIcon) elMoonIcon.textContent = lua.icon;
  }

  // 3. Frase de Axé
  const elQuote = document.getElementById("daily-quote");
  if (elQuote) {
    const fraseIndex = Math.floor(Math.random() * FRASES_SABEDORIA.length);
    elQuote.textContent = `"${FRASES_SABEDORIA[fraseIndex]}"`;
  }

  // 4. Saudação Personalizada
  const elGreeting = document.getElementById("greeting-title");
  if (elGreeting && _currentUser) {
    const nome = (_currentUser.displayName || _currentUser.email || "").split("@")[0].split(" ")[0];
    const capitalizado = nome.charAt(0).toUpperCase() + nome.slice(1);
    elGreeting.textContent = `Saravá, ${capitalizado}! Que Oxalá abençoe seu dia.`;
  }
}

// ══════════════════════════════════════════════════
// AÇÕES RÁPIDAS (QUICK ACTIONS)
// ══════════════════════════════════════════════════

document.getElementById("qa-random-ponto")?.addEventListener("click", () => {
  if (!_pontos || !_pontos.length) { alert("Nenhum ponto carregado no momento."); return; }
  abrirVerPonto(_pontos[Math.floor(Math.random() * _pontos.length)]);
});




// ══════════════════════════════════════════════════
// BUSCA GLOBAL RÁPIDA (CMD+K / CTRL+K)
// ══════════════════════════════════════════════════

function abrirBuscaGlobal() {
  openModal("modal-global-search");
  const input = document.getElementById("global-search-input");
  if (input) {
    input.value = "";
    input.focus();
  }
  document.getElementById("global-search-results").innerHTML = `
    <p style="color:var(--muted); font-size:0.875rem; text-align:center; padding:1.5rem 0;">Digite ao menos 2 letras para pesquisar...</p>
  `;
}

document.getElementById("btn-open-search")?.addEventListener("click", abrirBuscaGlobal);
document.getElementById("btn-fechar-global-search")?.addEventListener("click", () => closeModal("modal-global-search"));

// Janelas: Esc fecha a de cima, clique no fundo fecha, e um X fica sempre à vista (mesmo em ponto longo)
document.querySelectorAll(".modal-overlay").forEach(ov => {
  const m = ov.querySelector(".modal");
  if (m && !m.querySelector(".modal-x")) {
    const x = document.createElement("button");
    x.type = "button"; x.className = "modal-x"; x.setAttribute("aria-label", "Fechar"); x.textContent = "✕";
    x.addEventListener("click", () => ov.classList.remove("open"));
    m.prepend(x);
  }
  ov.addEventListener("mousedown", (e) => { if (e.target === ov) ov.classList.remove("open"); });
});
window.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  const abertos = [...document.querySelectorAll(".modal-overlay.open")];
  if (abertos.length) { abertos[abertos.length - 1].classList.remove("open"); e.preventDefault(); }
});

// Atalho universal de teclado Ctrl+K ou Cmd+K
window.addEventListener("keydown", (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    abrirBuscaGlobal();
  }
});

// Busca: sem acento e sem maiúsculas; o resultado "mais igual" ao que foi digitado vem primeiro
const semAcento = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
function pontuar(q, titulo, ...outros) {
  const t = semAcento(titulo);
  if (t === q) return 100;
  if (t.startsWith(q)) return 80;
  if (t.split(/\s+/).some(w => w.startsWith(q))) return 70;
  if (t.includes(q)) return 60;
  if (outros.slice(0, 2).some(o => semAcento(o).includes(q))) return 40;
  if (outros.some(o => semAcento(o).includes(q))) return 20;
  return 0;
}
function abrirErvaDireta(ev) {
  _ervaAtiva = ev;
  document.getElementById("ver-erva-nome").textContent = ev.nome;
  document.getElementById("ver-erva-meta").textContent = [ev.categoria, ev.orixa].filter(Boolean).join(" · ");
  document.getElementById("ver-erva-ingredientes").textContent = ev.ingredientes||"—";
  document.getElementById("ver-erva-modo").textContent = ev.modo||"—";
  document.getElementById("ver-erva-obs").textContent = ev.obs||"";
  openModal("modal-ver-erva");
}
function abrirRezaDireta(r) {
  _rezaAtiva = r;
  document.getElementById("ver-reza-titulo").textContent = r.titulo;
  document.getElementById("ver-reza-meta").textContent = [r.categoria, r.orixa].filter(Boolean).join(" · ");
  document.getElementById("ver-reza-texto").textContent = r.texto||"—";
  document.getElementById("ver-reza-ocasiao").textContent = r.ocasiao ? "Quando usar: "+r.ocasiao : "";
  openModal("modal-ver-reza");
}
function abrirEnsinamentoPorBusca(e) {
  closeModal("modal-global-search");
  navegarPara("ensinamentos");
  _ensCategoria = e.categoria || ""; _ensLimite = 5000;
  const box = document.getElementById("search-ensinamentos"); if (box) box.value = "";
  filtrarEnsinamentos();
  setTimeout(() => document.querySelector(`#lista-ensinamentos [data-id="${CSS.escape(e.id)}"]`)?.click(), 200);
}

document.getElementById("global-search-input")?.addEventListener("input", (ev) => {
  const query = semAcento(ev.target.value).trim();
  const resContainer = document.getElementById("global-search-results");
  if (!resContainer) return;
  if (query.length < 2) {
    resContainer.innerHTML = `<p style="color:var(--muted); font-size:0.875rem; text-align:center; padding:1.5rem 0;">Digite ao menos 2 letras para pesquisar...</p>`;
    return;
  }
  const results = [];
  const add = (pts, r) => { if (pts > 0) results.push({ ...r, pts }); };

  (_orixas || []).forEach(o => add(pontuar(query, o.nome, o.saudacao, o.dominios) + 5, { tipo: "Orixá", titulo: o.nome, subtitulo: o.saudacao || o.dominios, handler: () => {
    closeModal("modal-global-search"); navegarPara("orixas"); abrirOrixa(o);
  }}));
  (_ervas || []).forEach(ev => add(pontuar(query, ev.nome, ev.categoria, ev.ingredientes), { tipo: "Erva / Banho", titulo: ev.nome, subtitulo: ev.categoria || ev.orixa, handler: () => {
    closeModal("modal-global-search"); abrirErvaDireta(ev);
  }}));
  (_pontos || []).forEach(p => add(pontuar(query, p.titulo, p.orixa, p.linha, p.letra), { tipo: "Ponto Cantado", titulo: p.titulo, subtitulo: p.orixa || p.linha, handler: () => {
    closeModal("modal-global-search"); abrirVerPonto(p);
  }}));
  (_rezas || []).forEach(r => add(pontuar(query, r.titulo, r.categoria, r.texto), { tipo: "Reza / Oração", titulo: r.titulo, subtitulo: r.categoria || r.orixa, handler: () => {
    closeModal("modal-global-search"); abrirRezaDireta(r);
  }}));
  (_ensinamentos || []).forEach(e => add(pontuar(query, e.titulo, e.categoria, e.conteudo) - 5, { tipo: "Ensinamento", titulo: e.titulo, subtitulo: e.categoria, handler: () => abrirEnsinamentoPorBusca(e) }));
  (_eventos || []).forEach(ev => add(pontuar(query, ev.nome, ev.desc), { tipo: "Evento / Gira", titulo: ev.nome, subtitulo: `${ev.data ? formatarData(ev.data) : ''} · ${ev.tipo||''}`, handler: () => {
    closeModal("modal-global-search"); navegarPara("dashboard");
  }}));

  if (!results.length) {
    resContainer.innerHTML = `<p style="color:var(--muted); font-size:0.875rem; text-align:center; padding:1.5rem 0;">Nenhum resultado encontrado para "<strong>${escHtml(ev.target.value.trim())}</strong>".</p>`;
    return;
  }
  results.sort((x, y) => y.pts - x.pts);
  const topo = results.slice(0, 15);
  resContainer.innerHTML = topo.map((r, idx) => `
    <div class="global-search-item" role="button" tabindex="0" data-idx="${idx}">
      <div class="global-search-item-info">
        <strong>${escHtml(r.titulo)}</strong>
        <span>${escHtml(r.subtitulo || '')}</span>
      </div>
      <span class="global-search-item-badge">${r.tipo}</span>
    </div>
  `).join("");
  resContainer.querySelectorAll(".global-search-item").forEach(itemEl => {
    const abrir = () => { const r = topo[parseInt(itemEl.dataset.idx, 10)]; if (r?.handler) r.handler(); };
    itemEl.addEventListener("click", abrir);
    itemEl.addEventListener("keydown", (k) => { if (k.key === "Enter") abrir(); });
  });
});

// ══════════════════════════════════════════════════
// REGISTRO DE SERVICE WORKER (PWA & OFFLINE)
// ══════════════════════════════════════════════════
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const tinhaControle = !!navigator.serviceWorker.controller;
    let recarregou = false;
    // versão nova do app assumiu: recarrega uma vez para já mostrar tudo atualizado
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (tinhaControle && !recarregou) { recarregou = true; location.reload(); } });
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      reg.update();
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update(); });
      console.log('Service Worker registrado com sucesso:', reg.scope);
    }).catch((err) => {
      console.log('Falha ao registrar Service Worker:', err);
    });
  });
}


// ══════════════════════════════════════════════════
// TUTORIAL E TOUR GUIADO
// ══════════════════════════════════════════════════
const TOUR = [
  { page: "dashboard", t: "Início", x: "Aqui ficam o calendário (giras e limpezas aparecem quando forem cadastradas), a busca no topo e o bloco “Para você” com atalhos. Para buscar, toque no campo de busca ou aperte Ctrl+K no computador." },
  { page: "pontos", t: "Pontos Cantados", x: "Toque num ponto para abrir a letra. Lá dentro dá para aumentar ou diminuir a letra (A+ e A-), manter a tela acesa, rolar sozinho e compartilhar pelo WhatsApp. A estrela guarda o ponto nas suas pastas." },
  { page: "orixas", t: "Orixás", x: "Escolha um orixá ou entidade para ler os detalhes. As setas passam para o anterior e o próximo." },
  { page: "ensinamentos", t: "Ensinamentos", x: "Os textos vêm organizados por categoria. “Ensinamentos do Pai Yolando” fica sempre em primeiro. Use a busca para achar um tema." },
  { page: "ervas", t: "Banhos & Ervas", x: "Consulte banhos e ervas, com ingredientes e modo de usar. Use a busca para filtrar." },
  { page: "rezas", t: "Rezas & Orações", x: "Rezas e orações para consultar a qualquer hora, também sem internet depois de abertas uma vez." },
  { page: "avisos", t: "Mural de Avisos", x: "Os avisos da casa aparecem aqui." },
  { page: "comunidade", t: "Mensagens", x: "Escreva um recado para a casa, curta as mensagens dos outros e apague as suas." },
  { page: "limpeza", t: "Limpeza da Casa", x: "Veja a escala e as tarefas de limpeza marcadas. Escolha o seu grupo em Meu perfil para saber a sua vez." },
  { page: "perfil", t: "Meu perfil", x: "Troque nome, telefone, e-mail e senha em “Minha conta”. Escolha o grupo de limpeza, veja como instalar o app. Quem tem função na casa encontra aqui os atalhos de gestão." }
];
let _tourI = -1;
function tourMostrar(i) {
  if (i < 0 || i >= TOUR.length) { tourSair(); return; }
  _tourI = i; const p = TOUR[i];
  navegarPara(p.page);
  const c = document.getElementById("tour-card");
  document.getElementById("tour-passo").textContent = `Passo ${i + 1} de ${TOUR.length}`;
  document.getElementById("tour-titulo").textContent = p.t;
  document.getElementById("tour-texto").textContent = p.x;
  document.getElementById("tour-ant").disabled = i === 0;
  document.getElementById("tour-prox").textContent = i === TOUR.length - 1 ? "Concluir" : "Próximo";
  c.hidden = false;
}
function tourSair() { document.getElementById("tour-card").hidden = true; _tourI = -1; navegarPara("tutorial"); }
document.getElementById("btn-tour-iniciar")?.addEventListener("click", () => tourMostrar(0));
document.getElementById("tour-prox")?.addEventListener("click", () => tourMostrar(_tourI + 1));
document.getElementById("tour-ant")?.addEventListener("click", () => tourMostrar(_tourI - 1));
document.getElementById("tour-sair")?.addEventListener("click", tourSair);
document.getElementById("btn-tut-boasvindas")?.addEventListener("click", () => abrirBoasVindas("terreiro_boasvindas_" + (_currentUser?.uid || "")));
document.getElementById("btn-tut-instalar")?.addEventListener("click", () => mostrarInstalar(true));
(function montarListaTutorial() {
  const el = document.getElementById("tut-lista"); if (!el) return;
  el.innerHTML = TOUR.map(p => `<details class="tut-item"><summary>${escHtml(p.t)}</summary><p>${escHtml(p.x)}</p><button type="button" class="btn btn-secondary btn-sm" data-tut-ir="${p.page}">Abrir ${escHtml(p.t)}</button></details>`).join("") +
    `<details class="tut-item" id="tut-gestao" hidden><summary>Gestão (Pai, Mãe pequena, Giuliana e direção)</summary><p>Em “Administração e membros” ficam os pedidos de acesso, a lista de aprovados, os negados (que dá para liberar de novo), os números da corrente e a troca de papel de cada pessoa. O que cada função pode fazer aparece em Meu perfil.</p></details>`;
  el.querySelectorAll("[data-tut-ir]").forEach(b => b.addEventListener("click", () => navegarPara(b.dataset.tutIr)));
})();


// ══════════════════════════════════════════════════
// VELAS: reúne os trechos que já existem no app (ensinamentos, orixás, ervas, rezas)
// ══════════════════════════════════════════════════
function trechoDaVela(texto) {
  const t = String(texto || "").replace(/\s+/g, " ");
  const rx = /\bvelas?\b/i; const m = rx.exec(t); if (!m) return "";
  const ini = Math.max(t.lastIndexOf(". ", m.index) + 2, t.lastIndexOf("! ", m.index) + 2, t.lastIndexOf("? ", m.index) + 2, 0);
  let fim = t.indexOf(". ", m.index); fim = fim < 0 ? t.length : fim + 1;
  let r = t.slice(ini, Math.min(fim, ini + 360));
  if (fim - ini > 360) r += "…";
  return r;
}
function renderVelas() {
  const el = document.getElementById("velas-lista"); if (!el) return;
  const rx = /\bvelas?\b/i, achados = [];
  (_ensinamentos || []).forEach(e => { const t = trechoDaVela((e.titulo || "") + ". " + (e.conteudo || "")); if (t) achados.push({ grupo: "Ensinamentos", titulo: e.titulo, sub: e.categoria, trecho: trechoDaVela(e.conteudo) || t, abrir: () => abrirEnsinamentoPorBusca(e) }); });
  (_orixas || []).forEach(o => { const campos = [o.oferendas, o.desc, o.cores, o.dominios, o.saudacao, o.elemento].filter(Boolean).join(". "); const t = trechoDaVela(campos); if (t) achados.push({ grupo: "Orixás", titulo: o.nome, sub: "Orixá", trecho: t, abrir: () => { navegarPara("orixas"); abrirOrixa(o); } }); });
  (_ervas || []).forEach(v => { const t = trechoDaVela([v.ingredientes, v.modo, v.obs].filter(Boolean).join(". ")); if (t) achados.push({ grupo: "Banhos & Ervas", titulo: v.nome, sub: v.categoria || "", trecho: t, abrir: () => abrirErvaDireta(v) }); });
  (_rezas || []).forEach(r => { const t = trechoDaVela([r.texto, r.ocasiao].filter(Boolean).join(". ")); if (t) achados.push({ grupo: "Rezas & Orações", titulo: r.titulo, sub: r.categoria || "", trecho: t, abrir: () => abrirRezaDireta(r) }); });
  const vistos = new Set();   // o mesmo texto postado duas vezes aparece uma só vez
  for (let i = achados.length - 1; i >= 0; i--) { const k = semAcento(achados[i].titulo + "|" + achados[i].trecho); if (vistos.has(k)) achados.splice(i, 1); else vistos.add(k); }
  if (!achados.length) { el.innerHTML = `<div class="empty-state"><p>Ainda não há textos sobre velas por aqui.</p></div>`; return; }
  const grupos = {};
  achados.forEach(a => (grupos[a.grupo] = grupos[a.grupo] || []).push(a));
  const lista = [];
  Object.keys(grupos).forEach(g => {
    lista.push(`<h2 class="velas-grupo">${escHtml(g)} <span>${grupos[g].length}</span></h2>`);
    grupos[g].forEach(a => { lista.push(`<button type="button" class="velas-item" data-i="${lista.length}"><strong>${escHtml(a.titulo || "")}</strong>${a.sub ? `<small>${escHtml(a.sub)}</small>` : ""}<span>“${escHtml(a.trecho)}”</span></button>`); a._idx = lista.length - 1; });
  });
  el.innerHTML = lista.join("");
  el.querySelectorAll(".velas-item").forEach(b => b.addEventListener("click", () => { const a = achados.find(x => x._idx === Number(b.dataset.i)); if (a) a.abrir(); }));
}
