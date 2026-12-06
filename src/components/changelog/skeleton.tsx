import * as React from "react";
import { PageContainer } from "../shell/page-container";
import { Skeleton } from "../skeleton";

/** The page's shape while data loads: `export default ChangelogSkeleton` from the route's loading.tsx. */
export function ChangelogSkeleton() {
  return (
    <PageContainer bleed aria-busy="true">
      <div className="flex flex-col gap-4">
        <div className="overflow-clip rounded-xl bg-card px-5 pb-2.5 pt-3.5 shadow-card">
          <div className="flex h-8 items-center justify-between">
            <Skeleton className="h-6 w-36" />
            <Skeleton className="h-8 w-44 rounded-md" />
          </div>
          <div className="mt-2.5 flex h-[166px] flex-row-reverse gap-1 overflow-hidden pl-10">
            {Array.from({ length: 90 }, (_, i) => (
              <Skeleton key={i} className="w-3.5 flex-none self-end" height={8 + ((i * 37) % 100)} />
            ))}
          </div>
        </div>
        <div className="overflow-clip rounded-xl bg-card shadow-card">
          <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5">
            <Skeleton className="h-8 w-60 rounded-md" />
            <Skeleton className="h-8 w-[420px] max-w-full rounded-md" />
            <Skeleton className="h-8 w-64 rounded-md" />
            <Skeleton className="ml-auto h-8 w-28 rounded-md" />
          </div>
          <Skeleton className="h-9 w-full rounded-none" />
          {Array.from({ length: 12 }, (_, i) => (
            <div key={i} className="flex min-h-[50px] items-center gap-4 border-b border-border px-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 flex-1" />
              <Skeleton className="hidden h-3 w-24 md:block" />
              <Skeleton className="h-3 w-12" />
            </div>
          ))}
        </div>
      </div>
    </PageContainer>
  );
}
