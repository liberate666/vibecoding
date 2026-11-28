<script setup>
import { computed } from 'vue';

const props = defineProps({
  character: { type: Object, required: true },
});

const emit = defineEmits(['select']);

const avatarText = computed(() => props.character.emoji || props.character.name.slice(0, 1));
</script>

<template>
  <article
    class="character-card paper-card"
    :style="{ '--accent': character.color }"
    tabindex="0"
    @click="emit('select', character.id)"
    @keyup.enter="emit('select', character.id)"
  >
    <span class="character-card__tape" aria-hidden="true"></span>

    <div class="character-card__avatar">
      <span>{{ avatarText }}</span>
    </div>

    <div class="character-card__head">
      <h3>{{ character.name }}</h3>
      <span class="character-card__type">{{ character.type }} · {{ character.role }}</span>
    </div>

    <p class="character-card__intro">“{{ character.intro }}”</p>

    <div class="tag-row">
      <span v-for="tag in character.tags" :key="tag" class="tag">{{ tag }}</span>
    </div>

    <div class="character-card__foot">
      <span class="character-card__interests">{{ character.interests.slice(0, 2).join(' / ') }}</span>
      <span class="character-card__cta">开始聊天 →</span>
    </div>
  </article>
</template>
