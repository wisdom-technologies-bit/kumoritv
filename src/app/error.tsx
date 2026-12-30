"use client";

import FriendlyError from "@/components/friendly-error";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FriendlyError reset={reset}/>;
}
