import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import {
  base64UrlDecode,
  base64UrlEncode,
  createVapidAuthHeader,
  encryptWebPushPayload,
} from "../../../supabase/functions/_shared/webpush";
import { buildServerReminderPayloads, resolveReminderTarget } from "../push";
import { createBackupPayload } from "../backup";
import { createDefaultSettings } from "../constants";
import type { AppDataState, ReminderItem, RoutineItem } from "@/types";

describe("RFC 8291 & RFC 8292 Web Push Cryptography", () => {
  it("matches official IETF RFC 8291 Appendix A aes128gcm test vector byte-for-byte", async () => {
    // Official RFC 8291 Section 5 / Appendix A test vector:
    // Plaintext: "When I grow up, I want to be a watermelon"
    const uaPublicB64 =
      "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4";
    const authSecretB64 = "BTBZMqHH6r4Tts7J_aSIgg";
    const asPublicB64 =
      "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8";
    const asPrivateB64 = "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw";
    const saltB64 = "DGv6ra1nlYgDCS1FRnbzlw";

    // Official RFC 8291 Appendix A complete aes128gcm payload body (base64url)
    const expectedBase64Url =
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN";

    const asPubBytes = base64UrlDecode(asPublicB64);
    const asPrivateKey = await globalThis.crypto.subtle.importKey(
      "jwk",
      {
        kty: "EC",
        crv: "P-256",
        x: base64UrlEncode(asPubBytes.slice(1, 33)),
        y: base64UrlEncode(asPubBytes.slice(33, 65)),
        d: asPrivateB64,
        ext: true,
      },
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"]
    );
    const asPublicKey = await globalThis.crypto.subtle.importKey(
      "raw",
      asPubBytes.buffer as ArrayBuffer,
      { name: "ECDH", namedCurve: "P-256" },
      true,
      []
    );

    const encrypted = await encryptWebPushPayload({
      plaintext: "When I grow up, I want to be a watermelon",
      uaPublicKeyBase64Url: uaPublicB64,
      authSecretBase64Url: authSecretB64,
      saltOverride: base64UrlDecode(saltB64),
      asKeyPairOverride: { publicKey: asPublicKey, privateKey: asPrivateKey },
    });

    expect(base64UrlEncode(encrypted)).toBe(expectedBase64Url);
  });

  it("signs valid RFC 8292 ES256 VAPID Authorization headers verifiable by the public key", async () => {
    const ecdh = crypto.createECDH("prime256v1");
    ecdh.generateKeys();
    const pubB64 = ecdh.getPublicKey().toString("base64url");
    const privB64 = ecdh.getPrivateKey().toString("base64url");

    const header = await createVapidAuthHeader({
      endpoint: "https://web.push.apple.com/QSomeAppleDeviceToken",
      subject: "mailto:notifications@cadence.app",
      publicKeyBase64Url: pubB64,
      privateKeyBase64Url: privB64,
    });

    expect(header.startsWith("vapid t=")).toBe(true);
    expect(header).toContain(`, k=${pubB64}`);

    const jwt = header.slice("vapid t=".length, header.indexOf(", k="));
    const [hB64, pB64, sigB64] = jwt.split(".");
    const parsedHeader = JSON.parse(Buffer.from(hB64, "base64url").toString("utf8"));
    const parsedPayload = JSON.parse(Buffer.from(pB64, "base64url").toString("utf8"));

    expect(parsedHeader).toEqual({ typ: "JWT", alg: "ES256" });
    expect(parsedPayload.aud).toBe("https://web.push.apple.com");
    expect(parsedPayload.sub).toBe("mailto:notifications@cadence.app");
    expect(parsedPayload.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));

    // Verify ES256 signature using public key
    const pubBytes = base64UrlDecode(pubB64);
    const verifyKey = await globalThis.crypto.subtle.importKey(
      "raw",
      pubBytes.buffer as ArrayBuffer,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"]
    );
    const valid = await globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      verifyKey,
      base64UrlDecode(sigB64).buffer as ArrayBuffer,
      new TextEncoder().encode(`${hB64}.${pB64}`)
    );
    expect(valid).toBe(true);
  });
});

describe("Reminder Deep-Linking, Server Privacy & Backup Sanitization", () => {
  it("routes each notification category to the correct section and preserves linked entity IDs", () => {
    const water = resolveReminderTarget({ category: "water", title: "Drink water" });
    expect(water.targetPath).toContain("/activity?");
    expect(water.targetPath).toContain("tab=water");
    expect(water.targetPath).toContain("fromNotification=1");

    const med = resolveReminderTarget({ category: "meditation", title: "Evening meditation" });
    expect(med.targetPath).toContain("tab=meditation");

    const linkedHabit = resolveReminderTarget({
      category: "habit",
      title: "Read 10 pages",
      linkedEntityType: "habit",
      linkedEntityId: "hab_123",
    });
    expect(linkedHabit.targetPath).toContain("/habits?");
    expect(linkedHabit.targetPath).toContain("entityType=habit");
    expect(linkedHabit.targetPath).toContain("entityId=hab_123");
  });

  it("serializes only minimal reminder scheduling metadata and strips device tokens from backups", () => {
    const reminders: ReminderItem[] = [
      {
        id: "rem_1",
        title: "Morning walk",
        message: "Your morning walk is waiting.",
        category: "walking",
        frequency: "daily",
        time: "06:30",
        days: [0, 1, 2, 3, 4, 5, 6],
        enabled: true,
        createdAt: "2026-12-23T00:00:00Z",
      },
    ];
    const routines: RoutineItem[] = [
      {
        id: "rtn_1",
        title: "Deep study",
        category: "study",
        startTime: "09:00",
        repeatType: "weekdays",
        customDays: [1, 2, 3, 4, 5],
        reminderEnabled: true,
        reminderTime: "08:55",
        isActive: true,
        order: 0,
        createdAt: "2026-12-23T00:00:00Z",
        updatedAt: "2026-12-23T00:00:00Z",
      },
    ];

    const payloads = buildServerReminderPayloads(reminders, routines);
    expect(payloads).toHaveLength(2);
    expect(payloads[0]).toMatchObject({
      clientReminderId: "rem_1",
      title: "Morning walk",
      body: "Your morning walk is waiting.",
      timeHHMM: "06:30",
      enabled: true,
    });
    expect(payloads[1]).toMatchObject({
      clientReminderId: "routine__rtn_1",
      timeHHMM: "08:55",
      daysOfWeek: [1, 2, 3, 4, 5],
      targetEntityType: "routine",
      targetEntityId: "rtn_1",
    });

    // Verify backup strips sensitive device token
    const state: AppDataState = {
      settings: {
        ...createDefaultSettings(),
        pushDeviceId: "11111111-1111-4111-8111-111111111111",
        pushDeviceToken: "super-secret-device-token-value-123456",
        pushEnabled: true,
      },
      routines,
      routineLogs: [],
      dailySnapshots: [],
      waterLogs: [],
      activities: [],
      meditations: [],
      sleepLogs: [],
      tasks: [],
      habits: [],
      habitLogs: [],
      reminders,
    };

    const backup = createBackupPayload(state);
    expect(backup.data.settings.pushDeviceToken).toBeUndefined();
    expect(backup.data.settings.pushDeviceId).toBeUndefined();
    expect(backup.data.settings.pushEnabled).toBe(false);
  });
});
