"use client";

import { INITIAL_CREDITS } from "@/consts";
import { SignInButton } from "@clerk/nextjs";
import { FlameIcon } from "./FlameIcon";
import { Button } from "./ui/button";

export default function SavedGuestCta() {
  return (
    <SignInButton mode="modal">
      <Button type="button" variant="flame" size="lg">
        Sign in to open My Openers · {INITIAL_CREDITS}
        <FlameIcon size={14} />
      </Button>
    </SignInButton>
  );
}
