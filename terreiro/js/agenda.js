// Regras da agenda da casa (dias e revezamento). Para mudar algo, é só editar aqui.

export const DIA_GIRA = 1;      // 0 domingo, 1 segunda, ... 6 sábado
export const DIA_LIMPEZA = 1;   // a limpeza é uma vez por semana; por enquanto no mesmo dia da gira

// Ordem do revezamento: um grupo por semana. AJUSTAR com os grupos reais da casa.
export const GRUPOS_LIMPEZA = ["Justiça", "Conhecimento", "Evolução", "Lei", "Amor", "Fé", "Geração"];
// Segunda-feira em que o PRIMEIRO grupo da lista assume. AJUSTAR para a semana certa.
export const LIMPEZA_INICIO = "2027-01-04";

// Casa fechada para o ano novo: antes desta data não existe gira nem limpeza no calendário.
// Para voltar, é só trocar a data pela primeira segunda-feira de giras (e a LIMPEZA_INICIO acima por essa mesma).
export const PAUSA_ATE = "2027-01-01";
export const emPausa = (iso = null) => (iso || paraIso(new Date())) < PAUSA_ATE;

const DIA_MS = 86400000;
export const paraIso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const deIso = (s) => new Date(s + "T00:00:00");
const utc = (iso) => { const [y, m, d] = iso.split("-").map(Number); return Date.UTC(y, m - 1, d); };

export const ehGira = (iso) => !emPausa(iso) && deIso(iso).getDay() === DIA_GIRA;
export const ehDiaDeLimpeza = (iso) => !emPausa(iso) && deIso(iso).getDay() === DIA_LIMPEZA;

// Grupo responsável pela limpeza da semana em que cai a data (semanas começam na segunda).
export function grupoDaSemana(iso, grupos = GRUPOS_LIMPEZA, inicio = LIMPEZA_INICIO) {
  const dow = deIso(iso).getDay();
  const segunda = utc(iso) - ((dow + 6) % 7) * DIA_MS;
  const semanas = Math.floor((segunda - utc(inicio)) / (7 * DIA_MS));
  return grupos[((semanas % grupos.length) + grupos.length) % grupos.length];
}

export const diasAte = (iso, hoje = paraIso(new Date())) => Math.round((utc(iso) - utc(hoje)) / DIA_MS);
export const textoDias = (n) => n === 0 ? "Hoje" : n === 1 ? "Amanhã" : `Em ${n} dias`;
