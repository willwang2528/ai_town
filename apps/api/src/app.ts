import Fastify, { type FastifyInstance } from 'fastify';

import {
  ProductMockDecisionProvider,
  type DecisionProvider
} from './ai/decision-provider.js';
import { WorldEngine } from './domain/world-engine.js';
import {
  InMemoryWorldRepository,
  type WorldRepository
} from './store/world-repository.js';

export interface BuildAppOptions {
  repository?: WorldRepository;
  decisionProvider?: DecisionProvider;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: false });
  const repository = options.repository ?? new InMemoryWorldRepository();
  const decisionProvider = options.decisionProvider ?? new ProductMockDecisionProvider();
  const worldEngine = new WorldEngine(repository, decisionProvider);

  app.get('/api/world', async () => repository.getWorld());

  app.post('/api/world/tick', async () => worldEngine.tick());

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
