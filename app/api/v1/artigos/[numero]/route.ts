import { ler } from '@/lib/servidor/api';

export const GET = async (req: Request, { params }: { params: Promise<{ numero: string }> }) => ler(req, (await params).numero);
