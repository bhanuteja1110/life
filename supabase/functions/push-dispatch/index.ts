import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { constantTimeEqual } from "../_shared/security.ts";
import { sendWebPushNotification } from "../_shared/webpush.ts";

interface ClaimedDelivery {
  delivery_id: string;
  subscription_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  title: string;
  body: string;
  payload: Record<string, unknown>;
  attempt_count: number;
  max_attempts: number;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const expectedSecret = Deno.env.get("CRON_DISPATCH_SECRET");
  const providedSecret = (req.headers.get("x-cron-secret") || "").trim();

  if (!expectedSecret || !providedSecret || !constantTimeEqual(expectedSecret, providedSecret)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const vapidSubject = Deno.env.get("VAPID_SUBJECT") || "mailto:notifications@cadence.app";

  if (!supabaseUrl || !serviceKey || !vapidPublicKey || !vapidPrivateKey) {
    return new Response(JSON.stringify({ error: "Missing server configuration" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const supabase = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // 1. Atomically enqueue all due reminders with deduplication and advance recurring next_fire_at
  const { data: enqueuedCount, error: enqueueErr } = await supabase.rpc("enqueue_due_reminders");
  if (enqueueErr) {
    console.error("enqueue_due_reminders failed:", enqueueErr);
    return new Response(JSON.stringify({ error: enqueueErr.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  // 2. Claim pending & retry-ready deliveries atomically using SKIP LOCKED
  const { data: claimed, error: claimErr } = await supabase.rpc("claim_pending_deliveries", {
    p_limit: 50,
  });

  if (claimErr) {
    console.error("claim_pending_deliveries failed:", claimErr);
    return new Response(JSON.stringify({ error: claimErr.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }

  const deliveries = (claimed ?? []) as ClaimedDelivery[];
  let sent = 0;
  let retried = 0;
  let expired = 0;
  let failed = 0;

  // 3. Deliver each push notification concurrently with bounded batch
  await Promise.all(
    deliveries.map(async (item) => {
      const payload =
        item.payload && Object.keys(item.payload).length > 0
          ? item.payload
          : {
              title: item.title,
              body: item.body,
              url: "/",
            };

      const topic =
        typeof payload.reminderId === "string" ? payload.reminderId : undefined;

      const res = await sendWebPushNotification({
        endpoint: item.endpoint,
        p256dh: item.p256dh,
        auth: item.auth,
        payload,
        vapidPublicKey,
        vapidPrivateKey,
        vapidSubject,
        ttlSeconds: 1800,
        urgency: "high",
        topic,
      });

      if (res.ok) {
        sent++;
        await Promise.all([
          supabase
            .from("notification_deliveries")
            .update({
              status: "sent",
              http_status: res.status,
              error_message: null,
              sent_at: new Date().toISOString(),
            })
            .eq("id", item.delivery_id),
          supabase
            .from("push_subscriptions")
            .update({
              consecutive_failures: 0,
              last_error: null,
              last_success_at: new Date().toISOString(),
            })
            .eq("id", item.subscription_id),
        ]);
        return;
      }

      // Expired / unsubscribed device (HTTP 404 or 410)
      if (res.expired) {
        expired++;
        await Promise.all([
          supabase
            .from("notification_deliveries")
            .update({
              status: "expired_subscription",
              http_status: res.status,
              error_message: res.errorMessage || "Subscription expired",
            })
            .eq("id", item.delivery_id),
          supabase
            .from("push_subscriptions")
            .update({
              is_active: false,
              last_error: res.errorMessage || `Expired (HTTP ${res.status})`,
            })
            .eq("id", item.subscription_id),
        ]);
        return;
      }

      // Temporary network/rate-limit/5xx failure -> exponential backoff retry
      if (res.retryable && item.attempt_count < item.max_attempts) {
        retried++;
        const backoffMinutes = item.attempt_count === 1 ? 1 : 5;
        const nextAttemptAt = new Date(Date.now() + backoffMinutes * 60_000).toISOString();

        await supabase
          .from("notification_deliveries")
          .update({
            status: "retry_scheduled",
            http_status: res.status || null,
            error_message: res.errorMessage || "Temporary delivery error",
            next_attempt_at: nextAttemptAt,
          })
          .eq("id", item.delivery_id);
        return;
      }

      // Permanent failure or retries exhausted
      failed++;
      const { data: subRow } = await supabase
        .from("push_subscriptions")
        .select("consecutive_failures")
        .eq("id", item.subscription_id)
        .maybeSingle();

      const nextFailures = (subRow?.consecutive_failures ?? 0) + 1;

      await Promise.all([
        supabase
          .from("notification_deliveries")
          .update({
            status: "failed",
            http_status: res.status || null,
            error_message: res.errorMessage || "Delivery failed",
          })
          .eq("id", item.delivery_id),
        supabase
          .from("push_subscriptions")
          .update({
            consecutive_failures: nextFailures,
            is_active: nextFailures < 10,
            last_error: res.errorMessage || "Delivery failed",
          })
          .eq("id", item.subscription_id),
      ]);
    })
  );

  return new Response(
    JSON.stringify({
      ok: true,
      enqueued: enqueuedCount ?? 0,
      claimed: deliveries.length,
      sent,
      retried,
      expired,
      failed,
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }
  );
});
