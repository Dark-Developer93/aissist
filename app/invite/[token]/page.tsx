import InviteAcceptClient from "@/components/orgs/InviteAcceptClient";

type Params = { params: { token: string } };

export default function InvitePage({ params }: Params) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-brand-cream px-4 py-16 text-brand-ink">
      <InviteAcceptClient token={params.token} />
    </main>
  );
}
