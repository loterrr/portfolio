import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import type { AnalyticsSummary, CommentPage, LocationBreakdown, ProjectComment, ProjectEngagement, ProjectInteraction, RecentVisit } from "../interaction-types.ts";
import type { WrappedDbYearStats } from "../wrapped-types.ts";
import { ApiError } from "./api-error.ts";
import { truncateQuote } from "./database.ts";
import type { VisitLocation } from "./geo.ts";

export async function openSupabaseDatabase(url: string, key: string, catalog: { id: string; slug: string; title: string; status: "published" | "draft" }[]) {
  const supabase = createClient(url, key, {
    auth: { persistSession: false },
  });

  const { error: catalogError } = await supabase.from("projects").upsert(catalog.map((project) => ({
    id: project.id, slug: project.slug, title: project.title, status: project.status, data: JSON.stringify(project),
  })), { onConflict: "id" });
  if (catalogError) throw catalogError;

  async function requireProject(id: string) {
    const { data, error } = await supabase.from("projects").select("id").eq("id", id).eq("status", "published").maybeSingle();
    if (error) throw error;
    if (!data) throw new ApiError(404, "Project unavailable.");
  }

  async function hasVisitor(id: string) {
    const { data, error } = await supabase.from("visitors").select("id").eq("id", id).maybeSingle();
    if (error) throw error;
    return Boolean(data);
  }

  async function requireVisitor(id: string) {
    if (!(await hasVisitor(id))) throw new ApiError(401, "Reload the portfolio before trying again.");
  }

  async function limit(visitorId: string, action: "like" | "comment", maximum: number) {
    const now = Date.now();
    const { data: row, error: readError } = await supabase.from("rate_limits").select("window_start, requests").eq("visitor_id", visitorId).eq("action", action).maybeSingle();
    if (readError) throw readError;
    const current = row && now - Number(row.window_start) < 60_000;
    if (current && Number(row.requests) >= maximum) throw new ApiError(429, "Please wait a minute before trying again.");

    const { error } = await supabase.from("rate_limits").upsert({
      visitor_id: visitorId,
      action,
      window_start: current ? Number(row.window_start) : now,
      requests: current ? Number(row.requests) + 1 : 1,
    }, { onConflict: "visitor_id,action" });
    if (error) throw error;
  }

  async function listInteractions(visitorId: string): Promise<ProjectInteraction[]> {
    const { data: projects, error: pErr } = await supabase.from("projects").select("id").eq("status", "published").order("id");
    if (pErr) throw pErr;

    const { data: likes, error: lErr } = await supabase.from("likes").select("project_id, visitor_id");
    if (lErr) throw lErr;

    const { data: comments, error: cErr } = await supabase.from("comments").select("project_id").eq("status", "approved");
    if (cErr) throw cErr;

    const likeCounts = new Map<string, number>();
    const userLiked = new Set<string>();
    for (const l of likes || []) {
      likeCounts.set(l.project_id, (likeCounts.get(l.project_id) || 0) + 1);
      if (visitorId && l.visitor_id === visitorId) userLiked.add(l.project_id);
    }

    const commentCounts = new Map<string, number>();
    for (const c of comments || []) {
      commentCounts.set(c.project_id, (commentCounts.get(c.project_id) || 0) + 1);
    }

    return (projects || []).map((p) => ({
      projectId: p.id,
      like_count: likeCounts.get(p.id) || 0,
      comment_count: commentCounts.get(p.id) || 0,
      liked: userLiked.has(p.id),
    }));
  }

  async function commentPage(queryFilter: (query: any) => any, cursor?: string | null): Promise<CommentPage> {
    if (cursor && !/^[1-9]\d{0,14}$/.test(cursor)) throw new ApiError(400, "Invalid comment cursor.");

    let query = supabase.from("comments")
      .select("id, project_id, name, body, created_at, status")
      .order("id", { ascending: false })
      .limit(51);

    query = queryFilter(query);

    if (cursor) {
      query = query.lt("id", Number(cursor));
    }

    const { data, error } = await query;
    if (error) throw error;

    const rows = (data || []).map((row) => ({
      id: String(row.id),
      projectId: row.project_id,
      name: row.name,
      body: row.body,
      createdAt: row.created_at,
      status: row.status,
    }));

    const comments = rows.slice(0, 50) as unknown as ProjectComment[];
    return { comments, nextCursor: rows.length > 50 ? comments[comments.length - 1].id : null };
  }

  return {
    close: () => {},
    hasVisitor,
    async createVisitor() {
      const id = randomUUID();
      const { error } = await supabase.from("visitors").insert({ id, created_at: Date.now() });
      if (error) throw error;
      return id;
    },
    listInteractions,
    async setLike(projectId: string, visitorId: string, liked: boolean) {
      await requireProject(projectId);
      await requireVisitor(visitorId);
      await limit(visitorId, "like", 60);

      if (liked) {
        const { error } = await supabase.from("likes").upsert({ project_id: projectId, visitor_id: visitorId, created_at: Date.now() }, { onConflict: "project_id,visitor_id" });
        if (error) throw error;
      } else {
        const { error } = await supabase.from("likes").delete().eq("project_id", projectId).eq("visitor_id", visitorId);
        if (error) throw error;
      }
      return listInteractions(visitorId);
    },
    async addComment(projectId: string, visitorId: string, name: string, body: string) {
      const cleanName = name.trim();
      const cleanBody = body.trim();
      if (cleanName.length < 2 || cleanName.length > 40 || cleanBody.length < 8 || cleanBody.length > 1000) {
        throw new ApiError(400, "Use a display name of 2–40 characters and a comment of 8–1,000 characters.");
      }
      await requireProject(projectId);
      await requireVisitor(visitorId);
      await limit(visitorId, "comment", 1);

      const { error } = await supabase.from("comments").insert({
        project_id: projectId,
        visitor_id: visitorId,
        name: cleanName,
        body: cleanBody,
        created_at: new Date().toISOString(),
        status: "pending",
      });
      if (error) throw error;
    },
    async listComments(projectId: string, cursor?: string | null) {
      await requireProject(projectId);
      return commentPage((q) => q.eq("project_id", projectId).eq("status", "approved"), cursor);
    },
    async listModeration(status: "pending" | "approved", cursor?: string | null) {
      return commentPage((q) => q.eq("status", status), cursor);
    },
    async moderateComment(id: string, status: "approved" | "deleted") {
      if (!/^[1-9]\d{0,14}$/.test(id)) throw new ApiError(400, "Invalid comment ID.");
      if (status === "deleted") {
        const { error } = await supabase.from("comments").delete().eq("id", Number(id));
        if (error) throw error;
      } else {
        const { error } = await supabase.from("comments").update({ status: "approved" }).eq("id", Number(id));
        if (error) throw error;
      }
    },
    async recordVisit(visitorId: string, location: VisitLocation, nowMs = Date.now()) {
      const cleanField = (value: string) => value.trim().slice(0, 80) || "Unknown";
      const { data: latest, error: readError } = await supabase
        .from("visits")
        .select("visited_at")
        .eq("visitor_id", visitorId)
        .order("visited_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (readError) throw readError;
      if (latest && nowMs - Number(latest.visited_at) < 30 * 60_000) return;

      const { error } = await supabase.from("visits").insert({
        visitor_id: visitorId,
        city: cleanField(location.city),
        province: cleanField(location.province),
        country: cleanField(location.country),
        visited_at: nowMs,
      });
      if (error) throw error;
    },
    async getAnalytics(nowMs = Date.now()): Promise<AnalyticsSummary> {
      const [visitsRes, projectsRes, likesRes, commentsRes] = await Promise.all([
        supabase
          .from("visits")
          .select("id, visitor_id, city, province, country, visited_at", { count: "exact" })
          .order("visited_at", { ascending: false })
          .limit(5000),
        supabase.from("projects").select("id, title, status"),
        supabase.from("likes").select("project_id"),
        supabase.from("comments").select("project_id, status"),
      ]);

      if (visitsRes.error) {
        if (
          visitsRes.error.code === "42P01" ||
          visitsRes.error.code === "PGRST205" ||
          /visits/i.test(visitsRes.error.message ?? "")
        ) {
          throw new ApiError(503, "Analytics table not found. Run supabase/migrations/20261226_visits.sql in Supabase.");
        }
        throw visitsRes.error;
      }
      if (projectsRes.error) throw projectsRes.error;
      if (likesRes.error) throw likesRes.error;
      if (commentsRes.error) throw commentsRes.error;

      const rows = visitsRes.data || [];
      const count = visitsRes.count;
      const dayAgo = nowMs - 24 * 60 * 60_000;
      const weekAgo = nowMs - 7 * 24 * 60 * 60_000;
      const uniqueAll = new Set<string>();
      let visitsLast24h = 0;
      let visitsLast7d = 0;

      const grouped = new Map<string, {
        city: string;
        province: string;
        country: string;
        visits: number;
        visitors: Set<string>;
        lastVisitedMs: number;
      }>();

      for (const row of rows) {
        const ts = Number(row.visited_at);
        const visitorId = String(row.visitor_id);
        uniqueAll.add(visitorId);
        if (ts >= dayAgo) visitsLast24h += 1;
        if (ts >= weekAgo) visitsLast7d += 1;

        const city = String(row.city);
        const province = String(row.province);
        const country = String(row.country);
        const key = `${country}\0${province}\0${city}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.visits += 1;
          existing.visitors.add(visitorId);
          if (ts > existing.lastVisitedMs) existing.lastVisitedMs = ts;
        } else {
          grouped.set(key, {
            city,
            province,
            country,
            visits: 1,
            visitors: new Set([visitorId]),
            lastVisitedMs: ts,
          });
        }
      }

      const locations: LocationBreakdown[] = [...grouped.values()]
        .sort((a, b) => b.visits - a.visits || b.lastVisitedMs - a.lastVisitedMs)
        .slice(0, 50)
        .map((item) => ({
          city: item.city,
          province: item.province,
          country: item.country,
          visits: item.visits,
          uniqueVisitors: item.visitors.size,
          lastVisitedAt: new Date(item.lastVisitedMs).toISOString(),
        }));

      const recentVisits: RecentVisit[] = rows.slice(0, 25).map((row) => ({
        id: String(row.id),
        city: String(row.city),
        province: String(row.province),
        country: String(row.country),
        visitedAt: new Date(Number(row.visited_at)).toISOString(),
      }));

      const likesByProject = new Map<string, number>();
      let totalLikes = 0;
      for (const like of likesRes.data || []) {
        const pid = String(like.project_id);
        likesByProject.set(pid, (likesByProject.get(pid) ?? 0) + 1);
        totalLikes += 1;
      }

      const approvedByProject = new Map<string, number>();
      const pendingByProject = new Map<string, number>();
      let approvedComments = 0;
      let pendingComments = 0;
      for (const comment of commentsRes.data || []) {
        const pid = String(comment.project_id);
        if (comment.status === "approved") {
          approvedByProject.set(pid, (approvedByProject.get(pid) ?? 0) + 1);
          approvedComments += 1;
        } else if (comment.status === "pending") {
          pendingByProject.set(pid, (pendingByProject.get(pid) ?? 0) + 1);
          pendingComments += 1;
        }
      }

      const projectEngagement: ProjectEngagement[] = (projectsRes.data || [])
        .map((project) => {
          const projectId = String(project.id);
          return {
            projectId,
            title: String(project.title),
            likes: likesByProject.get(projectId) ?? 0,
            approvedComments: approvedByProject.get(projectId) ?? 0,
            pendingComments: pendingByProject.get(projectId) ?? 0,
            published: project.status === "published",
          };
        })
        .filter((item) => item.published || item.likes > 0 || item.approvedComments > 0 || item.pendingComments > 0)
        .sort(
          (a, b) =>
            b.likes + b.approvedComments + b.pendingComments - (a.likes + a.approvedComments + a.pendingComments) ||
            b.likes - a.likes ||
            a.title.localeCompare(b.title),
        )
        .map(({ projectId, title, likes, approvedComments: approved, pendingComments: pending }) => ({
          projectId,
          title,
          likes,
          approvedComments: approved,
          pendingComments: pending,
        }));

      return {
        totalVisits: count ?? rows.length,
        uniqueVisitors: uniqueAll.size,
        visitsLast24h,
        visitsLast7d,
        totalLikes,
        totalComments: approvedComments + pendingComments,
        approvedComments,
        pendingComments,
        locations,
        recentVisits,
        projectEngagement,
      };
    },
    async getWrappedAnalytics(year: number): Promise<WrappedDbYearStats> {
      const startMs = Date.UTC(year, 0, 1);
      const endMs = Date.UTC(year + 1, 0, 1);
      const startIso = new Date(startMs).toISOString();
      const endIso = new Date(endMs).toISOString();
      const pageSize = 1000;
      const maxPages = 25;

      async function fetchPagedVisits() {
        const allRows: Array<{ visitor_id: unknown; city: unknown; province: unknown; country: unknown; visited_at: unknown }> = [];
        let exactCount: number | null = null;
        for (let page = 0; page < maxPages; page++) {
          const from = page * pageSize;
          const to = from + pageSize - 1;
          const res = await supabase
            .from("visits")
            .select("visitor_id, city, province, country, visited_at", page === 0 ? { count: "exact" } : undefined)
            .gte("visited_at", startMs)
            .lt("visited_at", endMs)
            .order("id", { ascending: true })
            .range(from, to);
          if (res.error) {
            if (res.error.code === "42P01" || res.error.code === "PGRST205" || /visits/i.test(res.error.message ?? "")) {
              throw new ApiError(503, "Analytics table not found. Run supabase/migrations/20261226_visits.sql in Supabase.");
            }
            throw res.error;
          }
          if (page === 0 && typeof res.count === "number") exactCount = res.count;
          const batch = res.data || [];
          allRows.push(...batch);
          if (batch.length < pageSize) break;
        }
        return { rows: allRows, exactCount };
      }

      async function fetchPagedLikes() {
        const allRows: Array<{ project_id: unknown; created_at: unknown }> = [];
        for (let page = 0; page < maxPages; page++) {
          const from = page * pageSize;
          const to = from + pageSize - 1;
          const res = await supabase
            .from("likes")
            .select("project_id, created_at")
            .gte("created_at", startMs)
            .lt("created_at", endMs)
            .order("created_at", { ascending: true })
            .order("project_id", { ascending: true })
            .order("visitor_id", { ascending: true })
            .range(from, to);
          if (res.error) throw res.error;
          const batch = res.data || [];
          allRows.push(...batch);
          if (batch.length < pageSize) break;
        }
        return allRows;
      }

      const [visitsResult, projectsRes, likesRows, commentsRes] = await Promise.all([
        fetchPagedVisits(),
        supabase.from("projects").select("id, title"),
        fetchPagedLikes(),
        supabase
          .from("comments")
          .select("project_id, name, body, status, created_at", { count: "exact" })
          .eq("status", "approved")
          .gte("created_at", startIso)
          .lt("created_at", endIso)
          .order("id", { ascending: false })
          .limit(25),
      ]);

      if (projectsRes.error) throw projectsRes.error;
      if (commentsRes.error) throw commentsRes.error;

      const visits = visitsResult.rows.filter((row) => {
        const ts = Number(row.visited_at);
        return ts >= startMs && ts < endMs;
      });
      const uniqueVisitors = new Set<string>();
      const grouped = new Map<string, { city: string; province: string; country: string; visits: number; visitors: Set<string> }>();
      for (const row of visits) {
        const vid = String(row.visitor_id);
        uniqueVisitors.add(vid);
        const city = String(row.city);
        const province = String(row.province);
        const country = String(row.country);
        const key = `${country}\0${province}\0${city}`;
        const existing = grouped.get(key);
        if (existing) {
          existing.visits += 1;
          existing.visitors.add(vid);
        } else {
          grouped.set(key, { city, province, country, visits: 1, visitors: new Set([vid]) });
        }
      }

      const topLocations = [...grouped.values()]
        .sort((a, b) => b.visits - a.visits || a.city.localeCompare(b.city))
        .slice(0, 6)
        .map((item) => ({
          city: item.city,
          province: item.province,
          country: item.country,
          visits: item.visits,
          uniqueVisitors: item.visitors.size,
        }));

      const likesByProject = new Map<string, number>();
      for (const like of likesRows) {
        const ts = Number(like.created_at);
        if (Number.isFinite(ts) && (ts < startMs || ts >= endMs)) continue;
        const pid = String(like.project_id);
        likesByProject.set(pid, (likesByProject.get(pid) ?? 0) + 1);
      }
      const topProjects = [...likesByProject.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([projectId, likes]) => ({ projectId, likes }));

      const titleById = new Map((projectsRes.data || []).map((p) => [String(p.id), String(p.title)]));
      const approved = (commentsRes.data || []).filter((c) => {
        const created = String(c.created_at);
        return c.status === "approved" && created >= startIso && created < endIso;
      });
      const firstQuote = approved[0];

      const approvedCommentsCount = typeof commentsRes.count === "number" ? commentsRes.count : approved.length;

      return {
        year,
        totalVisits: visitsResult.exactCount ?? visits.length,
        uniqueVisitors: uniqueVisitors.size,
        topLocations,
        totalLikes: topProjects.reduce((sum, item) => sum + item.likes, 0),
        approvedComments: approvedCommentsCount,
        topProjects,
        featuredQuote: firstQuote
          ? {
              projectId: String(firstQuote.project_id),
              name: String(firstQuote.name),
              body: truncateQuote(String(firstQuote.body)),
              projectTitle: titleById.get(String(firstQuote.project_id)) ?? "Portfolio",
              createdAt: String(firstQuote.created_at),
            }
          : null,
      };
    },
  };
}
