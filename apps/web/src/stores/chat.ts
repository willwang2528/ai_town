import type { ChatResponse } from '@aitown/contracts';
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

import { postNpcChat } from '../api/client';

export const useChatStore = defineStore('chat', () => {
  const npcId = ref<string | null>(null);
  const message = ref('');
  const response = ref<ChatResponse | null>(null);
  const isSending = ref(false);
  const sendError = ref<string | null>(null);
  let requestSequence = 0;

  const canSend = computed(
    () => npcId.value !== null && message.value.trim().length > 0 && !isSending.value
  );

  function selectNpc(nextNpcId: string): void {
    if (npcId.value === nextNpcId) return;

    requestSequence += 1;
    npcId.value = nextNpcId;
    message.value = '';
    response.value = null;
    sendError.value = null;
    isSending.value = false;
  }

  async function send(): Promise<void> {
    const activeNpcId = npcId.value;
    if (!activeNpcId || !canSend.value) return;

    const requestId = ++requestSequence;
    const outgoingMessage = message.value;
    isSending.value = true;
    sendError.value = null;
    response.value = null;

    try {
      const reply = await postNpcChat(activeNpcId, outgoingMessage);
      if (requestId === requestSequence && npcId.value === activeNpcId) {
        response.value = reply;
        message.value = '';
      }
    } catch {
      if (requestId === requestSequence && npcId.value === activeNpcId) {
        sendError.value = '消息发送失败，请重试。';
      }
    } finally {
      if (requestId === requestSequence && npcId.value === activeNpcId) {
        isSending.value = false;
      }
    }
  }

  return { npcId, message, response, isSending, sendError, canSend, selectNpc, send };
});
