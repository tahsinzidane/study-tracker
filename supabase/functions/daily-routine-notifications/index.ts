// Block 3 — daily routine server push.
//
// Invoked every minute by pg_cron (see
// supabase/migrations/20261215000000_block3_todos_routines_push.sql).
// Finds active routines whose `time_of_day` matches the current time in
// each routine's stored timezone, claims them (`last_notified_date`) so
// overlapping runs cannot double-send, then delivers via the Expo Push API
// to every registered token for that user.
//
// This is the backup/cross-device path: the app also schedules an exact
// local DAILY notification per routine on-device. Set SERVER_PUSH_ENABLED=
// "false" to silence server sends without undeploying.
//
// Required secrets: CRON_SECRET (shared with the cron job's Vault secret).
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically.
// Optional: EXPO_ACCESS_TOKEN (enhanced push security).

import { createClient } from 'jsr:@supabase/supabase-js@2.120.0';

type RoutineRow = {
  id: string;
  user_id: string;
  title: string;
  time_of_day: string; // "HH:mm:ss"
  timezone: string;
  reminder_enabled: boolean;
  last_notified_date: string | null;
};

type PushMessage = {
  to: string;
  title: string;
  body: string;
  sound: string;
  priority: string;
  channelId: string;
  collapseId: string;
  data: { routineId: string; url: string };
};

function zonedParts(date: Date, timeZone: string): { hhmm: string; ymd: string } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
    const hour = get('hour') === '24' ? '00' : get('hour');
    return {
      hhmm: `${hour}:${get('minute')}`,
      ymd: `${get('year')}-${get('month')}-${get('day')}`,
    };
  } catch {
    return null; // Unknown timezone on the row — skip it rather than crash.
  }
}

function formatTimeOfDay(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const hours12 = h % 12 === 0 ? 12 : h % 12;
  return `${String(hours12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

Deno.serve(async (req: Request) => {
  const cronSecret = Deno.env.get('CRON_SECRET');
  if (!cronSecret) {
    return new Response('CRON_SECRET is not configured', { status: 500 });
  }
  if (req.headers.get('x-cron-secret') !== cronSecret) {
    return new Response('unauthorized', { status: 401 });
  }
  if (Deno.env.get('SERVER_PUSH_ENABLED') === 'false') {
    return Response.json({ skipped: true, reason: 'SERVER_PUSH_ENABLED=false' });
  }

  const supabase = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  );

  const { data: routines, error: routinesError } = await supabase
    .from('daily_routines')
    .select('id,user_id,title,time_of_day,timezone,reminder_enabled,is_active,last_notified_date')
    .eq('is_active', true)
    .eq('reminder_enabled', true);
  if (routinesError) {
    return Response.json({ error: routinesError.message }, { status: 500 });
  }

  const now = new Date();
  const due: { routine: RoutineRow; hhmm: string }[] = [];
  for (const routine of (routines ?? []) as RoutineRow[]) {
    const zoned = zonedParts(now, routine.timezone);
    if (!zoned) continue;
    if (routine.time_of_day.slice(0, 5) !== zoned.hhmm) continue;
    if (routine.reminder_enabled !== true) continue;
    if (routine.last_notified_date === zoned.ymd) continue;
    due.push({ routine, hhmm: zoned.hhmm });
  }
  if (due.length === 0) return Response.json({ due: 0, sent: 0 });

  const { data: tokenRows, error: tokenError } = await supabase
    .from('push_tokens')
    .select('user_id,expo_push_token');
  if (tokenError) {
    return Response.json({ error: tokenError.message }, { status: 500 });
  }
  const tokensByUser = new Map<string, string[]>();
  for (const row of tokenRows ?? []) {
    const list = tokensByUser.get(row.user_id) ?? [];
    list.push(row.expo_push_token);
    tokensByUser.set(row.user_id, list);
  }

  const messages: PushMessage[] = [];
  const claimed: string[] = [];
  for (const { routine, hhmm } of due) {
    const tokens = tokensByUser.get(routine.user_id) ?? [];
    if (tokens.length === 0) continue;
    const zoned = zonedParts(now, routine.timezone);
    if (!zoned) continue;
    // Claim first: only the run that flips last_notified_date may send.
    const { data: claimRows, error: claimError } = await supabase
      .from('daily_routines')
      .update({ last_notified_date: zoned.ymd })
      .eq('id', routine.id)
      // NULL last_notified_date (brand-new routine) must be claimable too —
      // `.neq` alone would exclude it because SQL NULL <> value is unknown.
      .or(`last_notified_date.is.null,last_notified_date.neq.${zoned.ymd}`)
      .select('id');
    if (claimError || !claimRows || claimRows.length === 0) continue;
    claimed.push(routine.id);
    for (const token of tokens) {
      messages.push({
        to: token,
        title: routine.title,
        body: `Scheduled for ${formatTimeOfDay(hhmm)}`,
        sound: 'default',
        priority: 'high',
        channelId: 'daily-routines',
        collapseId: routine.id,
        data: { routineId: routine.id, url: '/(tabs)/todos' },
      });
    }
  }

  let sent = 0;
  const deadTokens: string[] = [];
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const res = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Accept-Encoding': 'gzip',
        'Content-Type': 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(chunk),
    });
    const payload = await res.json().catch(() => null);
    const tickets: { status?: string; details?: { error?: string } }[] =
      payload?.data ?? [];
    tickets.forEach((ticket, index) => {
      if (ticket.status === 'ok') sent += 1;
      else if (ticket.details?.error === 'DeviceNotRegistered') {
        deadTokens.push(chunk[index].to);
      }
    });
  }

  if (deadTokens.length > 0) {
    await supabase.from('push_tokens').delete().in('expo_push_token', deadTokens);
  }

  return Response.json({ due: claimed.length, sent, deadTokens: deadTokens.length });
});
