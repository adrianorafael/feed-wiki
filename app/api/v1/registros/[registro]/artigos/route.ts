import { doRegistro } from '@/lib/servidor/api';

export const GET = async (req: Request, { params }: { params: Promise<{ registro: string }> }) => doRegistro(req, (await params).registro);
