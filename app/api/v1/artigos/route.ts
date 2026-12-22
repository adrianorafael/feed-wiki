import { listar } from '@/lib/servidor/api';

export const GET = (req: Request) => listar(req);
