import 'server-only';
import { contarNoLimite } from '@/lib/dados/administracao';
import { resumo } from '@/lib/seguranca/segredo';

/** Conta no banco, que todas as instâncias dividem. A chave vai em resumo: tem IP ou e-mail dentro. */
export const dentroDoLimite = (chave: string, maximo: number, janelaSeg: number): Promise<boolean> => contarNoLimite(resumo(chave), maximo, janelaSeg);
