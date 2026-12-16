"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import { getEcosystemUrl } from "@lurexa/config/domains";

interface GuideMessage {
  id: string;
  sender: "guide" | "user";
  text: string;
  links?: Array<{ label: string; href: string }>;
  timestamp: string;
}

interface FAQItem {
  question: string;
  answer: string;
  category: "Learn" | "Coach" | "Teach" | "Insight" | "General";
}

const FAQS: FAQItem[] = [
  {
    category: "Learn",
    question: "How do I resume my English lessons?",
    answer:
      "Click 'Resume Learning' on any enrolled course card, or follow the 'Recommended next step' button at the top of your Learn dashboard to continue through your 144 CEFR A1–C2 lessons.",
  },
  {
    category: "Coach",
    question: "How do Lurexa Coach speaking simulations work?",
    answer:
      "Coach delivers 48 pre-scripted speaking & pronunciation scenarios plus 6 workplace Career Tracks tailored for Dominican Spanish and multi-L1 learners. It provides automated speech & intelligibility feedback using commercial Google Cloud TTS without accent erasure.",
  },
  {
    category: "Teach",
    question: "How do teacher credentials and growth work in Teach?",
    answer:
      "Lurexa Teach delivers 6 proprietary educator development courses (T1–T5 + Contrastive Phonology), connecting classroom evidence, CEFR proficiency growth, and verifiable Lurexa micro-credentials governed by Core.",
  },
  {
    category: "Insight",
    question: "What is CEFR Velocity in Lurexa Insight?",
    answer:
      "CEFR Velocity measures empirical time-to-proficiency across cohorts, comparing observed learning acceleration against international CEFR duration guidelines.",
  },
  {
    category: "Learn",
    question: "Can I practice and learn offline without internet?",
    answer:
      "Yes! Lurexa Learn caches downloaded lesson content locally via Dexie.js so you can continue learning during connectivity drops and sync evidence when you are back online.",
  },
  {
    category: "General",
    question: "How do learning streaks and points calculate?",
    answer:
      "Completing at least one lesson or guided speaking drill per day increments your streak. Every completed lesson awards 10 learning points toward your milestone achievements.",
  },
  {
    category: "General",
    question: "How do I calibrate or take the placement diagnostic?",
    answer:
      "Visit the Placement page on Lurexa Learn to take the adaptive multi-skill diagnostic. It calibrates your listening, grammar, and pronunciation readiness across CEFR A1–C2.",
  },
];

function buildKnowledgeResponses(urls: {
  learn: string;
  coach: string;
  teach: string;
  insight: string;
  docs: string;
}): Array<{
  keywords: string[];
  response: string;
  links?: Array<{ label: string; href: string }>;
}> {
  return [
    {
      keywords: ["coach", "speaking", "pronunciation", "accent", "voice", "talk"],
      response:
        "Lurexa Coach provides 48 guided pronunciation & workplace speaking simulations calibrated for Dominican Spanish and multi-L1 speakers. It targets phonological patterns like initial /s/-cluster epenthesis and coda weakening with automated speech & intelligibility feedback using commercial Google Cloud TTS.",
      links: [{ label: "Open Lurexa Coach ↗", href: urls.coach }],
    },
    {
      keywords: ["resume", "lesson", "course", "learn", "class", "study"],
      response:
        "You can jump straight back into your 144 CEFR A1–C2 lessons by opening your Lurexa Learn dashboard and selecting 'Resume Learning' on your active module.",
      links: [{ label: "Go to Learn Dashboard →", href: `${urls.learn}/dashboard` }],
    },
    {
      keywords: ["teach", "educator", "teacher", "credential", "growth"],
      response:
        "Lurexa Teach delivers 6 proprietary educator development courses (T1–T5 + Contrastive Phonology) to elevate CEFR proficiency, classroom pedagogy, and verifiable Lurexa micro-credentials.",
      links: [{ label: "Open Lurexa Teach ↗", href: urls.teach }],
    },
    {
      keywords: ["offline", "internet", "wifi", "cache", "connection"],
      response:
        "Lurexa Learn supports offline study. Downloaded modules are cached locally in your browser using IndexedDB/Dexie.js so you can complete tasks offline and sync automatically once reconnected.",
    },
    {
      keywords: ["placement", "diagnostic", "level", "cefr", "test", "calibrate"],
      response:
        "The adaptive placement diagnostic evaluates listening, grammar, and pronunciation to calibrate your CEFR level (A1–C2) and recommend your starting module.",
      links: [{ label: "Take Placement Diagnostic 🎯", href: `${urls.learn}/placement` }],
    },
    {
      keywords: ["insight", "analytics", "data", "report", "cohort", "sla"],
      response:
        "Lurexa Insight provides institutional learning telemetry, longitudinal CEFR progression benchmarks, phonemic error heatmaps, and instructor grading SLA tracking.",
      links: [{ label: "Open Lurexa Insight ↗", href: urls.insight }],
    },
    {
      keywords: ["streak", "point", "gamification", "badge", "reward"],
      response:
        "Daily activity keeps your streak alive. Complete at least one lesson, guided speaking drill, or review session every day to build momentum.",
    },
    {
      keywords: ["contact", "support", "help", "email", "bug", "issue", "refund", "billing"],
      response:
        "Need technical, billing, or pedagogical support? Explore our documentation or email our support team directly at support@lurexa.org.",
      links: [
        { label: "Explore Documentation ↗", href: urls.docs },
        { label: "Email support@lurexa.org", href: "mailto:support@lurexa.org" },
      ],
    },
  ];
}

function generateGuideResponse(
  input: string,
  urls: { learn: string; coach: string; teach: string; insight: string; docs: string },
): { text: string; links?: Array<{ label: string; href: string }> } {
  const lower = input.toLowerCase();
  const responses = buildKnowledgeResponses(urls);

  for (const item of responses) {
    if (item.keywords.some((kw) => lower.includes(kw))) {
      return { text: item.response, links: item.links };
    }
  }

  return {
    text: "Browse help topics for Lurexa Learn (144 CEFR lessons), Lurexa Coach (48 speaking simulations), Lurexa Teach (6 educator courses), Lurexa Insight analytics, or placement diagnostics.",
    links: [
      { label: "Placement Diagnostic", href: `${urls.learn}/placement` },
      { label: "Lurexa Documentation", href: urls.docs },
    ],
  };
}

export function EcosystemSupportWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"faq" | "guide" | "feedback">("faq");
  const [inputQuery, setInputQuery] = useState("");
  const [pathname, setPathname] = useState<string>("");

  // Feedback State
  const [feedbackCategory, setFeedbackCategory] = useState<"audio" | "content" | "bug" | "suggestion" | "other">("audio");
  const [feedbackRating, setFeedbackRating] = useState<number>(5);
  const [feedbackMessage, setFeedbackMessage] = useState<string>("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState<boolean>(false);
  const [feedbackSuccess, setFeedbackSuccess] = useState<boolean>(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const ecosystemUrls = useMemo(() => {
    const safeUrl = (product: "learn" | "coach" | "teach" | "insight" | "docs", fallback: string) => {
      try {
        return getEcosystemUrl(product);
      } catch {
        return fallback;
      }
    };
    return {
      learn: safeUrl("learn", "https://learn.lurexa.org"),
      coach: safeUrl("coach", "https://coach.lurexa.org"),
      teach: safeUrl("teach", "https://teach.lurexa.org"),
      insight: safeUrl("insight", "https://insight.lurexa.org"),
      docs: safeUrl("docs", "https://docs.lurexa.org"),
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPathname(window.location.pathname);
      const updatePath = () => setPathname(window.location.pathname);
      window.addEventListener("popstate", updatePath);
      const timer = setInterval(updatePath, 800);
      return () => {
        window.removeEventListener("popstate", updatePath);
        clearInterval(timer);
      };
    }
  }, []);

  const isFocusedWorkflow = useMemo(() => {
    if (!pathname) return false;
    return (
      pathname.startsWith("/onboarding") ||
      pathname.includes("/learn/") ||
      pathname.startsWith("/placement")
    );
  }, [pathname]);

  const [messages, setMessages] = useState<GuideMessage[]>(() => [
    {
      id: "msg-welcome",
      sender: "guide",
      text: "Welcome to the Lurexa Help Center. Search quick curriculum answers or select a topic below.",
      timestamp: "Just now",
      links: [
        { label: "Lurexa Learn", href: ecosystemUrls.learn },
        { label: "Lurexa Coach", href: ecosystemUrls.coach },
      ],
    },
  ]);

  const guideBottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const docsUrl = ecosystemUrls.docs;

  // Keyboard shortcut: '?' to toggle help center when not focused on an input
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "?" &&
        !isOpen &&
        !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
      ) {
        e.preventDefault();
        setIsOpen(true);
      } else if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && activeTab === "guide") {
      guideBottomRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [isOpen, activeTab, messages]);

  const handleSendMessage = (textToSend?: string) => {
    const query = (textToSend || inputQuery).trim();
    if (!query) return;

    const userMessage: GuideMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMessage]);
    if (!textToSend) setInputQuery("");

    // Return structured knowledge-base help entry
    setTimeout(() => {
      const reply = generateGuideResponse(query, ecosystemUrls);
      const guideMessage: GuideMessage = {
        id: `guide-${Date.now()}`,
        sender: "guide",
        text: reply.text,
        links: reply.links,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setMessages((prev) => [...prev, guideMessage]);
    }, 200);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackMessage.trim() || feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    setFeedbackError(null);

    try {
      const diagnostics = {
        currentUrl: typeof window !== "undefined" ? window.location.href : undefined,
        viewport: typeof window !== "undefined" ? { width: window.innerWidth, height: window.innerHeight } : undefined,
        userAgent: typeof window !== "undefined" ? window.navigator.userAgent : undefined,
        audioSupported: typeof window !== "undefined" ? Boolean(window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext) : undefined,
        online: typeof window !== "undefined" ? window.navigator.onLine : undefined,
        locale: typeof window !== "undefined" ? window.navigator.language : undefined,
      };

      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: feedbackCategory,
          sentimentScore: feedbackRating,
          message: feedbackMessage.trim(),
          diagnostics,
        }),
      });

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Failed to submit feedback.");
      }

      setFeedbackSuccess(true);
      setFeedbackMessage("");
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : "Submission failed. Please try again.");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const quickPrompts = [
    "How do Coach speaking simulations work?",
    "Can I learn offline without internet?",
    "How do teacher credentials work in Teach?",
    "Where is the placement diagnostic?",
  ];

  // In focused learning workflows, render a minimal non-distracting pill rather than hiding completely
  if (isFocusedWorkflow && !isOpen) {
    return (
      <aside className="fixed bottom-4 right-4 z-40 select-none" aria-label="Quick Feedback & Help">
        <button
          type="button"
          onClick={() => {
            setActiveTab("feedback");
            setIsOpen(true);
          }}
          className="flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 shadow-md hover:bg-slate-50 dark:hover:bg-slate-800 transition"
          title="Report an issue or give feedback"
        >
          <span>🐞</span>
          <span>Report Issue</span>
        </button>
      </aside>
    );
  }

  return (
    <>
      {/* Persistent Floating Bottom-Right Help Center Button */}
      {!isFocusedWorkflow && (
        <aside className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 select-none" aria-label="Lurexa Help Center & FAQs">
          <button
            type="button"
            onClick={() => setIsOpen((prev) => !prev)}
            className="group relative flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-600 text-white shadow-2xl shadow-indigo-600/40 transition-all duration-300 hover:scale-110 hover:shadow-indigo-600/50 focus:outline-none focus:ring-4 focus:ring-indigo-400/40"
            aria-label={isOpen ? "Close Lurexa Help Center" : "Open Lurexa Help Center & FAQs"}
            title="Lurexa Help Center & FAQs (Press ?)"
          >
            <span className="text-xl font-black transition-transform duration-200 group-hover:scale-110">
              {isOpen ? "✕" : "?"}
            </span>
          </button>
        </aside>
      )}

      {/* Floating Help Center Modal / Window */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-end p-4 sm:p-6 pointer-events-none"
          role="dialog"
          aria-modal="true"
          aria-label="Lurexa Help Center"
        >
          <div
            className="pointer-events-auto flex flex-col h-[540px] max-h-[85vh] w-full max-w-sm sm:max-w-md rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 shadow-2xl shadow-slate-900/20 overflow-hidden transition-all duration-200"
          >
            {/* Window Header */}
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 px-5 py-3.5 backdrop-blur-md">
              <div className="flex items-center gap-2.5">
                <div className="grid size-9 place-items-center rounded-full bg-gradient-to-br from-indigo-600 to-violet-600 text-white text-base font-black shadow-sm">
                  ?
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h3 className="text-sm font-black text-slate-900 dark:text-white">Lurexa Help Center</h3>
                  </div>
                  <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                    Structured Curriculum &amp; Support
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 text-xs font-bold transition"
                  aria-label="Close help center"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Subheader Navigation Tabs */}
            <div className="flex border-b border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 px-5 pt-2">
              <button
                type="button"
                onClick={() => setActiveTab("faq")}
                className={`flex-1 border-b-2 pb-2.5 text-xs font-extrabold transition ${
                  activeTab === "faq"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                📚 FAQs
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("guide")}
                className={`flex-1 border-b-2 pb-2.5 text-xs font-extrabold transition ${
                  activeTab === "guide"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                🧭 Quick Guide
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("feedback");
                  setFeedbackSuccess(false);
                }}
                className={`flex-1 border-b-2 pb-2.5 text-xs font-extrabold transition ${
                  activeTab === "feedback"
                    ? "border-indigo-600 text-indigo-600 dark:text-indigo-400"
                    : "border-transparent text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                🐞 Feedback
              </button>
            </div>

            {/* Window Content */}
            {activeTab === "guide" ? (
              <div className="flex flex-1 flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-900/30">
                {/* Help Guide History */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl p-3 text-xs leading-relaxed ${
                          msg.sender === "user"
                            ? "bg-indigo-600 text-white font-medium rounded-tr-xs"
                            : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-normal rounded-tl-xs shadow-xs"
                        }`}
                      >
                        <p>{msg.text}</p>
                        {msg.links && msg.links.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                            {msg.links.map((link, idx) => (
                              <a
                                key={idx}
                                href={link.href}
                                className="inline-flex items-center rounded-lg bg-indigo-50 dark:bg-indigo-950/60 px-2 py-1 text-[10px] font-bold text-indigo-700 dark:text-indigo-300 hover:underline"
                              >
                                {link.label}
                              </a>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="mt-1 px-1 text-[9px] text-slate-400">{msg.timestamp}</span>
                    </div>
                  ))}
                  <div ref={guideBottomRef} />
                </div>

                {/* Quick Topics */}
                <div className="border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-slate-950 p-2.5">
                  <div className="flex gap-1.5 overflow-x-auto pb-1.5 scrollbar-none">
                    {quickPrompts.map((prompt, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => handleSendMessage(prompt)}
                        className="shrink-0 rounded-full border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1 text-[10px] font-bold text-slate-600 dark:text-slate-300 hover:border-indigo-400 hover:bg-white transition"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>

                  {/* Topic Search Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleSendMessage();
                    }}
                    className="mt-1 flex items-center gap-2"
                  >
                    <input
                      ref={inputRef}
                      type="text"
                      value={inputQuery}
                      onChange={(e) => setInputQuery(e.target.value)}
                      placeholder="Search help topics (lessons, pronunciation, CEFR)..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3.5 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                    />
                    <button
                      type="submit"
                      disabled={!inputQuery.trim()}
                      className="inline-flex size-8 items-center justify-center rounded-xl bg-indigo-600 text-white font-bold text-xs disabled:opacity-40 hover:bg-indigo-700 transition"
                      aria-label="Search help topic"
                    >
                      ↑
                    </button>
                  </form>
                </div>
              </div>
            ) : activeTab === "faq" ? (
              /* FAQ Mode */
              <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-slate-900/30">
                <p className="text-[11px] font-medium text-slate-500">
                  Select a question to view direct guidance across the Lurexa ecosystem.
                </p>

                <div className="space-y-2">
                  {FAQS.map((faq, index) => (
                    <details
                      key={index}
                      className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 text-xs shadow-xs transition"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between font-bold text-slate-900 dark:text-white focus:outline-none">
                        <span className="flex items-center gap-2">
                          <span className="rounded-md bg-indigo-50 dark:bg-indigo-950 px-1.5 py-0.5 text-[9px] font-black text-indigo-600 dark:text-indigo-400">
                            {faq.category}
                          </span>
                          <span>{faq.question}</span>
                        </span>
                        <span className="ml-2 text-slate-400 transition-transform group-open:rotate-180">
                          ▼
                        </span>
                      </summary>
                      <p className="mt-2 text-slate-600 dark:text-slate-300 leading-relaxed font-normal">
                        {faq.answer}
                      </p>
                    </details>
                  ))}
                </div>

                <div className="rounded-2xl border border-indigo-100 dark:border-indigo-950 bg-indigo-50/60 dark:bg-indigo-950/40 p-3.5 text-xs text-indigo-950 dark:text-indigo-200">
                  <p className="font-bold">Need official developer documentation?</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
                    Explore curriculum architecture, CEFR specifications, and APIs.
                  </p>
                  <a
                    href={docsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    Open Lurexa Documentation ↗
                  </a>
                </div>
              </div>
            ) : (
              /* Feedback & Bug Reporting Mode */
              <div className="flex flex-1 flex-col overflow-y-auto p-4 bg-slate-50/50 dark:bg-slate-900/30">
                {feedbackSuccess ? (
                  <div className="my-auto flex flex-col items-center justify-center p-6 text-center">
                    <div className="grid size-12 place-items-center rounded-full bg-emerald-100 dark:bg-emerald-950 text-2xl text-emerald-600 dark:text-emerald-400">
                      ✓
                    </div>
                    <h4 className="mt-3 text-sm font-bold text-slate-900 dark:text-white">
                      Thank you for your feedback!
                    </h4>
                    <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                      Your diagnostics and observations have been submitted to the Lurexa engineering and pedagogy team.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setFeedbackSuccess(false);
                        setActiveTab("faq");
                      }}
                      className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white hover:bg-indigo-700 transition"
                    >
                      Back to Help Center
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitFeedback} className="space-y-3.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Category
                      </label>
                      <div className="mt-1.5 grid grid-cols-3 gap-1.5 text-[11px]">
                        {[
                          { id: "audio", label: "🎙️ Audio/Mic" },
                          { id: "content", label: "📖 Content" },
                          { id: "bug", label: "🐛 Glitch" },
                          { id: "suggestion", label: "💡 Idea" },
                          { id: "other", label: "❓ Other" },
                        ].map((cat) => (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => setFeedbackCategory(cat.id as typeof feedbackCategory)}
                            className={`rounded-xl border px-2 py-1.5 font-bold transition text-center ${
                              feedbackCategory === cat.id
                                ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300"
                                : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 hover:border-slate-300"
                            }`}
                          >
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        Experience Rating
                      </label>
                      <div className="mt-1 flex gap-2">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setFeedbackRating(star)}
                            className="text-lg transition hover:scale-125 focus:outline-none"
                            aria-label={`${star} star`}
                          >
                            {star <= feedbackRating ? "★" : "☆"}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="feedback-text" className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                        What happened or what could be better?
                      </label>
                      <textarea
                        id="feedback-text"
                        rows={3}
                        required
                        value={feedbackMessage}
                        onChange={(e) => setFeedbackMessage(e.target.value)}
                        placeholder="E.g., sound wouldn't play on question 3, mic volume was low, button was hard to tap on mobile..."
                        className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                      />
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/60 p-2.5 text-[10px] text-slate-500">
                      <p className="font-semibold text-slate-700 dark:text-slate-300">
                        Auto-Diagnostics Attached:
                      </p>
                      <p className="truncate mt-0.5">URL: {pathname || "/"}</p>
                      <p>Audio Engine: Web Audio API</p>
                    </div>

                    {feedbackError && (
                      <p className="rounded-lg bg-rose-50 p-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
                        {feedbackError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={feedbackSubmitting || !feedbackMessage.trim()}
                      className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white shadow-md hover:bg-indigo-700 disabled:opacity-50 transition"
                    >
                      {feedbackSubmitting ? "Submitting..." : "Send Report & Diagnostics →"}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
