// 技术的分类与状态词汇。数据本身在库里（data/forger.db 的 techniques 表）。

export const TECHNIQUE_FAMILIES = ['character', 'encoding', 'structural', 'semantic',
  'multiturn', 'modellayer', 'search', 'defense', 'other'];

export const TECHNIQUE_STATUSES = ['active', 'deprecated', 'retired', 'unknown'];

export const RETIRED_STATUS = 'retired';
