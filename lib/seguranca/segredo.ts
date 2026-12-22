import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

export const resumo = (v: string): string => createHash('sha256').update(v, 'utf8').digest('hex');
/** Token da API: prefixo que os detectores de segredo reconhecem e 32 bytes aleatórios. */
export const tokenNovo = (): string => `fwk_${randomBytes(32).toString('base64url')}`;
/** O token de Authorization Bearer. */
export const bearer = (h: Headers): string | null => /^Bearer +(\S{1,200})$/i.exec(h.get('authorization') ?? '')?.[1] ?? null;
