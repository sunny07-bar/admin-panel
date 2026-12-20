import React from "react";
import Alert from "@/components/ui/alert/Alert";

interface AccessibilityNoticeProps {
  message: string;
  title?: string;
}

export function AccessibilityNotice({
  message,
  title = "ADA Accessibility Requirement",
}: AccessibilityNoticeProps) {
  return <Alert variant="info" title={title} message={message} />;
}

interface ValidationErrorSummaryProps {
  errors: Record<string, string>;
}

export function ValidationErrorSummary({ errors }: ValidationErrorSummaryProps) {
  const messages = Object.values(errors).filter(Boolean);
  if (messages.length === 0) return null;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="rounded-xl border border-error-500 bg-error-50 p-4 text-sm text-error-700 dark:border-error-500/40 dark:bg-error-500/15 dark:text-error-300"
    >
      <p className="font-semibold">Please fix the following before saving:</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {messages.map((msg, idx) => (
          <li key={idx}>{msg}</li>
        ))}
      </ul>
    </div>
  );
}
