/** `Acesso Remoto` vira `acesso-remoto`. Vazio quando não sobra nada. */
export const etiqueta = (t: string): string => t.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 40).replace(/-+$/, '');
/** Lê o campo separado por vírgula: sem repetição. O limite de doze é conferido ao gravar. */
export const lerEtiquetas = (t: string): string[] => [...new Set(t.split(',').map(etiqueta).filter(Boolean))];
/** `Pessoas e RH` vira `pessoas-e-rh`. */
export const enderecoDe = (t: string): string => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60).replace(/-+$/, '');
