import { SAVED_PAGE_SIZE } from "@/consts";
import { supabaseServer } from "@/lib/supabase-server";
import { escapeIlikePattern, parseSavedSearchParams } from "@/lib/validation";
import type {
  OpenerType,
  SavedPageData,
  SavedQueryParams,
  SavedSort,
} from "@/types";

type BookmarkedOpenerRpcRow = {
  id: string;
  user_id: string;
  text: string;
  score: number;
  feedback: string;
  is_public: boolean;
  bookmark_count: number;
  earn_back_high_water: number | null;
  created_at: string;
  total_count: number | string;
};

type RawSavedParams = {
  tab?: string;
  q?: string;
  sort?: string;
  page?: string;
};

function mapBookmarkedRowToOpener(row: BookmarkedOpenerRpcRow): OpenerType {
  return {
    id: row.id,
    user_id: row.user_id,
    text: row.text,
    score: row.score,
    feedback: row.feedback,
    is_public: Boolean(row.is_public),
    created_at: row.created_at,
    bookmark_count: Number(row.bookmark_count ?? 0),
    earn_back_high_water: Number(row.earn_back_high_water ?? 0),
  };
}

function buildErrorPageData(
  params: SavedQueryParams,
  message: string,
  myCount = 0,
  bookmarkedCount = 0
): SavedPageData {
  return {
    tab: params.tab,
    q: params.q,
    sort: params.sort,
    page: params.page,
    pageSize: SAVED_PAGE_SIZE,
    totalCount: 0,
    totalPages: 0,
    myCount,
    bookmarkedCount,
    items: [],
    error: message,
  };
}

async function fetchTabCounts(userId: string): Promise<{
  myCount: number;
  bookmarkedCount: number;
  error?: string;
}> {
  const [myCountRes, bookmarkedCountRes] = await Promise.all([
    supabaseServer
      .from("openers")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId),
    supabaseServer
      .from("saved_openers")
      .select("opener_id", { count: "exact", head: true })
      .eq("user_id", userId),
  ]);

  if (myCountRes.error) {
    return {
      myCount: 0,
      bookmarkedCount: 0,
      error: myCountRes.error.message,
    };
  }

  if (bookmarkedCountRes.error) {
    return {
      myCount: myCountRes.count ?? 0,
      bookmarkedCount: 0,
      error: bookmarkedCountRes.error.message,
    };
  }

  return {
    myCount: myCountRes.count ?? 0,
    bookmarkedCount: bookmarkedCountRes.count ?? 0,
  };
}

async function queryMyOpeners(
  userId: string,
  q: string,
  sort: SavedSort,
  page: number
) {
  const offset = (page - 1) * SAVED_PAGE_SIZE;
  let query = supabaseServer
    .from("openers")
    .select("*", { count: "exact" })
    .eq("user_id", userId);

  if (q.length > 0) {
    query = query.ilike("text", `%${escapeIlikePattern(q)}%`);
  }

  switch (sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "score_desc":
      query = query
        .order("score", { ascending: false })
        .order("created_at", { ascending: false });
      break;
    case "score_asc":
      query = query
        .order("score", { ascending: true })
        .order("created_at", { ascending: false });
      break;
    case "newest":
    default:
      query = query.order("created_at", { ascending: false });
      break;
  }

  return query.range(offset, offset + SAVED_PAGE_SIZE - 1);
}

async function queryBookmarkedOpeners(
  userId: string,
  q: string,
  sort: SavedSort,
  page: number
) {
  const offset = (page - 1) * SAVED_PAGE_SIZE;
  return supabaseServer.rpc("list_user_bookmarked_openers", {
    p_user_id: userId,
    p_query: q,
    p_sort: sort,
    p_limit: SAVED_PAGE_SIZE,
    p_offset: offset,
  });
}

async function fetchMyOpenersPage(
  userId: string,
  params: SavedQueryParams,
  myCount: number,
  bookmarkedCount: number
): Promise<SavedPageData> {
  const initialRes = await queryMyOpeners(
    userId,
    params.q,
    params.sort,
    params.page
  );

  if (initialRes.error) {
    return buildErrorPageData(
      params,
      initialRes.error.message,
      myCount,
      bookmarkedCount
    );
  }

  const totalCount = initialRes.count ?? 0;
  const totalPages =
    totalCount > 0 ? Math.ceil(totalCount / SAVED_PAGE_SIZE) : 0;

  let page = totalPages > 0 ? params.page : 1;
  let rows = (initialRes.data ?? []) as OpenerType[];

  if (totalPages > 0 && params.page > totalPages) {
    page = totalPages;
    const clampedRes = await queryMyOpeners(
      userId,
      params.q,
      params.sort,
      totalPages
    );
    if (clampedRes.error) {
      return buildErrorPageData(
        params,
        clampedRes.error.message,
        myCount,
        bookmarkedCount
      );
    }
    rows = (clampedRes.data ?? []) as OpenerType[];
  }

  return {
    tab: params.tab,
    q: params.q,
    sort: params.sort,
    page,
    pageSize: SAVED_PAGE_SIZE,
    totalCount,
    totalPages,
    myCount,
    bookmarkedCount,
    items: rows,
  };
}

async function resolveBookmarkedTotalCount(
  userId: string,
  params: SavedQueryParams,
  bookmarkedCount: number
): Promise<{
  totalCount: number;
  probeRows?: BookmarkedOpenerRpcRow[];
  error?: string;
}> {
  if (params.q === "") {
    return { totalCount: bookmarkedCount };
  }

  const probeRes = await queryBookmarkedOpeners(
    userId,
    params.q,
    params.sort,
    1
  );
  if (probeRes.error) {
    return { totalCount: 0, error: probeRes.error.message };
  }

  const probeRows = (probeRes.data ?? []) as BookmarkedOpenerRpcRow[];
  const totalCount =
    probeRows.length > 0 ? Number(probeRows[0]!.total_count ?? 0) : 0;
  return { totalCount, probeRows };
}

async function fetchBookmarkedOpenersPage(
  userId: string,
  params: SavedQueryParams,
  myCount: number,
  bookmarkedCount: number
): Promise<SavedPageData> {
  const initialRes = await queryBookmarkedOpeners(
    userId,
    params.q,
    params.sort,
    params.page
  );

  if (initialRes.error) {
    return buildErrorPageData(
      params,
      initialRes.error.message,
      myCount,
      bookmarkedCount
    );
  }

  let rows = (initialRes.data ?? []) as BookmarkedOpenerRpcRow[];
  let totalCount = rows.length > 0 ? Number(rows[0]!.total_count ?? 0) : 0;
  let probeRows: BookmarkedOpenerRpcRow[] | undefined;

  // When an out-of-bounds page returns zero rows, resolve totalCount from
  // bookmarkedCount (unfiltered) or page 1 (filtered) before clamping.
  if (rows.length === 0 && params.page > 1) {
    const resolved = await resolveBookmarkedTotalCount(
      userId,
      params,
      bookmarkedCount
    );
    if (resolved.error) {
      return buildErrorPageData(
        params,
        resolved.error,
        myCount,
        bookmarkedCount
      );
    }
    totalCount = resolved.totalCount;
    probeRows = resolved.probeRows;
  }

  const totalPages =
    totalCount > 0 ? Math.ceil(totalCount / SAVED_PAGE_SIZE) : 0;
  const page = totalPages > 0 ? Math.min(params.page, totalPages) : 1;

  if (totalPages > 0 && params.page > totalPages) {
    if (totalPages === 1 && probeRows) {
      rows = probeRows;
    } else {
      const clampedRes = await queryBookmarkedOpeners(
        userId,
        params.q,
        params.sort,
        totalPages
      );
      if (clampedRes.error) {
        return buildErrorPageData(
          params,
          clampedRes.error.message,
          myCount,
          bookmarkedCount
        );
      }
      rows = (clampedRes.data ?? []) as BookmarkedOpenerRpcRow[];
    }
  }

  return {
    tab: params.tab,
    q: params.q,
    sort: params.sort,
    page,
    pageSize: SAVED_PAGE_SIZE,
    totalCount,
    totalPages,
    myCount,
    bookmarkedCount,
    items: rows.map(mapBookmarkedRowToOpener),
  };
}

/**
 * Fetches a paginated, filtered, and sorted view of the user's saved or bookmarked openers.
 */
export async function getSavedOpenersPage(
  userId: string,
  rawParams: RawSavedParams
): Promise<SavedPageData> {
  const params = parseSavedSearchParams(rawParams);

  try {
    const counts = await fetchTabCounts(userId);
    if (counts.error) {
      return buildErrorPageData(
        params,
        counts.error,
        counts.myCount,
        counts.bookmarkedCount
      );
    }

    if (params.tab === "bookmarked") {
      return await fetchBookmarkedOpenersPage(
        userId,
        params,
        counts.myCount,
        counts.bookmarkedCount
      );
    }

    return await fetchMyOpenersPage(
      userId,
      params,
      counts.myCount,
      counts.bookmarkedCount
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to load saved openers.";
    return buildErrorPageData(params, message);
  }
}
