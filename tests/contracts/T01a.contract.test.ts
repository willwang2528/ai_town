import { describe, expect, it } from 'vitest';
import * as Contracts from '@aitown/contracts';

type SafeParseResult =
  | { success: true; data: unknown }
  | { success: false; error: unknown };

interface SchemaLike {
  safeParse(input: unknown): SafeParseResult;
}

const VALID_NPC = {
  id: 'lin-xia',
  name: '林夏',
  identity: '面包师',
  personality: '热情、健谈，喜欢照顾邻里',
  locationId: 'bakery',
  status: '精力充沛',
  currentAction: 'work'
};

const VALID_WORLD = {
  townName: '星灯镇',
  turn: 7,
  time: '傍晚',
  locations: [
    { id: 'square', name: '镇心广场' },
    { id: 'bakery', name: '麦香面包坊' }
  ],
  npcs: [
    VALID_NPC,
    {
      id: 'gu-chuan',
      name: '顾川',
      identity: '钟表匠',
      personality: '安静、严谨，珍惜独处',
      locationId: 'square',
      status: '专注',
      currentAction: 'rest'
    }
  ]
};

const VALID_DETAIL = {
  ...VALID_NPC,
  recentActions: [
    { turn: 7, action: 'work', description: '在面包坊准备晚餐面包。' },
    { turn: 6, action: 'move', description: '从广场来到面包坊。' },
    { turn: 5, action: 'rest', description: '在广场长椅短暂休息。' }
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

describe('T01a Contract v1 observable seed and response structures', () => {
  it('accepts a world containing two locations and two NPCs with all six NPC fields', () => {
    const result = requireSchema('WorldResponseSchema').safeParse(VALID_WORLD);

    expect(result.success).toBe(true);
  });

  it('rejects a world with fewer than two locations', () => {
    const result = requireSchema('WorldResponseSchema').safeParse({
      ...VALID_WORLD,
      locations: [{ id: 'square', name: '镇心广场' }]
    });

    expect(result.success).toBe(false);
  });

  it('rejects an NPC response when the current behavior is missing', () => {
    const { currentAction: _missingCurrentAction, ...npcWithoutCurrentAction } =
      VALID_NPC;
    const result = requireSchema('NpcDetailResponseSchema').safeParse({
      ...npcWithoutCurrentAction,
      recentActions: VALID_DETAIL.recentActions
    });

    expect(result.success).toBe(false);
  });

  it('accepts exactly the latest three actions in descending turn order', () => {
    const result = requireSchema('NpcDetailResponseSchema').safeParse(VALID_DETAIL);

    expect(result.success).toBe(true);
  });

  it('rejects more than three recent actions', () => {
    const result = requireSchema('NpcDetailResponseSchema').safeParse({
      ...VALID_DETAIL,
      recentActions: [
        ...VALID_DETAIL.recentActions,
        { turn: 4, action: 'work', description: '整理了面包坊的货架。' }
      ]
    });

    expect(result.success).toBe(false);
  });

  it('rejects recent actions that are not in descending turn order', () => {
    const result = requireSchema('NpcDetailResponseSchema').safeParse({
      ...VALID_DETAIL,
      recentActions: [
        VALID_DETAIL.recentActions[1],
        VALID_DETAIL.recentActions[0],
        VALID_DETAIL.recentActions[2]
      ]
    });

    expect(result.success).toBe(false);
  });

  it('accepts the unified error envelope', () => {
    const result = requireSchema('ErrorResponseSchema').safeParse({
      error: { code: 'NPC_NOT_FOUND', message: 'NPC not found' }
    });

    expect(result.success).toBe(true);
  });

  it('rejects a flat error response outside the unified envelope', () => {
    const result = requireSchema('ErrorResponseSchema').safeParse({
      code: 'NPC_NOT_FOUND',
      message: 'NPC not found'
    });

    expect(result.success).toBe(false);
  });
});
