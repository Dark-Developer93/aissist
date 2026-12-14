import { Img, Text } from "@react-email/components";

import { wemaadEmailLogoUrl } from "../appUrl";
import { colors } from "./emailStyles";

const footer = {
  marginTop: "40px",
  textAlign: "center" as const,
  borderTop: `1px solid ${colors.border}`,
  paddingTop: "20px",
};

const footerText = {
  margin: "4px 0",
  color: colors.muted,
  fontSize: "13px",
};

const byline = {
  margin: "16px 0 0",
};

const bylineLabel = {
  margin: "0 0 6px",
  color: colors.muted,
  fontSize: "11px",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
};

// Lockup is 837x240; keep that aspect ratio at a small email-friendly size.
const LOGO_HEIGHT = 18;
const LOGO_WIDTH = Math.round((837 / 240) * LOGO_HEIGHT);

export function EmailFooter() {
  return (
    <div style={footer}>
      <Text style={footerText}>
        © {new Date().getFullYear()} AIssist. All rights reserved.
      </Text>
      <Text style={footerText}>AI-assisted tasks, without the noise.</Text>
      <div style={byline}>
        <Text style={bylineLabel}>by</Text>
        {/* Email clients render SVG poorly, so this is a PNG at an absolute
            URL (NEXT_PUBLIC_APP_URL / BETTER_AUTH_URL) rather than a local
            /brand path — email images can't resolve relative to the app. */}
        <Img
          src={wemaadEmailLogoUrl()}
          width={LOGO_WIDTH}
          height={LOGO_HEIGHT}
          alt="WeMaAd"
        />
      </div>
    </div>
  );
}
