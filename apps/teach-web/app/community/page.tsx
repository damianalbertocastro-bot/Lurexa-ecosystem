"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";
import { TeachService } from "@lurexa/backend";
import type { TeachCommunityPost } from "@lurexa/types";
import { TeachShell } from "../components/TeachShell";
import { TeachPrivate } from "../components/TeachPrivate";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";

const circles = [
  ["dominican-english-teachers", "Dominican English Teachers", "Speaking, pronunciation, transfer, local classroom realities"],
  ["a1-a2-teachers", "A1–A2 Teachers", "Beginners, confidence, scaffolding, classroom routines"],
  ["ai-in-elt", "AI in ELT", "Practical AI use, assessment, prompts, ethics"],
  ["teacher-english-growth", "Teacher English Growth", "Study partners, speaking practice, CEFR progression"],
] as const;

export default function CommunityPage() {
  const { user, profile } = useTeachAuth();
  const [posts, setPosts] = useState<TeachCommunityPost[]>([]);
  const [circleId, setCircleId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Threaded Glow / Grow / Next Move peer-review replies (persisted via TeachService)
  const [replyOpenFor, setReplyOpenFor] = useState<string | null>(null);
  const [replyBusy, setReplyBusy] = useState(false);
  const [glow, setGlow] = useState("");
  const [grow, setGrow] = useState("");
  const [nextMove, setNextMove] = useState("");

  const load = async () => {
    try {
      setPosts(await TeachService.listCommunityPosts());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Community could not be loaded.");
    }
  };

  useEffect(() => {
    if (user) void load();
  }, [user]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!user || !title.trim() || !body.trim()) return;
    setBusy(true);
    setError("");
    try {
      const post = await TeachService.createCommunityPost({
        userId: user.uid,
        authorName: profile?.displayName || "Educator",
        circleId: circleId || undefined,
        title: title.trim(),
        body: body.trim(),
        tags: [],
        evidenceEligible: true,
      });
      setPosts((current) => [post, ...current]);
      setTitle("");
      setBody("");
      setCircleId("");
      setShowComposer(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Post could not be published.");
    } finally {
      setBusy(false);
    }
  };

  const submitPeerReviewReply = async (postId: string) => {
    if (!user || replyBusy || (!glow.trim() && !grow.trim() && !nextMove.trim())) return;
    setReplyBusy(true);
    setError("");
    try {
      const savedReply = await TeachService.addCommunityReply(postId, {
        userId: user.uid,
        authorName: profile?.displayName || "Peer Educator",
        glow: glow.trim(),
        grow: grow.trim(),
        nextMove: nextMove.trim(),
      });
      setPosts((current) =>
        current.map((post) => {
          if (post.id !== postId) return post;
          const existing = post.replies ?? [];
          if (existing.some((r) => r.id === savedReply.id)) return post;
          return { ...post, replies: [...existing, savedReply] };
        }),
      );
      setGlow("");
      setGrow("");
      setNextMove("");
      setReplyOpenFor(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Peer review reply could not be saved.");
    } finally {
      setReplyBusy(false);
    }
  };

  return (
    <TeachShell active="Community">
      <TeachPrivate>
        <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1440px] px-5 py-10 sm:px-8">
          <section className="rounded-[34px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
              <div className="max-w-3xl">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] px-3.5 py-1 text-xs font-extrabold tracking-wider uppercase text-[var(--lx-primary-text)]">
                  Lurexa Teach Community · Structured Peer Review
                </span>
                <h1 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-[-0.03em] leading-tight text-[var(--lx-ink)]">
                  Professional growth should have people in it.
                </h1>
                <p className="mt-4 max-w-2xl text-sm sm:text-base leading-relaxed text-[var(--lx-muted)]">
                  Exchange Glow / Grow / Next Move classroom feedback with fellow educators and promote substantive contributions into your Evidence Portfolio for mentor verification.
                </p>
              </div>
              <Button
                variant="unstyled"
                onClick={() => setShowComposer((value) => !value)}
                className="inline-flex min-h-12 shrink-0 self-start lg:self-center items-center rounded-2xl bg-[var(--lx-primary)] px-7 text-sm font-extrabold text-white shadow-md hover:opacity-95 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
              >
                {showComposer ? "Close composer" : "Create a post"}
              </Button>
            </div>
          </section>

          {showComposer && (
            <form onSubmit={submit} className="mt-6 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6 sm:p-7">
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                NEW PROFESSIONAL CONTRIBUTION
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-extrabold text-[var(--lx-muted)]">
                  Circle
                  <select
                    value={circleId}
                    onChange={(e) => setCircleId(e.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4"
                  >
                    <option value="">General Teach community</option>
                    {circles.map(([id, name]) => (
                      <option key={id} value={id}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-sm font-extrabold text-[var(--lx-muted)]">
                  Title
                  <Input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] px-4"
                    placeholder="What classroom move or lesson design do you want peer feedback on?"
                  />
                </label>
              </div>
              <label className="mt-4 block text-sm font-extrabold text-[var(--lx-muted)]">
                Contribution
                <textarea
                  required
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  className="mt-2 min-h-36 w-full rounded-xl border border-[var(--lx-border)] p-4"
                  placeholder="Share the classroom context, CEFR level, what you tried, and what feedback you want."
                />
              </label>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-bold text-[var(--lx-muted)]">
                  Posts may be promoted to an evidence draft, but community activity is never automatically verified evidence.
                </p>
                <Button variant="primary" disabled={busy} className="min-h-11 rounded-xl px-5 text-sm font-extrabold">
                  {busy ? "Publishing…" : "Publish contribution"}
                </Button>
              </div>
            </form>
          )}

          {error && (
            <p role="alert" className="mt-5 rounded-2xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-4 text-sm font-extrabold text-[var(--lx-destructive)]">
              {error}
            </p>
          )}

          <section className="mt-10">
            <div>
              <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                PROFESSIONAL CIRCLES
              </p>
              <h2 className="mt-2 text-3xl font-black tracking-[-.045em]">
                Find the context that matches your work.
              </h2>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {circles.map(([id, name, copy], i) => {
                const isActive = circleId === id;
                return (
                  <article
                    key={id}
                    className={`flex flex-col justify-between rounded-[24px] border p-6 shadow-sm transition ${
                      isActive
                        ? "border-[var(--lx-primary)] bg-[var(--lx-canvas)] ring-2 ring-[var(--lx-primary)]/20"
                        : "border-[var(--lx-border)] bg-[var(--lx-surface)]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`grid h-12 w-12 place-items-center rounded-2xl font-black ${
                          i % 2 ? "bg-[var(--lx-canvas)] text-[var(--lx-accent)]" : "bg-[var(--lx-canvas)] text-[var(--lx-primary)]"
                        }`}
                      >
                        {name.charAt(0)}
                      </div>
                      {isActive && (
                        <span className="rounded-full bg-[var(--lx-primary)]/10 px-2.5 py-1 text-[10px] font-extrabold text-[var(--lx-primary)]">
                          Active Circle
                        </span>
                      )}
                    </div>
                    <h3 className="mt-5 text-lg font-black">{name}</h3>
                    <p className="mt-2 text-sm leading-6 text-[var(--lx-muted)]">{copy}</p>
                    <Button
                      type="button"
                      variant={isActive ? "primary" : "secondary"}
                      onClick={async () => {
                        setCircleId(isActive ? "" : id);
                        try {
                          setPosts(await TeachService.listCommunityPosts(isActive ? undefined : id));
                        } catch (err) {
                          setError(err instanceof Error ? err.message : "Circle could not be loaded.");
                        }
                      }}
                      className="mt-5 min-h-11 rounded-xl text-sm font-extrabold"
                    >
                      {isActive ? "Viewing circle ✓" : "Open circle →"}
                    </Button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="mt-12 grid gap-5 lg:grid-cols-[1.35fr_.65fr]">
            <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                    COMMUNITY FEED
                  </p>
                  <h2 className="mt-2 text-2xl font-black">Conversations worth joining</h2>
                </div>
                {circleId && (
                  <Button
                    variant="ghost"
                    onClick={() => {
                      setCircleId("");
                      void load();
                    }}
                    className="text-sm font-extrabold text-[var(--lx-secondary)]"
                  >
                    Show all
                  </Button>
                )}
              </div>

              {posts.length ? (
                posts.map((post) => {
                  const postReplies = post.replies ?? [];
                  return (
                    <article key={post.id} className="mt-6 border-t border-[var(--lx-border)] pt-6 space-y-4">
                      <div className="flex gap-4">
                        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--lx-canvas)] font-black text-[var(--lx-secondary)]">
                          {post.authorName.charAt(0)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <b className="text-sm text-[var(--lx-muted)]">{post.authorName}</b>
                          <h3 className="mt-1 text-lg font-black leading-6">{post.title}</h3>
                          <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[var(--lx-muted)]">{post.body}</p>
                          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--lx-muted)]">
                            <span>{new Date(post.createdAt).toLocaleDateString()}</span>
                            <button
                              type="button"
                              onClick={() => setReplyOpenFor(replyOpenFor === post.id ? null : post.id)}
                              className="text-[var(--lx-primary)] hover:underline"
                            >
                              {replyOpenFor === post.id ? "Cancel Peer Review" : "✦ Add Glow / Grow / Next Move Review"}
                            </button>
                            {post.evidenceEligible ? (
                              <Link
                                href={`/growth?moduleId=peer-review&title=${encodeURIComponent(post.title)}`}
                                className="text-[var(--lx-secondary)] hover:underline"
                              >
                                Promote to Evidence Draft →
                              </Link>
                            ) : null}
                          </div>

                          {/* Threaded Glow / Grow / Next Move Peer Reviews */}
                          {postReplies.length > 0 ? (
                            <div className="mt-4 space-y-2.5 pl-3 border-l-2 border-[var(--lx-border)]">
                              {postReplies.map((r) => (
                                <div key={r.id} className="rounded-xl bg-[var(--lx-canvas)] p-3 text-xs space-y-1">
                                  <p className="font-black text-[var(--lx-ink)]">{r.authorName} · Peer Review</p>
                                  {r.glow ? <p><strong className="text-emerald-700 dark:text-emerald-300">Glow:</strong> {r.glow}</p> : null}
                                  {r.grow ? <p><strong className="text-amber-700 dark:text-amber-300">Grow:</strong> {r.grow}</p> : null}
                                  {r.nextMove ? <p><strong className="text-[var(--lx-primary)]">Next Move:</strong> {r.nextMove}</p> : null}
                                </div>
                              ))}
                            </div>
                          ) : null}

                          {replyOpenFor === post.id ? (
                            <div className="mt-4 rounded-2xl border border-[var(--lx-border)] bg-[var(--lx-canvas)] p-4 space-y-2.5 text-xs">
                              <p className="font-black text-[var(--lx-primary)]">Structured Peer Feedback</p>
                              <Input
                                aria-label="Glow feedback"
                                value={glow}
                                onChange={(e) => setGlow(e.target.value)}
                                placeholder="Glow — What instructional move worked especially well?"
                                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs"
                              />
                              <Input
                                aria-label="Grow feedback"
                                value={grow}
                                onChange={(e) => setGrow(e.target.value)}
                                placeholder="Grow — Where could learner talk time or scaffolding be sharpened?"
                                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs"
                              />
                              <Input
                                aria-label="Next Move suggestion"
                                value={nextMove}
                                onChange={(e) => setNextMove(e.target.value)}
                                placeholder="Next Move — One concrete experiment for next class"
                                className="w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-3 py-2 text-xs"
                              />
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                disabled={replyBusy}
                                onClick={() => void submitPeerReviewReply(post.id)}
                                className="rounded-xl font-bold"
                              >
                                {replyBusy ? "Saving Review…" : "Post Peer Review"}
                              </Button>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </article>
                  );
                })
              ) : (
                <p className="mt-6 rounded-2xl bg-[var(--lx-canvas)] p-5 text-sm leading-6 text-[var(--lx-muted)]">
                  No contributions here yet. Start the professional conversation.
                </p>
              )}
            </article>

            <aside className="space-y-5">
              <article className="rounded-[28px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-7 text-[var(--lx-ink)]">
                <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary-text)]">
                  WEEKLY CHALLENGE
                </p>
                <h2 className="mt-3 text-2xl font-extrabold text-[var(--lx-ink)]">
                  Share one classroom move that increased student talk time.
                </h2>
                <Button
                  variant="unstyled"
                  onClick={() => setShowComposer(true)}
                  className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-[var(--lx-primary)] px-4 text-sm font-extrabold text-white shadow-sm transition hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring)]"
                >
                  Contribute →
                </Button>
              </article>
              <article className="rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7">
                <p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">
                  COMMUNITY STANDARD
                </p>
                <h2 className="mt-3 text-xl font-black">
                  Useful professional exchange over engagement metrics.
                </h2>
                <p className="mt-3 text-sm leading-6 text-[var(--lx-muted)]">
                  Teach prioritizes Glow/Grow/Next Move peer feedback, classroom evidence, and pedagogical reflection—not follower counts or viral ranking.
                </p>
              </article>
            </aside>
          </section>
        </main>
      </TeachPrivate>
    </TeachShell>
  );
}
