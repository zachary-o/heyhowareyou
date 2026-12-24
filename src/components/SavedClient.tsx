"use client";

import SavedOpener from "@/components/SavedOpener";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { MAX_SAVED_SEARCH_LENGTH } from "@/consts";
import { startGlobalLoading, stopGlobalLoading } from "@/lib/loading-events";
import type { OpenerType, SavedPageData, SavedSort, SavedTab } from "@/types";
import { AlertCircle, ChevronDown, Info, Search, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

type PendingModalAction =
  | { kind: "delete_opener"; opener: OpenerType }
  | { kind: "remove_bookmark"; opener: OpenerType };

const SORT_OPTIONS: { value: SavedSort; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "score_desc", label: "Highest score" },
  { value: "score_asc", label: "Lowest score" },
];

function buildSavedHref(params: {
  tab: SavedTab;
  q: string;
  sort: SavedSort;
  page: number;
}): string {
  const sp = new URLSearchParams();
  if (params.tab !== "my") sp.set("tab", params.tab);
  if (params.q.trim().length > 0) sp.set("q", params.q.trim());
  if (params.sort !== "newest") sp.set("sort", params.sort);
  if (params.page > 1) sp.set("page", String(params.page));

  const query = sp.toString();
  return query ? `/saved?${query}` : "/saved";
}

export default function SavedClient({ data }: { data: SavedPageData }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [searchValue, setSearchValue] = useState(data.q);
  const [prevDataQ, setPrevDataQ] = useState(data.q);
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [pendingAction, setPendingAction] =
    useState<PendingModalAction | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [actionError, setActionError] = useState("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wasPendingRef = useRef(false);

  if (prevDataQ !== data.q) {
    setPrevDataQ(data.q);
    if (!isSearchFocused) {
      setSearchValue(data.q);
    }
  }

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (wasPendingRef.current) stopGlobalLoading();
    };
  }, []);

  useEffect(() => {
    if (wasPendingRef.current && !isPending) {
      stopGlobalLoading();
    }
    wasPendingRef.current = isPending;
  }, [isPending]);

  const navigateWithParams = (next: {
    tab?: SavedTab;
    q?: string;
    sort?: SavedSort;
    page?: number;
  }) => {
    const href = buildSavedHref({
      tab: next.tab ?? data.tab,
      q: next.q ?? data.q,
      sort: next.sort ?? data.sort,
      page: next.page ?? data.page,
    });

    startGlobalLoading();
    startTransition(() => {
      router.replace(href, { scroll: false });
    });
  };

  const handleTabChange = (nextTab: SavedTab) => {
    if (nextTab === data.tab) return;
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSearchValue("");
    navigateWithParams({ tab: nextTab, q: "", page: 1 });
  };

  const handleSearchChange = (value: string) => {
    const clipped = value.slice(0, MAX_SAVED_SEARCH_LENGTH);
    setSearchValue(clipped);

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      navigateWithParams({ q: clipped.trim(), page: 1 });
    }, 300);
  };

  const handleSearchSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (debounceRef.current) clearTimeout(debounceRef.current);
    navigateWithParams({ q: searchValue.trim(), page: 1 });
  };

  const handleClearSearch = () => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    setSearchValue("");
    navigateWithParams({ q: "", page: 1 });
  };

  const handleSortChange = (nextSort: SavedSort) => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    navigateWithParams({
      q: searchValue.trim(),
      sort: nextSort,
      page: 1,
    });
  };

  const handleModalOpenChange = (open: boolean) => {
    if (!open && !isSubmitting) {
      setPendingAction(null);
      setActionError("");
    }
  };

  const handleConfirmAction = async () => {
    if (!pendingAction || isSubmitting) return;

    setIsSubmitting(true);
    setActionError("");

    const isDeleteOpener = pendingAction.kind === "delete_opener";
    const endpoint = isDeleteOpener ? "/api/opener" : "/api/bookmark";
    const payload = isDeleteOpener
      ? { id: pendingAction.opener.id }
      : { opener_id: pendingAction.opener.id };

    try {
      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(
          body.error ||
            (isDeleteOpener
              ? "Failed to delete opener."
              : "Failed to remove bookmark.")
        );
      }

      setPendingAction(null);
      startGlobalLoading();
      startTransition(() => {
        router.refresh();
      });
    } catch (e: unknown) {
      const message =
        e instanceof Error
          ? e.message
          : "Something went wrong. Please try again.";
      setActionError(message);
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isBookmarkedTab = data.tab === "bookmarked";
  const hasSearch = data.q.length > 0;

  return (
    <div className="relative z-10 w-full max-w-lg pt-10 md:pt-16 pb-12">
      {/* Header */}
      <div className="mb-6">
        <h1
          className="text-2xl font-bold text-white"
          style={{ fontFamily: "var(--font-serif)", letterSpacing: "-0.03em" }}
        >
          Saved Openers
        </h1>
        <p className="text-white/35 text-xs mt-1">
          Manage your own openers and saved favorites from Top Openers.
        </p>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Saved opener sections"
        className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border border-white/10 bg-white/4 mb-5"
      >
        {(
          [
            { id: "my" as const, label: "My Openers", count: data.myCount },
            {
              id: "bookmarked" as const,
              label: "Bookmarked",
              count: data.bookmarkedCount,
            },
          ] as const
        ).map((tabItem) => {
          const active = data.tab === tabItem.id;
          return (
            <button
              key={tabItem.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleTabChange(tabItem.id)}
              className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-all cursor-pointer ${
                active
                  ? "bg-white/10 text-white shadow-sm"
                  : "text-white/45 hover:text-white/75 hover:bg-white/5"
              }`}
            >
              <span className="truncate">{tabItem.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
                  active
                    ? "bg-white/15 text-white/85"
                    : "bg-white/5 text-white/35"
                }`}
              >
                {tabItem.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search + Sort controls */}
      <div className="flex flex-col sm:flex-row gap-2.5 mb-5">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search
            size={15}
            aria-hidden="true"
            className="absolute left-3 top-1/2 -translate-y-1/2 text-white/35 pointer-events-none"
          />
          <Input
            type="text"
            value={searchValue}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search openers..."
            aria-label="Search openers"
            maxLength={MAX_SAVED_SEARCH_LENGTH}
            className="h-10 pl-9 pr-9 rounded-xl border-white/10 bg-white/4 text-sm text-white placeholder:text-white/30 focus-visible:border-white/25 focus-visible:ring-0"
          />
          {searchValue.length > 0 && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-white/35 hover:text-white/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </form>

        <div className="relative w-full sm:w-auto">
          <select
            aria-label="Sort openers"
            value={data.sort}
            onChange={(e) => handleSortChange(e.target.value as SavedSort)}
            className="h-10 w-full appearance-none pl-3.5 pr-9 rounded-xl border border-white/10 bg-white/4 text-xs font-medium text-white/80 hover:border-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/30 transition-colors cursor-pointer"
            style={{ backgroundColor: "var(--bg-surface-elevated)" }}
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-white/45"
          />
        </div>
      </div>

      {/* Author Variant B notice */}
      {!isBookmarkedTab && data.myCount > 0 && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-white/10 bg-white/4 text-white/50 text-xs leading-relaxed mb-5">
          <Info
            size={14}
            aria-hidden="true"
            className="shrink-0 mt-0.5 text-pink-400/80"
          />
          <p>
            Making an opener private removes it from Explore, while users who
            already bookmarked it keep access unless you delete it permanently.
          </p>
        </div>
      )}

      {/* Content states */}
      {isPending ? (
        <div
          aria-label="Loading openers"
          className="flex flex-col gap-4"
        >
          {[0, 1, 2].map((index) => (
            <Skeleton
              key={index}
              className="h-36 w-full rounded-2xl bg-white/5"
            />
          ))}
        </div>
      ) : data.error ? (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-6 text-center space-y-3">
          <AlertCircle
            size={24}
            aria-hidden="true"
            className="mx-auto text-red-400/80"
          />
          <p className="text-sm text-white/75">
            Failed to load your saved openers.
          </p>
          <p className="text-xs text-red-400/75">{data.error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.refresh()}
            className="border-white/15 bg-white/5 text-white/80 hover:bg-white/10 cursor-pointer"
          >
            Try again
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        hasSearch ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-white/10 bg-white/4">
            <p className="text-3xl mb-3">🔍</p>
            <p
              className="text-white/70 text-lg mb-2"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              No matching openers found
            </p>
            <p className="text-white/35 text-sm mb-5">
              Try a different keyword or clear the search filter.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={handleClearSearch}
              className="border-white/15 bg-white/5 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              Clear search
            </Button>
          </div>
        ) : isBookmarkedTab ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-white/10 bg-white/4">
            <p className="text-4xl mb-3">🔖</p>
            <p
              className="text-white/70 text-lg mb-2"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              No bookmarks yet
            </p>
            <p className="text-white/35 text-sm mb-5">
              Browse top openers and save the ones you like.
            </p>
            <Link
              href="/explore"
              className="inline-block text-xs text-white/60 hover:text-white/90 transition-colors px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5"
            >
              Browse Top Openers →
            </Link>
          </div>
        ) : (
          <div className="text-center py-12 px-4 rounded-2xl border border-white/10 bg-white/4">
            <p className="text-4xl mb-3">📭</p>
            <p
              className="text-white/70 text-lg mb-2"
              style={{ fontFamily: "var(--font-serif)" }}
            >
              No saved openers yet
            </p>
            <p className="text-white/35 text-sm mb-5">
              Rate an opener and save the good ones here.
            </p>
            <Link
              href="/"
              className="inline-block text-xs text-white/60 hover:text-white/90 transition-colors px-4 py-2 rounded-xl border border-white/10 hover:bg-white/5"
            >
              Rate an opener →
            </Link>
          </div>
        )
      ) : (
        <div className="flex flex-col gap-4">
          {data.items.map((opener) => (
            <SavedOpener
              key={opener.id}
              opener={opener}
              isBookmarked={isBookmarkedTab}
              onRequestDelete={
                !isBookmarkedTab
                  ? (target) => {
                      setActionError("");
                      setPendingAction({
                        kind: "delete_opener",
                        opener: target,
                      });
                    }
                  : undefined
              }
              onRequestRemoveBookmark={
                isBookmarkedTab
                  ? (target) => {
                      setActionError("");
                      setPendingAction({
                        kind: "remove_bookmark",
                        opener: target,
                      });
                    }
                  : undefined
              }
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {data.totalPages > 1 && (
        <div className="mt-8 flex items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            disabled={data.page <= 1 || isPending}
            onClick={() => {
              if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
              }
              navigateWithParams({ q: searchValue.trim(), page: data.page - 1 });
            }}
            className="border-white/10 bg-white/4 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            ← Previous
          </Button>
          <span className="text-xs text-white/35">
            Page {data.page} of {data.totalPages} · {data.totalCount} total
          </span>
          <Button
            type="button"
            variant="outline"
            disabled={data.page >= data.totalPages || isPending}
            onClick={() => {
              if (debounceRef.current) {
                clearTimeout(debounceRef.current);
                debounceRef.current = null;
              }
              navigateWithParams({ q: searchValue.trim(), page: data.page + 1 });
            }}
            className="border-white/10 bg-white/4 text-white/75 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            Next →
          </Button>
        </div>
      )}

      {/* Shared confirmation Dialog */}
      <Dialog
        open={pendingAction !== null}
        onOpenChange={handleModalOpenChange}
      >
        <DialogContent className="p-0 border-0 shadow-none bg-transparent max-w-sm w-full">
          <div
            className="rounded-2xl border overflow-hidden shadow-2xl shadow-black/50 backdrop-blur-xl p-6 space-y-4"
            style={{
              backgroundColor: "var(--bg-surface-elevated)",
              borderColor: "var(--border-glass)",
            }}
          >
            {pendingAction?.kind === "delete_opener" ? (
              <>
                <DialogTitle
                  className="text-white/90 text-lg font-bold"
                  style={{
                    fontFamily: "var(--font-serif)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  Delete opener permanently?
                </DialogTitle>
                <DialogDescription className="text-white/55 text-xs leading-relaxed">
                  This is an irreversible action. Your opener, its feedback and
                  stats, and all bookmarks to it from other users will be
                  permanently deleted. Any Flames you already earned stay in
                  your balance.
                </DialogDescription>
              </>
            ) : pendingAction?.kind === "remove_bookmark" ? (
              <>
                <DialogTitle
                  className="text-white/90 text-lg font-bold"
                  style={{
                    fontFamily: "var(--font-serif)",
                    letterSpacing: "-0.02em",
                  }}
                >
                  Remove from bookmarks?
                </DialogTitle>
                <DialogDescription className="text-white/55 text-xs leading-relaxed">
                  This opener will be removed from your Bookmarked list.
                  {!pendingAction.opener.is_public &&
                    " Note: the author has already hidden this opener from Explore, so you won't be able to find or add it back from there."}
                </DialogDescription>
              </>
            ) : null}

            {actionError && (
              <p className="text-xs text-red-400/80">{actionError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => handleModalOpenChange(false)}
                className="border-white/10 bg-white/5 text-white/70 hover:bg-white/10 hover:text-white cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSubmitting}
                onClick={() => void handleConfirmAction()}
                className="bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30 cursor-pointer"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 border border-red-200/40 border-t-red-200 rounded-full animate-spin" />
                    {pendingAction?.kind === "delete_opener"
                      ? "Deleting..."
                      : "Removing..."}
                  </span>
                ) : pendingAction?.kind === "delete_opener" ? (
                  "Delete permanently"
                ) : (
                  "Remove bookmark"
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
