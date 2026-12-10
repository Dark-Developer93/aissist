import { redirect } from "next/navigation";

/** Legacy menu link; keep /settings working by sending users to the real page. */
export default function SettingsRedirectPage() {
  redirect("/loggedin/settings");
}
