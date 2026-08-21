import type {
  ActionRecord,
  Location,
  NpcSummary
} from '@aitown/contracts';

export interface SeedNpc extends NpcSummary {
  actionHistory: ActionRecord[];
}

export interface SeedWorld {
  townName: string;
  turn: number;
  time: string;
  locations: Location[];
  npcs: SeedNpc[];
}

export function createSeedWorld(): SeedWorld {
  return {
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
        currentAction: 'work',
        actionHistory: [
          { turn: 4, action: 'work', description: '整理了面包坊的货架。' },
          { turn: 7, action: 'work', description: '在面包坊准备晚餐面包。' },
          { turn: 5, action: 'rest', description: '在广场长椅短暂休息。' },
          { turn: 6, action: 'move', description: '从广场来到面包坊。' }
        ]
      },
      {
        id: 'gu-chuan',
        name: '顾川',
        identity: '钟表匠',
        personality: '安静、严谨，珍惜独处',
        locationId: 'square',
        status: '专注',
        currentAction: 'rest',
        actionHistory: [
          { turn: 7, action: 'rest', description: '在镇钟旁静静校准时间。' },
          { turn: 6, action: 'move', description: '从面包坊走到镇心广场。' },
          { turn: 5, action: 'work', description: '修好了一枚老怀表。' }
        ]
      }
    ]
  };
}
