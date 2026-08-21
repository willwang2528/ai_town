import type { NpcDetailResponse } from '@aitown/contracts';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { getNpcDetail } from '../api/client';

export const useNpcDetailStore = defineStore('npc-detail', () => {
  const selectedNpcId = ref<string | null>(null);
  const detail = ref<NpcDetailResponse | null>(null);
  const isLoading = ref(false);
  const loadError = ref<string | null>(null);
  let requestSequence = 0;

  async function selectNpc(npcId: string): Promise<void> {
    const requestId = ++requestSequence;
    selectedNpcId.value = npcId;
    detail.value = null;
    loadError.value = null;
    isLoading.value = true;

    try {
      const response = await getNpcDetail(npcId);
      if (requestId === requestSequence) detail.value = response;
    } catch {
      if (requestId === requestSequence) {
        loadError.value = '无法读取镇民档案，请重试。';
      }
    } finally {
      if (requestId === requestSequence) isLoading.value = false;
    }
  }

  async function retry(): Promise<void> {
    if (selectedNpcId.value) await selectNpc(selectedNpcId.value);
  }

  return { selectedNpcId, detail, isLoading, loadError, selectNpc, retry };
});
