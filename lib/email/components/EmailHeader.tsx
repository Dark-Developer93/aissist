import { Heading, Text } from "@react-email/components";

import { colors } from "./emailStyles";

const brand = {
  fontSize: "14px",
  letterSpacing: "0.12em",
  textTransform: "uppercase" as const,
  color: colors.accentDark,
  fontWeight: 700,
  margin: "0 0 4px",
};

const tagline = {
  margin: "0 0 20px",
  color: colors.muted,
  fontSize: "13px",
};

export function EmailHeader() {
  return (
    <>
      <Heading as="h2" style={brand}>
        AIssist
      </Heading>
      <Text style={tagline}>Your tasks, sharpened by AI</Text>
    </>
  );
}
