import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Discord from "next-auth/providers/discord";
import Resend from "next-auth/providers/resend";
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
    token: "https://anilist.co/api/v2/oauth/token",
    userinfo: {
      url: "https://graphql.anilist.co",
      async request({ tokens }) {
        const response = await fetch("https://graphql.anilist.co", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${tokens.access_token}`
          },
          body: JSON.stringify({
            query: "query { Viewer { id name avatar { large medium } } }"
          }),
          cache: "no-store"
        });
        if (!response.ok) throw new Error("AniList profile lookup failed");
        const json = await response.json();
        return json.data.Viewer as AniListProfile;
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

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: process.env.DATABASE_URL
    ? (await import("@auth/neon-adapter")).NeonAdapter(
        (await import("@neondatabase/serverless")).Pool({
          connectionString: process.env.DATABASE_URL
        })
      )
    : undefined,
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
  session: { strategy: "database" },
  trustHost: true
});