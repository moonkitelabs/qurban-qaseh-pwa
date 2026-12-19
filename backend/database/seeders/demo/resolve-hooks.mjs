// Node resolve hook for running frontend/src TypeScript as-is: maps "@/x" to frontend/src/x and adds ".ts".
import { existsSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, resolve as pathResolve } from 'node:path'

const SRC = pathResolve(dirname(fileURLToPath(import.meta.url)), '../../../../frontend/src')

export async function resolve(spec, ctx, next) {
  let target = null
  if (spec.startsWith('@/')) target = pathResolve(SRC, spec.slice(2))
  else if ((spec.startsWith('./') || spec.startsWith('../')) && ctx.parentURL?.startsWith('file:')) target = pathResolve(dirname(fileURLToPath(ctx.parentURL)), spec)
  if (target && !/\.[cm]?[jt]sx?$/.test(target)) {
    for (const c of [`${target}.ts`, `${target}.tsx`, `${target}/index.ts`]) if (existsSync(c)) return next(pathToFileURL(c).href, ctx)
  }
  if (target) return next(pathToFileURL(target).href, ctx)
  return next(spec, ctx)
}

// Vite's import.meta.env does not exist in Node: give the source the VITE_* variables register.mjs collected.
export async function load(url, ctx, next) {
  const out = await next(url, ctx)
  if (url.startsWith(pathToFileURL(SRC).href) && out.source) {
    const text = out.source.toString().replaceAll('import.meta.env', '((globalThis as Record<string, unknown>).__KK_VITE_ENV__ as Record<string, string | undefined>)')
    return { ...out, source: text }
  }
  return out
}
