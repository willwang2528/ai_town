import { describe, expect, it } from 'vitest';
import * as Contracts from '@aitown/contracts';

type SafeParseResult =
  | { success: true; data: unknown }
  | { success: false; error: unknown };

interface SchemaLike {
  safeParse(input: unknown): SafeParseResult;
}

function requireSchema(name: string): SchemaLike {
  const candidate = (Contracts as unknown as Record<string, unknown>)[name];

  expect(candidate, `${name} must be exported by @aitown/contracts`).toBeDefined();
  expect(
    typeof (candidate as Partial<SchemaLike> | undefined)?.safeParse,
    `${name} must expose safeParse`
  ).toBe('function');

  return candidate as SchemaLike;
}

describe('T03a chat request and response contracts', () => {
  it('accepts and trims a non-empty chat message', () => {
    const result = requireSchema('ChatRequestSchema').safeParse({
      message: '  今天过得怎么样？  '
    });

    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toEqual({ message: '今天过得怎么样？' });
  });

  it('rejects a whitespace-only chat message after trimming', () => {
    const result = requireSchema('ChatRequestSchema').safeParse({ message: '   ' });

    expect(result.success).toBe(false);
  });

  it('rejects a chat message longer than 280 characters', () => {
    const result = requireSchema('ChatRequestSchema').safeParse({
      message: '问'.repeat(281)
    });

    expect(result.success).toBe(false);
  });

  it('rejects additional chat request fields', () => {
    const result = requireSchema('ChatRequestSchema').safeParse({
      message: '你好',
      execute: 'rm -rf town'
    });

    expect(result.success).toBe(false);
  });

  it('accepts an AI chat response', () => {
    const result = requireSchema('ChatResponseSchema').safeParse({
      reply: '今晚的面包刚刚出炉。',
      mode: 'ai'
    });

    expect(result.success).toBe(true);
  });

  it('accepts a mock chat response', () => {
    const result = requireSchema('ChatResponseSchema').safeParse({
      reply: '我正在校准镇上的钟。',
      mode: 'mock'
    });

    expect(result.success).toBe(true);
  });

  it('rejects a chat response with an unknown mode', () => {
    const result = requireSchema('ChatResponseSchema').safeParse({
      reply: '这不是允许的模式。',
      mode: 'fake'
    });

    expect(result.success).toBe(false);
  });

  it('rejects additional chat response fields', () => {
    const result = requireSchema('ChatResponseSchema').safeParse({
      reply: '不会返回内部提示。',
      mode: 'mock',
      systemPrompt: 'hidden'
    });

    expect(result.success).toBe(false);
  });
});
