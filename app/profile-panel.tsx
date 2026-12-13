"use client";

import Image from "next/image";
import Link from "next/link";
import { BriefcaseBusiness, Code2 } from "lucide-react";
import { profile, projects, technologies } from "@/lib/portfolio";
import { buildTechnologyGroups } from "@/lib/technologies";
import { validMediaUrl } from "@/lib/urls";
import PendulumStage from "./pendulum-stage";
import { resolveLocalMedia } from "./project-media";

export default function ProfilePanel({ totalLikes, onContact, headingLevel = "h1" }: { totalLikes: number; onContact: () => void; headingLevel?: "h1" | "p" }) {
  const publishedCount = projects.filter((project) => project.status === "published").length;
  const technologyCount = buildTechnologyGroups(technologies, projects).reduce((sum, group) => sum + group.technologies.length, 0);
  const formatCount = (count: number) => new Intl.NumberFormat().format(count);
  const localAvatar = resolveLocalMedia(profile.avatarUrl);

  return (
        <div className="profile-column">
        <aside className="profile-panel" aria-label="Developer profile">
          <header className="topbar">
            <Link className="wordmark" href="/" aria-label="LOTER home"><Code2 size={18} /><span>LOTER</span></Link>
            <div className="top-actions">{process.env.NODE_ENV !== "production" && <Link className="icon-button" href="/admin" aria-label="Open local comment moderation"><BriefcaseBusiness size={17} /></Link>}</div>
          </header>

          <section className="profile-intro">
            <div className="profile-avatar">{profile.avatarUrl.startsWith("/") ? <Image src={localAvatar ?? profile.avatarUrl} alt={`${profile.name} profile photo`} width={76} height={76} preload={true} placeholder={localAvatar ? "blur" : "empty"} /> : <img src={profile.avatarUrl} alt={`${profile.name} profile photo`} width={72} height={72} decoding="async" />}</div>
            <div className="profile-copy">{headingLevel === "h1" ? <h1 className="profile-name">{profile.name}</h1> : <p className="profile-name">{profile.name}</p>}<p className="handle">{profile.handle}</p><p className="role">{profile.role}</p><span className={`availability ${profile.available === true ? "available" : ""}`}><span />{profile.available === null ? "Availability not set" : profile.available ? "Open to junior & intern roles" : "Currently focused"}</span></div>
          </section>

          <section className="profile-summary">
            <div className="profile-stats">
              <div><strong>{publishedCount}</strong><span>Projects</span></div>
              <div><strong>{technologyCount}</strong><span>Technologies</span></div>
              <div><strong>{formatCount(totalLikes)}</strong><span>Likes</span></div>
            </div>
            <p className="bio">{profile.bio}</p>
            <dl className="profile-ledger" aria-label="Profile details">
              <div><dt>Base</dt><dd>Philippines · Remote</dd></div>
              <div><dt>Focus</dt><dd>Full-Stack Web · Offline AI</dd></div>
              <div><dt>Degree</dt><dd>BSCS · ISU (2027)</dd></div>
            </dl>
            <PendulumStage />
            <div className="profile-actions"><button type="button" className="button button-primary" onClick={() => onContact()}>Contact Me</button>{validMediaUrl(profile.resumeUrl) ? <a className="button button-outline" href={profile.resumeUrl} download>Download CV</a> : <button type="button" className="button button-outline" disabled title="No résumé has been published">CV unavailable</button>}</div>
            <footer className="profile-copyright">
              <p>© {new Date().getFullYear()} {profile.name}</p>
            </footer>
          </section>
        </aside>
        </div>
  );
}
