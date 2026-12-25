import { Share } from "react-native";

export function createInviteLink(clubId: string) {
  return "bolsaram://invite/" + clubId;
}

export async function shareClubInviteLink(clubId: string) {
  const inviteLink = createInviteLink(clubId);

  try {
    await Share.share({
      title: "볼사람 클럽 초대",
      message: "볼사람에서 클럽에 같이 들어와요: " + inviteLink,
      url: inviteLink,
    });
  } catch {
    // Mock share should never block the onboarding flow.
  }

  return inviteLink;
}
