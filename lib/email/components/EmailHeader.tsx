import { Img, Text } from "@react-email/components";

import { aissistEmailLogoUrl } from "../appUrl";
import { colors } from "./emailStyles";

const tagline = {
  margin: "10px 0 20px",
  color: colors.muted,
  fontSize: "13px",
};

const logo = {
  display: "block",
};

// Lockup PNG is 1090x480 (@2x); keep that aspect ratio at email-header size.
const LOGO_HEIGHT = 32;
const LOGO_WIDTH = Math.round((1090 / 480) * LOGO_HEIGHT);

export function EmailHeader() {
  return (
    <>
      {/* Email clients render SVG poorly, so this is a PNG at an absolute
          URL (NEXT_PUBLIC_APP_URL / BETTER_AUTH_URL) rather than a local
          /brand path — email images can't resolve relative to the app. */}
      <Img
        src={aissistEmailLogoUrl()}
        width={LOGO_WIDTH}
        height={LOGO_HEIGHT}
        alt="AIssist"
        style={logo}
      />
      <Text style={tagline}>Your tasks, sharpened by AI</Text>
    </>
  );
}
