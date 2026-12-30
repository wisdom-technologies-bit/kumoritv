"use client";

import FriendlyError from "@/components/friendly-error";

export default function BrowseError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <FriendlyError title="The catalogue needs a moment." message="Anime listings couldn’t be loaded just now. Please retry, or head back home while we get things ready." reset={reset}/>;
}
