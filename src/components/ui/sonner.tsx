"use client";

import "sonner/dist/styles.css";
import { Toaster as Sonner, type ToasterProps } from "sonner";

export function Toaster({ ...props }: ToasterProps) {
  return (
    <Sonner
      theme="dark"
      position="top-right"
      mobileOffset={{ top: 64 }}
      duration={5000}
      closeButton
      richColors
      toastOptions={{
        classNames: {
          toast: "rounded-xl shadow-2xl shadow-black/60",
        },
      }}
      {...props}
    />
  );
}
