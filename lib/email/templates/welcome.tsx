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
  text,
} from "../components/emailStyles";

export interface WelcomeEmailProps {
  name?: string;
  url: string;
}

export default function WelcomeEmail({ name, url }: WelcomeEmailProps) {
  const greeting = name?.trim() ? `Hi ${name.trim()},` : "Hi,";
  return (
    <Html>
      <Head />
      <Preview>Welcome to AIssist</Preview>
      <Body style={main}>
        <Container style={container}>
          <EmailHeader />
          <Section style={content}>
            <Heading style={heading}>Welcome to AIssist</Heading>
            <Text style={text}>{greeting}</Text>
            <Text style={text}>
              Your account is ready. Capture tasks from chat or voice, plan your
              day, and keep work moving — with AI that stays out of the way
              until you need it.
            </Text>
            <Section style={buttonWrap}>
              <Button style={button} href={url}>
                Open AIssist
              </Button>
            </Section>
            <Text style={mutedText}>
              Tip: start in Today, then try Plan my day when your list grows.
            </Text>
            <EmailFooter />
          </Section>
        </Container>
      </Body>
    </Html>
  );
}
