import { Skeleton } from "@/components/ui/skeleton";

export default function SavedLoading() {
  return (
    <div className="relative z-10 w-full max-w-lg pt-10 md:pt-16 pb-12">
      <div className="mb-6 space-y-2">
        <Skeleton className="h-8 w-44 bg-white/10" />
        <Skeleton className="h-3.5 w-72 bg-white/5" />
      </div>

      <Skeleton className="h-11 w-full rounded-2xl bg-white/5 mb-5" />

      <div className="flex gap-2.5 mb-5">
        <Skeleton className="h-10 flex-1 rounded-xl bg-white/5" />
        <Skeleton className="h-10 w-32 rounded-xl bg-white/5" />
      </div>

      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-36 w-full rounded-2xl bg-white/5" />
        ))}
      </div>
    </div>
  );
}
