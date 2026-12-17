import { Plugin } from "@opencode/plugin/tui"
import { createSignal, For, onCleanup, onMount, Show } from "solid-js"
import { spawn } from "node:child_process"
import { homedir } from "node:os"
import { createInterface } from "node:readline"

type Window = { usedPercent: number; windowDurationMins: number | null; resetsAt: number | null }
type Level = "ok" | "warn" | "bad"
type Row = { label: string; percent: number; reset: string; level: Level }
const login = "Inicia sesión: codex login"
const unavailable = "Sin datos · clic para reintentar"
const width = 28
const partial = " ▏▎▍▌▋▊▉"
const goWindows = [["rolling", "5 h"], ["weekly", "Semana"], ["monthly", "Mes"]] as const
const pad2 = (n: number) => String(n).padStart(2, "0")

function resetAt(ms: number | null | undefined) {
  if (!ms || !Number.isFinite(ms)) return ""
  const d = new Date(ms)
  return `↻ ${pad2(d.getDate())}/${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`
}

function codexRow(w: Window, index: number): Row {
  const mins = w.windowDurationMins
  const label = mins === 10080 ? "Semana" : !mins ? `Lím. ${index + 1}` :
    mins % 60 === 0 ? `${mins / 60} h` : `${mins} min`
  const remaining = Math.max(0, 100 - w.usedPercent)
  return {
    label,
    percent: remaining,
    reset: resetAt(w.resetsAt ? w.resetsAt * 1000 : null),
    level: remaining <= 10 ? "bad" : remaining <= 25 ? "warn" : "ok",
  }
}

function Bars(props: { rows: Row[]; theme: Plugin.Context["theme"] }) {
  const theme = props.theme
  return (
    <For each={props.rows}>
      {(r) => {
        const color = () => r.level === "bad" ? theme.text.feedback.error.base :
          r.level === "warn" ? theme.text.feedback.warning.base : theme.text.feedback.success.base
        const bar = () => {
          const units = Math.round(Math.min(Math.max(r.percent, 0), 100) * width * 8 / 100)
          return "█".repeat(Math.floor(units / 8)) + partial.charAt(units % 8).trim()
        }
        return (
          <box>
            <box flexDirection="row" justifyContent="space-between">
              <text fg={theme.text.base}>{r.label.padEnd(7)}<span style={{ fg: color() }}>{`${Math.round(r.percent)}%`}</span></text>
              <text fg={theme.text.muted}>{r.reset}</text>
            </box>
            <text wrapMode="none" fg={color()}>{bar()}<span style={{ fg: theme.text.muted }}>{"░".repeat(Math.max(0, width - bar().length))}</span></text>
          </box>
        )
      }}
    </For>
  )
}

function Quota({ context, sessionID }: { context: Plugin.Context; sessionID: string }) {
  const theme = context.theme
  const [rows, setRows] = createSignal<Row[]>([])
  const [message, setMessage] = createSignal("Consultando…")
  const [goRows, setGoRows] = createSignal<Row[]>([])
  const [goMessage, setGoMessage] = createSignal("Consultando…")
  let stop: (() => void) | undefined
  let timer: ReturnType<typeof setTimeout>
  let alive = true
  let goBusy = false

  async function refreshGo() {
    if (goBusy) return
    goBusy = true
    try {
      const location = context.location ?? context.data.location.default()
      const result = await context.client.experimental.usage.limits({ location })
      if (!alive) return
      const go = result.data?.go
      const data: Row[] = []
      for (const [key, label] of goWindows) {
        const meter = go?.[key]
        if (!meter || !Number.isFinite(meter.percent)) continue
        const remaining = Math.max(0, 100 - Math.min(100, Math.max(0, meter.percent)))
        data.push({
          label,
          percent: remaining,
          reset: resetAt(meter.resetsAt),
          level: meter.limited || remaining <= 10 ? "bad" : remaining <= 25 ? "warn" : "ok",
        })
      }
      setGoRows(data)
      setGoMessage(data.length ? "" : "No disponible")
    } catch {
      if (alive) {
        setGoRows([])
        setGoMessage(unavailable)
      }
    } finally {
      goBusy = false
    }
  }

  function refresh() {
    if (stop) return
    clearTimeout(timer)
    void refreshGo()
    const child = spawn(`${homedir()}/.local/bin/codex`, ["app-server"], {
      cwd: homedir(), stdio: ["pipe", "pipe", "ignore"],
    })
    const lines = createInterface({ input: child.stdout })
    const timeout = setTimeout(() => finish(unavailable), 15000)
    let done = false
    stop = () => {
      done = true
      clearTimeout(timeout)
      lines.close()
      child.stdin.end()
      child.kill()
      stop = undefined
    }
    function finish(status: string, data: Row[] = []) {
      if (done) return
      stop?.()
      setRows(data)
      setMessage(status)
      timer = setTimeout(refresh, 30000)
    }
    child.on("error", () => finish(unavailable))
    child.stdin.on("error", () => finish(unavailable))
    child.on("close", () => finish(unavailable))
    const send = (request: object) => child.stdin.write(JSON.stringify(request) + "\n")
    lines.on("line", line => {
      if (done) return
      try {
        const reply = JSON.parse(line)
        if (reply.error) return finish(/authenticat|sign in|login|401/i.test(reply.error.message) ? login : unavailable)
        if (reply.id === 1) {
          send({ method: "initialized" })
          send({ id: 2, method: "account/rateLimits/read", params: {} })
        } else if (reply.id === 2) {
          const limits = reply.result.rateLimitsByLimitId?.codex ?? reply.result.rateLimits
          const data = [limits.primary, limits.secondary].filter(w => Number.isFinite(w?.usedPercent)).map(codexRow)
          finish(data.length ? "" : unavailable, data)
        }
      } catch {
        finish(unavailable)
      }
    })
    send({ id: 1, method: "initialize", params: { clientInfo: { name: "opencode_quota", version: "1.0" } } })
  }
  const offSucceeded = context.data.on("session.execution.succeeded", (e) => {
    if (e.data.sessionID === sessionID) refresh()
  })
  const offFailed = context.data.on("session.execution.failed", (e) => {
    if (e.data.sessionID === sessionID) refresh()
  })
  const offInterrupted = context.data.on("session.execution.interrupted", (e) => {
    if (e.data.sessionID === sessionID) refresh()
  })
  onMount(refresh)
  onCleanup(() => {
    alive = false
    offSucceeded()
    offFailed()
    offInterrupted()
    clearTimeout(timer)
    stop?.()
  })
  return (
    <box gap={1} onMouseUp={refresh}>
      <box>
        <text fg={theme.text.base}><b>OpenAI · Codex</b><span style={{ fg: theme.text.muted }}> restante</span></text>
        <Show when={rows().length > 0} fallback={<text fg={theme.text.muted}>{message()}</text>}>
          <Bars rows={rows()} theme={theme} />
        </Show>
      </box>
      <box>
        <text fg={theme.text.base}><b>OpenCode Go</b><span style={{ fg: theme.text.muted }}> restante</span></text>
        <Show when={goRows().length > 0} fallback={<text fg={theme.text.muted}>{goMessage()}</text>}>
          <Bars rows={goRows()} theme={theme} />
        </Show>
      </box>
    </box>
  )
}

export default Plugin.define({
  id: "local.codex-quota",
  setup(context) {
    return context.ui.slot({ append: "sidebar.content", render: (props) => <Quota context={context} sessionID={props.sessionID} /> })
  },
})
