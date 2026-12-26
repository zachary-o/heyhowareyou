import { Skeleton } from "@/components/ui/skeleton";

export default function SavedLoading() {
  return (
    <div className="w-full">
      <div className="mb-8 space-y-3">
        <Skeleton className="h-10 w-48 bg-bg-bubble" />
        <Skeleton className="h-4 w-80 max-w-full bg-bg-bubble" />
      </div>

      <Skeleton className="h-12 w-full rounded-2xl bg-bg-bubble mb-5" />

      <div className="flex gap-2.5 mb-5">
        <Skeleton className="h-10 flex-1 rounded-xl bg-bg-bubble" />
        <Skeleton className="h-10 w-32 rounded-xl bg-bg-bubble" />
      </div>

      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-36 w-full rounded-2xl bg-bg-bubble" />
        ))}
      </div>
    </div>
  );
}
