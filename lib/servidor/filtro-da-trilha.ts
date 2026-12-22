import 'server-only';
import type { FiltroDaTrilha } from '@/lib/dados/administracao';
import { numeroCanonico } from '@/lib/dominio/numero';
import { ACOES } from '@/lib/dominio/trilha';
import { um, type Parametros } from './pagina';

const dia = (v: string) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) ? v : undefined);
/** Filtro da trilha a partir do endereço. Valor que não serve é ignorado. */
export function filtroDaTrilha(p: Parametros): FiltroDaTrilha {
  const artigo = numeroCanonico(um(p.artigo)), acao = um(p.acao), quem = um(p.quem, 120), de = dia(um(p.de)), ate = dia(um(p.ate)), antesDe = Number(um(p.antes));
  return { ...(artigo ? { artigo } : {}), ...(Object.hasOwn(ACOES, acao) ? { acao } : {}), ...(quem ? { quem } : {}), ...(de ? { de } : {}), ...(ate ? { ate } : {}), ...(Number.isSafeInteger(antesDe) && antesDe > 0 ? { antesDe } : {}) };
}
