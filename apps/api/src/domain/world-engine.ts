import {
  DecisionSchema,
  type Decision,
  type TickResponse
} from '@aitown/contracts';

import {
  ProductMockDecisionProvider,
  type DecisionContext,
  type DecisionProvider
} from '../ai/decision-provider.js';
import type { WorldRepository } from '../store/world-repository.js';

const ALLOWED_ACTIONS: Array<Decision['action']> = ['move', 'work', 'rest'];

export class WorldEngine {
  readonly #repository: WorldRepository;
  readonly #decisionProvider: DecisionProvider;
  readonly #fallbackProvider: DecisionProvider;

  constructor(
    repository: WorldRepository,
    decisionProvider: DecisionProvider,
    fallbackProvider: DecisionProvider = new ProductMockDecisionProvider()
  ) {
    this.#repository = repository;
    this.#decisionProvider = decisionProvider;
    this.#fallbackProvider = fallbackProvider;
  }

  async tick(): Promise<TickResponse> {
    const world = this.#repository.getWorld();
    const allowedTargets = world.locations.map((location) => location.id);

    const actions = await Promise.all(
      world.npcs.map(async (npc) => {
        const context: DecisionContext = {
          npc: structuredClone(npc),
          turn: world.turn,
          locations: structuredClone(world.locations),
          allowedActions: [...ALLOWED_ACTIONS],
          allowedTargets: [...allowedTargets]
        };

        return {
          npcId: npc.id,
          decision: await this.#decideSafely(context)
        };
      })
    );

    return {
      world: this.#repository.applyTick(actions),
      actions
    };
  }

  async #decideSafely(context: DecisionContext): Promise<Decision> {
    try {
      const candidate = await this.#decisionProvider.decide(context);
      const decision = this.#parseAllowedDecision(candidate, context);
      if (decision) return decision;
    } catch {
      // Provider failures are intentionally converted to the playable fallback.
    }

    const fallback = await this.#fallbackProvider.decide(context);
    const decision = this.#parseAllowedDecision(fallback, context);

    if (!decision) {
      throw new Error('Product mock decision violated the decision contract');
    }

    return decision;
  }

  #parseAllowedDecision(candidate: unknown, context: DecisionContext): Decision | undefined {
    const parsed = DecisionSchema.safeParse(candidate);
    if (!parsed.success) return undefined;

    const decision = parsed.data;
    if (!context.allowedActions.includes(decision.action)) return undefined;

    if ('target' in decision && decision.target !== undefined) {
      if (!context.allowedTargets.includes(decision.target)) return undefined;
    }

    return decision;
  }
}
