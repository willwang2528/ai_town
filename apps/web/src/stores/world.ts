import type { TickAction, WorldResponse } from '@aitown/contracts';
import { defineStore } from 'pinia';
import { ref } from 'vue';

import { getWorld, postWorldTick } from '../api/client';

export const useWorldStore = defineStore('world', () => {
  const world = ref<WorldResponse | null>(null);
  const isLoading = ref(false);
  const loadError = ref<string | null>(null);
  const isTicking = ref(false);
  const tickError = ref<string | null>(null);
  const latestActions = ref<TickAction[]>([]);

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

  async function advanceTurn(): Promise<boolean> {
    if (isTicking.value) return false;

    isTicking.value = true;
    tickError.value = null;

    try {
      const tick = await postWorldTick();
      world.value = tick.world;
      latestActions.value = tick.actions;
      return true;
    } catch {
      tickError.value = '回合推进失败，请重试。';
      return false;
    } finally {
      isTicking.value = false;
    }
  }

  return {
    world,
    isLoading,
    loadError,
    isTicking,
    tickError,
    latestActions,
    loadWorld,
    advanceTurn
  };
});
