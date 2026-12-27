"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { ResetKind } from "@/lib/reset";
import type { State, User, View } from "@/lib/types";

export type ModalSpec = {
  title: string;
  body: ReactNode;
  /** Return false to keep the modal open (e.g. a validation message was shown). */
  submit: (fd: FormData) => boolean | void;
  okLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
};

export type YearCtx = {
  S: State;
  user: User;
  view: View;
  sync: string;
  openGoals: Set<string>;
  update: (fn: (d: State) => void) => State;
  replaceState: (s: State) => void;
  nav: (v: View) => void;
  openModal: (m: ModalSpec) => void;
  toast: (msg: string) => void;
  toggleGoal: (id: string) => void;
  markHabit: (id: string, force?: boolean, day?: string) => void;
  skipHabit: (id: string, day: string) => void;
  openCheckIn: () => void;
  toggleStep: (gid: string, sid: string) => void;
  claimTreat: (id: string) => void;
  askPermission: (loud?: boolean) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** Starts again from day 1 and opens Today. Throws when it is refused. */
  resetPlan: (kind: ResetKind, code: string) => Promise<void>;
  /** Opens the "enter code + new password" window; send the code first. */
  openReset: () => void;
};

export const YearContext = createContext<YearCtx | null>(null);

export function useYear() {
  const ctx = useContext(YearContext);
  if (!ctx) throw new Error("useYear must be used inside <YearApp>");
  return ctx;
}
