<script setup>
defineProps({
  moods: { type: Array, required: true },
  modelValue: { type: String, default: '' },
  size: { type: String, default: 'normal' },
});

const emit = defineEmits(['update:modelValue', 'select']);
</script>

<template>
  <div class="mood-picker" :class="`mood-picker--${size}`">
    <button
      v-for="mood in moods"
      :key="mood.key"
      type="button"
      class="mood-chip"
      :class="{ 'is-active': modelValue === mood.key }"
      :style="{ '--mood-color': mood.color }"
      @click="emit('update:modelValue', mood.key); emit('select', mood.key)"
    >
      <span class="mood-chip__emoji">{{ mood.emoji }}</span>
      <span class="mood-chip__label">{{ mood.label }}</span>
    </button>
  </div>
</template>
