import { ChatRequestSchema, ChatResponseSchema } from '@aitown/contracts';
import Fastify, {
  type FastifyError,
  type FastifyInstance
} from 'fastify';

import {
  ProductMockAiProvider,
  createAiProviderFromEnv,
  type AiProvider
} from './ai/ai-provider.js';
import type { DecisionProvider } from './ai/decision-provider.js';
import { WorldEngine } from './domain/world-engine.js';
import {
  InMemoryWorldRepository,
  type WorldRepository
} from './store/world-repository.js';

export interface BuildAppOptions {
  repository?: WorldRepository;
  decisionProvider?: DecisionProvider;
  aiProvider?: AiProvider;
}

export function buildApp(options: BuildAppOptions = {}): FastifyInstance {
  const app = Fastify({ logger: false });
  const repository = options.repository ?? new InMemoryWorldRepository();
  const aiProvider = options.aiProvider ?? createAiProviderFromEnv(process.env);
  const decisionProvider = options.decisionProvider ?? aiProvider;
  const worldEngine = new WorldEngine(repository, decisionProvider);
  const chatFallback = new ProductMockAiProvider();

  app.setNotFoundHandler(async (_request, reply) =>
    reply.status(404).send({
      error: {
        code: 'ROUTE_NOT_FOUND',
        message: 'Route not found'
      }
    })
  );

  app.setErrorHandler<FastifyError>(async (error, _request, reply) => {
    if (error.statusCode === 400) {
      return reply.status(400).send({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Invalid request'
        }
      });
    }

    return reply.status(500).send({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An internal error occurred'
      }
    });
  });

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

  app.post<{ Params: { id: string } }>(
    '/api/npcs/:id/chat',
    async (request, reply) => {
      const detail = repository.findNpcById(request.params.id);

      if (!detail) {
        return reply.status(404).send({
          error: {
            code: 'NPC_NOT_FOUND',
            message: 'NPC not found'
          }
        });
      }

      const requestBody = ChatRequestSchema.safeParse(request.body);
      if (!requestBody.success) {
        return reply.status(400).send({
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid chat request'
          }
        });
      }

      const { recentActions: _recentActions, ...npc } = detail;
      const input = { npc, message: requestBody.data.message };

      try {
        const result = ChatResponseSchema.parse(await aiProvider.chat(input));
        return reply.send(result);
      } catch {
        return reply.send(await chatFallback.chat(input));
      }
    }
  );

  return app;
}
