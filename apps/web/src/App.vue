<script setup lang="ts">
import { storeToRefs } from 'pinia';
import { computed, onMounted } from 'vue';

import { useChatStore } from './stores/chat';
import { useNpcDetailStore } from './stores/npc-detail';
import { useWorldStore } from './stores/world';

const worldStore = useWorldStore();
const { world, isLoading, loadError, isTicking, tickError, latestActions } =
  storeToRefs(worldStore);
const npcDetailStore = useNpcDetailStore();
const {
  selectedNpcId,
  detail: npcDetail,
  isLoading: isDetailLoading,
  loadError: detailError
} = storeToRefs(npcDetailStore);
const chatStore = useChatStore();
const {
  message: chatMessage,
  response: chatResponse,
  isSending: isChatSending,
  sendError: chatError,
  canSend: canSendChat
} = storeToRefs(chatStore);

const locations = computed(() =>
  (world.value?.locations ?? []).map((location) => ({
    ...location,
    npcs: (world.value?.npcs ?? []).filter((npc) => npc.locationId === location.id)
  }))
);
const detailLocationName = computed(() => {
  const locationId = npcDetail.value?.locationId;
  if (!locationId) return '';
  return world.value?.locations.find((location) => location.id === locationId)?.name ?? locationId;
});

function npcName(npcId: string): string {
  return world.value?.npcs.find((npc) => npc.id === npcId)?.name ?? npcId;
}

function selectNpc(npcId: string): void {
  chatStore.selectNpc(npcId);
  void npcDetailStore.selectNpc(npcId);
}

async function advanceTurn(): Promise<void> {
  const advanced = await worldStore.advanceTurn();
  if (advanced && selectedNpcId.value) {
    await npcDetailStore.selectNpc(selectedNpcId.value);
  }
}

onMounted(() => {
  void worldStore.loadWorld();
});
</script>

<template>
  <div class="town-shell">
    <header class="ledger-header" aria-labelledby="town-title">
      <div>
        <p class="eyebrow">暮灯镇务台账 · 实时抄录</p>
        <h1 id="town-title">{{ world?.townName ?? 'AI 小镇' }}</h1>
      </div>

      <div v-if="world" class="turn-controls">
        <dl class="town-clock" aria-label="小镇时间">
          <div>
            <dt>镇钟</dt>
            <dd>{{ world.time }}</dd>
          </div>
          <div>
            <dt>回合</dt>
            <dd>{{ world.turn }}</dd>
          </div>
        </dl>
        <button
          class="tick-button"
          type="button"
          :disabled="isTicking"
          @click="advanceTurn"
        >
          {{ isTicking ? '推进回合中…' : '推进回合' }}
        </button>
      </div>
    </header>

    <main>
      <section v-if="isLoading" class="notice-card" aria-live="polite">
        <span class="lamp-pulse" aria-hidden="true"></span>
        正在抄录小镇近况…
      </section>

      <section v-else-if="loadError" class="notice-card error-card" role="alert">
        <p>{{ loadError }}</p>
        <button class="retry-button" type="button" @click="worldStore.loadWorld">重试</button>
      </section>

      <section v-else-if="world" class="town-map" aria-labelledby="map-title">
        <div v-if="tickError" class="tick-error" role="alert">
          <span>{{ tickError }}</span>
          <span>再次点击“推进回合”即可重试。</span>
        </div>

        <div class="map-heading">
          <div>
            <p class="eyebrow">地点巡览</p>
            <h2 id="map-title">今晚，镇民们在哪里</h2>
          </div>
          <p class="map-note">选择一位镇民，记下你的下一站。</p>
        </div>

        <div class="lamp-route" aria-hidden="true">
          <span></span>
        </div>

        <div class="location-grid">
          <article
            v-for="(location, index) in locations"
            :key="location.id"
            class="location-card"
            :data-location-id="location.id"
          >
            <header class="location-heading">
              <span class="map-index" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
              <div>
                <p class="location-label">灯路站点</p>
                <h3>{{ location.name }}</h3>
              </div>
            </header>

            <ul v-if="location.npcs.length" class="npc-list">
              <li v-for="npc in location.npcs" :key="npc.id">
                <button
                  class="npc-card"
                  :class="{ selected: selectedNpcId === npc.id }"
                  type="button"
                  :aria-pressed="selectedNpcId === npc.id"
                  :aria-label="`选择 ${npc.name}，${npc.identity}`"
                  @click="selectNpc(npc.id)"
                >
                  <span class="npc-mark" aria-hidden="true">{{ npc.name.slice(0, 1) }}</span>
                  <span class="npc-copy">
                    <strong>{{ npc.name }}</strong>
                    <small>{{ npc.identity }} · {{ npc.status }}</small>
                  </span>
                  <span class="action-stamp">{{ npc.currentAction }}</span>
                </button>
              </li>
            </ul>
            <p v-else class="empty-location">此刻无人停留</p>
          </article>
        </div>

        <section v-if="latestActions.length" class="action-telegram" aria-labelledby="telegram-title">
          <header>
            <p class="eyebrow">本回合回执</p>
            <h2 id="telegram-title">行动电报</h2>
          </header>
          <ul>
            <li v-for="action in latestActions" :key="action.npcId">
              <strong>{{ npcName(action.npcId) }}</strong>
              <span>{{ action.decision.reason }}</span>
            </li>
          </ul>
        </section>

        <aside
          v-if="selectedNpcId"
          class="detail-ledger"
          aria-labelledby="detail-title"
          aria-live="polite"
        >
          <div v-if="isDetailLoading" class="detail-state">
            <span class="lamp-pulse" aria-hidden="true"></span>
            正在调阅镇民档案…
          </div>

          <div v-else-if="detailError" class="detail-state detail-error" role="alert">
            <p>{{ detailError }}</p>
            <button class="retry-button" type="button" @click="npcDetailStore.retry">
              重试详情
            </button>
          </div>

          <template v-else-if="npcDetail">
            <header class="detail-heading">
              <div>
                <p class="eyebrow">镇民档案 · {{ npcDetail.identity }}</p>
                <h2 id="detail-title">{{ npcDetail.name }}</h2>
              </div>
              <span class="detail-seal">{{ npcDetail.currentAction }}</span>
            </header>

            <div class="detail-layout">
              <dl class="profile-fields">
                <div>
                  <dt>姓名</dt>
                  <dd>{{ npcDetail.name }}</dd>
                </div>
                <div>
                  <dt>身份</dt>
                  <dd>{{ npcDetail.identity }}</dd>
                </div>
                <div class="wide-field">
                  <dt>性格</dt>
                  <dd>{{ npcDetail.personality }}</dd>
                </div>
                <div>
                  <dt>地点</dt>
                  <dd>{{ detailLocationName }}</dd>
                </div>
                <div>
                  <dt>状态</dt>
                  <dd>{{ npcDetail.status }}</dd>
                </div>
                <div class="wide-field">
                  <dt>当前行为</dt>
                  <dd>{{ npcDetail.currentAction }}</dd>
                </div>
              </dl>

              <section class="action-history" aria-labelledby="history-title">
                <div class="history-heading">
                  <p class="eyebrow">行动电报</p>
                  <h3 id="history-title">最近三条记录</h3>
                </div>
                <ol>
                  <li v-for="record in npcDetail.recentActions" :key="`${record.turn}-${record.description}`">
                    <span>回合 {{ record.turn }}</span>
                    <p>{{ record.description }}</p>
                  </li>
                </ol>
              </section>
            </div>

            <section class="chat-panel" aria-labelledby="chat-title">
              <header class="chat-heading">
                <div>
                  <p class="eyebrow">玩家来信</p>
                  <h3 id="chat-title">和 {{ npcDetail.name }} 说句话</h3>
                </div>
                <span>回复会体现镇民人设</span>
              </header>

              <div v-if="chatResponse" class="chat-reply" aria-live="polite">
                <span class="chat-mode">{{ chatResponse.mode }}</span>
                <p>{{ chatResponse.reply }}</p>
              </div>

              <div v-if="chatError" class="chat-error" role="alert">
                {{ chatError }}原消息已保留，可再次发送。
              </div>

              <div class="chat-compose">
                <textarea
                  v-model="chatMessage"
                  aria-label="对话消息"
                  :disabled="isChatSending"
                  :placeholder="`给${npcDetail.name}留一句话…`"
                  maxlength="280"
                  rows="2"
                ></textarea>
                <button
                  class="send-button"
                  type="button"
                  :disabled="!canSendChat"
                  @click="chatStore.send"
                >
                  {{ isChatSending ? '发送中…' : '发送' }}
                </button>
              </div>
            </section>
          </template>
        </aside>
      </section>
    </main>

    <footer class="ledger-footer">
      <span>资料来源</span>
      <strong>小镇后台 API</strong>
      <span class="footer-rule" aria-hidden="true"></span>
      <span>所有近况以后台回执为准</span>
    </footer>
  </div>
</template>

<style scoped>
@import './styles.css';
</style>
