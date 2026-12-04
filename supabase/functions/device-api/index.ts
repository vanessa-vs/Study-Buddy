// Study Buddy — API for the ESP32 robot (Supabase Edge Function, Deno).
//
// The robot does not log in as the user. It sends its device token:
//   Authorization: Bearer <device_id>.<secret>
// The token is created when the user links the robot in the web (Perfil → Mi robot);
// only the SHA-256 of the secret is stored in `devices.secret_hash`.
//
// Endpoints (deploy with "Verify JWT" OFF, the token above is checked here):
//   GET  /device-api/reminders           → upcoming reminder firings for the next 48 h
//   POST /device-api/ack                  → { reminder_id, at, status: "delivered" | "seen" }
//
// Times are Unix epoch seconds (UTC) so the ESP32 only needs NTP, no time zones.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const LOOKAHEAD_HOURS = 48
const MAX_ITEMS = 20

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

interface Device {
  id: string
  user_id: string
  secret_hash: string
}

interface ReminderRow {
  id: string
  message: string
  sound: boolean
  time_of_day: string // "HH:MM:SS"
  once_on: string | null // "YYYY-MM-DD"
  weekdays: number[] | null // ISO 1..7
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** Constant-time comparison of two hex strings. */
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

/** The device for this token, null if the token is wrong, or 'db_error' if the lookup itself failed. */
async function authenticate(req: Request): Promise<Device | null | 'db_error'> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') ?? ''
  const [deviceId, secret] = token.split('.')
  if (!deviceId || !secret || !/^[0-9a-f-]{36}$/i.test(deviceId)) return null
  const { data, error } = await db.from('devices').select('id, user_id, secret_hash').eq('id', deviceId).maybeSingle()
  if (error) {
    console.error('device lookup failed:', error.message)
    return 'db_error'
  }
  if (!data) return null
  return safeEqual(await sha256Hex(secret), data.secret_hash) ? (data as Device) : null
}

/* ---------- Time zone helpers (no external libs) ---------- */

/** Offset in minutes of `tz` at the given instant (e.g. America/Lima → -300). */
function tzOffsetMinutes(tz: string, at: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  )
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second)
  return Math.round((asUtc - at.getTime()) / 60_000)
}

/** Local wall-clock date + time in `tz` → UTC Date. */
function zonedToUtc(ymd: string, hm: string, tz: string) {
  const [y, m, d] = ymd.split('-').map(Number)
  const [hh, mm] = hm.split(':').map(Number)
  const guess = new Date(Date.UTC(y, m - 1, d, hh, mm))
  const first = new Date(guess.getTime() - tzOffsetMinutes(tz, guess) * 60_000)
  // Second pass handles DST transitions.
  return new Date(guess.getTime() - tzOffsetMinutes(tz, first) * 60_000)
}

/** "YYYY-MM-DD" and ISO weekday of `at` in `tz`. */
function localDay(at: Date, tz: string) {
  const ymd = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(at)
  const [y, m, d] = ymd.split('-').map(Number)
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay() // 0 = Sunday
  return { ymd, isoDow: dow === 0 ? 7 : dow }
}

function occurrences(r: ReminderRow, tz: string, from: Date, to: Date): Date[] {
  const hm = r.time_of_day.slice(0, 5)
  if (r.once_on) {
    const at = zonedToUtc(r.once_on, hm, tz)
    return at >= from && at < to ? [at] : []
  }
  const out: Date[] = []
  for (let i = 0; i <= Math.ceil(LOOKAHEAD_HOURS / 24) + 1; i++) {
    const { ymd, isoDow } = localDay(new Date(from.getTime() + i * 86_400_000), tz)
    if (!r.weekdays?.includes(isoDow)) continue
    const at = zonedToUtc(ymd, hm, tz)
    if (at >= from && at < to) out.push(at)
  }
  return out
}

/* ---------- Focus timer ---------- */

const PAUSED_EXPIRES_MS = 30 * 60_000

/** The user's live focus timer, or null. Queried apart so reminders keep working without migration 0004. */
async function liveFocus(userId: string, now: Date) {
  const { data, error } = await db.from('profiles').select('focus_live').eq('id', userId).single()
  if (error) {
    console.error('focus query failed:', error.message)
    return null
  }
  const f = data?.focus_live
  if (!f) return null
  const running = f.status === 'running'
  const endsAt = running ? new Date(f.endsAt).getTime() : 0
  // A closed tab leaves the last state behind: drop finished countdowns and long-forgotten pauses.
  if (running && !(endsAt > now.getTime())) return null
  if (!running && now.getTime() - new Date(f.updatedAt).getTime() > PAUSED_EXPIRES_MS) return null
  return {
    status: running ? 'running' : 'paused',
    phase: f.phase === 'break' ? 'break' : 'focus',
    ends_at: Math.floor(endsAt / 1000),
    remaining_s: Number(f.remainingSeconds) || 0,
    total_s: Number(f.totalSeconds) || 0,
    title: String(f.title ?? '').slice(0, 60),
  }
}

/* ---------- Handlers ---------- */

async function listReminders(device: Device) {
  const now = new Date()
  // Include the last 2 minutes so a robot that polls right after the time still gets it.
  const from = new Date(now.getTime() - 2 * 60_000)
  const to = new Date(now.getTime() + LOOKAHEAD_HOURS * 3_600_000)

  const [{ data: profile }, { data: reminders, error }, { data: delivered }] = await Promise.all([
    db.from('profiles').select('timezone').eq('id', device.user_id).single(),
    db.from('reminders').select('id, message, sound, time_of_day, once_on, weekdays').eq('user_id', device.user_id).eq('enabled', true),
    db
      .from('reminder_deliveries')
      .select('reminder_id, scheduled_for')
      .eq('user_id', device.user_id)
      .in('status', ['delivered', 'seen'])
      .gte('scheduled_for', from.toISOString()),
  ])
  if (error) {
    console.error('reminders query failed:', error.message)
    return json({ error: 'db_error' }, 500)
  }

  const tz = profile?.timezone ?? 'America/Lima'
  const done = new Set((delivered ?? []).map((d) => `${d.reminder_id}@${new Date(d.scheduled_for).getTime()}`))

  const items = (reminders as ReminderRow[])
    .flatMap((r) => occurrences(r, tz, from, to).map((at) => ({ r, at })))
    .filter(({ r, at }) => !done.has(`${r.id}@${at.getTime()}`))
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, MAX_ITEMS)
    .map(({ r, at }) => ({ id: r.id, at: Math.floor(at.getTime() / 1000), message: r.message, sound: r.sound }))

  await db.from('devices').update({ last_seen_at: now.toISOString() }).eq('id', device.id)

  const focus = await liveFocus(device.user_id, now)

  // Poll often enough for the robot to follow the focus timer closely.
  return json({
    now: Math.floor(now.getTime() / 1000),
    tz_offset_min: tzOffsetMinutes(tz, now),
    poll_after_s: focus ? 10 : 15,
    items,
    focus,
  })
}

async function ack(device: Device, req: Request) {
  let body: { reminder_id?: string; at?: number; status?: string }
  try {
    body = await req.json()
  } catch {
    return json({ error: 'invalid_json' }, 400)
  }
  const { reminder_id, at, status } = body
  if (!reminder_id || typeof at !== 'number' || (status !== 'delivered' && status !== 'seen')) {
    return json({ error: 'expected { reminder_id, at, status: "delivered" | "seen" }' }, 400)
  }

  // The reminder must belong to the device owner.
  const { data: reminder } = await db.from('reminders').select('id').eq('id', reminder_id).eq('user_id', device.user_id).maybeSingle()
  if (!reminder) return json({ error: 'not_found' }, 404)

  const nowIso = new Date().toISOString()
  const row: Record<string, unknown> = {
    user_id: device.user_id,
    reminder_id,
    device_id: device.id,
    scheduled_for: new Date(at * 1000).toISOString(),
    status,
    channel: 'robot',
    delivered_at: nowIso,
  }
  if (status === 'seen') row.seen_at = nowIso

  // "seen" always wins; a late "delivered" never downgrades an existing row.
  const { error } = await db
    .from('reminder_deliveries')
    .upsert(row, { onConflict: 'reminder_id,scheduled_for', ignoreDuplicates: status === 'delivered' })
  if (error) return json({ error: 'db_error' }, 500)
  await db.from('devices').update({ last_seen_at: nowIso }).eq('id', device.id)
  return json({ ok: true })
}

Deno.serve(async (req) => {
  const device = await authenticate(req)
  if (device === 'db_error') return json({ error: 'db_error' }, 500)
  if (!device) return json({ error: 'unauthorized' }, 401)

  const path = new URL(req.url).pathname.replace(/\/+$/, '')
  if (req.method === 'GET' && path.endsWith('/reminders')) return listReminders(device)
  if (req.method === 'POST' && path.endsWith('/ack')) return ack(device, req)
  return json({ error: 'not_found' }, 404)
})
