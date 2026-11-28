import Link from "next/link";
import { Suspense } from "react";
import { PhoneShell } from "@/components/nav/phone-shell";
import { ProfileView } from "@/components/profile/profile-view";
import { CURRENT_USER_USERNAME, getUserByUsername, MOCK_USERS } from "@/lib/mock-users";

export function generateStaticParams() {
  return MOCK_USERS.map((user) => ({ username: user.username }));
}

async function UserProfileContent({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const user = getUserByUsername(username);

  if (!user) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center px-6 text-center">
        <p className="font-display text-[24px] font-semibold tracking-[-0.02em] text-ink">
          Driver not found
        </p>
        <p className="mt-2 text-[15px] text-graphite">
          We couldn&apos;t find anyone with username @{username}.
        </p>
        <Link
          href="/search"
          className="mt-6 inline-flex h-11 items-center justify-center rounded-full bg-ink px-6 text-[15px] font-medium text-on-ink"
        >
          Back to search
        </Link>
      </div>
    );
  }

  return (
    <ProfileView
      user={user}
      backHref="/search"
      isSelf={user.username === CURRENT_USER_USERNAME}
    />
  );
}

export default function UserProfilePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  return (
    <PhoneShell>
      <Suspense fallback={<div className="p-6 text-[14px] text-graphite">Loading profile...</div>}>
        <UserProfileContent params={params} />
      </Suspense>
    </PhoneShell>
  );
}
