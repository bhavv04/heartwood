"use client";

import { useState } from "react";
import { FaCheck, FaEnvelope } from "react-icons/fa6";

export default function CopyEmail({
  email,
  className,
}: {
  email: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  const Icon = copied ? FaCheck : FaEnvelope;

  async function copy() {
    await navigator.clipboard.writeText(email);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label="copy email"
      title={copied ? "copied!" : "copy email"}
      className={className}
    >
      <Icon aria-hidden="true" className="size-4" />
      <span role="status" className="sr-only">
        {copied ? "email copied" : ""}
      </span>
    </button>
  );
}
