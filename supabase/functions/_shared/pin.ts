const encoder = new TextEncoder();

export async function computePinHmac(pin: string): Promise<string> {
  const secret = Deno.env.get("PIN_HMAC_SECRET");
  if (!secret) throw new Error("PIN_HMAC_SECRET is required");

  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(pin));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}
