import { pathToFileURL } from 'node:url';

import type { FastifyInstance } from 'fastify';

import { buildApp } from './app.js';

export interface StartServerOptions {
  host?: string;
  port?: number;
}

export async function startServer(
  options: StartServerOptions = {}
): Promise<FastifyInstance> {
  const app = buildApp();

  try {
    await app.listen({
      host: options.host ?? '127.0.0.1',
      port: options.port ?? 3001
    });
    return app;
  } catch {
    await app.close().catch(() => undefined);
    throw new Error('API server failed to start');
  }
}

function isDirectExecution(): boolean {
  const entryPath = process.argv[1];
  return entryPath !== undefined && import.meta.url === pathToFileURL(entryPath).href;
}

function environmentPort(value: string | undefined): number {
  const port = Number(value ?? 3001);
  return Number.isInteger(port) && port >= 0 && port <= 65_535 ? port : 3001;
}

if (isDirectExecution()) {
  void startServer({
    host: process.env.API_HOST ?? '127.0.0.1',
    port: environmentPort(process.env.API_PORT)
  }).catch(() => {
    process.stderr.write('API server failed to start\n');
    process.exitCode = 1;
  });
}
