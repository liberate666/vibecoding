<script setup>
import { computed, onUnmounted, ref } from 'vue';
import { store } from '../store';
import MoodPicker from '../components/MoodPicker.vue';

const state = computed(() => store.state);

const entryMood = ref('');
const entryText = ref('');
const entrySuccess = ref('');
const saving = ref(false);
const missionBusy = ref('');
const toast = ref('');
let toastTimer = null;

function showToast(text) {
  toast.value = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toast.value = ''), 2600);
}

onUnmounted(() => clearTimeout(toastTimer));

const journals = computed(() => state.value.user.journals);

const completedIds = computed(
  () => new Set(state.value.user.completedMissions.map((m) => m.id))
);

const progress = computed(() => {
  const total = state.value.missions.length;
  const done = state.value.missions.filter((m) => completedIds.value.has(m.id)).length;
  return { total, done, percent: total ? Math.round((done / total) * 100) : 0 };
});

const emptyStickers = computed(() => Math.max(0, 3 - state.value.user.stickers.length));

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}

async function saveEntry() {
  if (saving.value) return;
  if (!entryText.value.trim() && !entrySuccess.value.trim()) {
    showToast('写一句话，或者记一件小成功吧');
    return;
  }

  saving.value = true;
  try {
    await store.addJournal({
      mood: entryMood.value,
      text: entryText.value,
      success: entrySuccess.value,
    });
    entryText.value = '';
    entrySuccess.value = '';
    showToast('这一页写好啦 ✎');
  } catch (err) {
    showToast(err.message);
  } finally {
    saving.value = false;
  }
}

async function pickMood(key) {
  try {
    await store.setMood(key);
    showToast('今天的心情已记下');
  } catch (err) {
    showToast(err.message);
  }
}

async function removeEntry(id) {
  if (!window.confirm('确定要撕掉这一页吗？')) return;
  try {
    await store.removeJournal(id);
    showToast('这一页已经轻轻撕掉了');
  } catch (err) {
    showToast(err.message);
  }
}

async function completeMission(mission) {
  if (missionBusy.value) return;
  missionBusy.value = mission.id;
  try {
    await store.completeMission(mission.id);
    showToast(`获得贴纸 ${mission.sticker.emoji} ${mission.sticker.label}`);
  } catch (err) {
    showToast(err.message);
  } finally {
    missionBusy.value = '';
  }
}
</script>

<template>
  <div>
    <header class="page-head">
      <div>
        <h1>心情日记</h1>
        <p>今天发生了什么？开心或难过都可以写下来，这里只有你自己在看。</p>
      </div>
      <span class="chip" style="cursor: default">已写 {{ journals.length }} 篇</span>
    </header>

    <div class="journal-grid">
      <div>
        <article class="paper-card">
          <div class="section-head">
            <h2 style="font-size: 20px">写一页新的</h2>
            <span class="section-head__hint">{{ formatDate(state.today) }}</span>
          </div>

          <div class="form-stack">
            <div class="form-field">
              <span class="form-field__label">今天的心情</span>
              <MoodPicker
                :moods="state.moods"
                :model-value="entryMood"
                size="small"
                @update:model-value="entryMood = $event"
              />
            </div>

            <div class="form-field">
              <label class="form-field__label" for="journal-text">今日社交经历</label>
              <textarea
                id="journal-text"
                v-model="entryText"
                placeholder="比如：今天在电梯里和邻居点了个头，虽然没说话，但没那么紧张了。"
              ></textarea>
            </div>

            <div class="form-field">
              <label class="form-field__label" for="journal-success">今天的小成功（可选）</label>
              <input
                id="journal-success"
                v-model="entrySuccess"
                type="text"
                placeholder="比如：主动说了一句你好。"
              />
            </div>

            <div class="form-actions">
              <span class="form-hint">不用写得很完整，真实就好。</span>
              <button class="btn" :disabled="saving" @click="saveEntry">
                {{ saving ? '保存中…' : '收进日记本' }}
              </button>
            </div>
          </div>
        </article>

        <section class="section" style="margin-top: 26px">
          <div class="section-head">
            <h2>日记时间线</h2>
            <span class="section-head__hint">按最近记录排列</span>
          </div>

          <div v-if="journals.length" class="timeline">
            <article v-for="entry in journals" :key="entry.id" class="journal-entry">
              <div class="journal-entry__head">
                <span class="journal-entry__emoji">
                  {{ store.moodOf(entry.mood)?.emoji || '📝' }}
                </span>
                <span class="journal-entry__date">{{ formatDate(entry.date) }}</span>
                <button class="journal-entry__delete" @click="removeEntry(entry.id)">撕掉</button>
              </div>
              <p v-if="entry.text" class="journal-entry__text">{{ entry.text }}</p>
              <p v-if="entry.success" class="journal-entry__success">✨ 小成功：{{ entry.success }}</p>
            </article>
          </div>

          <div v-else class="empty-note">日记本还是空的。今天的一件小事，就可以成为第一页。</div>
        </section>
      </div>

      <div>
        <article class="paper-card">
          <span class="mood-card__label">🌤 今日心情打卡</span>
          <div v-if="state.todayMood" class="mood-card__current">
            <span>{{ store.moodOf(state.todayMood.key)?.emoji }}</span>
            <span>今天是「{{ store.moodOf(state.todayMood.key)?.label }}」</span>
          </div>
          <p v-else class="form-hint" style="margin: 10px 0 14px">今天还没有打卡，点一个心情吧。</p>
          <MoodPicker
            :moods="state.moods"
            :model-value="state.todayMood?.key || ''"
            size="small"
            @select="pickMood"
          />
        </article>

        <article class="paper-card growth-card">
          <div class="section-head">
            <h2 style="font-size: 20px">社交成长计划</h2>
            <span class="section-head__hint">{{ progress.done }} / {{ progress.total }}</span>
          </div>
          <div class="progress-bar">
            <div class="progress-bar__fill" :style="{ width: `${progress.percent}%` }"></div>
          </div>
          <p class="form-hint">完成每日任务，收集贴纸，慢慢来就好。</p>

          <ul class="mission-list">
            <li
              v-for="mission in state.missions"
              :key="mission.id"
              class="mission-item"
              :class="{ 'is-done': completedIds.has(mission.id) }"
            >
              <span class="mission-item__day">D{{ mission.day }}</span>
              <div class="mission-item__main">
                <p class="mission-item__title">{{ mission.title }}</p>
                <p class="mission-item__desc">{{ mission.desc }}</p>
              </div>
              <span class="mission-item__action">
                <span v-if="completedIds.has(mission.id)" class="form-hint">
                  {{ mission.sticker.emoji }} 已完成
                </span>
                <button
                  v-else
                  class="btn btn--small btn--ghost"
                  :disabled="missionBusy === mission.id"
                  @click="completeMission(mission)"
                >
                  打卡
                </button>
              </span>
            </li>
          </ul>
        </article>

        <article class="paper-card" style="margin-top: 20px">
          <div class="section-head">
            <h2 style="font-size: 20px">贴纸收藏</h2>
            <span class="section-head__hint">{{ state.user.stickers.length }} 枚</span>
          </div>

          <div v-if="state.user.stickers.length" class="sticker-wall">
            <span v-for="sticker in state.user.stickers" :key="sticker.id" class="sticker">
              <span class="sticker__emoji">{{ sticker.emoji }}</span>
              <span class="sticker__label">{{ sticker.label }}</span>
            </span>
          </div>

          <div class="sticker-wall">
            <span v-for="n in emptyStickers" :key="`empty-${n}`" class="sticker sticker--empty">
              <span class="sticker__emoji">🪹</span>
              <span class="sticker__label">待解锁</span>
            </span>
          </div>
        </article>

        <article class="paper-card review-card" style="margin-top: 20px">
          <div class="section-head">
            <h2 style="font-size: 20px">本周回顾</h2>
            <span v-if="state.weeklyReview.topMood" class="section-head__hint">
              常出现：{{ state.weeklyReview.topMood.emoji }} {{ state.weeklyReview.topMood.label }}
            </span>
          </div>
          <div class="review-card__stats">
            <div class="review-card__stat">
              <strong>{{ state.weeklyReview.entryCount }}</strong>
              <span>篇记录</span>
            </div>
            <div class="review-card__stat">
              <strong>{{ state.weeklyReview.stickerCount }}</strong>
              <span>枚贴纸</span>
            </div>
          </div>
          <p class="review-card__message">{{ state.weeklyReview.message }}</p>
        </article>
      </div>
    </div>

    <transition name="toast">
      <div v-if="toast" class="toast">{{ toast }}</div>
    </transition>
  </div>
</template>
