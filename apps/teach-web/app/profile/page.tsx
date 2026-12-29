"use client";

import { FormEvent, useEffect, useState } from "react";
import { TeachService } from "@lurexa/backend";
import type { TeachCefrLevel, TeachCredentialAward, TeachEvidenceSubmission } from "@lurexa/types";
import { TeachShell } from "../components/TeachShell";
import { TeachPrivate } from "../components/TeachPrivate";
import { useTeachAuth } from "../components/TeachAuthProvider";
import { Button } from "@lurexa/ui/button";
import { Input } from "@lurexa/ui/Input";

const cefr: TeachCefrLevel[] = ["A1","A2","B1","B2","C1","C2"];

export default function ProfilePage(){
  const {user,profile,refreshProfile}=useTeachAuth();
  const [editing,setEditing]=useState(false);
  const [displayName,setDisplayName]=useState("");
  const [headline,setHeadline]=useState("");
  const [level,setLevel]=useState<TeachCefrLevel|"">("");
  const [target,setTarget]=useState<TeachCefrLevel|"">("");
  const [experience,setExperience]=useState("");
  const [interests,setInterests]=useState("");
  const [goals,setGoals]=useState("");
  const [evidence,setEvidence]=useState<TeachEvidenceSubmission[]>([]);
  const [awards,setAwards]=useState<TeachCredentialAward[]>([]);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  useEffect(()=>{
    if(!profile) return;
    setDisplayName(profile.displayName); setHeadline(profile.headline??""); setLevel(profile.cefrLevel??""); setTarget(profile.targetCefrLevel??""); setExperience(profile.teachingExperienceYears?.toString()??""); setInterests(profile.interests.join(", ")); setGoals(profile.goals.join(", "));
  },[profile]);
  useEffect(()=>{if(user) Promise.all([TeachService.listEvidence(user.uid),TeachService.listCredentialAwards(user.uid)]).then(([a,b])=>{setEvidence(a);setAwards(b);}).catch(()=>{});},[user]);

  const save=async(event:FormEvent)=>{
    event.preventDefault(); if(!user||!profile) return; setBusy(true); setError("");
    try{
      const token = await user.getIdToken();
      const response = await fetch("/api/teach/profile", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          displayName: displayName.trim() || "Educator",
          headline: headline.trim(),
          cefrLevel: level || undefined,
          targetCefrLevel: target || undefined,
          teachingExperienceYears: experience ? Number(experience) : undefined,
          interests: interests.split(",").map((x) => x.trim()).filter(Boolean),
          goals: goals.split(",").map((x) => x.trim()).filter(Boolean),
        }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(payload.error ?? "Profile could not be saved.");
      }
      await refreshProfile(); setEditing(false);
    }catch(err){setError(err instanceof Error?err.message:"Profile could not be saved.");}
    finally{setBusy(false);}
  };

  const initials=(profile?.displayName||"Educator").split(" ").map((x)=>x[0]).join("").slice(0,2).toUpperCase();
  const verified=evidence.filter((item)=>item.status==="verified").length;

  return <TeachShell active="Dashboard"><TeachPrivate><main id="main-content" tabIndex={-1} className="mx-auto max-w-[1180px] px-5 py-10 sm:px-8"><section className="rounded-[30px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface-tint)] p-8 text-[var(--lx-ink)] shadow-[var(--lx-card-shadow)] sm:p-10"><div className="flex flex-col gap-6 sm:flex-row sm:items-center"><span className="grid h-24 w-24 shrink-0 place-items-center rounded-[28px] border border-[var(--lx-surface-tint-border)] bg-[var(--lx-surface)] text-3xl font-black text-[var(--lx-primary-text)]">{initials}</span><div><p className="text-[10px] font-extrabold tracking-[.18em] text-[var(--lx-primary-text)]">EDUCATOR PROFILE</p><h1 className="mt-2 text-4xl font-extrabold tracking-[-0.03em] text-[var(--lx-ink)]">{profile?.displayName||"Educator"}</h1><p className="mt-2 text-sm text-[var(--lx-muted)]">{profile?.headline||"Build your professional identity in Lurexa Teach."}</p></div><Button onClick={()=>setEditing((value)=>!value)} className="min-h-11 rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4 text-sm font-extrabold text-[var(--lx-ink)] hover:bg-[var(--lx-surface-elevated)] sm:ml-auto">{editing?"Close editor":"Edit profile"}</Button></div></section>

{editing&&<form onSubmit={save} className="mt-6 rounded-[28px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7"><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-extrabold text-[var(--lx-muted)]">Display name<Input value={displayName} onChange={(e)=>setDisplayName(e.target.value)} required className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] px-4"/></label><label className="text-sm font-extrabold text-[var(--lx-muted)]">Professional headline<Input value={headline} onChange={(e)=>setHeadline(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] px-4" placeholder="English educator · Speaking development"/></label><label className="text-sm font-extrabold text-[var(--lx-muted)]">Current CEFR level<select value={level} onChange={(e)=>setLevel(e.target.value as TeachCefrLevel|"")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4"><option value="">Not set</option>{cefr.map((x)=><option key={x}>{x}</option>)}</select></label><label className="text-sm font-extrabold text-[var(--lx-muted)]">Target CEFR level<select value={target} onChange={(e)=>setTarget(e.target.value as TeachCefrLevel|"")} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] bg-[var(--lx-surface)] px-4"><option value="">Not set</option>{cefr.map((x)=><option key={x}>{x}</option>)}</select></label><label className="text-sm font-extrabold text-[var(--lx-muted)]">Teaching experience (years)<Input type="number" min="0" max="60" value={experience} onChange={(e)=>setExperience(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] px-4"/></label><label className="text-sm font-extrabold text-[var(--lx-muted)]">Professional interests<Input value={interests} onChange={(e)=>setInterests(e.target.value)} className="mt-2 min-h-12 w-full rounded-xl border border-[var(--lx-border)] px-4" placeholder="speaking, assessment, AI"/></label></div><label className="mt-4 block text-sm font-extrabold text-[var(--lx-muted)]">Goals <span className="font-medium text-[var(--lx-muted)]">(comma separated)</span><textarea value={goals} onChange={(e)=>setGoals(e.target.value)} className="mt-2 min-h-28 w-full rounded-xl border border-[var(--lx-border)] p-4" placeholder="Reach C1 professional English, strengthen speaking instruction"/></label>{error&&<p role="alert" className="mt-4 rounded-xl border border-[var(--lx-destructive)] bg-[var(--lx-destructive-surface)] p-3 text-sm font-bold text-[var(--lx-destructive)]">{error}</p>}<Button disabled={busy} className="mt-5 min-h-11 rounded-xl bg-[var(--lx-primary)] px-5 text-sm font-extrabold text-white disabled:opacity-60">{busy?"Saving…":"Save educator profile"}</Button></form>}

<section className="mt-6 grid gap-5 lg:grid-cols-[.72fr_1.28fr]"><aside className="space-y-5"><article className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-6"><p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">PROFESSIONAL IDENTITY</p>{[["English level",profile?.cefrLevel??"Not set"],["Target",profile?.targetCefrLevel??"Not set"],["Teaching experience",profile?.teachingExperienceYears!=null?`${profile.teachingExperienceYears} years`:"Not set"],["Interests",profile?.interests.join(", ")||"Not set"]].map(([k,v])=><div key={k} className="mt-4 border-t border-[var(--lx-border)] pt-4"><p className="text-xs font-bold text-[var(--lx-muted)]">{k}</p><b className="mt-1 block text-sm">{v}</b></div>)}</article><article className="rounded-[26px] border border-amber-300 bg-[var(--lx-warning-surface)] p-6"><p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-warning)]">GOALS</p>{profile?.goals.length?profile.goals.map((goal)=><p key={goal} className="mt-3 text-sm leading-6 text-[var(--lx-ink)]">• {goal}</p>):<p className="mt-3 text-sm leading-6 text-[var(--lx-ink)]">Add goals to improve course and Lurexa Mind recommendations.</p>}</article></aside><div className="space-y-5"><article className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7"><p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">PROFESSIONAL EVIDENCE</p><h2 className="mt-2 text-2xl font-black">Growth record</h2><div className="mt-6 grid gap-3 sm:grid-cols-3">{[[profile?.verifiedCefrLevel??profile?.cefrLevel??"—","English"],[String(verified),"Verified evidence"],[String(awards.length),"Credentials"]].map(([n,l])=><div key={l} className="rounded-2xl bg-[var(--lx-surface)] p-5"><b className="text-3xl tracking-[-.05em]">{n}</b><p className="mt-2 text-xs font-bold text-[var(--lx-muted)]">{l}</p></div>)}</div><a href="/growth" className="mt-5 inline-flex min-h-11 items-center text-sm font-extrabold text-[var(--lx-secondary)]">Open evidence portfolio →</a></article><article className="rounded-[26px] border border-[var(--lx-border)] bg-[var(--lx-surface)] p-7"><p className="text-[10px] font-extrabold tracking-[.17em] text-[var(--lx-primary)]">RECENT EVIDENCE</p>{evidence.length?evidence.slice(0,4).map((item)=><div key={item.id} className="mt-5 flex gap-4 border-t border-[var(--lx-border)] pt-5"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl font-black ${item.status==="verified"?"bg-[var(--lx-surface)] text-[var(--lx-accent)]":"bg-[var(--lx-surface)] text-[var(--lx-primary)]"}`}>{item.status==="verified"?"✓":"·"}</span><div><b className="text-sm">{item.title}</b><p className="mt-1 text-xs capitalize text-[var(--lx-muted)]">{item.status} · {item.type.replaceAll("-"," ")}</p></div></div>):<p className="mt-4 text-sm text-[var(--lx-muted)]">No evidence submitted yet.</p>}</article></div></section></main></TeachPrivate></TeachShell>;
}
