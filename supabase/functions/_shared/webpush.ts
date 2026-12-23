/**
 * Standards-compliant Web Push implementation using pure WebCrypto API:
 * - RFC 8291: Message Encryption for Web Push (aes128gcm)
 * - RFC 8292: Voluntary Application Server Identification (VAPID, ES256)
 *
 * Compatible with Apple Push Service (iOS 16.4+ Home Screen PWAs),
 * Google FCM, and Mozilla Push Service with zero external runtime dependencies.
 */

const textEncoder = new TextEncoder();

export function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function base64UrlDecode(input: string): Uint8Array {
  const normalized = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const padded = normalized + "=".repeat(padLen);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function concatBytes(...chunks: Uint8Array[]): Uint8Array {
  const total = chunks.reduce((sum, c) => sum + c.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

async function hmacSha256(keyBytes: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    keyBytes.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sig = await crypto.subtle.sign("HMAC", key, data.buffer as ArrayBuffer);
  return new Uint8Array(sig);
}

async function hkdfExtract(salt: Uint8Array, ikm: Uint8Array): Promise<Uint8Array> {
  return hmacSha256(salt, ikm);
}

async function hkdfExpand(prk: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  // For Web Push RFC 8291, all outputs are <= 32 bytes (single SHA-256 HMAC block T(1))
  if (length > 32) {
    throw new Error("HKDF expand length exceeds single SHA-256 block");
  }
  const t1 = await hmacSha256(prk, concatBytes(info, new Uint8Array([0x01])));
  return t1.slice(0, length);
}

/**
 * Generates an RFC 8292 VAPID Authorization header (`vapid t=<jwt>, k=<pub>`).
 */
export async function createVapidAuthHeader(params: {
  endpoint: string;
  subject: string;
  publicKeyBase64Url: string;
  privateKeyBase64Url: string;
  expirationSeconds?: number;
}): Promise<string> {
  const origin = new URL(params.endpoint).origin;
  const exp = Math.floor(Date.now() / 1000) + (params.expirationSeconds ?? 12 * 3600);

  const pubBytes = base64UrlDecode(params.publicKeyBase64Url);
  if (pubBytes.length !== 65 || pubBytes[0] !== 0x04) {
    throw new Error("Invalid VAPID public key: expected 65-byte uncompressed P-256 point");
  }

  const x = base64UrlEncode(pubBytes.slice(1, 33));
  const y = base64UrlEncode(pubBytes.slice(33, 65));

  const jwk: JsonWebKey = {
    kty: "EC",
    crv: "P-256",
    x,
    y,
    d: params.privateKeyBase64Url,
    ext: true,
  };

  const signingKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );

  const headerB64 = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" }))
  );
  const payloadB64 = base64UrlEncode(
    textEncoder.encode(JSON.stringify({ aud: origin, exp, sub: params.subject }))
  );
  const signingInput = textEncoder.encode(`${headerB64}.${payloadB64}`);

  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    signingKey,
    signingInput.buffer as ArrayBuffer
  );

  const jwt = `${headerB64}.${payloadB64}.${base64UrlEncode(new Uint8Array(signature))}`;
  return `vapid t=${jwt}, k=${params.publicKeyBase64Url}`;
}

/**
 * Encrypts a push payload using RFC 8291 (aes128gcm) content encoding.
 * Optional deterministic salt/keypair overrides are provided for cryptographic test-vector verification.
 */
export async function encryptWebPushPayload(params: {
  plaintext: string | Uint8Array;
  uaPublicKeyBase64Url: string;
  authSecretBase64Url: string;
  saltOverride?: Uint8Array;
  asKeyPairOverride?: CryptoKeyPair;
}): Promise<Uint8Array> {
  const plaintextBytes =
    typeof params.plaintext === "string"
      ? textEncoder.encode(params.plaintext)
      : params.plaintext;

  const uaPublicBytes = base64UrlDecode(params.uaPublicKeyBase64Url);
  const authSecretBytes = base64UrlDecode(params.authSecretBase64Url);

  if (uaPublicBytes.length !== 65 || uaPublicBytes[0] !== 0x04) {
    throw new Error("Invalid subscriber p256dh key");
  }
  if (authSecretBytes.length !== 16) {
    throw new Error("Invalid subscriber auth secret");
  }

  const uaPublicKey = await crypto.subtle.importKey(
    "raw",
    uaPublicBytes.buffer as ArrayBuffer,
    { name: "ECDH", namedCurve: "P-256" },
    false,
    []
  );

  const asKeyPair =
    params.asKeyPairOverride ??
    (await crypto.subtle.generateKey(
      { name: "ECDH", namedCurve: "P-256" },
      true,
      ["deriveBits"]
    ));

  const asPublicRaw = new Uint8Array(
    await crypto.subtle.exportKey("raw", asKeyPair.publicKey)
  );

  const ecdhSecret = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: uaPublicKey },
      asKeyPair.privateKey,
      256
    )
  );

  const salt = params.saltOverride ?? crypto.getRandomValues(new Uint8Array(16));

  // RFC 8291 Section 3.3 Key Derivation
  const prkKey = await hkdfExtract(authSecretBytes, ecdhSecret);
  const keyInfo = concatBytes(
    textEncoder.encode("WebPush: info\0"),
    uaPublicBytes,
    asPublicRaw
  );
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  // RFC 8188 Content Encryption Key & Nonce Derivation
  const prk = await hkdfExtract(salt, ikm);
  const cekBytes = await hkdfExpand(
    prk,
    textEncoder.encode("Content-Encoding: aes128gcm\0"),
    16
  );
  const nonceBytes = await hkdfExpand(
    prk,
    textEncoder.encode("Content-Encoding: nonce\0"),
    12
  );

  const cekKey = await crypto.subtle.importKey(
    "raw",
    cekBytes.buffer as ArrayBuffer,
    { name: "AES-GCM" },
    false,
    ["encrypt"]
  );

  // RFC 8188 final record delimiter byte 0x02
  const paddedPlaintext = concatBytes(plaintextBytes, new Uint8Array([0x02]));

  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonceBytes.buffer as ArrayBuffer, tagLength: 128 },
      cekKey,
      paddedPlaintext.buffer as ArrayBuffer
    )
  );

  // RFC 8188 Header: salt (16) || rs (4, BE uint32 = 4096) || idlen (1 = 65) || keyid (65)
  const recordSize = new Uint8Array([0x00, 0x00, 0x10, 0x00]); // 4096 bytes
  const idLen = new Uint8Array([asPublicRaw.length]);
  return concatBytes(salt, recordSize, idLen, asPublicRaw, ciphertext);
}

export interface WebPushSendResult {
  ok: boolean;
  status: number;
  expired: boolean;
  retryable: boolean;
  errorMessage?: string;
}

/**
 * Sends an encrypted Web Push message to Apple / FCM / Mozilla push services.
 */
export async function sendWebPushNotification(params: {
  endpoint: string;
  p256dh: string;
  auth: string;
  payload: Record<string, unknown>;
  vapidPublicKey: string;
  vapidPrivateKey: string;
  vapidSubject: string;
  ttlSeconds?: number;
  urgency?: "very-low" | "low" | "normal" | "high";
  topic?: string;
}): Promise<WebPushSendResult> {
  try {
    const serialized = JSON.stringify(params.payload);
    const body = await encryptWebPushPayload({
      plaintext: serialized,
      uaPublicKeyBase64Url: params.p256dh,
      authSecretBase64Url: params.auth,
    });

    const authorization = await createVapidAuthHeader({
      endpoint: params.endpoint,
      subject: params.vapidSubject,
      publicKeyBase64Url: params.vapidPublicKey,
      privateKeyBase64Url: params.vapidPrivateKey,
    });

    const headers: Record<string, string> = {
      Authorization: authorization,
      "Content-Type": "application/octet-stream",
      "Content-Encoding": "aes128gcm",
      TTL: String(params.ttlSeconds ?? 3600),
      Urgency: params.urgency ?? "high",
    };

    if (params.topic) {
      const cleanTopic = params.topic.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
      if (cleanTopic.length > 0) {
        headers.Topic = cleanTopic;
      }
    }

    const response = await fetch(params.endpoint, {
      method: "POST",
      headers,
      body: body.buffer as ArrayBuffer,
    });

    if (response.status >= 200 && response.status < 300) {
      return { ok: true, status: response.status, expired: false, retryable: false };
    }

    const errText = (await response.text().catch(() => "")).slice(0, 300);
    const expired = response.status === 404 || response.status === 410;
    const retryable = response.status === 429 || response.status >= 500;

    return {
      ok: false,
      status: response.status,
      expired,
      retryable,
      errorMessage: errText || `Push service returned HTTP ${response.status}`,
    };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      expired: false,
      retryable: true,
      errorMessage: err instanceof Error ? err.message : "Network error sending push",
    };
  }
}
