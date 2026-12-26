import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import {
  ADMIN_COOKIE_NAME,
  readAdminConfig,
  verifyAdminPath,
  verifyAdminSessionToken,
} from "@/lib/server/admin-auth";
import ModerationPanel from "./moderation-panel";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const config = readAdminConfig();
  if (!verifyAdminPath(slug, config)) {
    return {
      title: "Page not found",
      description: "The requested page could not be found.",
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  return {
    title: "Moderation",
    robots: {
      index: false,
      follow: false,
    },
  };
}

export default async function ModerationRoute({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const config = readAdminConfig();
  if (!verifyAdminPath(slug, config)) {
    notFound();
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_COOKIE_NAME)?.value;
  const initialAuthenticated = verifyAdminSessionToken(token, config);

  const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const storageLabel = supabaseUrl && supabaseKey ? "Supabase" : "Local SQLite";

  return <ModerationPanel initialAuthenticated={initialAuthenticated} storageLabel={storageLabel} />;
}
