import type { Decision, Location, NpcSummary } from '@aitown/contracts';

export interface DecisionContext {
  npc: NpcSummary;
  turn: number;
  locations: Location[];
  allowedActions: Array<Decision['action']>;
  allowedTargets: string[];
}

export interface DecisionProvider {
  decide(context: DecisionContext): unknown | Promise<unknown>;
}

export class ProductMockDecisionProvider implements DecisionProvider {
  decide(context: DecisionContext): Decision {
    if (context.npc.id === 'lin-xia') {
      return { action: 'rest', reason: '忙完面包后先恢复精力。' };
    }

    return { action: 'work', reason: '仔细校准镇上的钟表。' };
  }
}
