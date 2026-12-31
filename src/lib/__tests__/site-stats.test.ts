import { beforeEach, describe, expect, it, vi } from "vitest";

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

import {
  OPENERS_RATED_STAT_KEY,
  _resetSiteStatsCacheForTests,
  formatOpenersRatedMilestone,
  getOpenersRatedCount,
  incrementOpenersRatedCount,
} from "@/lib/site-stats";

function mockSiteStatsSelect(result: {
  data: { count: unknown } | null;
  error: { message: string } | null;
}) {
  const maybeSingle = vi.fn().mockResolvedValue(result);
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  mocks.from.mockReturnValue({ select });
  return { select, eq, maybeSingle };
}

describe("@/lib/site-stats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    _resetSiteStatsCacheForTests();
  });

  describe("formatOpenersRatedMilestone", () => {
    it("returns null below threshold or on invalid numbers", () => {
      expect(formatOpenersRatedMilestone(null)).toBeNull();
      expect(formatOpenersRatedMilestone(undefined)).toBeNull();
      expect(formatOpenersRatedMilestone(0)).toBeNull();
      expect(formatOpenersRatedMilestone(499)).toBeNull();
      expect(formatOpenersRatedMilestone(Number.NaN)).toBeNull();
    });

    it("rounds down to nearest 50 between 500 and 999 and nearest 100 at 1000+", () => {
      expect(formatOpenersRatedMilestone(500)).toBe("500+");
      expect(formatOpenersRatedMilestone(549)).toBe("500+");
      expect(formatOpenersRatedMilestone(575)).toBe("550+");
      expect(formatOpenersRatedMilestone(999)).toBe("950+");
      expect(formatOpenersRatedMilestone(1000)).toBe("1,000+");
      expect(formatOpenersRatedMilestone(1284)).toBe("1,200+");
      expect(formatOpenersRatedMilestone(15990)).toBe("15,900+");
    });
  });

  describe("getOpenersRatedCount & incrementOpenersRatedCount", () => {
    it("reads count from site_stats and serves cached value within 60s TTL", async () => {
      const chain = mockSiteStatsSelect({ data: { count: 642 }, error: null });

      const first = await getOpenersRatedCount(1_000);
      const second = await getOpenersRatedCount(30_000);

      expect(first).toBe(642);
      expect(second).toBe(642);
      expect(mocks.from).toHaveBeenCalledTimes(1);
      expect(mocks.from).toHaveBeenCalledWith("site_stats");
      expect(chain.eq).toHaveBeenCalledWith("key", OPENERS_RATED_STAT_KEY);

      mockSiteStatsSelect({ data: { count: "710" }, error: null });
      const afterTtl = await getOpenersRatedCount(62_000);
      expect(afterTtl).toBe(710);
      expect(mocks.from).toHaveBeenCalledTimes(2);
    });

    it("fails open to 0 when Supabase returns an error or throws", async () => {
      mockSiteStatsSelect({
        data: null,
        error: { message: "relation site_stats does not exist" },
      });
      expect(await getOpenersRatedCount(1_000)).toBe(0);

      mocks.from.mockImplementationOnce(() => {
        throw new Error("Network error");
      });
      expect(await getOpenersRatedCount(100_000)).toBe(0);
    });

    it("increments via increment_site_stat RPC, updates cache, and swallows RPC errors", async () => {
      mocks.rpc.mockResolvedValueOnce({ data: 512, error: null });

      await incrementOpenersRatedCount();

      expect(mocks.rpc).toHaveBeenCalledWith("increment_site_stat", {
        p_key: OPENERS_RATED_STAT_KEY,
        p_delta: 1,
      });
      expect(await getOpenersRatedCount()).toBe(512);
      expect(mocks.from).not.toHaveBeenCalled();

      mocks.rpc.mockRejectedValueOnce(new Error("RPC missing"));
      await expect(incrementOpenersRatedCount()).resolves.toBeUndefined();
    });
  });
});
