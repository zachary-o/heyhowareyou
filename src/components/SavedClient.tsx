"use client";

import { PageHeader } from "@/components/PageHeader";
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
import { MAX_SAVED_SEARCH_LENGTH, MIN_PUBLIC_SCORE } from "@/consts";
import { startGlobalLoading, stopGlobalLoading } from "@/lib/loading-events";
import type { OpenerType, SavedPageData, SavedSort, SavedTab } from "@/types";
import {
  AlertCircle,
  Bookmark,
  ChevronDown,
  Inbox,
  Info,
  Search,
  Sparkles,
  X,
} from "lucide-react";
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

  const isMyTab = data.tab === "my";
  const isAiTab = data.tab === "ai";
  const isBookmarkedTab = data.tab === "bookmarked";
  const hasSearch = data.q.length > 0;

  return (
    <div className="w-full">
      <PageHeader
        title="My Openers"
        subtitle="Manage your own openers, personal AI rewrites, and saved favorites from Top Openers."
      />

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Saved opener sections"
        className="grid grid-cols-3 gap-1 sm:gap-1.5 p-1 rounded-2xl border border-border-bubble bg-bg-subtle mb-5"
      >
        {(
          [
            { id: "my" as const, label: "My Own", count: data.myCount },
            { id: "ai" as const, label: "AI", count: data.aiCount },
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
              className={`flex items-center justify-center gap-1.5 sm:gap-2 px-2 sm:px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 transition-all cursor-pointer ${
                active
                  ? "bg-bg-surface text-text-primary shadow-sm border border-border-subtle"
                  : "text-text-secondary hover:text-text-primary border border-transparent"
              }`}
            >
              <span className="truncate">{tabItem.label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                  active
                    ? "bg-text-primary text-bg-surface"
                    : "bg-bg-bubble text-text-muted"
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
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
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
            className="h-10 pl-9 pr-9 rounded-xl border-border-subtle bg-bg-surface text-base md:text-sm text-text-primary placeholder:text-text-muted focus-visible:border-text-primary focus-visible:ring-0"
          />
          {searchValue.length > 0 && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-text-muted hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 cursor-pointer"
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
            className="h-10 w-full appearance-none pl-3.5 pr-9 rounded-xl border border-border-subtle bg-bg-surface text-sm font-medium text-text-primary hover:border-[#cbb69d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 transition-colors cursor-pointer"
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
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
          />
        </div>
      </div>

      {/* My Own tab notice */}
      {isMyTab && data.myCount > 0 && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-border-subtle bg-bg-surface text-text-secondary text-xs leading-relaxed mb-5">
          <Info
            size={14}
            aria-hidden="true"
            className="shrink-0 mt-0.5 text-accent-flame"
          />
          <p>
            Context-free original openers rated {MIN_PUBLIC_SCORE}+ can be
            published to Top Openers to earn Flames. Making an opener private
            hides it from Explore while existing bookmarks stay accessible
            unless deleted.
          </p>
        </div>
      )}

      {/* AI tab notice */}
      {isAiTab && data.aiCount > 0 && (
        <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border border-border-subtle bg-bg-surface text-text-secondary text-xs leading-relaxed mb-5">
          <Sparkles
            size={14}
            aria-hidden="true"
            className="shrink-0 mt-0.5 text-accent-flame"
          />
          <p>
            AI-suggested rewrites are saved for your personal swipe file. Only
            your own context-free {MIN_PUBLIC_SCORE}+ openers can be published
            to Top Openers to earn Flames.
          </p>
        </div>
      )}

      {/* Content states */}
      {isPending ? (
        <div aria-label="Loading openers" className="flex flex-col gap-4">
          {[0, 1, 2].map((index) => (
            <Skeleton
              key={index}
              className="h-36 w-full rounded-2xl bg-bg-bubble"
            />
          ))}
        </div>
      ) : data.error ? (
        <div className="rounded-2xl border border-score-weak-border bg-score-weak-soft p-6 text-center space-y-3">
          <AlertCircle
            size={24}
            aria-hidden="true"
            className="mx-auto text-score-weak"
          />
          <p className="text-sm text-text-primary font-medium">
            Failed to load your saved openers.
          </p>
          <p className="text-xs text-score-weak-text">{data.error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => router.refresh()}
          >
            Try again
          </Button>
        </div>
      ) : data.items.length === 0 ? (
        hasSearch ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-border-subtle bg-bg-surface">
            <Search
              size={28}
              aria-hidden="true"
              className="mx-auto mb-3 text-text-muted"
            />
            <p className="font-serif text-text-primary text-xl font-bold mb-2">
              No matching openers found
            </p>
            <p className="text-text-secondary text-sm mb-5">
              Try a different keyword or clear the search filter.
            </p>
            <Button
              type="button"
              variant="outline"
              onClick={handleClearSearch}
            >
              Clear search
            </Button>
          </div>
        ) : isBookmarkedTab ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-border-subtle bg-bg-surface">
            <Bookmark
              size={28}
              aria-hidden="true"
              className="mx-auto mb-3 text-text-muted"
            />
            <p className="font-serif text-text-primary text-xl font-bold mb-2">
              No bookmarks yet
            </p>
            <p className="text-text-secondary text-sm mb-5">
              Browse top openers and save the ones you like.
            </p>
            <Button asChild variant="secondary">
              <Link href="/explore">Browse Top Openers →</Link>
            </Button>
          </div>
        ) : isAiTab ? (
          <div className="text-center py-12 px-4 rounded-2xl border border-border-subtle bg-bg-surface">
            <Sparkles
              size={28}
              aria-hidden="true"
              className="mx-auto mb-3 text-text-muted"
            />
            <p className="font-serif text-text-primary text-xl font-bold mb-2">
              No AI rewrites saved yet
            </p>
            <p className="text-text-secondary text-sm mb-5">
              Improve any draft opener with AI and save your favorite options
              here for quick copy-paste.
            </p>
            <Button asChild variant="secondary">
              <Link href="/">Check &amp; improve an opener →</Link>
            </Button>
          </div>
        ) : (
          <div className="text-center py-12 px-4 rounded-2xl border border-border-subtle bg-bg-surface">
            <Inbox
              size={28}
              aria-hidden="true"
              className="mx-auto mb-3 text-text-muted"
            />
            <p className="font-serif text-text-primary text-xl font-bold mb-2">
              No saved openers yet
            </p>
            <p className="text-text-secondary text-sm mb-5">
              Rate your own openers and save the {MIN_PUBLIC_SCORE}+ winners
              here.
            </p>
            <Button asChild variant="secondary">
              <Link href="/">Check an opener →</Link>
            </Button>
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
          >
            ← Previous
          </Button>
          <span className="text-xs text-text-muted">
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
        <DialogContent className="p-0 gap-0 overflow-hidden border border-border-subtle bg-bg-surface shadow-2xl shadow-[#2a1714]/20 max-w-sm w-full rounded-2xl">
          <div className="p-6 space-y-4">
            {pendingAction?.kind === "delete_opener" ? (
              <>
                <DialogTitle
                  className="font-serif text-text-primary text-xl font-bold leading-tight"
                  style={{ letterSpacing: "-0.02em" }}
                >
                  Delete opener permanently?
                </DialogTitle>
                <DialogDescription className="text-text-secondary text-xs leading-relaxed">
                  This is an irreversible action. Your opener, its feedback and
                  stats, and all bookmarks to it from other users will be
                  permanently deleted. Any Flames you already earned stay in
                  your balance.
                </DialogDescription>
              </>
            ) : pendingAction?.kind === "remove_bookmark" ? (
              <>
                <DialogTitle
                  className="font-serif text-text-primary text-xl font-bold leading-tight"
                  style={{ letterSpacing: "-0.02em" }}
                >
                  Remove from bookmarks?
                </DialogTitle>
                <DialogDescription className="text-text-secondary text-xs leading-relaxed">
                  This opener will be removed from your Bookmarked list.
                  {!pendingAction.opener.is_public &&
                    " Note: the author has already hidden this opener from Explore, so you won't be able to find or add it back from there."}
                </DialogDescription>
              </>
            ) : null}

            {actionError && (
              <p className="text-xs font-medium text-score-weak-text">
                {actionError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                disabled={isSubmitting}
                onClick={() => handleModalOpenChange(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                disabled={isSubmitting}
                onClick={() => void handleConfirmAction()}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <span className="w-3 h-3 border-2 border-current/30 border-t-current rounded-full animate-spin" />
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
