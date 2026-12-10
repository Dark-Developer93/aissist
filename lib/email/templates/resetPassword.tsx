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

export interface ResetPasswordProps {
  name?: string;
  url: string;
}

export default function ResetPasswordEmail({ name, url }: ResetPasswordProps) {
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi,";
  return (
    <Html>
      <Head />
      <Preview>Reset your AIssist password</Preview>
      <Body style={main}>
        <Container style={container}>
          <EmailHeader />
          <Section style={content}>
            <Heading style={heading}>Reset your password</Heading>
            <Text style={text}>{greeting}</Text>
            <Text style={text}>
              We received a request to reset the password for your AIssist
              account. Choose a new one with the button below.
            </Text>
            <Section style={buttonWrap}>
              <Button style={button} href={url}>
                Choose a new password
              </Button>
            </Section>
            <Text style={mutedText}>
              This link expires soon. If the button doesn&apos;t work, paste
              this URL into your browser:
            </Text>
            <Text style={mutedText}>{url}</Text>
            <div style={notice}>
              <Text style={{ margin: 0 }}>
                If you didn&apos;t ask to reset your password, you can safely
                ignore this email — your password will stay the same.
              </Text>
            </div>
            <EmailFooter />
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
