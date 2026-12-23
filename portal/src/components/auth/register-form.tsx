"use client";

import { useRef } from "react";
import type { ActionState } from "@/lib/action-state";
import { ActionForm } from "@/components/ui/action-form";
import { Field, Input } from "@/components/ui/field";
import { SubmitButton } from "@/components/ui/submit-button";

type Props = {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  /** Page to return to once the account is verified and signed in. */
  next?: string;
};

/** B1: candidate sign-up. Only what an account needs; the application form asks for the rest. */
export function RegisterForm({ action, next = "" }: Props) {
  const password = useRef<HTMLInputElement>(null);
  const confirm = useRef<HTMLInputElement>(null);
  const checkMatch = () => {
    const same = !confirm.current?.value || confirm.current.value === password.current?.value;
    confirm.current?.setCustomValidity(same ? "" : "The passwords don't match.");
  };

  return (
    <ActionForm
      action={(prev, fd) => {
        // Interview times are shown in this zone too. Read when sending, so the server and browser render the same form.
        fd.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        return action(prev, fd);
      }}
      className="grid gap-4"
      keepValues
    >
      <input type="hidden" name="next" value={next} />
      <Field label="Full name" htmlFor="name" required>
        <Input placeholder="For example: Ayesha Khan" id="name" name="name" autoComplete="name" required minLength={2} />
      </Field>
      <Field label="Email" htmlFor="email" hint="We'll send a verification link here" required>
        <Input placeholder="name@example.com" id="email" name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label="Password" htmlFor="password" required>
        <Input ref={password} placeholder="At least 8 characters" id="password" name="password" type="password" autoComplete="new-password" minLength={8} required onChange={checkMatch} />
      </Field>
      <Field label="Confirm password" htmlFor="confirm" required>
        <Input ref={confirm} placeholder="Type the password again" id="confirm" name="confirm" type="password" autoComplete="new-password" required onChange={checkMatch} />
      </Field>
      <SubmitButton pendingText="Creating account…" className="w-full">
        Create account
      </SubmitButton>
    </ActionForm>
  );
}
