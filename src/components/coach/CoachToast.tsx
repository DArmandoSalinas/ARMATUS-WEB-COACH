"use client";

export function CoachToast({
  message,
  tone = "ok",
}: {
  message: string | null;
  tone?: "ok" | "error";
}) {
  if (!message) return null;
  return (
    <div
      className={`coach-toast${tone === "error" ? " coach-toast--error" : ""}`}
      role="status"
    >
      {message}
    </div>
  );
}
