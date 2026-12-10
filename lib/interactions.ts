"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { CommentPage, ProjectInteraction } from "./interaction-types";

export async function interactionRequest<T>(path: string, method = "GET", body?: object): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method, credentials: "same-origin", cache: "no-store",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Could not save or load interactions. Please try again.");
  return result as T;
}

export function loadComments(projectId: string, before?: string | null) {
  const params = new URLSearchParams({ projectId });
  if (before) params.set("before", before);
  return interactionRequest<CommentPage>(`comments?${params}`);
}

let cachedInteractions: ProjectInteraction[] | null = null;

export function useInteractions() {
  const [interactions, setInteractions] = useState<ProjectInteraction[]>(() => cachedInteractions ?? []);
  const [ready, setReady] = useState(() => cachedInteractions !== null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const version = useRef(0);
  const writing = useRef(false);

  const refresh = useCallback(async () => {
    if (writing.current) return;
    const requestVersion = ++version.current;
    try {
      const result = await interactionRequest<{ interactions: ProjectInteraction[] }>("interactions");
      if (requestVersion !== version.current) return;
      cachedInteractions = result.interactions;
      setInteractions(result.interactions);
      setReady(true);
      setError("");
    } catch {
      if (requestVersion === version.current) setError("Reactions are unavailable. Try again.");
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onFocus = () => { void refresh(); };
    window.addEventListener("focus", onFocus);
    return () => { window.removeEventListener("focus", onFocus); version.current++; };
  }, [refresh]);

  async function like(projectId: string) {
    if (!ready || writing.current) return;
    writing.current = true;
    version.current++;
    setSaving(projectId);
    const previous = interactions;
    const current = interactions.find((item) => item.projectId === projectId);
    const liked = !current?.liked;
    const optimistic = { projectId, liked, like_count: Math.max(0, (current?.like_count ?? 0) + (liked ? 1 : -1)), comment_count: current?.comment_count ?? 0 };
    setInteractions(current ? interactions.map((item) => item.projectId === projectId ? optimistic : item) : [...interactions, optimistic]);
    setError("");
    try {
      const result = await interactionRequest<{ interactions: ProjectInteraction[] }>("interactions", "PUT", { projectId, liked });
      cachedInteractions = result.interactions;
      setInteractions(result.interactions);
      setError("");
    } catch (error) {
      setInteractions(previous);
      setError(error instanceof Error ? error.message : "Could not save this reaction. Please try again.");
    } finally { writing.current = false; setSaving(null); }
  }

  return { interactions, ready, error, saving, like, refresh };
}
