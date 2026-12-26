"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Check, LogOut, Trash2 } from "lucide-react";
import type { CommentPage, ProjectComment } from "@/lib/interaction-types";
import { projects } from "@/lib/portfolio";
import LoadingFeedback from "../loading-feedback";

export default function ModerationPanel({
  initialAuthenticated,
  storageLabel,
}: {
  initialAuthenticated: boolean;
  storageLabel: string;
}) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [password, setPassword] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState("");

  const [comments, setComments] = useState<ProjectComment[]>([]);
  const [status, setStatus] = useState<"pending" | "approved">("pending");
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(initialAuthenticated);
  const [saving, setSaving] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const moderationFetch = useCallback(async <T,>(path: string, method = "GET", body?: object): Promise<T> => {
    const response = await fetch(`/api/${path}`, {
      method,
      credentials: "same-origin",
      cache: "no-store",
      headers: body ? { "Content-Type": "application/json" } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30_000),
    });
    const result = (await response.json()) as T & { error?: string };
    if (response.status === 401) {
      setAuthenticated(false);
      setComments([]);
      setCursor(null);
      setConfirmDeleteId(null);
      throw new Error(result.error || "Session expired. Sign in again.");
    }
    if (!response.ok) {
      throw new Error(result.error || "Could not complete request. Please try again.");
    }
    return result;
  }, []);

  const refresh = useCallback(
    async (before?: string | null) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ status });
        if (before) params.set("before", before);
        const result = await moderationFetch<CommentPage>(`moderation?${params}`);
        setComments((current) => (before ? [...current, ...result.comments] : result.comments));
        setCursor(result.nextCursor);
        setError("");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not load comments.");
      } finally {
        setLoading(false);
      }
    },
    [moderationFetch, status],
  );

  useEffect(() => {
    if (authenticated) void refresh();
  }, [authenticated, refresh]);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!password || signingIn) return;
    setSigningIn(true);
    setAuthError("");
    try {
      const path = decodeURIComponent(window.location.pathname.slice(1));
      const response = await fetch("/api/moderation/session", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ path, password }),
        signal: AbortSignal.timeout(30_000),
      });
      const result = (await response.json()) as { authenticated?: boolean; error?: string };
      if (!response.ok) {
        setAuthError(result.error || "Sign-in failed.");
        return;
      }
      setPassword("");
      setError("");
      setAuthenticated(true);
    } catch {
      setAuthError("Could not sign in. Please try again.");
    } finally {
      setSigningIn(false);
    }
  }

  async function signOut() {
    try {
      await fetch("/api/moderation/session", {
        method: "DELETE",
        credentials: "same-origin",
        cache: "no-store",
      });
    } finally {
      setAuthenticated(false);
      setComments([]);
      setCursor(null);
      setConfirmDeleteId(null);
      setError("");
    }
  }

  async function moderate(id: string, nextStatus: "approved" | "deleted") {
    setSaving(id);
    try {
      await moderationFetch("moderation", "PATCH", { id, status: nextStatus });
      setComments((current) => current.filter((comment) => comment.id !== id));
      setConfirmDeleteId(null);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save this decision. Please try again.");
    } finally {
      setSaving(null);
    }
  }

  if (!authenticated) {
    return (
      <main className="admin-page">
        <header>
          <Link className="back-link" href="/">
            <ArrowLeft size={18} /> Back to portfolio
          </Link>
          <span className="reel-count">{storageLabel}</span>
        </header>
        <h1>Comment review</h1>
        <form className="comment-form admin-login" onSubmit={signIn}>
          <label>
            <span className="field-header">
              <span>Owner password</span>
            </span>
            <input
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (authError) setAuthError("");
              }}
              autoComplete="current-password"
              required
            />
          </label>
          <button className="button button-primary" type="submit" disabled={signingIn} aria-busy={signingIn}>
            {signingIn ? "Signing in…" : "Sign in"} <ArrowRight size={16} />
          </button>
          {authError && (
            <p className="form-message form-message-error" role="alert">
              {authError}
            </p>
          )}
        </form>
      </main>
    );
  }

  return (
    <main className="admin-page">
      <header>
        <Link className="back-link" href="/">
          <ArrowLeft size={18} /> Back to portfolio
        </Link>
        <div className="admin-header-meta">
          <span className="reel-count">{storageLabel}</span>
          <button type="button" className="text-link" onClick={() => void signOut()}>
            <LogOut size={14} aria-hidden="true" /> Sign out
          </button>
        </div>
      </header>
      <h1>Comment review</h1>
      <p className="admin-warning">
        Approved comments appear for every visitor using this {storageLabel} database.
      </p>
      <nav className="filters" aria-label="Comment status">
        {(["pending", "approved"] as const).map((item) => (
          <button
            type="button"
            key={item}
            className={status === item ? "selected" : ""}
            aria-pressed={status === item}
            disabled={loading}
            onClick={() => {
              if (item === status) return;
              setComments([]);
              setCursor(null);
              setConfirmDeleteId(null);
              setStatus(item);
            }}
          >
            {item === "pending" ? "Waiting for review" : "Approved"}
          </button>
        ))}
      </nav>
      {error && (
        <p className="form-message form-message-error" role="alert">
          {error}{" "}
          <button type="button" className="text-link" disabled={loading} onClick={() => void refresh()}>
            Retry
          </button>
        </p>
      )}
      <div className="admin-list">
        {comments.map((comment) => (
          <article className="admin-comment" key={comment.id}>
            <div>
              <strong>{comment.name}</strong>
              <small>
                {projects.find((project) => project.id === comment.projectId)?.title ?? "Archived project"} ·{" "}
                {new Date(comment.createdAt).toLocaleString()}
              </small>
              <p>{comment.body}</p>
            </div>
            <div className="admin-actions">
              {comment.status === "pending" && confirmDeleteId !== comment.id && (
                <button type="button" disabled={saving !== null} onClick={() => void moderate(comment.id, "approved")}>
                  <Check size={14} /> Approve
                </button>
              )}
              {confirmDeleteId === comment.id ? (
                <>
                  <button
                    type="button"
                    className="admin-delete-confirm"
                    disabled={saving !== null}
                    onClick={() => void moderate(comment.id, "deleted")}
                  >
                    <Trash2 size={14} /> Confirm delete
                  </button>
                  <button type="button" disabled={saving !== null} onClick={() => setConfirmDeleteId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" disabled={saving !== null} onClick={() => setConfirmDeleteId(comment.id)}>
                  <Trash2 size={14} /> Delete
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
      {loading && <LoadingFeedback label="Loading comments" />}
      {!loading && !error && !comments.length && <p className="muted-empty">No {status} comments.</p>}
      {!loading && cursor && (
        <button type="button" className="text-link" onClick={() => void refresh(cursor)}>
          Load older comments
        </button>
      )}
    </main>
  );
}
