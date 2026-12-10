import { AuthCard } from "@/components/auth/AuthCard";

export default function LoginPage() {
  return (
    <AuthCard
      title="Welcome back"
      description="Sign in with your Google account to get back to your tasks."
      buttonLabel="Continue with Google"
      alternate={{
        prompt: "New to AIssist?",
        href: "/auth/signup",
        label: "Create an account",
      }}
    />
  );
}
