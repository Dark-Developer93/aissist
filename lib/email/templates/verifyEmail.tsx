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

export interface VerifyEmailProps {
  name?: string;
  url: string;
}

export default function VerifyEmail({ name, url }: VerifyEmailProps) {
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi,";
  return (
    <Html>
      <Head />
      <Preview>Verify your email for AIssist</Preview>
      <Body style={main}>
        <Container style={container}>
          <EmailHeader />
          <Section style={content}>
            <Heading style={heading}>Confirm your email</Heading>
            <Text style={text}>{greeting}</Text>
            <Text style={text}>
              Thanks for joining AIssist. Confirm your email address to finish
              setting up your account.
            </Text>
            <Section style={buttonWrap}>
              <Button style={button} href={url}>
                Verify email
              </Button>
            </Section>
            <Text style={mutedText}>
              This link expires soon. If the button doesn&apos;t work, paste
              this URL into your browser:
            </Text>
            <Text style={mutedText}>{url}</Text>
            <div style={notice}>
              <Text style={{ margin: 0 }}>
                If you didn&apos;t create an AIssist account, you can ignore
                this message.
              </Text>
            </div>
            <EmailFooter />
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
