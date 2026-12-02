// Browser Bridge worker: commands/input/type.js.
// Keep the module boundaries in docs/SPEC.md in sync.
import { assertValidSelector, clearAndType, ensureTyped, readActiveElement, requireEditableTarget, requireInputVisibility, typedValueDidNotLand } from './shared.js'
import { requirePage } from '../tabs.js'
import { clearForced, ensureLayout, evaluate, evaluateInContext, frameContext, pageMeta, send } from '../../lib/cdp.js'
import { renderedSelectorExpr } from '../../lib/page.js'
import { delay, fail, inputSuccess, resolveTarget } from '../../lib/util.js'

export async function typePage({ target, text, submit, frame, forceActive: forceWanted, tabId: hint }) {
  const tabId = await requirePage(hint)
  const { visibility, forced } = await requireInputVisibility(tabId, 'type', forceWanted)
  await ensureLayout(tabId)
  const wanted = String(text ?? '')
  const finish = async (reply) => {
    if (forced) await clearForced(tabId, forced)
    return { ...reply, ...inputSuccess(visibility, forced) }
  }
  const requestedSelector = resolveTarget(target, tabId)
  await assertValidSelector(tabId, requestedSelector)
  if (frame) {
    const { frame: hit, contextId } = await frameContext(tabId, frame)
    const resolved = await evaluateInContext(tabId, contextId, renderedSelectorExpr(requestedSelector)).catch(() => null)
    if (!resolved || resolved.rendered === 0) {
      throw fail('NOT_VISIBLE', `${requestedSelector} matches ${resolved?.matchedCount ?? 0} node(s) but none has a rendered box; nothing to type into`)
    }
    const selector = resolved.selector
    const where = `frame ${hit.url || hit.frameId}`
    await requireEditableTarget(tabId, selector, contextId, where)
    const mode = await clearAndType(tabId, text, { bulk: true })
    const frameTyped = await ensureTyped(tabId, selector, text, contextId)
    if (wanted.length && (typeof frameTyped.value !== 'string' || !frameTyped.value.includes(wanted))) {
      throw fail('TYPE_NOT_APPLIED', typedValueDidNotLand(selector, wanted, frameTyped.value))
    }
    const activeElement = await readActiveElement(tabId, contextId)
    const beforeSubmit = submit === true ? await pageMeta(tabId) : null
    if (submit === true) {
      const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' }
      await send(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', ...key })
      await send(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', ...key })
    }
    await delay(300)
    const frameMeta = await pageMeta(tabId)
    const submitChanged = submit === true && beforeSubmit
      ? Boolean(frameMeta && (frameMeta.url !== beforeSubmit.url || frameMeta.title !== beforeSubmit.title))
      : undefined
    const activeElementAfter = submit === true ? await readActiveElement(tabId, contextId) : undefined
    const editorAfter = submit === true ? await evaluateInContext(tabId, contextId, renderedSelectorExpr(selector)).catch(() => null) : null
    const committed = submit === true && activeElementAfter
      ? (activeElementAfter.tag === 'body' || activeElementAfter.tag === 'html') && (!editorAfter || editorAfter.rendered === 0)
      : false
    return finish({
      url: frameMeta?.url ?? '', title: frameMeta?.title ?? '', frameId: hit.frameId,
      selector: requestedSelector, matchedCount: resolved.matchedCount, resolvedSelector: selector, box: resolved.box,
      typed: frameTyped.value ?? undefined, valueAfter: frameTyped.value ?? undefined, valueForced: frameTyped.forced,
      mode, activeElement: activeElement ?? undefined, ...(submit === true ? { submitted: true, submitChanged, ...(committed ? { committed: true } : {}), activeElementAfter: activeElementAfter ?? undefined } : {}),
    })
  }
  const resolved = await evaluate(tabId, renderedSelectorExpr(requestedSelector)).catch(() => null)
  if (!resolved || resolved.rendered === 0) {
    throw fail('NOT_VISIBLE', `${requestedSelector} matches ${resolved?.matchedCount ?? 0} node(s) but none has a rendered box; nothing to type into`)
  }
  const selector = resolved.selector
  await requireEditableTarget(tabId, selector)
  // Insert as real input so every keystroke goes through the page's handlers.
  const mode = await clearAndType(tabId, text, { bulk: true })
  const landed = await ensureTyped(tabId, selector, text)
  if (wanted.length && (typeof landed.value !== 'string' || !landed.value.includes(wanted))) {
    throw fail('TYPE_NOT_APPLIED', typedValueDidNotLand(selector, wanted, landed.value))
  }
  const activeElement = await readActiveElement(tabId)
  const beforeSubmit = submit === true ? await pageMeta(tabId) : null
  if (submit === true) {
    // Enter without text is a keydown some forms never treat as a submit; the
    // named-key path always sends text. Keep the two identical.
    const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, nativeVirtualKeyCode: 13, text: '\r', unmodifiedText: '\r' }
    await send(tabId, 'Input.dispatchKeyEvent', { type: 'keyDown', ...key })
    await send(tabId, 'Input.dispatchKeyEvent', { type: 'keyUp', ...key })
    // OSM commits the geocoded route URL about 3 s after Enter. One second was
    // too short and reported submitChanged:false for a submit that worked.
    for (let attempt = 0; attempt < 16; attempt += 1) {
      await delay(250)
      const now = await pageMeta(tabId)
      if (now && beforeSubmit && (now.url !== beforeSubmit.url || now.title !== beforeSubmit.title)) break
    }
  } else {
    await delay(300)
  }
  const meta = await pageMeta(tabId)
  const submitted = submit === true
  const submitChanged = submitted && beforeSubmit
    ? Boolean(meta && (meta.url !== beforeSubmit.url || meta.title !== beforeSubmit.title))
    : undefined
  const activeElementAfter = submit === true ? await readActiveElement(tabId) : undefined
  // An inline editor commits by closing itself; the URL and title never change,
  // so submitChanged:false is not a failure there. When the editor is gone and
  // focus left it, report the commit instead of advising another Enter, which
  // would reopen the editor.
  const editorAfter = submitted ? await evaluate(tabId, renderedSelectorExpr(selector)).catch(() => null) : null
  const committed = submitted && activeElementAfter
    ? (activeElementAfter.tag === 'body' || activeElementAfter.tag === 'html') && (!editorAfter || editorAfter.rendered === 0)
    : false
  const submitHint = submitted && submitChanged === false && !committed
    ? 'the Enter key was sent but the URL and title did not change; if this control needs a click to submit, press its submit button or use bsb_act key Enter'
    : undefined
  return finish({
    url: meta?.url ?? '', title: meta?.title ?? '',
    selector: requestedSelector, matchedCount: resolved.matchedCount, resolvedSelector: selector, box: resolved.box,
    typed: landed.value ?? undefined, valueAfter: landed.value ?? undefined, valueForced: landed.forced,
    mode, activeElement: activeElement ?? undefined, ...(submit === true ? { submitted, submitChanged, ...(committed ? { committed: true } : {}), ...(submitHint ? { hint: submitHint } : {}), activeElementAfter: activeElementAfter ?? undefined } : {}),
  })
}
