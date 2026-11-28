// 轻量 JSON 存储。运行数据写在 TMPDIR 下，符合部署平台的可写目录约束。
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const dataDir = path.join(process.env.TMPDIR || os.tmpdir(), 'paper-letter')
const dataFile = path.join(dataDir, 'data.json')

let state = { seq: 0, sessions: {} }

function clampSession(value) {
  return {
    chats: value && typeof value.chats === 'object' && value.chats ? value.chats : {},
    diaries: value && typeof value.diaries === 'object' && value.diaries ? value.diaries : {},
    tasks: Array.isArray(value?.tasks) ? value.tasks : [],
    favorites: Array.isArray(value?.favorites) ? value.favorites : [],
  }
}

export function load() {
  try {
    const raw = fs.readFileSync(dataFile, 'utf8')
    const parsed = JSON.parse(raw)
    state.seq = Number(parsed.seq) || 0
    const sessions = parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {}
    state.sessions = {}
    for (const [sid, value] of Object.entries(sessions)) {
      state.sessions[sid] = clampSession(value)
    }
  } catch {
    state = { seq: 0, sessions: {} }
  }
}

export function persist() {
  try {
    fs.mkdirSync(dataDir, { recursive: true })
    const tmp = `${dataFile}.${process.pid}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(state), 'utf8')
    fs.renameSync(tmp, dataFile)
  } catch (error) {
    console.warn('数据写入失败（重启后会重置）:', error.message)
  }
}

export function getSession(sid) {
  if (!state.sessions[sid]) state.sessions[sid] = clampSession(null)
  return state.sessions[sid]
}

export function nextId() {
  state.seq += 1
  return state.seq
}
