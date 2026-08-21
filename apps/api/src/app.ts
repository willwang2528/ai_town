import Fastify, { type FastifyInstance } from 'fastify';

import {
  InMemoryWorldRepository,
  type WorldRepository
} from './store/world-repository.js';

export interface BuildAppOptions {
  repository?: WorldRepository;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: false });
  const repository = options.repository ?? new InMemoryWorldRepository();

  app.get('/api/world', async () => repository.getWorld());

  app.get<{ Params: { id: string } }>('/api/npcs/:id', async (request, reply) => {
    const npc = repository.findNpcById(request.params.id);

    if (!npc) {
      return reply.status(404).send({
        error: {
          code: 'NPC_NOT_FOUND',
          message: 'NPC not found'
        }
      });
    }

    return npc;
  });

  return app;
}
