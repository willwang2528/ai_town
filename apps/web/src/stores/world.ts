import type { WorldResponse } from '@aitown/contracts';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { getWorld } from '../api/client';

export const useWorldStore = defineStore('world', () => {
  const world = ref<WorldResponse | null>(null);
  const isLoading = ref(false);
  const loadError = ref<string | null>(null);

  async function loadWorld(): Promise<void> {
    if (isLoading.value) return;

    isLoading.value = true;
    loadError.value = null;

    try {
      world.value = await getWorld();
    } catch {
      world.value = null;
      loadError.value = '无法读取小镇近况，请重试。';
    } finally {
      isLoading.value = false;
    }
  }

  return { world, isLoading, loadError, loadWorld };
});
