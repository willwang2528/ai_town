import { WorldResponseSchema } from '@aitown/contracts';
import { createServer as createNetServer, type AddressInfo, type Server as NetServer } from 'node:net';
import { describe, expect, it } from 'vitest';

interface StartedApiServer {
  server: {
    address(): AddressInfo | string | null;
  };
  close(): Promise<void>;
}

interface ServerModule {
  startServer(options?: { host?: string; port?: number }): Promise<StartedApiServer>;
}

const SERVER_MODULE_PATH = '../src/server.ts';

async function loadServerModule(): Promise<ServerModule> {
  let imported: unknown;

  try {
    imported = await import(SERVER_MODULE_PATH);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const isMissingTargetModule =
      /cannot find|failed to load|unknown variable dynamic import/i.test(message) &&
      message.includes('server.ts');

    if (!isMissingTargetModule) throw error;
  }

  expect(
    imported,
    'apps/api/src/server.ts must export the side-effect-free startServer factory'
  ).toBeDefined();
  const module = imported as Partial<ServerModule>;
  expect(module.startServer, 'server.ts must export startServer(options?)').toBeTypeOf(
    'function'
  );
  return module as ServerModule;
}

async function listenOnEphemeralPort(server: NetServer, host: string): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    const handleError = (error: Error) => reject(error);
    server.once('error', handleError);
    server.listen(0, host, () => {
      server.off('error', handleError);
      resolve();
    });
  });

  const address = server.address();
  expect(address && typeof address !== 'string', 'ephemeral listener must expose a TCP address').toBe(
    true
  );
  return (address as AddressInfo).port;
}

async function closeNetServer(server: NetServer): Promise<void> {
  if (!server.listening) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

describe('T05b real API server startup boundary', () => {
  it('starts on an ephemeral port and serves a contract-valid world over real HTTP', async () => {
    const { startServer } = await loadServerModule();
    const started = await startServer({ host: '127.0.0.1', port: 0 });

    try {
      const address = started.server.address();
      expect(address && typeof address !== 'string').toBe(true);
      const port = (address as AddressInfo).port;

      const response = await fetch(`http://127.0.0.1:${port}/api/world`);
      expect(response.status).toBe(200);
      const parsed = WorldResponseSchema.safeParse(await response.json());
      if (!parsed.success) expect.fail(parsed.error.message);
      expect(parsed.data.locations.length).toBeGreaterThanOrEqual(2);
      expect(parsed.data.npcs.length).toBeGreaterThanOrEqual(2);
    } finally {
      await started.close();
    }
  });

  it('rejects safely on an occupied port without leaking keys or internal paths', async () => {
    const { startServer } = await loadServerModule();
    const host = '127.0.0.1';
    const blocker = createNetServer();
    const port = await listenOnEphemeralPort(blocker, host);
    const secretMarker = 'sk-test-SERVER_START_SECRET_6f2c';
    const previousApiKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = secretMarker;
    let caught: unknown;

    try {
      await startServer({ host, port });
    } catch (error) {
      caught = error;
    } finally {
      if (previousApiKey === undefined) delete process.env.OPENAI_API_KEY;
      else process.env.OPENAI_API_KEY = previousApiKey;
      await closeNetServer(blocker);
    }

    expect(caught, 'startServer must reject when the requested port is occupied').toBeDefined();
    const publicError = String(caught);
    expect(publicError).not.toContain(secretMarker);
    expect(publicError).not.toContain('Authorization');
    expect(publicError).not.toContain(process.cwd());
  });
});
