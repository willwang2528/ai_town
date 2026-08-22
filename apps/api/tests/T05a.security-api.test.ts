import {
  ErrorResponseSchema,
  type NpcDetailResponse,
  type TickAction,
  type WorldResponse
} from '@aitown/contracts';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';

interface TestRepository {
  getWorld(): WorldResponse;
  findNpcById(id: string): NpcDetailResponse | undefined;
  applyTick(actions: TickAction[]): WorldResponse;
}

interface TestBuildAppOptions {
  repository?: TestRepository;
}

type TestBuildApp = (options?: TestBuildAppOptions) => FastifyInstance;

interface InjectResponse {
  statusCode: number;
  json(): unknown;
}

const buildTestApp = buildApp as unknown as TestBuildApp;

function expectUnifiedError(response: InjectResponse, status: 400 | 404 | 500) {
  expect(response.statusCode).toBe(status);
  const parsed = ErrorResponseSchema.safeParse(response.json());
  if (!parsed.success) expect.fail(parsed.error.message);
  return parsed.data;
}

function throwingRepository(message: string): TestRepository {
  return {
    getWorld() {
      throw new Error(message);
    },
    findNpcById() {
      return undefined;
    },
    applyTick() {
      throw new Error(message);
    }
  };
}

describe('T05a/B06 API error and secret-safety boundary', () => {
  it('returns a unified ErrorResponse for an unknown route', async () => {
    const app = buildTestApp();

    try {
      const response = await app.inject({ method: 'GET', url: '/api/unknown-route' });

      expectUnifiedError(response, 404);
    } finally {
      await app.close();
    }
  });

  it('returns a unified ErrorResponse for malformed JSON', async () => {
    const app = buildTestApp();

    try {
      const response = await app.inject({
        method: 'POST',
        url: '/api/npcs/lin-xia/chat',
        headers: { 'content-type': 'application/json' },
        payload: '{"message":'
      });

      expectUnifiedError(response, 400);
    } finally {
      await app.close();
    }
  });

  it('returns a sanitized unified 500 without stack or internal error details', async () => {
    const internalMessage = 'database socket failed in InternalWorldAdapter';
    const app = buildTestApp({ repository: throwingRepository(internalMessage) });

    try {
      const response = await app.inject({ method: 'GET', url: '/api/world' });
      const error = expectUnifiedError(response, 500);
      const serialized = JSON.stringify(response.json());

      expect(error.error.message).not.toContain(internalMessage);
      expect(serialized).not.toContain('InternalWorldAdapter');
      expect(serialized).not.toMatch(/\bat\s+\S+\s*\(/);
    } finally {
      await app.close();
    }
  });

  it('does not expose a secret marker carried by an internal exception', async () => {
    const secretMarker = 'sk-test-SUPER_SECRET_MARKER_91d6';
    const app = buildTestApp({
      repository: throwingRepository(`upstream rejected ${secretMarker}`)
    });

    try {
      const response = await app.inject({ method: 'GET', url: '/api/world' });

      expectUnifiedError(response, 500);
      expect(JSON.stringify(response.json())).not.toContain(secretMarker);
    } finally {
      await app.close();
    }
  });
});
