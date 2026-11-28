import { PhoneShell } from "@/components/nav/phone-shell";
import { ProfileView } from "@/components/profile/profile-view";
import { CURRENT_USER_USERNAME, getUserByUsername } from "@/lib/mock-users";

export default function ProfilePage() {
  const user = getUserByUsername(CURRENT_USER_USERNAME)!;

  return (
    <PhoneShell>
      <ProfileView user={user} isSelf />
    </PhoneShell>
  );
}
