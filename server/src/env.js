// 本地开发时读取 backend/.env；线上由平台注入环境变量，不依赖此文件。
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const candidates = [
  process.env.ENV_FILE,
  path.join(ROOT, '.env'),
  path.join(ROOT, '..', 'backend', '.env'),
  path.join(ROOT, '..', '.env'),
].filter(Boolean)

for (const file of candidates) {
  let raw
  try {
    raw = fs.readFileSync(file, 'utf8')
  } catch {
    continue
  }
  for (const line of raw.split(/\r?\n/)) {
    const text = line.trim()
    if (!text || text.startsWith('#') || !text.includes('=')) continue
    const index = text.indexOf('=')
    const key = text.slice(0, index).trim()
    const value = text.slice(index + 1).trim().replace(/^["']|["']$/g, '')
    if (key && process.env[key] === undefined) process.env[key] = value
  }
  break
}
