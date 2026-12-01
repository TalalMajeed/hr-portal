"use client";

import { useRef } from "react";
import { KeyRound, Phone, UserRound } from "lucide-react";
import type { ActionState } from "@/lib/action-state";
import { Field, FormGrid, Input, Select } from "@/components/ui/field";
import { Wizard, type WizardStep } from "@/components/ui/wizard";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  timezones: { value: string; label: string }[];
  /** Page to return to once the account is verified and signed in. */
  next?: string;
};

/** B1: candidate sign-up in three short steps and a review. */
export function RegisterForm({ action, timezones, next = "" }: Props) {
  const password = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLInputElement>(null);
  const guessed = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "Asia/Karachi";
  const tzDefault = timezones.some((t) => t.value === guessed) ? guessed : "Asia/Karachi";
  const checkMatch = () => {
    const same = !confirm.current?.value || confirm.current.value === password.current?.value;
    confirm.current?.setCustomValidity(same ? "" : "The passwords don't match.");
  };

  const steps: WizardStep[] = [
    {
      key: "you",
      title: "About you",
      description: "Your name as it appears on your documents, and the email you'll sign in with.",
      icon: <UserRound />,
      content: (
        <>
          <Field label="Full name" htmlFor="name" required>
            <Input placeholder="For example: Ayesha Khan" id="name" name="name" autoComplete="name" required minLength={2} />
          </Field>
          <Field label="Email" htmlFor="email" hint="We'll send a verification link here" required>
            <Input placeholder="name@example.com" id="email" name="email" type="email" autoComplete="email" required />
          </Field>
        </>
      ),
    },
    {
      key: "contact",
      title: "Contact",
      description: "How DU HR can reach you, and the time zone for interview times.",
      icon: <Phone />,
      content: (
        <>
          <Field label="Mobile number" htmlFor="phone" hint="With country code" required>
            <Input
              placeholder="+92 300 1234567"
              id="phone"
              name="phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              required
              pattern="\+?[0-9 ()\-]{7,20}"
              title="A mobile number with country code, such as +92 300 1234567"
            />
          </Field>
          <FormGrid>
            <Field label="Country of residence" htmlFor="country">
              <Input placeholder="For example: Pakistan" id="country" name="country" autoComplete="country-name" defaultValue="Pakistan" />
            </Field>
            <Field label="Time zone" htmlFor="timezone">
              <Select id="timezone" name="timezone" defaultValue={tzDefault}>
                {timezones.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </Select>
            </Field>
          </FormGrid>
        </>
      ),
    },
    {
      key: "password",
      title: "Password",
      description: "Choose a password of at least 8 characters.",
      icon: <KeyRound />,
      content: (
        <>
          <Field label="Password" htmlFor="password" required>
            <Input
              ref={password}
              placeholder="At least 8 characters"
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              required
              onChange={checkMatch}
            />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" required>
            <Input ref={confirm} placeholder="Type the password again" id="confirm" name="confirm" type="password" autoComplete="new-password" required onChange={checkMatch} />
          </Field>
        </>
      ),
    },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-line bg-white">
      <Wizard
        action={action}
        steps={steps}
        hiddenFields={<input type="hidden" name="next" value={next} />}
        submitLabel="Create account"
        pendingLabel="Creating account…"
        reviewDescription="Check your details, then create your account. We'll email you a link to verify it."
      />
    </div>
  );
}
