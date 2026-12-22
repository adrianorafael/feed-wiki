/** Comparação de duas revisões, linha a linha e, na linha mudada, palavra a palavra. */
import { diffLines, diffWordsWithSpace } from 'diff';

export type Trecho = { texto: string; mudou: boolean };
export type Linha = { tipo: 'igual' | 'saiu' | 'entrou'; antes: number | null; depois: number | null; trechos: Trecho[] };
export type Bloco = { tipo: 'linhas'; linhas: Linha[] } | { tipo: 'pulo'; quantas: number };

const linhasDe = (t: string) => { const l = t.split('\n'); if (l.at(-1) === '') l.pop(); return l; };
const inteira = (t: string): Trecho[] => [{ texto: t, mudou: false }];

function palavras(a: string, b: string, ate: number): [Trecho[], Trecho[]] {
  if (a.length + b.length > 4_000) return [inteira(a), inteira(b)];
  const resta = ate - Date.now();
  const d = resta > 0 ? diffWordsWithSpace(a, b, { timeout: Math.min(resta, 100) }) : undefined;
  if (!d) return [inteira(a), inteira(b)];
  const comum = d.filter((p) => !p.added && !p.removed).reduce((n, p) => n + p.value.trim().length, 0);
  // Linhas que quase nada têm em comum: marcar palavra só atrapalha.
  if (comum * 3 < Math.max(a.length, b.length)) return [inteira(a), inteira(b)];
  return [d.filter((p) => !p.added).map((p) => ({ texto: p.value, mudou: !!p.removed })), d.filter((p) => !p.removed).map((p) => ({ texto: p.value, mudou: !!p.added }))];
}

/** Devolve nulo se a comparação passar do tempo: textos enormes e sem nada em comum. */
export function comparar(antes: string, depois: string): { blocos: Bloco[]; entraram: number; sairam: number } | null {
  const partes = diffLines(antes, depois, { timeout: 1_500 });
  if (!partes) return null;
  // Orçamento da página inteira: passou, as linhas seguintes saem sem marcar palavra.
  const ate = Date.now() + 1_000;
  const linhas: Linha[] = [];
  let a = 0; let b = 0; let entraram = 0; let sairam = 0;
  for (let i = 0; i < partes.length; i++) {
    const p = partes[i]!;
    const l = linhasDe(p.value);
    if (!p.added && !p.removed) { for (const t of l) linhas.push({ tipo: 'igual', antes: ++a, depois: ++b, trechos: inteira(t) }); continue; }
    const outra = p.removed && partes[i + 1]?.added ? linhasDe(partes[++i]!.value) : null;
    const saem = p.removed ? l : [];
    const entram = p.added ? l : outra ?? [];
    const pares = saem.map((t, k) => (k < entram.length ? palavras(t, entram[k]!, ate) : null));
    saem.forEach((t, k) => linhas.push({ tipo: 'saiu', antes: ++a, depois: null, trechos: pares[k]?.[0] ?? inteira(t) }));
    entram.forEach((t, k) => linhas.push({ tipo: 'entrou', antes: null, depois: ++b, trechos: pares[k]?.[1] ?? inteira(t) }));
    sairam += saem.length; entraram += entram.length;
  }
  return { blocos: recolher(linhas), entraram, sairam };
}

/** Mantém três linhas em volta de cada mudança e conta o que pulou. */
function recolher(linhas: Linha[], margem = 3): Bloco[] {
  const perto = new Set<number>();
  linhas.forEach((l, i) => { if (l.tipo !== 'igual') for (let j = i - margem; j <= i + margem; j++) perto.add(j); });
  const saida: Bloco[] = [];
  for (let i = 0; i < linhas.length; i++) {
    const ultimo = saida.at(-1);
    if (perto.has(i)) { if (ultimo?.tipo === 'linhas') ultimo.linhas.push(linhas[i]!); else saida.push({ tipo: 'linhas', linhas: [linhas[i]!] }); }
    else if (ultimo?.tipo === 'pulo') ultimo.quantas++;
    else saida.push({ tipo: 'pulo', quantas: 1 });
  }
  return saida;
}
