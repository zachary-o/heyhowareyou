import SavedClient from "@/components/SavedClient";
import { getSavedOpenersPage } from "@/services/saved";
import { auth } from "@clerk/nextjs/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "My Openers",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    q?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const resolvedParams = await searchParams;
  const data = await getSavedOpenersPage(userId, resolvedParams);

  return <SavedClient data={data} />;
}
