import 'server-only';

/** Lê o corpo sem passar do teto, mesmo que o tamanho declarado minta. */
export async function lerCorpo(req: Request, teto: number): Promise<Buffer | 'grande' | 'ilegivel'> {
  if (Number(req.headers.get('content-length') ?? 0) > teto) return 'grande';
  const partes: Uint8Array[] = [];
  let n = 0;
  try {
    for (const leitor = req.body?.getReader(); leitor;) {
      const { done, value } = await leitor.read();
      if (done) break;
      n += value.byteLength;
      if (n > teto) { await leitor.cancel(); return 'grande'; }
      partes.push(value);
    }
  } catch { return 'ilegivel'; }
  return Buffer.concat(partes);
}
