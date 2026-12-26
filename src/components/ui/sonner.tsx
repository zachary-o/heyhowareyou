"use client";

import "sonner/dist/styles.css";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="light"
      position="top-right"
      mobileOffset={{ top: 68 }}
      duration={5000}
      closeButton
      richColors
      toastOptions={{
        classNames: {
          toast:
            "rounded-xl border border-border-subtle bg-bg-surface text-text-primary shadow-lg shadow-[#2a1714]/10",
        },
      }}
      {...props}
    />
  );
}
