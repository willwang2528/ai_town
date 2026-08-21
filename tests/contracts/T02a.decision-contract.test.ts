import { describe, expect, it } from 'vitest';
import * as Contracts from '@aitown/contracts';

type SafeParseResult =
  | { success: true; data: unknown }
  | { success: false; error: unknown };

interface SchemaLike {
  safeParse(input: unknown): SafeParseResult;
}

const VALID_WORLD = {
  townName: '星灯镇',
  turn: 8,
  time: '夜晚',
  locations: [
    { id: 'square', name: '镇心广场' },
    { id: 'bakery', name: '麦香面包坊' }
  ],
  npcs: [
    {
      id: 'lin-xia',
      name: '林夏',
      identity: '面包师',
      personality: '热情、健谈，喜欢照顾邻里',
      locationId: 'bakery',
      status: '忙碌',
      currentAction: 'work'
    },
    {
      id: 'gu-chuan',
      name: '顾川',
      identity: '钟表匠',
      personality: '安静、严谨，珍惜独处',
      locationId: 'square',
      status: '放松',
      currentAction: 'rest'
    }
  ]
};

function requireSchema(name: string): SchemaLike {
  const candidate = (Contracts as unknown as Record<string, unknown>)[name];

  expect(candidate, `${name} must be exported by @aitown/contracts`).toBeDefined();
  expect(
    typeof (candidate as Partial<SchemaLike> | undefined)?.safeParse,
    `${name} must expose safeParse`
  ).toBe('function');

  return candidate as SchemaLike;
}

describe('T02a decision and tick response contracts', () => {
  it('accepts a move decision with a target', () => {
    const result = requireSchema('DecisionSchema').safeParse({
      action: 'move',
      target: 'square',
      reason: '去广场看看晚间集市。'
    });

    expect(result.success).toBe(true);
  });

  it('accepts a rest decision without a target', () => {
    const result = requireSchema('DecisionSchema').safeParse({
      action: 'rest',
      reason: '今天已经工作很久，需要恢复精力。'
    });

    expect(result.success).toBe(true);
  });

  it('rejects a decision with an action outside the allowlist', () => {
    const result = requireSchema('DecisionSchema').safeParse({
      action: 'teleport',
      target: 'square',
      reason: '瞬间移动。'
    });

    expect(result.success).toBe(false);
  });

  it('rejects a move decision without a target', () => {
    const result = requireSchema('DecisionSchema').safeParse({
      action: 'move',
      reason: '去另一个地点。'
    });

    expect(result.success).toBe(false);
  });

  it('accepts a tick response containing a valid world and NPC decisions', () => {
    const result = requireSchema('TickResponseSchema').safeParse({
      world: VALID_WORLD,
      actions: [
        {
          npcId: 'lin-xia',
          decision: {
            action: 'work',
            reason: '为夜间顾客准备新鲜面包。'
          }
        }
      ]
    });

    expect(result.success).toBe(true);
  });

  it('rejects a tick response with no NPC actions', () => {
    const result = requireSchema('TickResponseSchema').safeParse({
      world: VALID_WORLD,
      actions: []
    });

    expect(result.success).toBe(false);
  });
});
