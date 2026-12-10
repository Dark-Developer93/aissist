import type { Metadata } from "next";

import { AuthCard } from "@/components/auth/AuthCard";

export const metadata: Metadata = {
  title: "AIssist — create your account",
};

export default function SignupPage() {
  return (
    <AuthCard
      title="Create your account"
      description="AIssist uses your Google account, so there's no password to remember. Your account is created the first time you continue."
      buttonLabel="Continue with Google"
      alternate={{
        prompt: "Already have an account?",
        href: "/auth/login",
        label: "Sign in",
      }}
    />
  );
}
