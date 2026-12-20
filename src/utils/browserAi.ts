import { CreateMLCEngine, type MLCEngine } from '@mlc-ai/web-llm'

const MODEL_ID = 'Llama-3.2-1B-Instruct-q4f32_1-MLC'

let enginePromise: Promise<MLCEngine> | null = null

export function createBrowserAi(onProgress?: (text: string) => void) {
  if (!navigator.gpu) {
    throw new Error('WebGPU is unavailable. Use Chrome/Edge with WebGPU enabled.')
  }
  if (!enginePromise) {
    enginePromise = CreateMLCEngine(MODEL_ID, {
      initProgressCallback: (report) => onProgress?.(report.text),
    }).catch((error) => {
      enginePromise = null
      throw error
    })
  }
  return enginePromise
}

export function parseBrowserAiJson(content: string) {
  const match = content.match(/\{[\s\S]*\}/)
  if (!match) throw new Error('The browser model did not return JSON.')
  return JSON.parse(match[0]) as {
    profileSummary?: string
    suggestions?: Array<{
      section: string
      type: 'rewrite' | 'emphasis' | 'gap'
      current?: string
      suggestion: string
      rationale: string
      supported: boolean
    }>
  }
}
