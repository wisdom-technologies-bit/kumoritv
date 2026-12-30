import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Discord from "next-auth/providers/discord";
import Resend from "next-auth/providers/resend";
import NeonAdapter from "@auth/neon-adapter";
import { Pool } from "@neondatabase/serverless";
import type { OAuthConfig } from "next-auth/providers";

type AniListProfile = {
  id: number;
  name: string;
  avatar?: { large?: string; medium?: string };
};

function AniList(): OAuthConfig<AniListProfile> {
  return {
    id: "anilist",
    name: "AniList",
    type: "oauth",
    authorization: {
      url: "https://anilist.co/api/v2/oauth/authorize",
      params: { response_type: "code" }
    },
    token: {
      url: "https://anilist.co/api/v2/oauth/token",
      async request({ params, provider }: { params: { code?: string }; provider: { clientId: string; clientSecret?: string; callbackUrl: string } }) {
        const response = await fetch("https://anilist.co/api/v2/oauth/token", {
          method: "POST",
          headers: { "content-type": "application/json", accept: "application/json" },
          body: JSON.stringify({
            grant_type: "authorization_code",
            client_id: provider.clientId,
            client_secret: provider.clientSecret,
            redirect_uri: provider.callbackUrl,
            code: params.code
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(10_000)
        });
        if (!response.ok) throw new Error("AniList token exchange failed");
        return { tokens: await response.json() };
      }
    },
    userinfo: {
      url: "https://graphql.anilist.co",
      async request({ tokens }: { tokens: { access_token?: string } }) {
        if (!tokens.access_token) throw new Error("AniList access token is missing");
        const response = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${tokens.access_token}`
          },
          body: JSON.stringify({
            query: "query { Viewer { id name avatar { large medium } } }"
          }),
          cache: "no-store",
          signal: AbortSignal.timeout(10000)
        });
        if (!response.ok) throw new Error("AniList profile lookup failed");
        const json: { data?: { Viewer?: AniListProfile | null }; errors?: unknown[] } = await response.json();
        const viewer = json.data?.Viewer;
        if (json.errors?.length || !viewer || !Number.isInteger(viewer.id) || !viewer.name) {
          throw new Error("AniList returned an invalid profile");
        }
        return viewer;
      }
    },
    profile(profile) {
      return {
        id: String(profile.id),
        name: profile.name,
        image: profile.avatar?.large ?? profile.avatar?.medium ?? null,
        email: null
      };
    },
    checks: ["state"],
    clientId: process.env.AUTH_ANILIST_ID,
    clientSecret: process.env.AUTH_ANILIST_SECRET
  };
}

const pool = process.env.DATABASE_URL
  ? new Pool({ connectionString: process.env.DATABASE_URL })
  : null;

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: pool ? NeonAdapter(pool) : undefined,
  providers: [
    Google,
    Discord,
    AniList(),
    Resend({
      apiKey: process.env.AUTH_RESEND_KEY,
      from: process.env.AUTH_EMAIL_FROM
    })
  ],
  pages: { signIn: "/login", verifyRequest: "/login/verify" },
  // Keep browser sessions bounded and periodically rotate database session expiry.
  session: {
    strategy: pool ? "database" : "jwt",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60
  },
  trustHost: true
});