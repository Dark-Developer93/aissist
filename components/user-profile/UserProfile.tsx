"use client";

import type { ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { LogOut, Settings } from "lucide-react";

import { signOutAction } from "@/app/actions/auth-action";
import SupportMenuItem from "@/components/support/SupportMenuItem";
import { isNeonDataBackend } from "@/lib/data/backend";
import { authClient } from "@/lib/auth-client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Button } from "../ui/button";

function UserProfileMenu({
  imageUrl,
  name,
  email,
  logout,
}: {
  imageUrl?: string | null;
  name?: string | null;
  email?: string | null;
  logout: ReactNode;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild className="hover:cursor-pointer">
        <Button
          variant="ghost"
          className="flex h-auto w-full items-center justify-start gap-2 rounded-lg px-2 py-2 text-left hover:bg-brand-ink/5"
        >
          {imageUrl ? (
            <Image
              src={imageUrl}
              alt={`${name}'s profile picture`}
              width={32}
              height={32}
              className="rounded-full ring-1 ring-brand-ink/10"
            />
          ) : (
            <span
              aria-hidden
              className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-ink font-display text-xs font-semibold text-brand-accent"
            >
              {(name || email || "A").charAt(0).toUpperCase()}
            </span>
          )}
          <span className="min-w-0 flex-1">
            {name ? (
              <span className="block truncate text-sm font-medium text-brand-ink">
                {name}
              </span>
            ) : null}
            <span className="block truncate text-xs text-brand-muted">
              {email}
            </span>
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        className="w-56 border-brand-ink/10"
        align="start"
        sideOffset={8}
      >
        <DropdownMenuLabel className="font-display text-brand-ink">
          My Account
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link
            href="/loggedin/settings"
            className="flex cursor-pointer items-center gap-2"
          >
            <Settings className="h-4 w-4 text-brand-muted" />
            Settings
          </Link>
        </DropdownMenuItem>
        <SupportMenuItem />
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>{logout}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function UserProfileNeon() {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  return (
    <UserProfileMenu
      imageUrl={session?.user?.image}
      name={session?.user?.name}
      email={session?.user?.email}
      logout={
        <button
          type="button"
          className="flex w-full items-center gap-2 px-2 py-1.5 text-sm"
          onClick={async () => {
            await authClient.signOut();
            router.push("/auth/signin");
            router.refresh();
          }}
        >
          <LogOut className="h-4 w-4 text-brand-muted" />
          Logout
        </button>
      }
    />
  );
}

function UserProfileConvex() {
  const { data: session } = useSession();

  return (
    <UserProfileMenu
      imageUrl={session?.user?.image}
      name={session?.user?.name}
      email={session?.user?.email}
      logout={
        <form action={signOutAction} className="w-full">
          <button
            type="submit"
            className="flex w-full items-center gap-2 px-2 py-1.5 text-sm"
          >
            <LogOut className="h-4 w-4 text-brand-muted" />
            Logout
          </button>
        </form>
      }
    />
  );
}

export default function UserProfile() {
  if (isNeonDataBackend()) return <UserProfileNeon />;
  return <UserProfileConvex />;
}
