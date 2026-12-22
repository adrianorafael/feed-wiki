/** O tipo pelos primeiros bytes. O que o navegador declara não vale: SVG e HTML disfarçados param aqui. */
export const IMAGEM_MAXIMA = 3 * 1024 * 1024;
export function tipoDaImagem(b: Uint8Array): 'image/png' | 'image/jpeg' | 'image/gif' | 'image/webp' | null {
  const t = (i: number, f: number) => String.fromCharCode(...b.subarray(i, f));
  if (t(0, 8) === '\x89PNG\r\n\x1a\n') return 'image/png';
  if (t(0, 3) === '\xff\xd8\xff') return 'image/jpeg';
  if (/^GIF8[79]a$/.test(t(0, 6))) return 'image/gif';
  return t(0, 4) === 'RIFF' && t(8, 12) === 'WEBP' ? 'image/webp' : null;
}
