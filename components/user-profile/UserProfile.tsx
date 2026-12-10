import Image from "next/image";
import Link from "next/link";

import { auth } from "@/auth";
import { LifeBuoy, LogOut, Settings } from "lucide-react";

import { signOutAction } from "@/app/actions/auth-action";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Button } from "../ui/button";

const UserProfile = async () => {
  const session = await auth();
  const imageUrl = session?.user?.image;
  const name = session?.user?.name;
  const email = session?.user?.email;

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
        <DropdownMenuItem asChild>
          <Link
            href="/support"
            className="flex cursor-pointer items-center gap-2"
          >
            <LifeBuoy className="h-4 w-4 text-brand-muted" />
            Support
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <form action={signOutAction} className="w-full">
            <button
              type="submit"
              className="flex w-full items-center gap-2 px-2 py-1.5 text-sm"
            >
              <LogOut className="h-4 w-4 text-brand-muted" />
              Logout
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default UserProfile;
