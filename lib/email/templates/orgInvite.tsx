import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Preview,
  Section,
  Text,
} from "@react-email/components";

import { EmailFooter } from "../components/EmailFooter";
import { EmailHeader } from "../components/EmailHeader";
import {
  button,
  buttonWrap,
  container,
  content,
  heading,
  main,
  mutedText,
  notice,
  text,
} from "../components/emailStyles";

export interface OrgInviteEmailProps {
  name?: string;
  orgName: string;
  inviterName?: string;
  url: string;
  role: string;
}

export default function OrgInviteEmail({
  name,
  orgName,
  inviterName,
  url,
  role,
}: OrgInviteEmailProps) {
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi,";
  const who = inviterName?.trim() || "Someone";
  return (
    <Html>
      <Head />
      <Preview>{`Join ${orgName} on AIssist`}</Preview>
      <Body style={main}>
        <Container style={container}>
          <EmailHeader />
          <Section style={content}>
            <Heading style={heading}>You&apos;re invited</Heading>
            <Text style={text}>{greeting}</Text>
            <Text style={text}>
              {who} invited you to join <strong>{orgName}</strong> on AIssist as
              a {role}.
            </Text>
            <Section style={buttonWrap}>
              <Button style={button} href={url}>
                Accept invite
              </Button>
            </Section>
            <Text style={mutedText}>
              This invite expires in 7 days. If the button doesn&apos;t work,
              paste this URL into your browser:
            </Text>
            <Text style={mutedText}>{url}</Text>
            <div style={notice}>
              <Text style={{ margin: 0 }}>
                If you weren&apos;t expecting this, you can ignore this message.
              </Text>
            </div>
            <EmailFooter />
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
