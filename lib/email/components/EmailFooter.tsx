import { Text } from "@react-email/components";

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

export function EmailFooter() {
  return (
    <div style={footer}>
      <Text style={footerText}>
        © {new Date().getFullYear()} AIssist. All rights reserved.
      </Text>
      <Text style={footerText}>AI-assisted tasks, without the noise.</Text>
    </div>
  );
}
