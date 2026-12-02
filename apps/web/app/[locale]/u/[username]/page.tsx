import type { Metadata } from "next";
import { headers } from "next/headers";
import type { PublicProfile } from "@netmekan/contracts";
import { ProfileView } from "@/components/profile/profile-view";

type Props = {
  params: Promise<{ username: string }>;
};

async function loadProfile(username: string): Promise<PublicProfile | null> {
  const api = process.env.API_INTERNAL_URL ?? "http://localhost:4000";
  try {
    const response = await fetch(`${api}/api/v1/users/${encodeURIComponent(username)}`, {
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    return (await response.json()) as PublicProfile;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params;
  const profile = await loadProfile(username);
  if (!profile) return { title: `@${username}` };
  return {
    title: profile.displayName,
    description: profile.bio ?? `@${username} — netmekan profili`,
    alternates: { canonical: `/u/${username}` },
  };
}

export default async function ProfilePage({ params }: Props) {
  const { username } = await params;
  const [profile, nonce] = await Promise.all([loadProfile(username), headers()]);
  const jsonLd = profile
    ? {
        "@context": "https://schema.org",
        "@type": "ProfilePage",
        dateCreated: profile.createdAt,
        mainEntity: {
          "@type": "Person",
          name: profile.displayName,
          alternateName: `@${profile.username}`,
          description: profile.bio ?? undefined,
          image: profile.avatarUrl ?? undefined,
          url: `/u/${profile.username}`,
        },
      }
    : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          nonce={nonce.get("x-nonce") ?? undefined}
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd).replaceAll("<", "\\u003c"),
          }}
        />
      ) : null}
      <ProfileView username={username} initial={profile} />
    </>
  );
}
