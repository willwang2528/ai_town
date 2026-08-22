import {
  ErrorResponseSchema,
  NpcDetailResponseSchema,
  WorldResponseSchema
} from '@aitown/contracts';
import { describe, expect, it } from 'vitest';

interface InjectResponse {
  statusCode: number;
  json(): unknown;
}

interface InjectableApp {
  inject(request: { method: 'GET'; url: string }): Promise<InjectResponse>;
  close(): Promise<void>;
}

interface AppModule {
  buildApp?: () => InjectableApp | Promise<InjectableApp>;
}

const APP_MODULE_PATH = '../src/app.ts';

async function loadAppModule(): Promise<AppModule> {
  try {
    return (await import(APP_MODULE_PATH)) as AppModule;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isMissingTargetModule =
      /cannot find|failed to load|unknown variable dynamic import/i.test(message) &&
      message.includes('app.ts');

    if (!isMissingTargetModule) {
      throw error;
    }

    expect(
      undefined,
      'apps/api/src/app.ts must export buildApp(options?) for Fastify injection'
    ).toBeDefined();
    throw error;
  }
}

async function buildInjectableApp(): Promise<InjectableApp> {
  const appModule = await loadAppModule();

  expect(
    appModule.buildApp,
    'apps/api/src/app.ts must export a buildApp(options?) factory'
  ).toBeTypeOf('function');

  return await appModule.buildApp!();
}

describe('T01b world and NPC read APIs', () => {
  it('GET /api/world returns a contract-valid world with two locations and two distinct NPCs', async () => {
    const app = await buildInjectableApp();

    try {
      const response = await app.inject({ method: 'GET', url: '/api/world' });
      const parsed = WorldResponseSchema.safeParse(response.json());

      expect(response.statusCode).toBe(200);
      expect(parsed.success, parsed.error?.message).toBe(true);
      if (!parsed.success) return;

      expect(parsed.data.locations.length).toBeGreaterThanOrEqual(2);
      expect(parsed.data.npcs.length).toBeGreaterThanOrEqual(2);
      expect(new Set(parsed.data.npcs.map((npc) => npc.id)).size).toBe(
        parsed.data.npcs.length
      );
      expect(new Set(parsed.data.npcs.map((npc) => npc.personality)).size).toBeGreaterThan(1);
    } finally {
      await app.close();
    }
  });

  it('GET /api/npcs/:id returns exactly the latest three actions in descending turn order', async () => {
    const app = await buildInjectableApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/npcs/lin-xia'
      });
      const parsed = NpcDetailResponseSchema.safeParse(response.json());

      expect(response.statusCode).toBe(200);
      expect(parsed.success, parsed.error?.message).toBe(true);
      if (!parsed.success) return;

      expect(parsed.data.recentActions).toHaveLength(3);
      for (let index = 1; index < parsed.data.recentActions.length; index += 1) {
        expect(parsed.data.recentActions[index]!.turn).toBeLessThanOrEqual(
          parsed.data.recentActions[index - 1]!.turn
        );
      }
    } finally {
      await app.close();
    }
  });

  it('GET /api/npcs/:id returns a unified 404 error for an unknown NPC', async () => {
    const app = await buildInjectableApp();

    try {
      const response = await app.inject({
        method: 'GET',
        url: '/api/npcs/unknown-npc'
      });
      const parsed = ErrorResponseSchema.safeParse(response.json());

      expect(response.statusCode).toBe(404);
      expect(parsed.success, parsed.error?.message).toBe(true);
      if (!parsed.success) return;

      expect(parsed.data.error.code).toBe('NPC_NOT_FOUND');
    } finally {
      await app.close();
    }
  });
});
