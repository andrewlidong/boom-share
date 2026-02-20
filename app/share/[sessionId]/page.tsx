import { Suspense } from "react";
import ShareClient from "./ShareClient";

interface Props {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ sharing?: string }>;
}

export default async function SharePage({ params, searchParams }: Props) {
  const { sessionId } = await params;
  const { sharing } = await searchParams;

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-950 flex items-center justify-center text-gray-500">
          Loading…
        </div>
      }
    >
      <ShareClient sessionId={sessionId} isSharing={sharing === "true"} />
    </Suspense>
  );
}
