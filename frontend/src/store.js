import { reactive } from 'vue'

export const store = reactive({
  toast: null,
  moodOpen: false,
})

let timer = null

export function showToast(text, emoji = '⭐') {
  store.toast = { text, emoji }
  clearTimeout(timer)
  timer = setTimeout(() => {
    store.toast = null
  }, 2600)
}
