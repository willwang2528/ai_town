import {
  ChatResponseSchema,
  ErrorResponseSchema,
  type ChatResponse
} from '@aitown/contracts';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';

interface TestAiProvider {
  decide(context: unknown): Promise<unknown>;
  chat(input: { npc: unknown; message: string }): Promise<ChatResponse>;
}

interface TestBuildAppOptions {
  aiProvider?: TestAiProvider;
}

type TestBuildApp = (options?: TestBuildAppOptions) => FastifyInstance;

interface InjectResponse {
  statusCode: number;
  json(): unknown;
}

const buildTestApp = buildApp as unknown as TestBuildApp;

function expectChatResponse(response: InjectResponse): ChatResponse {
  expect(response.statusCode).toBe(200);
  const parsed = ChatResponseSchema.safeParse(response.json());
  if (!parsed.success) expect.fail(parsed.error.message);
  return parsed.data;
}

function expectUnifiedError(
  response: InjectResponse,
  expectedStatus: 400 | 404,
  expectedCode: 'VALIDATION_ERROR' | 'NPC_NOT_FOUND'
): void {
  expect(response.statusCode).toBe(expectedStatus);
  const parsed = ErrorResponseSchema.safeParse(response.json());
  if (!parsed.success) expect.fail(parsed.error.message);
  expect(parsed.data.error.code).toBe(expectedCode);
}

async function postChat(
  app: FastifyInstance,
  npcId: string,
  payload: unknown
): Promise<InjectResponse> {
  return app.inject({
    method: 'POST',
    url: `/api/npcs/${npcId}/chat`,
    payload
  });
}

describe('T03c POST /api/npcs/:id/chat', () => {
  it('returns a contract-valid Product Mock reply for a known NPC', async () => {
    const app = buildTestApp();

    try {
      const response = await postChat(app, 'lin-xia', { message: '晚上好' });
      const chat = expectChatResponse(response);

      expect(chat.mode).toBe('mock');
    } finally {
      await app.close();
    }
  });

  it('returns stable persona-distinct replies for Lin Xia and Gu Chuan', async () => {
    const app = buildTestApp();
    const payload = { message: '今天过得怎么样？' };

    try {
      const linFirst = expectChatResponse(await postChat(app, 'lin-xia', payload));
      const linRepeated = expectChatResponse(await postChat(app, 'lin-xia', payload));
      const guFirst = expectChatResponse(await postChat(app, 'gu-chuan', payload));
      const guRepeated = expectChatResponse(await postChat(app, 'gu-chuan', payload));

      expect(linFirst).toEqual(linRepeated);
      expect(guFirst).toEqual(guRepeated);
      expect(linFirst.reply).not.toBe(guFirst.reply);
    } finally {
      await app.close();
    }
  });

  it('returns a unified 400 error for an empty message', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'lin-xia', { message: '' }),
        400,
        'VALIDATION_ERROR'
      );
    } finally {
      await app.close();
    }
  });

  it('returns a unified 400 error for a whitespace-only message', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'lin-xia', { message: '   ' }),
        400,
        'VALIDATION_ERROR'
      );
    } finally {
      await app.close();
    }
  });

  it('returns a unified 400 error for a 281-character message', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'lin-xia', { message: '问'.repeat(281) }),
        400,
        'VALIDATION_ERROR'
      );
    } finally {
      await app.close();
    }
  });

  it('returns a unified 400 error for an invalid body', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'lin-xia', { message: 42 }),
        400,
        'VALIDATION_ERROR'
      );
    } finally {
      await app.close();
    }
  });

  it('returns a unified 400 error for additional request fields', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'lin-xia', {
          message: '你好',
          execute: 'do-not-run-model-text'
        }),
        400,
        'VALIDATION_ERROR'
      );
    } finally {
      await app.close();
    }
  });

  it('returns a unified 404 error for an unknown NPC', async () => {
    const app = buildTestApp();

    try {
      expectUnifiedError(
        await postChat(app, 'unknown-npc', { message: '有人吗？' }),
        404,
        'NPC_NOT_FOUND'
      );
    } finally {
      await app.close();
    }
  });

  it('falls back to Product Mock with 200 when provider chat throws', async () => {
    const throwingProvider: TestAiProvider = {
      async decide() {
        return { action: 'rest', reason: 'unused by chat test' };
      },
      async chat() {
        throw new Error('provider unavailable');
      }
    };
    const app = buildTestApp({ aiProvider: throwingProvider });

    try {
      const response = await postChat(app, 'lin-xia', { message: '晚上好' });
      const chat = expectChatResponse(response);

      expect(chat.mode).toBe('mock');
    } finally {
      await app.close();
    }
  });
});
