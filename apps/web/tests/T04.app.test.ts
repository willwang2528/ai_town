import type { ChatResponse, NpcDetailResponse, TickResponse, WorldResponse } from '@aitown/contracts';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { createPinia } from 'pinia';
import type { Component } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

interface AppModule {
  default?: Component;
}

const APP_MODULE_PATH = '../src/App.vue';

const INITIAL_WORLD: WorldResponse = {
  townName: '星灯镇',
  turn: 7,
  time: '傍晚',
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
      status: '精力充沛',
      currentAction: 'work'
    },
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

const LIN_DETAIL: NpcDetailResponse = {
  ...INITIAL_WORLD.npcs[0]!,
  recentActions: [
    { turn: 7, action: 'work', description: '在面包坊准备晚餐面包。' },
    { turn: 6, action: 'move', description: '从广场来到面包坊。' },
    { turn: 5, action: 'rest', description: '在广场长椅短暂休息。' }
  ]
};

const GU_DETAIL: NpcDetailResponse = {
  ...INITIAL_WORLD.npcs[1]!,
  recentActions: [
    { turn: 7, action: 'rest', description: '在镇钟旁静静校准时间。' },
    { turn: 6, action: 'move', description: '从面包坊走到镇心广场。' },
    { turn: 5, action: 'work', description: '修好了一枚老怀表。' }
  ]
};

const TICK_RESPONSE: TickResponse = {
  world: {
    ...INITIAL_WORLD,
    turn: 8,
    time: '夜晚',
    npcs: [
      {
        ...INITIAL_WORLD.npcs[0]!,
        status: '休息中',
        currentAction: 'rest'
      },
      {
        ...INITIAL_WORLD.npcs[1]!,
        locationId: 'bakery',
        status: '在路上',
        currentAction: 'move'
      }
    ]
  },
  actions: [
    {
      npcId: 'lin-xia',
      decision: { action: 'rest', reason: '忙碌后先恢复精力。' }
    },
    {
      npcId: 'gu-chuan',
      decision: {
        action: 'move',
        target: 'bakery',
        reason: '去面包坊检查需要修理的挂钟。'
      }
    }
  ]
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

function requestPath(input: RequestInfo | URL): string {
  const raw = input instanceof Request ? input.url : String(input);
  if (/^https?:\/\//.test(raw)) return new URL(raw).pathname;
  return raw;
}

function requestMethod(input: RequestInfo | URL, init?: RequestInit): string {
  if (init?.method) return init.method.toUpperCase();
  if (input instanceof Request) return input.method.toUpperCase();
  return 'GET';
}

function detailForPath(path: string): NpcDetailResponse {
  return path.includes('gu-chuan') ? GU_DETAIL : LIN_DETAIL;
}

async function loadAppComponent(): Promise<Component> {
  let imported: unknown;

  try {
    imported = await import(APP_MODULE_PATH);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isMissingTargetModule =
      /cannot find|failed to load|unknown variable dynamic import/i.test(message) &&
      message.includes('App.vue');

    if (!isMissingTargetModule) throw error;
  }

  expect(imported, 'apps/web/src/App.vue must export the root Vue component').toBeDefined();
  const module = imported as AppModule;
  expect(module.default, 'App.vue must have a default component export').toBeDefined();
  return module.default!;
}

async function mountApp(): Promise<VueWrapper> {
  const App = await loadAppComponent();
  return mount(App, { global: { plugins: [createPinia()] } });
}

function buttonContaining(wrapper: VueWrapper, label: string) {
  const button = wrapper.findAll('button').find((candidate) => candidate.text().includes(label));
  expect(button, `expected a button containing "${label}"`).toBeDefined();
  return button!;
}

function chatInput(wrapper: VueWrapper) {
  const input = wrapper.find(
    'input[aria-label="对话消息"], textarea[aria-label="对话消息"]'
  );
  expect(input.exists(), 'chat input must have the accessible name 对话消息').toBe(true);
  return input;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('T04 AI town App component using a Contract Mock fetch boundary', () => {
  it('loads world data and renders the town, turn, two locations and each NPC at the API-provided location', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(INITIAL_WORLD));
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();

    expect(wrapper.text()).toContain('星灯镇');
    expect(wrapper.text()).toContain('7');
    expect(wrapper.find('[data-location-id="bakery"]').text()).toContain('麦香面包坊');
    expect(wrapper.find('[data-location-id="bakery"]').text()).toContain('林夏');
    expect(wrapper.find('[data-location-id="square"]').text()).toContain('镇心广场');
    expect(wrapper.find('[data-location-id="square"]').text()).toContain('顾川');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(requestPath(fetchMock.mock.calls[0]![0])).toBe('/api/world');

    wrapper.unmount();
  });

  it('selects an NPC and renders all six fields plus the latest three actions in descending order', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = requestPath(input);
      if (path === '/api/world') return jsonResponse(INITIAL_WORLD);
      if (path === '/api/npcs/lin-xia') return jsonResponse(LIN_DETAIL);
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    await buttonContaining(wrapper, '林夏').trigger('click');
    await flushPromises();

    for (const value of [
      LIN_DETAIL.name,
      LIN_DETAIL.identity,
      LIN_DETAIL.personality,
      '麦香面包坊',
      LIN_DETAIL.status,
      LIN_DETAIL.currentAction
    ]) {
      expect(wrapper.text()).toContain(value);
    }
    expect(wrapper.text().match(/在面包坊准备晚餐面包。/g)).toHaveLength(1);
    expect(wrapper.text().match(/从广场来到面包坊。/g)).toHaveLength(1);
    expect(wrapper.text().match(/在广场长椅短暂休息。/g)).toHaveLength(1);
    expect(wrapper.text().indexOf('在面包坊准备晚餐面包。')).toBeLessThan(
      wrapper.text().indexOf('从广场来到面包坊。')
    );
    expect(wrapper.text().indexOf('从广场来到面包坊。')).toBeLessThan(
      wrapper.text().indexOf('在广场长椅短暂休息。')
    );

    wrapper.unmount();
  });

  it('disables tick while pending, prevents duplicate POSTs and applies only the API response', async () => {
    let resolveTick!: (response: Response) => void;
    const pendingTick = new Promise<Response>((resolve) => {
      resolveTick = resolve;
    });
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const path = requestPath(input);
        const method = requestMethod(input, init);
        if (path === '/api/world' && method === 'GET') return jsonResponse(INITIAL_WORLD);
        if (path === '/api/world/tick' && method === 'POST') return pendingTick;
        return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    const tickButton = buttonContaining(wrapper, '推进回合');
    await tickButton.trigger('click');
    await tickButton.trigger('click');

    expect(tickButton.attributes('disabled')).toBeDefined();
    expect(
      fetchMock.mock.calls.filter(
        ([input, init]) =>
          requestPath(input) === '/api/world/tick' && requestMethod(input, init) === 'POST'
      )
    ).toHaveLength(1);
    expect(wrapper.text()).toContain('7');

    resolveTick(jsonResponse(TICK_RESPONSE));
    await flushPromises();

    expect(wrapper.text()).toContain('8');
    expect(wrapper.text()).toContain('忙碌后先恢复精力。');
    expect(wrapper.text()).toContain('去面包坊检查需要修理的挂钟。');
    expect(tickButton.attributes('disabled')).toBeUndefined();

    wrapper.unmount();
  });

  it('shows a directional world-loading error and recovers through retry', async () => {
    let worldAttempts = 0;
    const fetchMock = vi.fn(async () => {
      worldAttempts += 1;
      if (worldAttempts === 1) {
        return jsonResponse(
          { error: { code: 'WORLD_UNAVAILABLE', message: 'Town service unavailable' } },
          503
        );
      }
      return jsonResponse(INITIAL_WORLD);
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();

    const alert = wrapper.find('[role="alert"]');
    expect(alert.exists()).toBe(true);
    expect(alert.text()).toMatch(/小镇|世界/);
    expect(alert.text()).toMatch(/失败|无法|重试/);
    await buttonContaining(wrapper, '重试').trigger('click');
    await flushPromises();

    expect(wrapper.text()).toContain('星灯镇');
    expect(fetchMock).toHaveBeenCalledTimes(2);

    wrapper.unmount();
  });

  it('prevents an empty chat message from reaching the API', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const path = requestPath(input);
      if (path === '/api/world') return jsonResponse(INITIAL_WORLD);
      if (path === '/api/npcs/lin-xia') return jsonResponse(LIN_DETAIL);
      return jsonResponse({ reply: 'should not be called', mode: 'mock' });
    });
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    await buttonContaining(wrapper, '林夏').trigger('click');
    await flushPromises();
    await chatInput(wrapper).setValue('   ');
    const sendButton = buttonContaining(wrapper, '发送');
    await sendButton.trigger('click');

    expect(sendButton.attributes('disabled')).toBeDefined();
    expect(
      fetchMock.mock.calls.some(([input]) => requestPath(input).endsWith('/chat'))
    ).toBe(false);

    wrapper.unmount();
  });

  it('disables chat submission while pending and sends only one request', async () => {
    let resolveChat!: (response: Response) => void;
    const pendingChat = new Promise<Response>((resolve) => {
      resolveChat = resolve;
    });
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const path = requestPath(input);
        if (path === '/api/world') return jsonResponse(INITIAL_WORLD);
        if (path === '/api/npcs/lin-xia') return jsonResponse(LIN_DETAIL);
        if (path.endsWith('/chat') && requestMethod(input, init) === 'POST') return pendingChat;
        return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    await buttonContaining(wrapper, '林夏').trigger('click');
    await flushPromises();
    const input = chatInput(wrapper);
    await input.setValue('晚上好');
    const sendButton = buttonContaining(wrapper, '发送');
    await sendButton.trigger('click');
    await sendButton.trigger('click');

    expect(sendButton.attributes('disabled')).toBeDefined();
    expect(input.attributes('disabled')).toBeDefined();
    expect(
      fetchMock.mock.calls.filter(
        ([fetchInput, init]) =>
          requestPath(fetchInput).endsWith('/chat') && requestMethod(fetchInput, init) === 'POST'
      )
    ).toHaveLength(1);

    resolveChat(jsonResponse({ reply: '今晚的面包刚出炉。', mode: 'mock' }));
    await flushPromises();
    wrapper.unmount();
  });

  it('shows chat mode and stable persona-distinct API replies for two NPCs', async () => {
    const chatReplies: Record<string, ChatResponse> = {
      'lin-xia': { reply: '今晚的面包刚出炉，记得趁热吃。', mode: 'mock' },
      'gu-chuan': { reply: '镇钟还差半分钟，我先把它校准。', mode: 'mock' }
    };
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const path = requestPath(input);
        if (path === '/api/world') return jsonResponse(INITIAL_WORLD);
        if (path.startsWith('/api/npcs/') && !path.endsWith('/chat')) {
          return jsonResponse(detailForPath(path));
        }
        if (path.endsWith('/chat') && requestMethod(input, init) === 'POST') {
          const npcId = path.includes('gu-chuan') ? 'gu-chuan' : 'lin-xia';
          return jsonResponse(chatReplies[npcId]);
        }
        return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    await buttonContaining(wrapper, '林夏').trigger('click');
    await flushPromises();
    await chatInput(wrapper).setValue('今天怎么样？');
    await buttonContaining(wrapper, '发送').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain(chatReplies['lin-xia']!.reply);
    expect(wrapper.text().toLowerCase()).toContain('mock');

    await buttonContaining(wrapper, '顾川').trigger('click');
    await flushPromises();
    await chatInput(wrapper).setValue('今天怎么样？');
    await buttonContaining(wrapper, '发送').trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain(chatReplies['gu-chuan']!.reply);
    expect(chatReplies['lin-xia']!.reply).not.toBe(chatReplies['gu-chuan']!.reply);

    wrapper.unmount();
  });

  it('shows a chat failure and allows the player to send again successfully', async () => {
    let chatAttempts = 0;
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
        const path = requestPath(input);
        if (path === '/api/world') return jsonResponse(INITIAL_WORLD);
        if (path === '/api/npcs/lin-xia') return jsonResponse(LIN_DETAIL);
        if (path.endsWith('/chat') && requestMethod(input, init) === 'POST') {
          chatAttempts += 1;
          if (chatAttempts === 1) {
            return jsonResponse(
              { error: { code: 'CHAT_UNAVAILABLE', message: 'Chat unavailable' } },
              503
            );
          }
          return jsonResponse({ reply: '现在可以继续聊了。', mode: 'mock' });
        }
        return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
      }
    );
    vi.stubGlobal('fetch', fetchMock);

    const wrapper = await mountApp();
    await flushPromises();
    await buttonContaining(wrapper, '林夏').trigger('click');
    await flushPromises();
    await chatInput(wrapper).setValue('晚上好');
    const sendButton = buttonContaining(wrapper, '发送');
    await sendButton.trigger('click');
    await flushPromises();

    const alert = wrapper.find('[role="alert"]');
    expect(alert.exists()).toBe(true);
    expect(alert.text()).toMatch(/对话|消息/);
    expect(alert.text()).toMatch(/失败|无法|重试/);
    expect(sendButton.attributes('disabled')).toBeUndefined();

    await sendButton.trigger('click');
    await flushPromises();
    expect(wrapper.text()).toContain('现在可以继续聊了。');
    expect(chatAttempts).toBe(2);

    wrapper.unmount();
  });
});
