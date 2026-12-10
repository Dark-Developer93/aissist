import { VerifyEmailCard } from "@/components/auth/VerifyEmailCard";

export default function VerifyPage({
  searchParams,
}: {
  searchParams?: { email?: string };
}) {
  return <VerifyEmailCard email={searchParams?.email} />;
}
