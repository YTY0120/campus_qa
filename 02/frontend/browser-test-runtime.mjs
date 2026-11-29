import { existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const toolsRequire = createRequire(new URL('./.browser-tests/package.json', import.meta.url))
const resultDir = fileURLToPath(new URL('./.browser-tests/results/', import.meta.url))

export function launchBrowser() {
  let playwright
  try {
    playwright = toolsRequire.resolve('playwright')
  } catch (error) {
    throw new Error('请先按 frontend/TESTING.md 安装可选的浏览器测试工具。', { cause: error })
  }
  return toolsRequire(playwright).chromium.launch({
    headless: true,
    executablePath: process.env.CAMPUS_CHROME_PATH || undefined,
  })
}

export function resultPath(name) {
  mkdirSync(resultDir, { recursive: true })
  return join(resultDir, name)
}

export function pythonCommand() {
  if (process.env.CAMPUS_PYTHON) return process.env.CAMPUS_PYTHON
  const windows = process.platform === 'win32'
  const relative = windows ? '../.venv/Scripts/python.exe' : '../.venv/bin/python'
  const local = fileURLToPath(new URL(relative, import.meta.url))
  if (existsSync(local)) return local
  return windows ? 'python' : 'python3'
}
