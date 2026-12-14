/**
 * Client half of @bright9025/dsh-agent-browser.
 * Adds the "浏览器窗口 / Browser window" preference card to this bundle's page
 * in Plugins. The selection is persisted by the Host through configForms and
 * consumed live by the Host half (volatile `headless` field).
 *
 * This module intentionally uses only React from the client module table and
 * host theme tokens; it does not import any Harness client package at runtime.
 */
window.__ModuleLoader__.load({
  id: '@bright9025/dsh-agent-browser',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useState } = React

    const MESSAGES = {
      en: {
        heading: 'Preferences',
        label: 'Browser window',
        loading: 'Loading preferences…',
        saving: 'Saving…',
        saveFailed: 'The preference was not saved. Try again.',
        unavailable: 'This preference cannot be changed in the current profile.',
        footnote: 'Changes apply to new Sessions. Sessions that already started keep the window mode they launched with.',
        groupLabel: 'Browser window mode',
        options: {
          auto: 'Auto',
          headless: 'Headless',
          visible: 'Visible',
        },
        descriptions: {
          auto: 'Recommended. The browser normally runs off-screen without covering your desktop (its taskbar icon may remain). When you need to sign in, enter a verification code, or confirm something yourself, the assistant can bring the same browser window to the front. Page and login state are preserved when it is hidden again.',
          headless: 'No browser window. The assistant works only through page snapshots, screenshots, and browser tools. Best for fully unattended automation.',
          visible: 'Each new Session opens its own visible Chrome window and keeps it on screen. Useful for debugging or watching every step.',
        },
      },
      zh: {
        heading: '偏好设置',
        label: '浏览器窗口',
        loading: '正在读取偏好设置…',
        saving: '正在保存…',
        saveFailed: '偏好设置未保存，请重试。',
        unavailable: '当前配置不允许修改此偏好。',
        footnote: '更改对新会话生效；已开始的会话保持启动时的窗口模式。',
        groupLabel: '浏览器窗口模式',
        options: {
          auto: '自动',
          headless: '无头',
          visible: '可见',
        },
        descriptions: {
          auto: '推荐。浏览器平时在屏幕外运行，不遮挡桌面（任务栏可能仍保留图标）；遇到需要你登录、输入验证码或亲自确认的步骤时，智能体可以把同一个浏览器窗口调到前台。再次隐藏后，页面和登录状态都会保留。',
          headless: '不显示浏览器窗口，智能体只能通过页面快照、截图和浏览器工具工作。适合无需人工接管的自动化。',
          visible: '每个新会话都启动独立的可见 Chrome 窗口，并一直显示。适合调试或全程旁观智能体操作。',
        },
      },
    }

    const CSS = `
.bp-window-pref { color: var(--dsw-alias-label-primary); }
.bp-window-pref__heading { margin: 0 0 14px; font-size: 16px; font-weight: 600; line-height: 1.4; }
.bp-window-pref__card { background: var(--dsw-alias-bg-layer-1); border: 1px solid var(--dsw-alias-border-l1); border-radius: 16px; padding: 20px 24px; display: flex; align-items: flex-start; justify-content: space-between; gap: 28px; }
.bp-window-pref__copy { min-width: 0; flex: 1 1 auto; }
.bp-window-pref__label { margin: 0; font-size: 15px; font-weight: 500; line-height: 1.5; }
.bp-window-pref__desc { margin: 4px 0 0; font-size: 13px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.bp-window-pref__choices { flex: 0 0 auto; display: inline-flex; align-items: center; gap: 2px; padding: 3px; border-radius: 999px; background: var(--dsw-alias-bg-layer-2); border: 1px solid var(--dsw-alias-border-l1); }
.bp-window-pref__choice { appearance: none; border: 0; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; font-weight: 500; line-height: 1.4; padding: 6px 16px; border-radius: 999px; cursor: pointer; white-space: nowrap; transition: background-color 120ms ease, color 120ms ease; }
.bp-window-pref__choice:hover:not(:disabled):not([aria-checked='true']) { background: var(--dsw-alias-bg-overlay); color: var(--dsw-alias-label-primary); }
.bp-window-pref__choice[aria-checked='true'] { background: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); color: var(--dsw-alias-label-primary-foreground); font-weight: 600; }
.bp-window-pref__choice:focus-visible { outline: 2px solid var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); outline-offset: 2px; }
.bp-window-pref__choice:disabled, .bp-window-pref__choice[aria-disabled='true'] { cursor: default; opacity: 0.6; }
.bp-window-pref__meta { min-height: 20px; margin: 8px 2px 0; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.bp-window-pref__error { color: var(--dsw-alias-state-error-primary); }
@media (max-width: 720px) {
  .bp-window-pref__card { align-items: flex-start; flex-direction: column; gap: 14px; }
}
`

    function useConfigSnapshot(controller) {
      const [snapshot, setSnapshot] = useState(() => controller.getSnapshot())
      useEffect(() => {
        setSnapshot(controller.getSnapshot())
        return controller.subscribe(() => setSnapshot(controller.getSnapshot()))
      }, [controller])
      return snapshot
    }

    function WindowPreference(props) {
      const { controller, language } = props
      const messages = language === 'zh' ? MESSAGES.zh : MESSAGES.en
      const snapshot = useConfigSnapshot(controller)
      const [pending, setPending] = useState(null)
      const [failed, setFailed] = useState(false)
      const value = snapshot.value && typeof snapshot.value === 'object' ? snapshot.value.headless : undefined
      const ready = snapshot.status === 'ready'
      const writable = snapshot.writable === true
      // Do not paint a selected mode before the Host's accepted value arrives.
      // Once ready, a missing value follows the Host schema default: Auto.
      const current = !ready ? null : value === true ? 'headless' : value === false ? 'visible' : 'auto'
      const blocked = pending !== null || !writable || !ready

      const choose = useCallback(async (next) => {
        if (blocked || next === current) return
        const stored = next === 'headless' ? true : next === 'visible' ? false : 'auto'
        setPending(next)
        setFailed(false)
        try {
          const accepted = await controller.set('headless', stored)
          if (!accepted) setFailed(true)
        } catch (_error) {
          setFailed(true)
        } finally {
          setPending(null)
        }
      }, [controller, current, blocked])

      const onKeyDown = useCallback((event) => {
        if (blocked || current === null) return
        const keys = ['auto', 'headless', 'visible']
        let next
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = keys[(keys.indexOf(current) + 1) % keys.length]
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = keys[(keys.indexOf(current) + keys.length - 1) % keys.length]
        else if (event.key === 'Home') next = keys[0]
        else if (event.key === 'End') next = keys[keys.length - 1]
        if (next === undefined) return
        event.preventDefault()
        if (!blocked && next !== current) void choose(next)
        const group = event.currentTarget
        requestAnimationFrame(() => {
          const target = group.querySelector('[role="radio"][aria-checked="true"]')
          if (target) target.focus()
        })
      }, [choose, current, blocked])

      if (snapshot.status === 'unavailable' || (ready && !writable)) {
        return h('section', { className: 'bp-window-pref', 'aria-label': messages.heading },
          h('style', null, CSS),
          h('p', { className: 'bp-window-pref__meta bp-window-pref__error', role: 'alert' }, messages.unavailable))
      }

      return h('section', { className: 'bp-window-pref', 'aria-label': messages.heading },
        h('style', null, CSS),
        h('h3', { className: 'bp-window-pref__heading' }, messages.heading),
        h('div', { className: 'bp-window-pref__card' },
          h('div', { className: 'bp-window-pref__copy' },
            h('p', { className: 'bp-window-pref__label' }, messages.label),
            h('p', { className: 'bp-window-pref__desc' }, ready && current !== null ? messages.descriptions[current] : messages.loading)),
          h('div', {
            className: 'bp-window-pref__choices',
            role: 'radiogroup',
            'aria-label': messages.groupLabel,
            onKeyDown,
          }, ['auto', 'headless', 'visible'].map((key) => {
            const active = current === key
            return h('button', {
              key,
              type: 'button',
              className: 'bp-window-pref__choice',
              role: 'radio',
              'aria-checked': active,
              'aria-disabled': pending !== null ? true : undefined,
              tabIndex: active ? 0 : -1,
              disabled: !ready || !writable,
              onClick: () => { void choose(key) },
            }, messages.options[key])
          })),
        ),
        h('p', { className: 'bp-window-pref__meta', role: failed ? 'alert' : undefined, 'aria-live': 'polite' },
          pending !== null
            ? messages.saving
            : failed
              ? h('span', { className: 'bp-window-pref__error' }, messages.saveFailed)
              : messages.footnote),
      )
    }

    return {
      inject: ['slots', 'configForms', 'locale'],
      apply(ctx) {
        // This id is the Host row id; configForms exposes its volatile fields.
        const controller = ctx.configForms.get('agent-browser')
        const translate = () => {
          const active = ctx.locale.getSnapshot().active
          return {
            language: String(active).toLowerCase().startsWith('zh') ? 'zh' : 'en',
          }
        }
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: '@bright9025/dsh-agent-browser',
          inject: () => ({ controller, ...translate() }),
        }, WindowPreference))
      },
    }
  },
})
