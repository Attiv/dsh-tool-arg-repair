import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, DESCRIPTION_GUIDANCE, SEARCH_GUIDANCE } from './index.js'

test('registers one native section and never changes tool definitions or approvals', () => {
  const scope = {}
  let entry
  let tools = [{ name: 'web_search', parameters: { properties: { queries: { type: 'array' } } } }]
  const ctx = {
    tools: { getAll(key) { assert.equal(key, scope); return tools } },
    systemPrompt: { getSectionOrder: () => 20, section(next) { entry = next } },
  }
  apply(ctx)
  assert.equal(entry.name, 'tool-arg-repair:native-signatures')
  assert.equal(entry.order, 21)
  assert.equal(entry.text({ scope }), SEARCH_GUIDANCE)
  assert.match(entry.text({ scope }), /"queries":\["search terms"\]/)
  assert.equal(entry.text({}), '')
  assert.equal(entry.text({ scope, toolStep: { agent: scope, declarations: [] } }), '')
  const shell = { name: 'bash', parameters: { required: ['description'] } }
  assert.equal(entry.text({ scope, toolStep: { agent: scope, declarations: [shell] } }), DESCRIPTION_GUIDANCE)
  tools = [{ name: 'run_code' }, { name: 'bash' }]
  assert.equal(entry.text({ scope }), '')
  tools = [{ name: 'web_search', parameters: { properties: { query: { type: 'string' } } } }]
  assert.equal(entry.text({ scope }), '')
  ctx.tools.getAll = () => { throw Error('unavailable native registry') }
  assert.equal(entry.text({ scope }), '')
})

test('missing placement, unexpected declarations, or a different agent do not inject stale guidance', () => {
  const noSection = () => assert.fail('do not register a section without its native anchor')
  for (const getSectionOrder of [undefined, () => NaN, () => { throw Error('unknown placement') }]) {
    apply({systemPrompt: { getSectionOrder, section: noSection }})
  }
  let entry
  const scope = {}
  const shell = { name: 'pwsh', parameters: { required: ['description'] } }
  apply({
    tools: { getAll: () => [shell] },
    systemPrompt: { getSectionOrder: () => 20, section: section => { entry = section } },
  })
  assert.equal(entry.text({ scope }), DESCRIPTION_GUIDANCE)
  assert.equal(entry.text({ scope, toolStep: { agent: {}, declarations: [shell] } }), '')
  assert.equal(entry.text({ scope, toolStep: { agent: scope, declarations: { changed: true } } }), '')
  assert.equal(entry.text({ scope, toolStep: { agent: scope, declarations: [{ name: 'bash', parameters: { required: 'description' } }] } }), '')
})
