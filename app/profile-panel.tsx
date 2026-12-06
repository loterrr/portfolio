"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { BriefcaseBusiness, Check, Code2, Globe2, Mail } from "lucide-react";
import { profile, projects, technologies } from "@/lib/portfolio";
import { buildTechnologyGroups } from "@/lib/technologies";
import { validExternalUrl, validMediaUrl } from "@/lib/urls";
import BrandLogo from "./brand-logo";

export default function ProfilePanel({ totalLikes, onContact, headingLevel = "h1" }: { totalLikes: number; onContact: () => void; headingLevel?: "h1" | "p" }) {
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const publishedCount = projects.filter((project) => project.status === "published").length;
  const technologyCount = buildTechnologyGroups(technologies, projects).reduce((sum, group) => sum + group.technologies.length, 0);
  const formatCount = (count: number) => new Intl.NumberFormat().format(count);
  const links = [
    ["GitHub", profile.socialLinks.github, <BrandLogo name="GitHub" size={17} key="github" />],
    ["LinkedIn", profile.socialLinks.linkedin, <BrandLogo name="LinkedIn" size={17} key="linkedin" />],
    ["Website", profile.socialLinks.website, <Globe2 size={17} key="website" />],
  ].filter(([, href]) => validExternalUrl(String(href)));

  useEffect(() => () => {
    if (copyTimer.current) clearTimeout(copyTimer.current);
  }, []);

  async function copyEmail() {
    if (!profile.email) return;
    try {
      await navigator.clipboard.writeText(profile.email);
      setCopied(true);
      if (copyTimer.current) clearTimeout(copyTimer.current);
      copyTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.location.href = `mailto:${profile.email}`;
    }
  }

  return (
        <div className="profile-column">
        <aside className="profile-panel" aria-label="Developer profile">
          <header className="topbar">
            <Link className="wordmark" href="/" aria-label="LOTER home"><Code2 size={18} /><span>LOTER</span></Link>
            <div className="top-actions">{process.env.NODE_ENV !== "production" && <Link className="icon-button" href="/admin" aria-label="Open local comment moderation"><BriefcaseBusiness size={17} /></Link>}</div>
          </header>

          <section className="profile-intro">
            <div className="profile-avatar">{profile.avatarUrl.startsWith("/") ? <Image src={profile.avatarUrl} alt={`${profile.name} profile photo`} width={76} height={76} preload={true} /> : <img src={profile.avatarUrl} alt={`${profile.name} profile photo`} width={72} height={72} decoding="async" />}</div>
            <div className="profile-copy">{headingLevel === "h1" ? <h1 className="profile-name">{profile.name}</h1> : <p className="profile-name">{profile.name}</p>}<p className="handle">{profile.handle}</p><p className="role">{profile.role}</p><span className={`availability ${profile.available === true ? "available" : ""}`}><span />{profile.available === null ? "Availability not set" : profile.available ? "Open to junior & intern roles" : "Currently focused"}</span></div>
          </section>

          <section className="profile-summary">
            <div className="profile-stats">
              <div><strong>{publishedCount}</strong><span>Projects</span></div>
              <div><strong>{technologyCount}</strong><span>Technologies</span></div>
              {totalLikes > 0 && <div><strong>{formatCount(totalLikes)}</strong><span>Likes</span></div>}
            </div>
            <p className="bio">{profile.bio}</p>
            <dl className="profile-ledger" aria-label="Profile details">
              <div><dt>Base</dt><dd>Philippines · Remote</dd></div>
              <div><dt>Focus</dt><dd>Full-Stack Web · Offline AI</dd></div>
              <div><dt>Degree</dt><dd>BSCS · ISU (2027)</dd></div>
            </dl>
            <div className="profile-actions"><button type="button" className="button button-primary" onClick={() => onContact()}>Contact Me</button>{validMediaUrl(profile.resumeUrl) ? <a className="button button-outline" href={profile.resumeUrl} download>Download CV</a> : <button type="button" className="button button-outline" disabled title="No résumé has been published">CV unavailable</button>}</div>
            <div className="social-links">
              {links.map(([label, href, icon]) => <a key={String(label)} href={String(href)} target="_blank" rel="noopener noreferrer" aria-label={String(label)} title={String(label)}>{icon}</a>)}
              {profile.email && <button type="button" onClick={() => void copyEmail()} aria-label={copied ? "Email copied" : `Copy ${profile.email}`} title={copied ? "Copied!" : `Copy ${profile.email}`}>{copied ? <Check size={17} aria-hidden="true" /> : <Mail size={17} aria-hidden="true" />}</button>}
              <span className="sr-only" role="status" aria-live="polite">{copied ? "Email copied to clipboard." : ""}</span>
            </div>
            <footer className="profile-copyright">
              <p>© {new Date().getFullYear()} {profile.name}</p>
              <p className="profile-privacy">Uses Vercel Analytics and an anonymous cookie for likes and comments.</p>
            </footer>
          </section>
        </aside>
        </div>
  );
}
