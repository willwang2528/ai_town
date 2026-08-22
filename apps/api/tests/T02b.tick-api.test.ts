import {
  DecisionSchema,
  NpcDetailResponseSchema,
  TickResponseSchema,
  WorldResponseSchema,
  type Decision,
  type Location,
  type NpcDetailResponse,
  type NpcSummary,
  type TickResponse,
  type WorldResponse
} from '@aitown/contracts';
import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';

import { buildApp } from '../src/app.js';

interface DecisionContext {
  npc: NpcSummary;
  turn: number;
  locations: Location[];
  allowedActions: Array<Decision['action']>;
  allowedTargets: string[];
}

interface TestDecisionProvider {
  decide(context: DecisionContext): unknown | Promise<unknown>;
}

interface TestBuildAppOptions {
  decisionProvider?: TestDecisionProvider;
}

type TestBuildApp = (options?: TestBuildAppOptions) => FastifyInstance;

const buildTestApp = buildApp as unknown as TestBuildApp;

function parseWorld(body: unknown): WorldResponse {
  const parsed = WorldResponseSchema.safeParse(body);
  if (!parsed.success) expect.fail(parsed.error.message);
  return parsed.data;
}

function parseTick(body: unknown): TickResponse {
  const parsed = TickResponseSchema.safeParse(body);
  if (!parsed.success) expect.fail(parsed.error.message);
  return parsed.data;
}

function parseNpcDetail(body: unknown): NpcDetailResponse {
  const parsed = NpcDetailResponseSchema.safeParse(body);
  if (!parsed.success) expect.fail(parsed.error.message);
  return parsed.data;
}

const DIFFERENT_VALID_DECISIONS: TestDecisionProvider = {
  decide(context) {
    if (context.npc.id === 'lin-xia') {
      return { action: 'rest', reason: '忙碌后先恢复精力。' };
    }

    return {
      action: 'move',
      target: 'bakery',
      reason: '去面包坊检查需要修理的挂钟。'
    };
  }
};

describe('T02b POST /api/world/tick', () => {
  it('returns 200 with a contract-valid tick response', async () => {
    const app = buildTestApp({ decisionProvider: DIFFERENT_VALID_DECISIONS });

    try {
      const response = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(response.statusCode).toBe(200);
      parseTick(response.json());
    } finally {
      await app.close();
    }
  });

  it('passes persona, state, turn, locations and allowlists to the decision provider', async () => {
    const contexts: DecisionContext[] = [];
    const recordingProvider: TestDecisionProvider = {
      decide(context) {
        contexts.push(structuredClone(context));
        return { action: 'work', reason: '继续完成本职工作。' };
      }
    };
    const app = buildTestApp({ decisionProvider: recordingProvider });

    try {
      const beforeResponse = await app.inject({ method: 'GET', url: '/api/world' });
      const before = parseWorld(beforeResponse.json());
      const tickResponse = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(tickResponse.statusCode).toBe(200);
      expect(contexts).toHaveLength(before.npcs.length);

      for (const context of contexts) {
        const sourceNpc = before.npcs.find((npc) => npc.id === context.npc.id);
        expect(sourceNpc).toBeDefined();
        expect(context.npc).toMatchObject({
          identity: sourceNpc!.identity,
          personality: sourceNpc!.personality,
          locationId: sourceNpc!.locationId,
          status: sourceNpc!.status
        });
        expect(context.turn).toBe(before.turn);
        expect(context.locations).toEqual(before.locations);
        expect(context.allowedActions).toHaveLength(3);
        expect(context.allowedActions).toEqual(
          expect.arrayContaining(['move', 'work', 'rest'])
        );
        expect([...context.allowedTargets].sort()).toEqual(
          before.locations.map((location) => location.id).sort()
        );
      }
    } finally {
      await app.close();
    }
  });

  it('increments the turn, updates every NPC and prepends the new action while retaining three history items', async () => {
    const app = buildTestApp({ decisionProvider: DIFFERENT_VALID_DECISIONS });

    try {
      const beforeResponse = await app.inject({ method: 'GET', url: '/api/world' });
      const before = parseWorld(beforeResponse.json());
      const tickResponse = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(tickResponse.statusCode).toBe(200);
      const tick = parseTick(tickResponse.json());
      expect(tick.world.turn).toBe(before.turn + 1);
      expect(tick.actions).toHaveLength(before.npcs.length);

      for (const previousNpc of before.npcs) {
        const currentNpc = tick.world.npcs.find((npc) => npc.id === previousNpc.id);
        const tickAction = tick.actions.find((item) => item.npcId === previousNpc.id);
        expect(currentNpc).toBeDefined();
        expect(tickAction).toBeDefined();
        expect(
          currentNpc!.currentAction !== previousNpc.currentAction ||
            currentNpc!.locationId !== previousNpc.locationId ||
            currentNpc!.status !== previousNpc.status
        ).toBe(true);

        const detailResponse = await app.inject({
          method: 'GET',
          url: `/api/npcs/${previousNpc.id}`
        });
        expect(detailResponse.statusCode).toBe(200);
        const detail = parseNpcDetail(detailResponse.json());
        expect(detail.recentActions).toHaveLength(3);
        expect(detail.recentActions[0]).toMatchObject({
          turn: tick.world.turn,
          action: tickAction!.decision.action
        });
        expect(detail.recentActions[0]!.description.trim().length).toBeGreaterThan(0);
      }
    } finally {
      await app.close();
    }
  });

  it('safely falls back when the provider returns an unknown action', async () => {
    const app = buildTestApp({
      decisionProvider: {
        decide: () => ({ action: 'teleport', reason: '跳过正常移动。' })
      }
    });

    try {
      const response = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(response.statusCode).toBe(200);
      const tick = parseTick(response.json());
      for (const action of tick.actions) {
        expect(DecisionSchema.safeParse(action.decision).success).toBe(true);
        expect(action.decision.action).not.toBe('teleport');
      }
    } finally {
      await app.close();
    }
  });

  it('safely falls back when a move target is outside the location allowlist', async () => {
    const app = buildTestApp({
      decisionProvider: {
        decide: () => ({
          action: 'move',
          target: 'moon',
          reason: '尝试前往不存在的地点。'
        })
      }
    });

    try {
      const response = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(response.statusCode).toBe(200);
      const tick = parseTick(response.json());
      const locationIds = new Set(tick.world.locations.map((location) => location.id));
      for (const action of tick.actions) {
        expect(DecisionSchema.safeParse(action.decision).success).toBe(true);
        if (action.decision.action === 'move') {
          expect(locationIds.has(action.decision.target)).toBe(true);
        }
        expect('target' in action.decision ? action.decision.target : undefined).not.toBe(
          'moon'
        );
      }
    } finally {
      await app.close();
    }
  });

  it('safely falls back when the decision provider throws', async () => {
    const app = buildTestApp({
      decisionProvider: {
        decide: () => {
          throw new Error('provider unavailable');
        }
      }
    });

    try {
      const response = await app.inject({ method: 'POST', url: '/api/world/tick' });

      expect(response.statusCode).toBe(200);
      parseTick(response.json());
    } finally {
      await app.close();
    }
  });
});
