import type { NpcDetailResponse, WorldResponse } from '@aitown/contracts';

import { createSeedWorld, type SeedWorld } from '../data/seed.js';

export interface WorldRepository {
  getWorld(): WorldResponse;
  findNpcById(id: string): NpcDetailResponse | undefined;
}

export class InMemoryWorldRepository implements WorldRepository {
  readonly #world: SeedWorld;

  constructor(world: SeedWorld = createSeedWorld()) {
    this.#world = structuredClone(world);
  }

  getWorld(): WorldResponse {
    const { npcs, ...world } = this.#world;

    return structuredClone({
      ...world,
      npcs: npcs.map(({ actionHistory: _actionHistory, ...npc }) => npc)
    });
  }

  findNpcById(id: string): NpcDetailResponse | undefined {
    const storedNpc = this.#world.npcs.find((npc) => npc.id === id);
    if (!storedNpc) return undefined;

    const { actionHistory, ...npc } = storedNpc;
    return structuredClone({
      ...npc,
      recentActions: [...actionHistory]
        .sort((left, right) => right.turn - left.turn)
        .slice(0, 3)
    });
  }
}
