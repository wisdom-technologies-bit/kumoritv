"use client";

import FriendlyError from "@/components/friendly-error";

export default function AnimeError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FriendlyError title="This anime page isn’t ready." message="We couldn’t load the details or episode information. Try again in a moment." reset={reset}/>;
}
