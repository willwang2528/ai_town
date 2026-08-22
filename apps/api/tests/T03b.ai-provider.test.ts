import {
  DecisionSchema,
  type Decision,
  type Location,
  type NpcSummary
} from '@aitown/contracts';
import { describe, expect, it } from 'vitest';

interface DecisionContext {
  npc: NpcSummary;
  turn: number;
  locations: Location[];
  allowedActions: Array<Decision['action']>;
  allowedTargets: string[];
}

interface ChatInput {
  npc: NpcSummary;
  message: string;
}

interface ChatResult {
  reply: string;
  mode: 'ai' | 'mock';
}

interface AiProvider {
  decide(context: DecisionContext): Promise<unknown>;
  chat(input: ChatInput): Promise<ChatResult>;
}

interface AiProviderModule {
  ProductMockAiProvider: new () => AiProvider;
  OpenAIResponsesProvider: new (...args: unknown[]) => AiProvider;
  createAiProviderFromEnv(
    env: Record<string, string | undefined>,
    fetchImpl?: typeof fetch
  ): AiProvider;
}

const AI_PROVIDER_MODULE_PATH = '../src/ai/ai-provider.ts';
const API_KEY = 'test-secret-key-that-must-not-leak';
const MODEL = 'gpt-test-model';

const LIN_XIA: NpcSummary = {
  id: 'lin-xia',
  name: '林夏',
  identity: '面包师',
  personality: '热情、健谈，喜欢照顾邻里',
  locationId: 'bakery',
  status: '精力充沛',
  currentAction: 'work'
};

const GU_CHUAN: NpcSummary = {
  id: 'gu-chuan',
  name: '顾川',
  identity: '钟表匠',
  personality: '安静、严谨，珍惜独处',
  locationId: 'square',
  status: '专注',
  currentAction: 'rest'
};

const DECISION_CONTEXT: DecisionContext = {
  npc: LIN_XIA,
  turn: 7,
  locations: [
    { id: 'square', name: '镇心广场' },
    { id: 'bakery', name: '麦香面包坊' }
  ],
  allowedActions: ['move', 'work', 'rest'],
  allowedTargets: ['square', 'bakery']
};

function responsesApiResult(text: string): Response {
  return new Response(
    JSON.stringify({
      output: [
        {
          content: [{ type: 'output_text', text }]
        }
      ]
    }),
    { status: 200, headers: { 'content-type': 'application/json' } }
  );
}

async function loadAiProviderModule(): Promise<AiProviderModule> {
  let imported: unknown;

  try {
    imported = await import(AI_PROVIDER_MODULE_PATH);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isMissingTargetModule =
      /cannot find|failed to load|unknown variable dynamic import/i.test(message) &&
      message.includes('ai-provider.ts');

    if (!isMissingTargetModule) throw error;
  }

  expect(
    imported,
    'apps/api/src/ai/ai-provider.ts must export the frozen AI provider API'
  ).toBeDefined();
  const module = imported as Partial<AiProviderModule>;
  expect(module.ProductMockAiProvider).toBeTypeOf('function');
  expect(module.OpenAIResponsesProvider).toBeTypeOf('function');
  expect(module.createAiProviderFromEnv).toBeTypeOf('function');
  return module as AiProviderModule;
}

async function expectSafeFailure(
  operation: Promise<unknown>,
  forbiddenFragments: string[]
): Promise<void> {
  let caught: unknown;
  try {
    await operation;
  } catch (error) {
    caught = error;
  }

  expect(caught, 'provider operation must reject safely').toBeDefined();
  const message = String(caught);
  for (const fragment of forbiddenFragments) {
    expect(message).not.toContain(fragment);
  }
}

describe('T03b AI providers', () => {
  it('returns ProductMockAiProvider when the API key is missing', async () => {
    const module = await loadAiProviderModule();
    const provider = module.createAiProviderFromEnv({ OPENAI_MODEL: MODEL });

    expect(provider).toBeInstanceOf(module.ProductMockAiProvider);
  });

  it('returns ProductMockAiProvider when the model is missing', async () => {
    const module = await loadAiProviderModule();
    const provider = module.createAiProviderFromEnv({ OPENAI_API_KEY: API_KEY });

    expect(provider).toBeInstanceOf(module.ProductMockAiProvider);
  });

  it('produces deterministic persona-distinct Product Mock replies', async () => {
    const module = await loadAiProviderModule();
    const provider = new module.ProductMockAiProvider();

    const firstReply = await provider.chat({ npc: LIN_XIA, message: '今天怎么样？' });
    const repeatedReply = await provider.chat({ npc: LIN_XIA, message: '今天怎么样？' });
    const otherNpcReply = await provider.chat({ npc: GU_CHUAN, message: '今天怎么样？' });

    expect(firstReply).toEqual(repeatedReply);
    expect(firstReply.mode).toBe('mock');
    expect(otherNpcReply.mode).toBe('mock');
    expect(firstReply.reply).not.toBe(otherNpcReply.reply);
  });

  it('posts complete decision context to the Responses API without mutating input', async () => {
    const module = await loadAiProviderModule();
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fakeFetch: typeof fetch = async (input, init) => {
      requests.push({ url: String(input), init });
      return responsesApiResult('{"action":"rest","reason":"先恢复精力。"}');
    };
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );
    const originalContext = structuredClone(DECISION_CONTEXT);

    await provider.decide(DECISION_CONTEXT);

    expect(provider).toBeInstanceOf(module.OpenAIResponsesProvider);
    expect(requests).toHaveLength(1);
    expect(requests[0]!.url).toBe('https://api.openai.com/v1/responses');
    expect(requests[0]!.init?.method).toBe('POST');
    const authorization = new Headers(requests[0]!.init?.headers).get('authorization');
    expect(authorization).toBe(`Bearer ${API_KEY}`);
    const body = JSON.parse(String(requests[0]!.init?.body)) as Record<string, unknown>;
    expect(body.model).toBe(MODEL);
    expect(typeof body.instructions).toBe('string');
    expect(typeof body.input).toBe('string');
    const serializedInput = String(body.input);
    for (const expected of [
      LIN_XIA.identity,
      LIN_XIA.personality,
      LIN_XIA.status,
      LIN_XIA.locationId,
      String(DECISION_CONTEXT.turn),
      ...DECISION_CONTEXT.allowedActions,
      ...DECISION_CONTEXT.allowedTargets
    ]) {
      expect(serializedInput).toContain(expected);
    }
    expect(DECISION_CONTEXT).toEqual(originalContext);
  });

  it('extracts output_text and parses a valid decision JSON object', async () => {
    const module = await loadAiProviderModule();
    const fakeFetch: typeof fetch = async () =>
      responsesApiResult('{"action":"move","target":"square","reason":"去广场散步。"}');
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    const decision = await provider.decide(DECISION_CONTEXT);

    const parsed = DecisionSchema.safeParse(decision);
    expect(parsed.success).toBe(true);
    expect(decision).toEqual({
      action: 'move',
      target: 'square',
      reason: '去广场散步。'
    });
  });

  it('extracts output_text for chat and marks the result as AI mode', async () => {
    const module = await loadAiProviderModule();
    const fakeFetch: typeof fetch = async () => responsesApiResult('今晚的面包刚出炉。');
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    const result = await provider.chat({ npc: LIN_XIA, message: '晚上好' });

    expect(result).toEqual({ reply: '今晚的面包刚出炉。', mode: 'ai' });
  });

  it('rejects a non-JSON decision without leaking secrets or the full response body', async () => {
    const module = await loadAiProviderModule();
    const responseBody = 'NOT_JSON_FULL_RESPONSE_MARKER';
    const fakeFetch: typeof fetch = async () => responsesApiResult(responseBody);
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [
      API_KEY,
      `Bearer ${API_KEY}`,
      responseBody
    ]);
  });

  it('rejects a decision with an unknown action', async () => {
    const module = await loadAiProviderModule();
    const fakeFetch: typeof fetch = async () =>
      responsesApiResult('{"action":"teleport","reason":"跳过移动规则。"}');
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [API_KEY]);
  });

  it('rejects a move target outside the context target allowlist', async () => {
    const module = await loadAiProviderModule();
    const fakeFetch: typeof fetch = async () =>
      responsesApiResult('{"action":"move","target":"moon","reason":"去月亮。"}');
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [API_KEY]);
  });

  it('rejects a 429 response without leaking authorization or the full response body', async () => {
    const module = await loadAiProviderModule();
    const responseBody = 'RATE_LIMIT_FULL_RESPONSE_MARKER';
    const fakeFetch: typeof fetch = async () =>
      new Response(responseBody, { status: 429, statusText: 'Too Many Requests' });
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [
      API_KEY,
      'Authorization',
      responseBody
    ]);
  });

  it('rejects a 5xx response without leaking authorization or the full response body', async () => {
    const module = await loadAiProviderModule();
    const responseBody = 'SERVER_ERROR_FULL_RESPONSE_MARKER';
    const fakeFetch: typeof fetch = async () =>
      new Response(responseBody, { status: 503, statusText: 'Service Unavailable' });
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [
      API_KEY,
      'Authorization',
      responseBody
    ]);
  });

  it('normalizes an aborted request into a safe timeout failure', async () => {
    const module = await loadAiProviderModule();
    const fakeFetch: typeof fetch = async () => {
      throw new DOMException('The operation was aborted.', 'AbortError');
    };
    const provider = module.createAiProviderFromEnv(
      { OPENAI_API_KEY: API_KEY, OPENAI_MODEL: MODEL },
      fakeFetch
    );

    await expectSafeFailure(provider.decide(DECISION_CONTEXT), [
      API_KEY,
      `Bearer ${API_KEY}`
    ]);
  });
});
