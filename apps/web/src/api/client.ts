import {
  ChatRequestSchema,
  ChatResponseSchema,
  ErrorResponseSchema,
  NpcDetailResponseSchema,
  TickResponseSchema,
  WorldResponseSchema,
  type ChatResponse,
  type NpcDetailResponse,
  type TickResponse,
  type WorldResponse
} from '@aitown/contracts';

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
  }
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiError('INVALID_RESPONSE', '服务返回了无法读取的数据。', response.status);
  }
}

export async function getWorld(): Promise<WorldResponse> {
  const response = await fetch('/api/world');
  const body = await readJson(response);

  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    throw new ApiError(
      error.success ? error.data.error.code : 'WORLD_UNAVAILABLE',
      error.success ? error.data.error.message : '小镇服务暂时不可用。',
      response.status
    );
  }

  const world = WorldResponseSchema.safeParse(body);
  if (!world.success) {
    throw new ApiError('INVALID_WORLD', '小镇数据格式不完整。', response.status);
  }

  return world.data;
}

export async function getNpcDetail(npcId: string): Promise<NpcDetailResponse> {
  const response = await fetch(`/api/npcs/${encodeURIComponent(npcId)}`);
  const body = await readJson(response);

  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    throw new ApiError(
      error.success ? error.data.error.code : 'NPC_UNAVAILABLE',
      error.success ? error.data.error.message : '镇民档案暂时不可用。',
      response.status
    );
  }

  const detail = NpcDetailResponseSchema.safeParse(body);
  if (!detail.success) {
    throw new ApiError('INVALID_NPC', '镇民档案格式不完整。', response.status);
  }

  return detail.data;
}

export async function postWorldTick(): Promise<TickResponse> {
  const response = await fetch('/api/world/tick', { method: 'POST' });
  const body = await readJson(response);

  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    throw new ApiError(
      error.success ? error.data.error.code : 'TICK_UNAVAILABLE',
      error.success ? error.data.error.message : '回合暂时无法推进。',
      response.status
    );
  }

  const tick = TickResponseSchema.safeParse(body);
  if (!tick.success) {
    throw new ApiError('INVALID_TICK', '回合回执格式不完整。', response.status);
  }

  return tick.data;
}

export async function postNpcChat(npcId: string, message: string): Promise<ChatResponse> {
  const request = ChatRequestSchema.safeParse({ message });
  if (!request.success) {
    throw new ApiError('INVALID_CHAT_MESSAGE', '消息应为 1 至 280 个字符。', 400);
  }

  const response = await fetch(`/api/npcs/${encodeURIComponent(npcId)}/chat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request.data)
  });
  const body = await readJson(response);

  if (!response.ok) {
    const error = ErrorResponseSchema.safeParse(body);
    throw new ApiError(
      error.success ? error.data.error.code : 'CHAT_UNAVAILABLE',
      error.success ? error.data.error.message : '对话服务暂时不可用。',
      response.status
    );
  }

  const chat = ChatResponseSchema.safeParse(body);
  if (!chat.success) {
    throw new ApiError('INVALID_CHAT', '对话回执格式不完整。', response.status);
  }

  return chat.data;
}
