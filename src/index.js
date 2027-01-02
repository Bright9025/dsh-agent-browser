/**
 * Host half of @bright9025/dsh-agent-browser.
 *
 * Mounts the per-Session Playwright MCP browser provider and adds the
 * `browser_window` tool used by the "auto" window preference. The lifecycle
 * below is adapted from @deepseek-ai/dsh-experimental-browser-use-runtime
 * 0.4.1-alpha.2 (MIT, DeepSeek) so the window preference can choose how each
 * Session's Chromium is launched. Non-auto modes launch exactly like the
 * official provider; auto mode launches a headed browser off-screen and lets
 * the model reveal or hide that same window without losing page/login state.
 */
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFile } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import Schema from '@deepseek-ai/schemastery'
import { defineTool, ToolContextUnavailableError, ToolRegistryUnavailableError } from '@deepseek-ai/dsh-tools'
import { createScope } from '@deepseek-ai/dsh-scope'
import * as McpClient from '@deepseek-ai/dsh-mcp-client'
import { SessionResources } from '@deepseek-ai/dsh-experimental-browser-use-runtime'

const execFileAsync = promisify(execFile)
const HERE = path.dirname(fileURLToPath(import.meta.url))
const WINDOW_HELPER = path.join(HERE, 'window-helper.ps1')
const RUNTIME_DIR = path.join(os.tmpdir(), 'DSH', 'browser-pack')
const HELPER_TIMEOUT_MS = 20_000
const require = createRequire(import.meta.url)

export const name = 'browser-pack'

/** Services also required by the official Playwright provider. */
export const inject = ['browserUse', 'agents', 'tools', 'systemPrompt', 'workingDirectory']

/**
 * `headless` is volatile so the plugin-detail preference can change it live.
 * `true` = invisible headless Chromium, `false` = always-visible headed window,
 * `auto` = headed but kept off-screen until the model calls browser_window.
 */
export const Config = Schema.object({
  mode: Schema.const('launch').default('launch'),
  headless: Schema.union([Schema.const(true), Schema.const(false), Schema.const('auto')]).default('auto').volatile(),
  executablePath: Schema.string().pattern(/\S/u),
  toolCallTimeoutMs: Schema.number().min(1),
})

/**
 * List entries the Agent's root offers; without a selected root it offers none.
 * @param {any} ctx provider context
 * @param {any} agent viewing Agent
 * @returns {readonly any[]} root entries for the Agent
 */
function rootEntries(ctx, agent) {
  try {
    return ctx.tools.getAll(agent)
  } catch (error) {
    if (error instanceof ToolRegistryUnavailableError) return []
    throw error
  }
}

/**
 * Encode a PowerShell script for `-EncodedCommand`.
 * @param {string} script PowerShell source
 * @returns {string} base64 UTF-16LE command
 */
function encodePowerShell(script) {
  return Buffer.from(script, 'utf16le').toString('base64')
}

/**
 * Control the headed Chromium belonging to one auto-mode Session.
 * The token is unique to the per-Session MCP configuration file, so a tool
 * call can only address the browser process descended from that Session's
 * own MCP server — never the user's everyday Chrome or another Session.
 * @param {string} token per-Session marker embedded in the MCP command line
 * @param {'show'|'hide'|'status'} action requested window action
 * @returns {Promise<string>} model-facing result text
 */
async function controlBrowserWindow(token, action) {
  const script = fs.readFileSync(WINDOW_HELPER, 'utf8')
  let stdout
  try {
    const result = await execFileAsync('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', encodePowerShell(script)], {
      env: { ...process.env, DSH_BROWSER_WINDOW_TOKEN: token, DSH_BROWSER_WINDOW_ACTION: action },
      timeout: HELPER_TIMEOUT_MS,
      windowsHide: true,
      maxBuffer: 1024 * 1024,
    })
    stdout = result.stdout
  } catch (error) {
    const detail = typeof error?.stderr === 'string' && error.stderr.trim() !== '' ? error.stderr.trim() : String(error?.message ?? error)
    throw new Error(`browser_window ${action} failed: ${detail}`)
  }
  let answer
  try {
    answer = JSON.parse(stdout.trim().split(/\r?\n/).at(-1))
  } catch {
    throw new Error(`browser_window ${action} returned an unreadable result`)
  }
  if (answer?.ok !== true) throw new Error(answer?.error ?? `browser_window ${action} could not find this Session's browser window`)
  const title = typeof answer.title === 'string' && answer.title !== '' ? ` Window title: "${answer.title}".` : ''
  if (action === 'show') {
    return `Browser window shown and brought to the front.${title} Ask the user to complete the sign-in or other manual step in that window and wait for their reply. Then continue with the existing page state or call browser_window with action "hide" when the window is no longer needed.`
  }
  if (action === 'hide') {
    return 'Browser window moved off-screen. The same browser session and its state are still available to the Playwright browser tools.'
  }
  return answer.visible === true
    ? `Browser window is currently on screen.${title}`
    : `Browser window is currently hidden off-screen.${title}`
}

/**
 * Mount the adaptive Playwright provider for this plugin's lifetime.
 * @param {any} ctx plugin context
 * @param {any} config validated plugin configuration (headless is volatile)
 */
export function apply(ctx, config) {
  const workingDirectory = ctx.get('workingDirectory')
  if (workingDirectory === undefined) throw new Error('browser-pack: browser MCP requires a working-directory provider')

  const providerName = 'playwright-mcp'
  const toolPrefix = `mcp__${providerName}__`
  const resourceTools = new Set(['list_mcp_resources', 'list_mcp_resource_templates', 'read_mcp_resource'])
  const clients = new Map()
  /** Agents currently owning an auto-mode headed Chromium. */
  const windowOwners = new WeakMap()
  /** Window preference each live Agent launched with; later preference edits do not retarget it. */
  const launchModes = new WeakMap()
  let resources
  let stopping = false
  let refreshingMasks = false

  const readHeadless = () => {
    const value = typeof config.headless?.get === 'function' ? config.headless.get() : config.headless
    return value === true || value === false ? value : 'auto'
  }

  const playwrightCli = path.join(path.dirname(require.resolve('@playwright/mcp/package.json')), 'cli.js')
  // Upstream environment options must not replace our launch mode or profile.
  const env = Object.fromEntries(Object.keys(process.env)
    .filter(key => key.toUpperCase().startsWith('PLAYWRIGHT_MCP_'))
    .map(key => [key, '']))

  /**
   * Prepare the arguments and optional per-Session config for one browser.
   * @param {true|false|'auto'} headless live window preference
   * @returns {{args: string[], auto?: {token: string, configPath: string}}} launch description
   */
  const prepareLaunch = (headless) => {
    if (headless !== 'auto') {
      const args = [playwrightCli, '--browser', 'chromium', '--isolated']
      if (headless === true) args.push('--headless')
      if (config.executablePath !== undefined) args.push('--executable-path', config.executablePath)
      return { args }
    }
    // The marker is unique per Session and appears only in this MCP command line.
    const token = `dshbp${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`
    fs.mkdirSync(RUNTIME_DIR, { recursive: true })
    const configPath = path.join(RUNTIME_DIR, `${token}.json`)
    const browser = {
      browserName: 'chromium',
      isolated: true,
      launchOptions: {
        headless: false,
        ...(config.executablePath === undefined ? {} : { executablePath: config.executablePath }),
        args: ['--window-position=-32000,-32000', '--window-size=1280,900'],
      },
    }
    fs.writeFileSync(configPath, JSON.stringify({ browser }, null, 2), { encoding: 'utf8', mode: 0o600 })
    return { args: [playwrightCli, '--config', configPath], auto: { token, configPath } }
  }

  const refreshBlockedMasks = () => {
    if (stopping || refreshingMasks) return
    refreshingMasks = true
    try {
      for (const [agent, state] of clients) {
        if (state.status !== 'blocked') continue
        const inherited = rootEntries(ctx, agent).filter(tool => tool.name.startsWith(toolPrefix))
        if (inherited.length === 0) continue
        state.mask ??= createScope(ctx, agent)
        state.mask.ctx.tools.restrict({ deny: inherited.map(tool => tool.name) })
      }
    } finally {
      refreshingMasks = false
    }
  }

  ctx.effect(function* () {
    yield ctx.browserUse.register(providerName)
    resources = new SessionResources(ctx, {
      label: providerName,
      exclusive: false,
      async open(agent, signal) {
        const headless = readHeadless()
        let launch
        const scope = createScope(ctx, agent)
        let cancellation
        const cancel = () => { cancellation = scope.dispose() }
        signal.addEventListener('abort', cancel, { once: true })
        try {
          signal.throwIfAborted()
          launch = prepareLaunch(headless)
          // A descendant Agent runs only the browser tools its own client registered, never this Session's browser.
          scope.ctx.on('tools/execute', async (exec, next) => {
            if (!exec.name.startsWith(toolPrefix) || exec.agent === agent) return next()
            if (exec.definition === undefined) return next()
            const caller = exec.agent
            const own = caller === undefined ? undefined : clients.get(caller)?.client
            if (own?.registers(exec.definition) === true) return next()
            throw new Error(`${providerName}: browser tool belongs to another Session`)
          })
          const host = new McpClient.McpClientHost(scope.ctx.isolate('mcpClientHost'))
          const client = await host.mount(McpClient.Config({
            transport: 'stdio',
            serverName: providerName,
            command: process.execPath,
            args: launch.args,
            env,
            cwd: await workingDirectory.ensure(agent, signal),
            ...config.toolCallTimeoutMs === undefined ? {} : { toolCallTimeoutMs: config.toolCallTimeoutMs },
            failOnStartupError: true,
            reconnect: { enabled: false },
          })).ready
          signal.throwIfAborted()
          launchModes.set(agent, headless)
          if (launch.auto !== undefined) windowOwners.set(agent, launch.auto)
          return {
            value: { scope, client },
            close() {
              windowOwners.delete(agent)
              launchModes.delete(agent)
              clients.delete(agent)
              return scope.dispose().finally(() => {
                if (launch?.auto !== undefined) {
                  try { fs.rmSync(launch.auto.configPath, { force: true }) } catch { /* temp config cleanup is best effort */ }
                }
              })
            },
          }
        } catch (error) {
          if (launch?.auto !== undefined) {
            try { fs.rmSync(launch.auto.configPath, { force: true }) } catch { /* temp config cleanup is best effort */ }
          }
          await (cancellation ?? scope.dispose())
          throw error
        } finally {
          signal.removeEventListener('abort', cancel)
        }
      },
    })
    yield async () => {
      stopping = true
      await resources.dispose()
      clients.clear()
    }
  }, `${providerName}.sessions`)

  ctx.on('agent/created', async ({ agent, signal }) => {
    const state = { status: resources.available(agent) ? 'ready' : 'blocked' }
    agent.ctx.effect(() => async () => {
      clients.delete(agent)
      await state.mask?.dispose()
    }, `${providerName}.activation`)
    if (state.status === 'blocked') {
      clients.set(agent, state)
      refreshBlockedMasks()
      return
    }
    state.client = (await resources.get(agent, signal)).client
    clients.set(agent, state)
  }, { prepend: true })

  ctx.on('tools/change', refreshBlockedMasks)

  ctx.on('tools/execute', async (exec, next) => {
    const ownResource = resourceTools.has(exec.name)
      && typeof exec.arguments === 'object' && exec.arguments !== null
      && exec.arguments.server === providerName
    if (!exec.name.startsWith(toolPrefix) && !ownResource) return next()
    const agent = exec.agent
    if (agent === undefined) throw new ToolContextUnavailableError(`${providerName}: browser tools require a calling Agent`)
    if (clients.get(agent)?.status !== 'ready') {
      throw new Error(`${providerName}: browser tool belongs to another Session`)
    }
    return resources.run(agent, exec.signal, async (_scope, combined) => {
      const original = exec.signal
      exec.signal = combined
      try {
        return await next()
      } finally {
        exec.signal = original
      }
    })
  })

  ctx.on('system-prompt/assemble', async (_assembly, { agent }, next) => {
    const assembly = await next()
    if (agent === undefined || clients.get(agent)?.status === 'ready') return assembly
    return { ...assembly, sections: assembly.sections.filter(section => section.name !== `mcp:${providerName}`) }
  })

  // One extra tool controls only this plugin's headed auto-mode window. The
  // regular Playwright tool namespace and its ownership rules stay unchanged.
  ctx.tools.register(defineTool({
    name: 'browser_window',
    description: 'Show or hide the headed Playwright browser window owned by this Session. Available only when the plugin preference is Auto; other preferences report that window control is fixed. Call with action "show" when the user must personally see or interact with the page, such as signing in, entering a verification code or CAPTCHA, or confirming a payment. After showing, tell the user what to do in the opened window and wait for their reply. Call "hide" when the user confirms they are done or the window is no longer needed. Use "status" to check whether the window is currently visible. This controls the same browser as the mcp__playwright-mcp__ tools; it does not navigate or click, and cookies/page state are preserved.',
    parameters: {
      action: { type: 'string', enum: ['show', 'hide', 'status'], required: true, description: 'Window action: show for user interaction, hide to return to background work, status to inspect visibility.' },
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: value }],
    },
    async execute(args, exec) {
      const agent = exec.agent
      if (agent === undefined) throw new ToolContextUnavailableError('browser_window requires an agent-owned execution')
      const owner = windowOwners.get(agent)
      if (owner === undefined) {
        if (clients.get(agent)?.status !== 'ready') return 'No browser connection is active for this Session. Use a Playwright browser tool to open a page first.'
        const mode = launchModes.get(agent) ?? readHeadless()
        if (mode === false) return 'This Session launched with the Visible window preference, so it uses an always-visible headed browser window that browser_window cannot hide. Switch the preference to Auto and start a new Session for model-controlled visibility.'
        return 'The browser window preference is Headless: this Session has no visible browser window. Switch the preference to Auto and start a new Session for model-controlled visibility.'
      }
      return controlBrowserWindow(owner.token, args.action)
    },
  }), 'browser-pack.window-tool')
}
