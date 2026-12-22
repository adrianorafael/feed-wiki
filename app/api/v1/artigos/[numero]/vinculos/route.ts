import { ligar } from '@/lib/servidor/api';

export const POST = async (req: Request, { params }: { params: Promise<{ numero: string }> }) => ligar(req, (await params).numero);
