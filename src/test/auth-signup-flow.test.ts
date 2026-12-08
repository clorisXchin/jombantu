import { beforeEach, describe, expect, it, vi } from "vitest";

const { signInWithPassword } = vi.hoisted(() => ({ signInWithPassword: vi.fn() }));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: (args: { email: string; password: string }) => signInWithPassword(args),
    },
  },
}));

import { completeSignUp } from "@/lib/auth-helpers";

describe("email sign-up outcome", () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
  });

  it("signs the new account in straight away when it already has a session", async () => {
    const outcome = await completeSignUp("aiman@example.com", "hunter22", true);

    expect(outcome).toBe("signed-in");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("asks for the emailed link when the backend says the address is not confirmed", async () => {
    signInWithPassword.mockResolvedValue({ error: { message: "Email not confirmed" } });

    const outcome = await completeSignUp("aiman@example.com", "hunter22", false);

    expect(outcome).toBe("check-email");
    expect(signInWithPassword).toHaveBeenCalledWith({
      email: "aiman@example.com",
      password: "hunter22",
    });
  });

  it("signs in when the account needs no confirmation email", async () => {
    signInWithPassword.mockResolvedValue({ error: null });

    expect(await completeSignUp("aiman@example.com", "hunter22", false)).toBe("signed-in");
  });

  it("does not blame the email step for an unrelated sign-in failure", async () => {
    signInWithPassword.mockResolvedValue({ error: { message: "Invalid login credentials" } });

    await expect(completeSignUp("aiman@example.com", "hunter22", false)).rejects.toThrow(
      "Account created, but we couldn't sign you in. Please sign in with your email and password.",
    );
  });
});
