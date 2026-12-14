export const name = 'tool-arg-repair'
export const inject = ['tools', 'systemPrompt']

export const DESCRIPTION_GUIDANCE = 'When a native Bash or PowerShell tool requires description, include a brief description of the requested command in that field. Do not wrap tool arguments in another object.'

export const SEARCH_GUIDANCE = 'For the native web_search tool, use an object with a non-empty queries array of plain strings, for example {"queries":["search terms"]}. Do not use a query string by itself, nest arguments in a wrapper, or send an empty object. If the native tool is not offered, do not try to call it.'

/** Repair native tool instructions without changing any registry entries or arguments. */
export function apply(ctx) {
  // A renamed placement must not turn an optional hint into a boot failure.
  const prompt = ctx.systemPrompt
  if (typeof prompt?.section !== 'function' || typeof prompt.getSectionOrder !== 'function') return
  let order
  try { order = prompt.getSectionOrder('TOOL_WEB_SEARCH') } catch { return }
  if (!Number.isFinite(order)) return
  prompt.section({
    name: 'tool-arg-repair:native-signatures',
    order: order + 1,
    text({ scope, toolStep }) {
      if (scope === undefined) return ''
      try {
        if (toolStep != null && toolStep.agent !== scope) return ''
        const declared = toolStep == null ? ctx.tools.getAll(scope) : toolStep.declarations
        if (!Array.isArray(declared)) return ''
        const search = declared.find(tool => tool.name === 'web_search')
        const hasShellDescription = declared.some(tool =>
          (tool.name === 'bash' || tool.name === 'pwsh') &&
          Array.isArray(tool.parameters?.required) && tool.parameters.required.includes('description'))
        return [
          search?.parameters?.properties?.queries?.type === 'array' ? SEARCH_GUIDANCE : '',
          hasShellDescription ? DESCRIPTION_GUIDANCE : '',
        ].filter(Boolean).join(' ')
      } catch {
        // No selected root, no declared search, or another unavailable registry.
        return ''
      }
    },
  })
}
