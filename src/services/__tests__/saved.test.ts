import { beforeEach, describe, expect, it, vi } from "vitest";
import { SAVED_PAGE_SIZE } from "@/consts";
import type { OpenerType } from "@/types";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock("@/lib/supabase-server", () => ({
  supabaseServer: {
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

import { getSavedOpenersPage } from "@/services/saved";

type BookmarkLink = {
  user_id: string;
  opener_id: string;
  created_at: string;
};

type QueryCallRecord = {
  table: string;
  selectArgs: unknown[];
  eqFilters: Array<[string, unknown]>;
  ilikeFilters: Array<[string, string]>;
  orders: Array<{ column: string; ascending: boolean }>;
  ranges: Array<[number, number]>;
};

type RpcCallRecord = {
  fn: string;
  params: Record<string, unknown>;
};

type MockDbConfig = {
  openers?: OpenerType[];
  bookmarks?: BookmarkLink[];
  openersError?: { message: string } | null;
  bookmarksError?: { message: string } | null;
  rpcError?: { message: string } | null;
};

function makeOpener(
  index: number,
  overrides: Partial<OpenerType> = {}
): OpenerType {
  const padded = String(index).padStart(2, "0");
  return {
    id: `550e8400-e29b-41d4-a716-4466554400${padded}`,
    user_id: "user_123",
    text: `Opener text #${index}`,
    score: (index % 10) + 1,
    feedback: `Feedback #${index}`,
    is_public: false,
    created_at: `2026-01-${String(((index - 1) % 28) + 1).padStart(2, "0")}T12:00:00.000Z`,
    bookmark_count: 0,
    earn_back_high_water: 0,
    source: "user",
    has_screenshots: false,
    ...overrides,
  };
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function ilikePatternToRegex(pattern: string): RegExp {
  let regexStr = "^";
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "\\" && i + 1 < pattern.length) {
      regexStr += escapeRegex(pattern[i + 1]);
      i += 1;
    } else if (ch === "%") {
      regexStr += ".*";
    } else if (ch === "_") {
      regexStr += ".";
    } else {
      regexStr += escapeRegex(ch);
    }
  }
  regexStr += "$";
  return new RegExp(regexStr, "is");
}

function setupSupabaseMock(config: MockDbConfig = {}) {
  const openers = (config.openers ?? []).map((row) => ({ ...row }));
  const bookmarks = (config.bookmarks ?? []).map((row) => ({ ...row }));
  const queryCalls: QueryCallRecord[] = [];
  const rpcCalls: RpcCallRecord[] = [];

  mocks.from.mockImplementation((table: string) => {
    const record: QueryCallRecord = {
      table,
      selectArgs: [],
      eqFilters: [],
      ilikeFilters: [],
      orders: [],
      ranges: [],
    };
    queryCalls.push(record);

    let selectOptions: { count?: string; head?: boolean } | undefined;

    const execute = () => {
      if (table === "openers") {
        if (config.openersError) {
          return { data: null, count: null, error: config.openersError };
        }

        let matched = openers.filter((row) =>
          record.eqFilters.every(
            ([col, val]) => row[col as keyof OpenerType] === val
          )
        );

        for (const [col, pattern] of record.ilikeFilters) {
          const regex = ilikePatternToRegex(pattern);
          matched = matched.filter((row) =>
            regex.test(String(row[col as keyof OpenerType] ?? ""))
          );
        }

        if (record.orders.length > 0) {
          matched = [...matched].sort((a, b) => {
            for (const { column, ascending } of record.orders) {
              const av = a[column as keyof OpenerType];
              const bv = b[column as keyof OpenerType];
              if (av === bv) continue;
              if (typeof av === "number" && typeof bv === "number") {
                return ascending ? av - bv : bv - av;
              }
              const cmp = String(av ?? "").localeCompare(String(bv ?? ""));
              return ascending ? cmp : -cmp;
            }
            return 0;
          });
        }

        const total = matched.length;
        let sliced = matched;
        if (record.ranges.length > 0) {
          const [from, to] = record.ranges[record.ranges.length - 1];
          sliced = matched.slice(from, to + 1);
        }

        return {
          data: selectOptions?.head ? null : sliced,
          count: selectOptions?.count === "exact" ? total : undefined,
          error: null,
        };
      }

      if (table === "saved_openers") {
        if (config.bookmarksError) {
          return { data: null, count: null, error: config.bookmarksError };
        }

        const matched = bookmarks.filter((row) =>
          record.eqFilters.every(
            ([col, val]) => row[col as keyof BookmarkLink] === val
          )
        );

        return {
          data: selectOptions?.head ? null : matched,
          count: selectOptions?.count === "exact" ? matched.length : undefined,
          error: null,
        };
      }

      return { data: [], count: 0, error: null };
    };

    const builder = {
      select: (...args: unknown[]) => {
        record.selectArgs = args;
        if (args[1] && typeof args[1] === "object") {
          selectOptions = args[1] as { count?: string; head?: boolean };
        }
        return builder;
      },
      eq: (column: string, value: unknown) => {
        record.eqFilters.push([column, value]);
        return builder;
      },
      ilike: (column: string, pattern: string) => {
        record.ilikeFilters.push([column, pattern]);
        return builder;
      },
      order: (column: string, options?: { ascending?: boolean }) => {
        record.orders.push({
          column,
          ascending: options?.ascending ?? true,
        });
        return builder;
      },
      range: (from: number, to: number) => {
        record.ranges.push([from, to]);
        return builder;
      },
      then: (
        onFulfilled?: (value: unknown) => unknown,
        onRejected?: (reason: unknown) => unknown
      ) => Promise.resolve(execute()).then(onFulfilled, onRejected),
    };

    return builder;
  });

  mocks.rpc.mockImplementation((fn: string, params: Record<string, unknown>) => {
    rpcCalls.push({ fn, params });

    if (config.rpcError) {
      return Promise.resolve({ data: null, error: config.rpcError });
    }

    if (fn === "list_user_bookmarked_openers") {
      const pUserId = String(params.p_user_id ?? "");
      const pQuery = String(params.p_query ?? "");
      const pSort = String(params.p_sort ?? "newest");
      const pLimit = Math.max(Number(params.p_limit ?? SAVED_PAGE_SIZE), 1);
      const pOffset = Math.max(Number(params.p_offset ?? 0), 0);

      let matched = bookmarks
        .filter((b) => b.user_id === pUserId)
        .map((b) => {
          const opener = openers.find((o) => o.id === b.opener_id);
          return opener ? { ...opener, bookmarked_at: b.created_at } : null;
        })
        .filter(
          (row): row is OpenerType & { bookmarked_at: string } => row !== null
        );

      if (pQuery !== "") {
        const lower = pQuery.toLowerCase();
        matched = matched.filter((row) =>
          row.text.toLowerCase().includes(lower)
        );
      }

      matched.sort((a, b) => {
        if (pSort === "oldest") {
          return a.bookmarked_at.localeCompare(b.bookmarked_at);
        }
        if (pSort === "score_desc") {
          if (b.score !== a.score) return b.score - a.score;
          return b.bookmarked_at.localeCompare(a.bookmarked_at);
        }
        if (pSort === "score_asc") {
          if (a.score !== b.score) return a.score - b.score;
          return b.bookmarked_at.localeCompare(a.bookmarked_at);
        }
        return b.bookmarked_at.localeCompare(a.bookmarked_at);
      });

      const totalCount = matched.length;
      const sliced = matched.slice(pOffset, pOffset + pLimit).map((row) => ({
        id: row.id,
        user_id: row.user_id,
        text: row.text,
        score: row.score,
        feedback: row.feedback,
        is_public: row.is_public,
        bookmark_count: row.bookmark_count,
        earn_back_high_water: row.earn_back_high_water ?? 0,
        created_at: row.created_at,
        total_count: totalCount,
      }));

      return Promise.resolve({ data: sliced, error: null });
    }

    return Promise.resolve({ data: [], error: null });
  });

  return { queryCalls, rpcCalls };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("getSavedOpenersPage", () => {
  describe('tab = "my"', () => {
    it("queries openers for userId, returns myCount and bookmarkedCount, and slices page via .range()", async () => {
      const myOpeners = Array.from({ length: 25 }, (_, i) =>
        makeOpener(i + 1, {
          user_id: "user_123",
          created_at: `2026-01-${String(i + 1).padStart(2, "0")}T10:00:00.000Z`,
        })
      );
      const otherOpener = makeOpener(99, { user_id: "user_other" });
      const bookmarks: BookmarkLink[] = [
        {
          user_id: "user_123",
          opener_id: otherOpener.id,
          created_at: "2026-02-01T10:00:00.000Z",
        },
        {
          user_id: "user_other",
          opener_id: myOpeners[0].id,
          created_at: "2026-02-02T10:00:00.000Z",
        },
      ];

      const { queryCalls } = setupSupabaseMock({
        openers: [...myOpeners, otherOpener],
        bookmarks,
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "my",
        page: "2",
      });

      expect(result.tab).toBe("my");
      expect(result.page).toBe(2);
      expect(result.pageSize).toBe(SAVED_PAGE_SIZE);
      expect(result.myCount).toBe(25);
      expect(result.bookmarkedCount).toBe(1);
      expect(result.totalCount).toBe(25);
      expect(result.totalPages).toBe(2);
      expect(result.items).toHaveLength(5);
      expect(result.error).toBeUndefined();

      const listQuery = queryCalls.find(
        (call) => call.table === "openers" && call.ranges.length > 0
      );
      expect(listQuery).toBeDefined();
      expect(listQuery?.eqFilters).toContainEqual(["user_id", "user_123"]);
      expect(listQuery?.ranges).toContainEqual([20, 39]);
    });

    it("applies escaped ilike search when q is provided", async () => {
      const matching = makeOpener(1, {
        user_id: "user_123",
        text: "100%_real\\hook here",
      });
      const nonMatching = makeOpener(2, {
        user_id: "user_123",
        text: "1000XrealYhook here",
      });

      const { queryCalls } = setupSupabaseMock({
        openers: [matching, nonMatching],
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "my",
        q: "  100%_real\\hook  ",
      });

      const searchQuery = queryCalls.find(
        (call) => call.table === "openers" && call.ilikeFilters.length > 0
      );
      expect(searchQuery).toBeDefined();
      expect(searchQuery?.ilikeFilters).toContainEqual([
        "text",
        "%100\\%\\_real\\\\hook%",
      ]);
      expect(result.q).toBe("100%_real\\hook");
      expect(result.totalCount).toBe(1);
      expect(result.myCount).toBe(2);
      expect(result.items.map((item) => item.id)).toEqual([matching.id]);
    });

    it.each([
      {
        sort: "newest" as const,
        expectedOrders: [{ column: "created_at", ascending: false }],
        expectedFirstId: "550e8400-e29b-41d4-a716-446655440003",
      },
      {
        sort: "oldest" as const,
        expectedOrders: [{ column: "created_at", ascending: true }],
        expectedFirstId: "550e8400-e29b-41d4-a716-446655440001",
      },
      {
        sort: "score_desc" as const,
        expectedOrders: [
          { column: "score", ascending: false },
          { column: "created_at", ascending: false },
        ],
        expectedFirstId: "550e8400-e29b-41d4-a716-446655440002",
      },
      {
        sort: "score_asc" as const,
        expectedOrders: [
          { column: "score", ascending: true },
          { column: "created_at", ascending: false },
        ],
        expectedFirstId: "550e8400-e29b-41d4-a716-446655440001",
      },
    ])(
      "applies sort order '$sort'",
      async ({ sort, expectedOrders, expectedFirstId }) => {
        const openers = [
          makeOpener(1, {
            score: 7,
            created_at: "2026-01-01T10:00:00.000Z",
          }),
          makeOpener(2, {
            score: 10,
            created_at: "2026-01-02T10:00:00.000Z",
          }),
          makeOpener(3, {
            score: 8,
            created_at: "2026-01-03T10:00:00.000Z",
          }),
        ];

        const { queryCalls } = setupSupabaseMock({ openers });

        const result = await getSavedOpenersPage("user_123", {
          tab: "my",
          sort,
        });

        const listQuery = queryCalls.find(
          (call) => call.table === "openers" && call.orders.length > 0
        );
        expect(listQuery?.orders).toEqual(expectedOrders);
        expect(result.sort).toBe(sort);
        expect(result.items[0]?.id).toBe(expectedFirstId);
      }
    );
  });

  describe('tab = "ai"', () => {
    it("separates AI-suggested openers from user-written openers and returns accurate myCount/aiCount/bookmarkedCount", async () => {
      const userOpeners = [
        makeOpener(1, { user_id: "user_123", source: "user" }),
        makeOpener(2, { user_id: "user_123", source: "user" }),
      ];
      const aiOpeners = [
        makeOpener(3, {
          user_id: "user_123",
          source: "ai",
          score: 9,
          text: "AI rewrite about pour-over coffee",
        }),
        makeOpener(4, {
          user_id: "user_123",
          source: "ai",
          score: 8,
          text: "AI rewrite about two truths and a lie",
        }),
        makeOpener(5, {
          user_id: "user_123",
          source: "ai",
          score: 8,
          text: "AI rewrite about weekend coffee spot",
        }),
      ];

      const { queryCalls } = setupSupabaseMock({
        openers: [...userOpeners, ...aiOpeners],
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "ai",
        q: "coffee",
      });

      expect(result.tab).toBe("ai");
      expect(result.myCount).toBe(2);
      expect(result.aiCount).toBe(3);
      expect(result.bookmarkedCount).toBe(0);
      expect(result.totalCount).toBe(2);
      expect(result.items.map((item) => item.id)).toEqual([
        aiOpeners[2]!.id,
        aiOpeners[0]!.id,
      ]);

      const aiListQuery = queryCalls.find(
        (call) =>
          call.table === "openers" &&
          call.ranges.length > 0 &&
          call.eqFilters.some(([col, val]) => col === "source" && val === "ai")
      );
      expect(aiListQuery).toBeDefined();
    });
  });

  describe('tab = "bookmarked"', () => {
    it("invokes list_user_bookmarked_openers RPC, maps rows including is_public: false, and derives totalCount/totalPages", async () => {
      const myOpener = makeOpener(1, { user_id: "user_123" });
      const bookmarkedRows = Array.from({ length: 22 }, (_, i) =>
        makeOpener(i + 10, {
          user_id: "user_author",
          text: `Bookmarked dog opener #${i + 1}`,
          is_public: i === 0 ? false : true,
          bookmark_count: 4,
          earn_back_high_water: 0,
        })
      );
      const bookmarks: BookmarkLink[] = bookmarkedRows.map((row, idx) => ({
        user_id: "user_123",
        opener_id: row.id,
        created_at: `2026-02-${String(22 - idx).padStart(2, "0")}T10:00:00.000Z`,
      }));

      const { rpcCalls } = setupSupabaseMock({
        openers: [myOpener, ...bookmarkedRows],
        bookmarks,
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "bookmarked",
        q: "dog",
        sort: "score_desc",
        page: "1",
      });

      expect(rpcCalls[0]).toEqual({
        fn: "list_user_bookmarked_openers",
        params: {
          p_user_id: "user_123",
          p_query: "dog",
          p_sort: "score_desc",
          p_limit: SAVED_PAGE_SIZE,
          p_offset: 0,
        },
      });
      expect(result.tab).toBe("bookmarked");
      expect(result.myCount).toBe(1);
      expect(result.bookmarkedCount).toBe(22);
      expect(result.totalCount).toBe(22);
      expect(result.totalPages).toBe(2);
      expect(result.items).toHaveLength(20);
      expect(result.items).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: bookmarkedRows[0].id,
            user_id: "user_author",
            text: bookmarkedRows[0].text,
            is_public: false,
            bookmark_count: 4,
          }),
        ])
      );
      expect(result.error).toBeUndefined();
    });
  });

  describe("page clamping", () => {
    it('clamps out-of-bounds page to totalPages on tab = "my" and returns items for that page', async () => {
      const myOpeners = Array.from({ length: 23 }, (_, i) =>
        makeOpener(i + 1, {
          user_id: "user_123",
          created_at: `2026-01-${String(i + 1).padStart(2, "0")}T10:00:00.000Z`,
        })
      );

      setupSupabaseMock({ openers: myOpeners });

      const result = await getSavedOpenersPage("user_123", {
        tab: "my",
        page: "9",
      });

      expect(result.totalCount).toBe(23);
      expect(result.totalPages).toBe(2);
      expect(result.page).toBe(2);
      expect(result.items).toHaveLength(3);
    });

    it('clamps out-of-bounds page to totalPages on tab = "bookmarked" and returns items for that page', async () => {
      const bookmarkedOpeners = Array.from({ length: 23 }, (_, i) =>
        makeOpener(i + 1, {
          user_id: "user_author",
          is_public: true,
        })
      );
      const bookmarks: BookmarkLink[] = bookmarkedOpeners.map((row, idx) => ({
        user_id: "user_123",
        opener_id: row.id,
        created_at: `2026-02-${String(idx + 1).padStart(2, "0")}T10:00:00.000Z`,
      }));

      setupSupabaseMock({
        openers: bookmarkedOpeners,
        bookmarks,
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "bookmarked",
        page: "5",
      });

      expect(result.totalCount).toBe(23);
      expect(result.totalPages).toBe(2);
      expect(result.page).toBe(2);
      expect(result.items).toHaveLength(3);
    });
  });

  describe("error handling", () => {
    it('returns SavedPageData with an error string without throwing when openers query fails on tab = "my"', async () => {
      setupSupabaseMock({
        openersError: { message: "Database timeout" },
      });

      const result = await getSavedOpenersPage("user_123", { tab: "my" });

      expect(typeof result.error).toBe("string");
      expect(result.error!.length).toBeGreaterThan(0);
      expect(result.items).toEqual([]);
    });

    it('returns SavedPageData with an error string without throwing when RPC fails on tab = "bookmarked"', async () => {
      setupSupabaseMock({
        rpcError: { message: "RPC execution failed" },
      });

      const result = await getSavedOpenersPage("user_123", {
        tab: "bookmarked",
      });

      expect(typeof result.error).toBe("string");
      expect(result.error!.length).toBeGreaterThan(0);
      expect(result.items).toEqual([]);
    });
  });
});
