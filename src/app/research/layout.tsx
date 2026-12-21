
import { Suspense } from "react";
import ResearchAccessGate from "@/components/auth/research-access-gate";

function LoadingResearchWorkspace() {
  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <div className="flex items-center gap-3 text-sm text-slate-400">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#31576a] border-t-[#8bd8e8]" />
        Verifying researcher access...
      </div>
    </div>
  );
}

export default function ResearchLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <Suspense fallback={<LoadingResearchWorkspace />}>
      <ResearchAccessGate>{children}</ResearchAccessGate>
    </Suspense>
  );
}
