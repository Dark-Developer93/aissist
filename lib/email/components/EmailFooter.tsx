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

const bylineTable = {
  margin: "16px auto 0",
};

const bylineLabelCell = {
  paddingBottom: "6px",
};

const bylineLabel = {
  margin: 0,
  color: colors.muted,
  fontSize: "11px",
  letterSpacing: "0.08em",
  textTransform: "uppercase" as const,
};

// Lockup is 837x240 (3.49:1). Sized for ~100-110px wide so the wordmark
// inside the image stays legible, not just the icon.
const LOGO_HEIGHT = 30;
const LOGO_WIDTH = Math.round((837 / 240) * LOGO_HEIGHT);

export function EmailFooter() {
  return (
    <div style={footer}>
      <Text style={footerText}>
        © {new Date().getFullYear()} AIssist. All rights reserved.
      </Text>
      <Text style={footerText}>AI-assisted tasks, without the noise.</Text>
      {/* table + align="center" (not flex/text-align on a div) so the logo
          centers under "BY" in Outlook and Gmail, not just modern clients. */}
      <table
        role="presentation"
        align="center"
        cellPadding={0}
        cellSpacing={0}
        style={bylineTable}
      >
        <tbody>
          <tr>
            <td align="center" style={bylineLabelCell}>
              <Text style={bylineLabel}>by</Text>
            </td>
          </tr>
          <tr>
            <td align="center">
              {/* Email clients render SVG poorly, so this is a PNG at an
                  absolute URL (NEXT_PUBLIC_APP_URL / BETTER_AUTH_URL)
                  rather than a local /brand path — email images can't
                  resolve relative to the app. */}
              <Img
                src={wemaadEmailLogoUrl()}
                width={LOGO_WIDTH}
                height={LOGO_HEIGHT}
                alt="WeMaAd"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
