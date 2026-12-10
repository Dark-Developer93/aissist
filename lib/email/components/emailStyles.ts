/** AIssist brand tokens for transactional email (inline styles only). */
export const colors = {
  ink: "#19140F",
  cream: "#FAF6EE",
  paper: "#FFFFFF",
  accent: "#EEA02B",
  accentDark: "#934D10",
  muted: "#6B5F57",
  border: "#E8E0D4",
} as const;

export const main = {
  fontFamily:
    '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif',
  lineHeight: 1.6,
  color: colors.ink,
  backgroundColor: colors.cream,
};

export const container = {
  maxWidth: "560px",
  margin: "0 auto",
  padding: "32px 24px",
  backgroundColor: colors.paper,
  borderRadius: "12px",
  border: `1px solid ${colors.border}`,
};

export const content = {
  padding: "0 8px",
};

export const heading = {
  fontSize: "28px",
  fontWeight: 600,
  margin: "8px 0 16px",
  color: colors.ink,
  letterSpacing: "-0.02em",
};

export const text = {
  margin: "16px 0",
  color: colors.ink,
  fontSize: "16px",
};

export const mutedText = {
  margin: "12px 0",
  color: colors.muted,
  fontSize: "14px",
};

export const button = {
  display: "inline-block",
  padding: "12px 28px",
  backgroundColor: colors.ink,
  color: colors.cream,
  textDecoration: "none",
  borderRadius: "8px",
  fontWeight: 600,
  fontSize: "15px",
  margin: "8px 0",
};

export const buttonWrap = {
  textAlign: "center" as const,
  margin: "28px 0",
};

export const notice = {
  backgroundColor: colors.cream,
  borderLeft: `4px solid ${colors.accent}`,
  padding: "14px 16px",
  margin: "24px 0",
  borderRadius: "0 8px 8px 0",
  fontSize: "14px",
  color: colors.ink,
};
