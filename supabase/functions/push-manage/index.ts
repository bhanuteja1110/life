import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import {
  buildCorsHeaders,
  constantTimeEqual,
  isSafePushEndpoint,
  jsonResponse,
  sha256Hex,
} from "../_shared/security.ts";
import { sendWebPushNotification } from "../_shared/webpush.ts";

interface IncomingReminder {
  clientReminderId: string;
  title: string;
  body: string;
  category: string;
  frequency: "daily" | "weekly";
  timeHHMM: string;
  daysOfWeek: number[];
  targetPath: string;
  targetEntityType?: string | null;
  targetEntityId?: string | null;
  enabled: boolean;
}

const VALID_CATEGORIES = new Set([
  "wakeup",
  "water",
  "walking",
  "meditation",
  "exercise",
  "study",
  "work",
  "habit",
  "sleep",
  "custom",
]);

const VALID_ENTITY_TYPES = new Set([
  "routine",
  "habit",
  "water",
  "activity",
  "meditation",
  "sleep",
  "task",
  "reminder",
]);

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function sanitizeReminders(
  rawList: unknown,
  timezone: string,
  subscriptionId: string
): Array<Record<string, unknown>> {
  if (!Array.isArray(rawList)) return [];
  const results: Array<Record<string, unknown>> = [];

  for (const item of rawList.slice(0, 60)) {
    if (!item || typeof item !== "object") continue;
    const r = item as Partial<IncomingReminder>;
    if (typeof r.clientReminderId !== "string" || !r.clientReminderId.trim()) continue;
    if (typeof r.title !== "string" || !r.title.trim()) continue;
    if (typeof r.timeHHMM !== "string" || !TIME_REGEX.test(r.timeHHMM)) continue;

    const category =
      typeof r.category === "string" && VALID_CATEGORIES.has(r.category)
        ? r.category
        : "custom";
    const frequency = r.frequency === "weekly" ? "weekly" : "daily";
    const days = Array.isArray(r.daysOfWeek)
      ? Array.from(
          new Set(
            r.daysOfWeek.filter((d): d is number => Number.isInteger(d) && d >= 0 && d <= 6)
          )
        ).sort()
      : [0, 1, 2, 3, 4, 5, 6];
    if (days.length === 0) continue;

    const targetPath =
      typeof r.targetPath === "string" && r.targetPath.startsWith("/")
        ? r.targetPath.slice(0, 260)
        : "/";

    const entityType =
      typeof r.targetEntityType === "string" && VALID_ENTITY_TYPES.has(r.targetEntityType)
        ? r.targetEntityType
        : null;

    results.push({
      subscription_id: subscriptionId,
      client_reminder_id: r.clientReminderId.trim().slice(0, 120),
      title: r.title.trim().slice(0, 120),
      body: (typeof r.body === "string" && r.body.trim() ? r.body.trim() : r.title.trim()).slice(
        0,
        240
      ),
      category,
      frequency,
      time_hhmm: r.timeHHMM,
      days_of_week: days,
      timezone,
      target_path: targetPath,
      target_entity_type: entityType,
      target_entity_id:
        typeof r.targetEntityId === "string" && r.targetEntityId.trim()
          ? r.targetEntityId.trim().slice(0, 120)
          : null,
      enabled: Boolean(r.enabled),
    });
  }
  return results;
}

async function syncDeviceReminders(
  supabase: ReturnType<typeof createClient>,
  subscriptionId: string,
  timezone: string,
  rawReminders: unknown
): Promise<{ syncedCount: number; enabledCount: number }> {
  const sanitized = sanitizeReminders(rawReminders, timezone, subscriptionId);
  const keepIds = sanitized.map((r) => String(r.client_reminder_id));

  // Compute next_fire_at accurately via Postgres IANA timezone function for every enabled reminder
  const enriched = await Promise.all(
    sanitized.map(async (row) => {
      if (!row.enabled) {
        return { ...row, next_fire_at: null };
      }
      const { data: nextFire } = await supabase.rpc("compute_next_fire_at", {
        p_time_hhmm: row.time_hhmm,
        p_days: row.days_of_week,
        p_timezone: timezone,
      });
      return { ...row, next_fire_at: nextFire ?? null };
    })
  );

  if (enriched.length > 0) {
    const { error: upsertErr } = await supabase
      .from("scheduled_reminders")
      .upsert(enriched, { onConflict: "subscription_id,client_reminder_id" });
    if (upsertErr) {
      throw new Error(`Failed syncing reminders: ${upsertErr.message}`);
    }
  }

  // Delete server reminders removed on client
  const { data: existingRows } = await supabase
    .from("scheduled_reminders")
    .select("client_reminder_id")
    .eq("subscription_id", subscriptionId);

  const toDelete = (existingRows ?? [])
    .map((x: { client_reminder_id: string }) => x.client_reminder_id)
    .filter((id: string) => !keepIds.includes(id));

  if (toDelete.length > 0) {
    await supabase
      .from("scheduled_reminders")
      .delete()
      .eq("subscription_id", subscriptionId)
      .in("client_reminder_id", toDelete);
  }

  return {
    syncedCount: enriched.length,
    enabledCount: enriched.filter((r) => r.enabled).length,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: buildCorsHeaders(req) });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:notifications@cadence.app";

  if (!supabaseUrl || !serviceKey || !vapidPublicKey || !vapidPrivateKey) {
    return jsonResponse(req, { error: "Notification backend is not fully configured." }, 500);
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (req.method === "GET") {
    return jsonResponse(req, {
      ok: true,
      vapidPublicKey,
    });
  }

  if (req.method !== "POST") {
    return jsonResponse(req, { error: "Method not allowed" }, 405);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse(req, { error: "Invalid JSON payload" }, 400);
  }

  const action = typeof body.action === "string" ? body.action : "";
  const deviceId = typeof body.deviceId === "string" ? body.deviceId.trim() : "";
  const deviceToken = (req.headers.get("x-device-token") || "").trim();

  if (!UUID_REGEX.test(deviceId)) {
    return jsonResponse(req, { error: "Valid deviceId UUID is required." }, 400);
  }
  if (deviceToken.length < 24) {
    return jsonResponse(req, { error: "Missing or invalid device authentication token." }, 401);
  }

  const tokenHash = await sha256Hex(deviceToken);

  // Fetch existing subscription by device_id
  const { data: existingSub } = await supabase
    .from("push_subscriptions")
    .select("*")
    .eq("device_id", deviceId)
    .maybeSingle();

  // If subscription exists, enforce constant-time token ownership verification
  if (existingSub && !constantTimeEqual(existingSub.device_token_hash, tokenHash)) {
    return jsonResponse(req, { error: "Unauthorized device token." }, 403);
  }

  try {
    // 1. STATUS
    if (action === "status") {
      if (!existingSub) {
        return jsonResponse(req, {
          subscribed: false,
          isActive: false,
          vapidPublicKey,
          syncedReminderCount: 0,
          recentDeliveries: [],
        });
      }

      const [{ count }, { data: recent }] = await Promise.all([
        supabase
          .from("scheduled_reminders")
          .select("id", { count: "exact", head: true })
          .eq("subscription_id", existingSub.id)
          .eq("enabled", true),
        supabase
          .from("notification_deliveries")
          .select("id, title, status, http_status, error_message, sent_at, created_at")
          .eq("subscription_id", existingSub.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      return jsonResponse(req, {
        subscribed: Boolean(existingSub.is_active),
        isActive: Boolean(existingSub.is_active),
        timezone: existingSub.timezone,
        platform: existingSub.platform,
        lastSuccessAt: existingSub.last_success_at,
        lastError: existingSub.last_error,
        vapidPublicKey,
        syncedReminderCount: count ?? 0,
        recentDeliveries: recent ?? [],
      });
    }

    // 2. SUBSCRIBE
    if (action === "subscribe") {
      const subObj = body.subscription as
        | { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
        | undefined;
      const endpoint = subObj?.endpoint?.trim() || "";
      const p256dh = subObj?.keys?.p256dh?.trim() || "";
      const auth = subObj?.keys?.auth?.trim() || "";
      const timezone =
        typeof body.timezone === "string" && body.timezone.trim()
          ? body.timezone.trim().slice(0, 80)
          : "UTC";
      const platform = body.platform === "ios_pwa" ? "ios_pwa" : "web";

      if (!isSafePushEndpoint(endpoint) || p256dh.length < 20 || auth.length < 12) {
        return jsonResponse(req, { error: "Invalid Web Push subscription payload." }, 400);
      }

      // Check if endpoint already existed for another stale row and clean up if orphaned
      if (!existingSub) {
        await supabase
          .from("push_subscriptions")
          .delete()
          .eq("endpoint", endpoint)
          .neq("device_id", deviceId);
      }

      const { data: savedSub, error: subErr } = await supabase
        .from("push_subscriptions")
        .upsert(
          {
            device_id: deviceId,
            device_token_hash: tokenHash,
            endpoint,
            p256dh,
            auth,
            timezone,
            platform,
            is_active: true,
            consecutive_failures: 0,
            last_error: null,
          },
          { onConflict: "device_id" }
        )
        .select("*")
        .single();

      if (subErr || !savedSub) {
        return jsonResponse(
          req,
          { error: subErr?.message || "Failed to save push subscription." },
          500
        );
      }

      const syncResult = await syncDeviceReminders(
        supabase,
        savedSub.id,
        timezone,
        body.reminders
      );

      return jsonResponse(req, {
        ok: true,
        subscribed: true,
        timezone: savedSub.timezone,
        ...syncResult,
      });
    }

    // 3. SYNC REMINDERS
    if (action === "sync_reminders") {
      if (!existingSub || !existingSub.is_active) {
        return jsonResponse(
          req,
          { error: "No active push subscription found for this device.", subscribed: false },
          404
        );
      }

      const timezone =
        typeof body.timezone === "string" && body.timezone.trim()
          ? body.timezone.trim().slice(0, 80)
          : existingSub.timezone;

      if (timezone !== existingSub.timezone) {
        await supabase
          .from("push_subscriptions")
          .update({ timezone })
          .eq("id", existingSub.id);
      }

      const syncResult = await syncDeviceReminders(
        supabase,
        existingSub.id,
        timezone,
        body.reminders
      );

      return jsonResponse(req, {
        ok: true,
        timezone,
        ...syncResult,
      });
    }

    // 4. SEND TEST NOTIFICATION (Real end-to-end delivery — never fabricated)
    if (action === "send_test") {
      if (!existingSub || !existingSub.is_active) {
        return jsonResponse(
          req,
          {
            delivered: false,
            error: "Push notifications are not enabled on this device yet.",
          },
          404
        );
      }

      const testTitle = "Cadence Notifications Ready";
      const testBody = "Scheduled reminders will arrive even when Cadence is closed.";
      const payload = {
        title: testTitle,
        body: testBody,
        url: "/notifications?fromNotification=1&category=custom&title=Test%20notification",
        tag: `cadence-test-${Date.now()}`,
        category: "custom",
        entityType: "reminder",
      };

      const occKey = `test__${crypto.randomUUID()}`;
      const { data: deliveryRow } = await supabase
        .from("notification_deliveries")
        .insert({
          subscription_id: existingSub.id,
          occurrence_key: occKey,
          title: testTitle,
          body: testBody,
          payload,
          status: "processing",
          attempt_count: 1,
          max_attempts: 1,
        })
        .select("id")
        .single();

      const result = await sendWebPushNotification({
        endpoint: existingSub.endpoint,
        p256dh: existingSub.p256dh,
        auth: existingSub.auth,
        payload,
        vapidPublicKey,
        vapidPrivateKey,
        vapidSubject,
        ttlSeconds: 300,
        urgency: "high",
      });

      if (result.ok) {
        await Promise.all([
          deliveryRow
            ? supabase
                .from("notification_deliveries")
                .update({
                  status: "sent",
                  http_status: result.status,
                  sent_at: new Date().toISOString(),
                })
                .eq("id", deliveryRow.id)
            : Promise.resolve(),
          supabase
            .from("push_subscriptions")
            .update({
              consecutive_failures: 0,
              last_error: null,
              last_success_at: new Date().toISOString(),
            })
            .eq("id", existingSub.id),
        ]);

        return jsonResponse(req, {
          delivered: true,
          httpStatus: result.status,
        });
      }

      // Expired subscription (404 / 410 from Apple / FCM / Mozilla)
      if (result.expired) {
        await Promise.all([
          deliveryRow
            ? supabase
                .from("notification_deliveries")
                .update({
                  status: "expired_subscription",
                  http_status: result.status,
                  error_message: result.errorMessage,
                })
                .eq("id", deliveryRow.id)
            : Promise.resolve(),
          supabase
            .from("push_subscriptions")
            .update({
              is_active: false,
              last_error: result.errorMessage || "Subscription expired",
            })
            .eq("id", existingSub.id),
        ]);

        return jsonResponse(
          req,
          {
            delivered: false,
            expired: true,
            httpStatus: result.status,
            error: "This push subscription expired. Tap Enable Notifications to reconnect.",
          },
          410
        );
      }

      await Promise.all([
        deliveryRow
          ? supabase
              .from("notification_deliveries")
              .update({
                status: "failed",
                http_status: result.status,
                error_message: result.errorMessage,
              })
              .eq("id", deliveryRow.id)
          : Promise.resolve(),
        supabase
          .from("push_subscriptions")
          .update({
            consecutive_failures: (existingSub.consecutive_failures || 0) + 1,
            last_error: result.errorMessage || "Delivery failed",
          })
          .eq("id", existingSub.id),
      ]);

      return jsonResponse(
        req,
        {
          delivered: false,
          httpStatus: result.status,
          error: result.errorMessage || "Push delivery failed.",
        },
        502
      );
    }

    // 5. UNSUBSCRIBE
    if (action === "unsubscribe") {
      if (existingSub) {
        await supabase.from("push_subscriptions").delete().eq("id", existingSub.id);
      }
      return jsonResponse(req, { ok: true, subscribed: false });
    }

    return jsonResponse(req, { error: "Unsupported action." }, 400);
  } catch (err) {
    console.error("push-manage error:", err);
    return jsonResponse(
      req,
      { error: err instanceof Error ? err.message : "Internal server error" },
      500
    );
  }
});
