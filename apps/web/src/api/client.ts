import {
  ErrorResponseSchema,
  WorldResponseSchema,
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
