import type {
  Decision,
  NpcDetailResponse,
  TickAction,
  WorldResponse
} from '@aitown/contracts';

import { createSeedWorld, type SeedWorld } from '../data/seed.js';

export interface WorldRepository {
  getWorld(): WorldResponse;
  findNpcById(id: string): NpcDetailResponse | undefined;
  applyTick(actions: TickAction[]): WorldResponse;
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

  applyTick(actions: TickAction[]): WorldResponse {
    const nextTurn = this.#world.turn + 1;

    for (const item of actions) {
      const npc = this.#world.npcs.find((candidate) => candidate.id === item.npcId);
      if (!npc) throw new Error(`Cannot apply decision for unknown NPC: ${item.npcId}`);

      this.#applyDecision(npc, item.decision);
      npc.actionHistory = [
        {
          turn: nextTurn,
          action: item.decision.action,
          description: item.decision.reason
        },
        ...npc.actionHistory.sort((left, right) => right.turn - left.turn)
      ].slice(0, 3);
    }

    this.#world.turn = nextTurn;
    return this.getWorld();
  }

  #applyDecision(npc: SeedWorld['npcs'][number], decision: Decision): void {
    npc.currentAction = decision.action;

    if (decision.action === 'move') {
      npc.locationId = decision.target;
      npc.status = '移动中';
      return;
    }

    npc.status = decision.action === 'work' ? '工作中' : '休息中';
  }
}
