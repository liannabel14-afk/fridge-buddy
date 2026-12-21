// Google 登录（OAuth 2.0 授权码 + PKCE，OpenID Connect）。不依赖第三方库。
// 文档：https://developers.google.com/identity/openid-connect/openid-connect
import { createHash } from "node:crypto";
import { randomToken } from "./crypto";

/** 放 state 和 PKCE 校验码的临时 cookie */
export const GOOGLE_COOKIE = "fb_google_oauth";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

export function createGoogleRequest(redirectUri: string) {
  const state = randomToken();
  const verifier = randomToken();
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), state, verifier };
}

export type GoogleProfile = { sub: string; email: string; emailVerified: boolean; name: string };

/** 用授权码换 id_token，取出 Google 账号信息。直接从 Google 的令牌接口（HTTPS）拿到的 id_token 可以不再验签。 */
export async function exchangeGoogleCode(code: string, verifier: string, redirectUri: string): Promise<GoogleProfile> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: verifier,
    }),
  });
  if (!res.ok) throw new Error(`Google 令牌接口返回 ${res.status}`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google 没有返回 id_token");
  const payload = JSON.parse(Buffer.from(id_token.split(".")[1], "base64url").toString("utf8"));
  if (payload.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("id_token 的 aud 不对");
  if (!["https://accounts.google.com", "accounts.google.com"].includes(payload.iss)) throw new Error("id_token 的 iss 不对");
  if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) throw new Error("id_token 过期了");
  return {
    sub: String(payload.sub),
    email: String(payload.email ?? ""),
    emailVerified: payload.email_verified === true || payload.email_verified === "true",
    name: String(payload.name ?? payload.given_name ?? ""),
  };
}
