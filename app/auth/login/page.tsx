import { SignInForm } from "@/components/auth/SignInForm";

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { reset?: string };
}) {
  return (
    <div className="space-y-4">
      {searchParams?.reset === "1" ? (
        <p
          role="status"
          className="mx-auto max-w-sm rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-center text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200"
        >
          Password updated. You can sign in now.
        </p>
      ) : null}
      <SignInForm />
    </div>
  );
}
