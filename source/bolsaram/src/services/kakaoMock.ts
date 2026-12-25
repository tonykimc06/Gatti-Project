import { mockUser } from "@/mock/data";
import type { User } from "@/types";

export async function loginWithKakaoMock(): Promise<User> {
  await new Promise((resolve) => setTimeout(resolve, 250));
  return mockUser;
}
