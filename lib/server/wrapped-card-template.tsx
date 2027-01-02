import { formatCoverThesis, isDisplayableLocation, pluralize } from "../wrapped-data.ts";
import { WRAPPED_CHAPTER_TITLES, WRAPPED_THEMES } from "../wrapped-themes.ts";
import {
  WRAPPED_CARD_IDS,
  type WrappedCardId,
  type WrappedSummary,
  type WrappedThemeId,
} from "../wrapped-types.ts";

export type WrappedCardAssets = {
  avatarDataUri: string | null;
  projectImages: Record<string, string>;
};

const numberFormat = new Intl.NumberFormat("en-US");

export function renderWrappedCardElement(
  summary: WrappedSummary,
  cardId: WrappedCardId,
  themeId: WrappedThemeId,
  assets: WrappedCardAssets,
) {
  const theme = WRAPPED_THEMES[themeId];
  const cardIndex = WRAPPED_CARD_IDS.indexOf(cardId);
  const indexLabel = `${String(cardIndex + 1).padStart(2, "0")} / 09`;
  const chapterTitle = WRAPPED_CHAPTER_TITLES[cardId];

  const baseFrameStyle = {
    width: "100%",
    height: "100%",
    display: "flex",
    flexDirection: "column" as const,
    justifyContent: "space-between",
    padding: "64px 72px 56px",
    backgroundColor: theme.bg,
    color: theme.ink,
    fontFamily: "Jost",
  };

  function renderBody() {
    const gh = summary.github;
    const db = summary.db;
    const topBuild = summary.topBuild;

    switch (cardId) {
      case "cover": {
        const thesis = formatCoverThesis(summary);
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "48px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "40px" }}>
              {assets.avatarDataUri ? (
                <img
                  src={assets.avatarDataUri}
                  width={168}
                  height={168}
                  style={{ borderRadius: "999px", objectFit: "cover", border: `2px solid ${theme.line}` }}
                />
              ) : null}
              <div
                style={{
                  fontFamily: "Bodoni Moda",
                  fontSize: 220,
                  lineHeight: 0.92,
                  letterSpacing: "-0.03em",
                  color: theme.ink,
                }}
              >
                {String(summary.year)}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 72, lineHeight: 1.06, color: theme.ink }}>
                {summary.profile.name}
              </div>
              <div style={{ fontSize: 34, lineHeight: 1.4, color: theme.secondary }}>{thesis}</div>
            </div>
          </div>
        );
      }

      case "code": {
        if (!gh) {
          return (
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: "24px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 80, lineHeight: 1.08, color: theme.ink }}>
                GitHub activity unavailable
              </div>
              <div style={{ fontSize: 32, color: theme.secondary }}>
                GitHub activity not connected for this edition
              </div>
            </div>
          );
        }
        const rows = 7;
        const cols = 16;
        const matrixRows = Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => gh.heatmap[c * rows + r] ?? 0),
        );
        const activeDaysText = `contributions across ${pluralize(gh.contributions.activeDays, "active day")}`;
        const codeSubtitle =
          gh.contributions.privateContributions > 0
            ? `${activeDaysText} · includes ${numberFormat.format(gh.contributions.privateContributions)} private`
            : activeDaysText;
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.95, letterSpacing: "-0.03em" }}>
                {numberFormat.format(gh.contributions.total)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>{codeSubtitle}</div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "10px", padding: "24px 0" }}>
              {matrixRows.map((row, rIdx) => (
                <div key={rIdx} style={{ display: "flex", gap: "10px" }}>
                  {row.map((lv, cIdx) => {
                    const bg =
                      lv >= 3
                        ? theme.accent
                        : lv === 2
                          ? theme.secondary
                          : lv === 1
                            ? theme.muted
                            : theme.line;
                    const opacity = lv === 3 ? 0.65 : lv === 1 ? 0.45 : 1;
                    return (
                      <div
                        key={cIdx}
                        style={{
                          width: 48,
                          height: 48,
                          borderRadius: 6,
                          backgroundColor: bg,
                          opacity,
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>

            <div style={{ display: "flex", borderTop: `2px solid ${theme.line}`, paddingTop: "28px", gap: "24px" }}>
              <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: "6px" }}>
                <span style={{ fontSize: 26, color: theme.muted }}>Longest streak</span>
                <strong style={{ fontSize: 36, fontWeight: 500 }}>
                  {pluralize(gh.contributions.longestStreak, "day")}
                </strong>
              </div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: "6px" }}>
                <span style={{ fontSize: 26, color: theme.muted }}>Pull requests</span>
                <strong style={{ fontSize: 36, fontWeight: 500 }}>{numberFormat.format(gh.contributions.pullRequests)}</strong>
              </div>
              <div style={{ display: "flex", flexDirection: "column", flex: 1, gap: "6px" }}>
                <span style={{ fontSize: 26, color: theme.muted }}>Peak month</span>
                <strong style={{ fontSize: 36, fontWeight: 500 }}>{gh.contributions.peakMonth}</strong>
              </div>
            </div>
          </div>
        );
      }

      case "repos": {
        const repos = gh?.topRepositories.slice(0, 3) ?? [];
        const maxCommits = repos[0]?.commits || 1;
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 82, lineHeight: 1.06 }}>
                {gh ? pluralize(gh.publicRepositories, "public repository", "public repositories") : "Public repositories"}
              </div>
              <div style={{ fontSize: 32, color: theme.secondary }}>
                {gh
                  ? `${pluralize(gh.contributions.newRepositories, "new repository", "new repositories")} started in ${summary.year}`
                  : "Repository activity unavailable"}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
              {repos.length > 0 ? (
                repos.map((repo, idx) => (
                  <div
                    key={repo.name}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "14px",
                      paddingBottom: "24px",
                      borderBottom: idx < repos.length - 1 ? `2px solid ${theme.line}` : "none",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                      <span style={{ fontSize: idx === 0 ? 44 : 36, fontWeight: 500 }}>
                        {`#${idx + 1} ${repo.name}`}
                      </span>
                      <span style={{ fontSize: 26, color: theme.muted }}>
                        {`${repo.language} · ${pluralize(repo.commits, "commit")}`}
                      </span>
                    </div>
                    <div style={{ display: "flex", width: "100%", height: 10, borderRadius: 99, backgroundColor: theme.line }}>
                      <div
                        style={{
                          width: `${Math.max(12, Math.round((repo.commits / maxCommits) * 100))}%`,
                          height: 10,
                          borderRadius: 99,
                          backgroundColor: idx === 0 ? theme.accent : theme.ink,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 30, color: theme.muted }}>{`No public repository commits recorded in ${summary.year}`}</div>
              )}
            </div>
          </div>
        );
      }

      case "stack": {
        const langs = gh?.languages ?? [];
        const lead = langs[0];
        const breakdown = summary.stackBreakdown;
        const shades = [theme.accent, theme.ink, theme.secondary, theme.muted, theme.line];
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 82, lineHeight: 1.06 }}>
                {lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? summary.leadLanguage} led the stack`}
              </div>
              <div style={{ fontSize: 30, color: theme.secondary }}>
                {lead ? "Current share across public repositories" : "Primary technologies across shipped builds"}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "28px" }}>
              {langs.length > 0 ? (
                <>
                  <div style={{ display: "flex", width: "100%", height: 28, borderRadius: 12, overflow: "hidden", gap: "4px" }}>
                    {langs.map((l, idx) => (
                      <div
                        key={l.name}
                        style={{
                          flexGrow: Math.max(4, l.percent),
                          flexBasis: 0,
                          height: 28,
                          backgroundColor: shades[idx] ?? shades[4],
                        }}
                      />
                    ))}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {langs.map((l, idx) => (
                      <div
                        key={l.name}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "18px 0",
                          borderBottom: idx < langs.length - 1 ? `2px solid ${theme.line}` : "none",
                          fontSize: 32,
                        }}
                      >
                        <span style={{ color: theme.secondary }}>{l.name}</span>
                        <strong style={{ fontWeight: 500 }}>{`${l.percent}%`}</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : breakdown.length > 0 ? (
                <>
                  <div style={{ display: "flex", width: "100%", height: 28, borderRadius: 12, overflow: "hidden", gap: "4px" }}>
                    {breakdown.map((item, idx) => (
                      <div
                        key={item.name}
                        style={{
                          flexGrow: Math.max(4, item.percent),
                          flexBasis: 0,
                          height: 28,
                          backgroundColor: shades[idx] ?? shades[4],
                        }}
                      />
                    ))}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column" }}>
                    {breakdown.map((item, idx) => (
                      <div
                        key={item.name}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          padding: "18px 0",
                          borderBottom: idx < breakdown.length - 1 ? `2px solid ${theme.line}` : "none",
                          fontSize: 32,
                        }}
                      >
                        <span style={{ color: theme.secondary }}>{item.name}</span>
                        <strong style={{ fontWeight: 500 }}>{pluralize(item.count, "build")}</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>

            <div style={{ borderTop: `2px solid ${theme.line}`, paddingTop: "20px", fontSize: 28, color: theme.muted }}>
              {summary.topStack.join(" · ") || summary.leadLanguage}
            </div>
          </div>
        );
      }

      case "builds": {
        const imgs = summary.projects
          .map((p) => ({ title: p.title, uri: p.thumbnailUrl ? assets.projectImages[p.thumbnailUrl] : undefined }))
          .filter((item): item is { title: string; uri: string } => Boolean(item.uri))
          .slice(0, 3);
        const roster = summary.projects.slice(0, 4).map((p) => p.title).join(" · ");
        const extra = summary.projects.length > 4 ? ` + ${summary.projects.length - 4} more` : "";
        const categoryLine = summary.categoryCounts
          .map((item) => `${numberFormat.format(item.count)} ${item.category}`)
          .join(" · ");
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.94 }}>
                {String(summary.projects.length)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>
                {summary.projects.length === 1 ? "project in this edition" : "projects in this edition"}
              </div>
              {categoryLine ? <div style={{ fontSize: 28, color: theme.muted }}>{categoryLine}</div> : null}
            </div>

            {imgs.length > 0 ? (
              <div style={{ display: "flex", gap: "16px", height: 540 }}>
                <img
                  src={imgs[0].uri}
                  width={imgs.length === 1 ? 936 : 520}
                  height={540}
                  style={{ borderRadius: 16, objectFit: "cover", border: `2px solid ${theme.line}` }}
                />
                {imgs.length > 1 ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "16px", flex: 1 }}>
                    <img
                      src={imgs[1].uri}
                      width={400}
                      height={262}
                      style={{ borderRadius: 16, objectFit: "cover", border: `2px solid ${theme.line}` }}
                    />
                    {imgs[2] ? (
                      <img
                        src={imgs[2].uri}
                        width={400}
                        height={262}
                        style={{ borderRadius: 16, objectFit: "cover", border: `2px solid ${theme.line}` }}
                      />
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div style={{ fontSize: 28, color: theme.muted, borderTop: `2px solid ${theme.line}`, paddingTop: "20px" }}>
              {roster ? `${roster}${extra}` : `No projects matched ${summary.year}`}
            </div>
          </div>
        );
      }

      case "reach": {
        const places = db.topLocations.filter(isDisplayableLocation).slice(0, 4);
        const maxVisits = places[0]?.visits || 1;
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.94 }}>
                {numberFormat.format(db.uniqueVisitors)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>
                {`unique visitors across ${pluralize(db.totalVisits, "visit")}`}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {places.length > 0 ? (
                places.map((pl, idx) => (
                  <div
                    key={`${pl.country}-${pl.province}-${pl.city}`}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "12px",
                      paddingBottom: "20px",
                      borderBottom: idx < places.length - 1 ? `2px solid ${theme.line}` : "none",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 32 }}>
                      <span style={{ color: theme.secondary }}>{`${pl.city}, ${pl.country}`}</span>
                      <strong style={{ fontWeight: 500 }}>{numberFormat.format(pl.visits)}</strong>
                    </div>
                    <div style={{ display: "flex", width: "100%", height: 8, borderRadius: 99, backgroundColor: theme.line }}>
                      <div
                        style={{
                          width: `${Math.max(10, Math.round((pl.visits / maxVisits) * 100))}%`,
                          height: 8,
                          borderRadius: 99,
                          backgroundColor: idx === 0 ? theme.accent : theme.ink,
                        }}
                      />
                    </div>
                  </div>
                ))
              ) : (
                <div style={{ fontSize: 30, color: theme.muted }}>
                  {db.totalVisits > 0
                    ? "Location details unavailable for these visits"
                    : `No visits recorded in ${summary.year} yet`}
                </div>
              )}
            </div>
          </div>
        );
      }

      case "likes": {
        const heroUri = topBuild?.thumbnailUrl ? assets.projectImages[topBuild.thumbnailUrl] : undefined;
        const caption =
          db.totalLikes > 0 && topBuild
            ? `${topBuild.title} · ${numberFormat.format(topBuild.likes)} of ${pluralize(db.totalLikes, "total like")}`
            : topBuild
              ? `Featured build · ${topBuild.title}`
              : pluralize(db.totalLikes, "total like");
        const quoteFallback =
          db.totalLikes > 0 || db.approvedComments > 0
            ? `${pluralize(db.totalLikes, "like")} and ${pluralize(db.approvedComments, "approved comment")} in ${summary.year}`
            : `Featured edition highlight for ${summary.year}`;
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {heroUri ? (
                <img
                  src={heroUri}
                  width={936}
                  height={480}
                  style={{ borderRadius: 18, objectFit: "cover", border: `2px solid ${theme.line}` }}
                />
              ) : null}
              <div style={{ fontSize: 30, color: theme.muted }}>{caption}</div>
            </div>

            {db.featuredQuote ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ fontFamily: "Bodoni Moda", fontSize: 54, lineHeight: 1.2, color: theme.ink }}>
                  {`“${db.featuredQuote.body}”`}
                </div>
                <div style={{ fontSize: 28, color: theme.muted }}>
                  {`${db.featuredQuote.name} · ${db.featuredQuote.projectTitle}`}
                </div>
              </div>
            ) : (
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 56, lineHeight: 1.15, color: theme.secondary }}>
                {quoteFallback}
              </div>
            )}
          </div>
        );
      }

      case "persona": {
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "48px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ fontSize: 30, color: theme.muted }}>{`Earned from ${summary.year} work`}</div>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 108, lineHeight: 1.02, color: theme.ink }}>
                {summary.persona.title}
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              {summary.persona.evidence.map(([label, value], idx) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "24px 0",
                    borderBottom: idx < summary.persona.evidence.length - 1 ? `2px solid ${theme.line}` : "none",
                    fontSize: 34,
                  }}
                >
                  <span style={{ color: theme.secondary }}>{label}</span>
                  <strong style={{ fontWeight: 500 }}>{value}</strong>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "summary":
      default: {
        const rows: Array<[string, string]> = [
          ["Top build", topBuild?.title ?? "Portfolio"],
          ["Lead language", summary.leadLanguage],
          ...(gh !== null
            ? [
                ["Contributions", numberFormat.format(gh.contributions.total)] as [string, string],
                ["Longest streak", pluralize(gh.contributions.longestStreak, "day")] as [string, string],
              ]
            : []),
          ["Portfolio visits", numberFormat.format(db.totalVisits)],
          db.totalLikes > 0
            ? ["Total likes", numberFormat.format(db.totalLikes)]
            : ["Edition builds", String(summary.projects.length)],
        ];
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "28px" }}>
              {assets.avatarDataUri ? (
                <img
                  src={assets.avatarDataUri}
                  width={104}
                  height={104}
                  style={{ borderRadius: "999px", objectFit: "cover", border: `2px solid ${theme.line}` }}
                />
              ) : null}
              <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
                <div style={{ fontFamily: "Bodoni Moda", fontSize: 64, lineHeight: 1 }}>{`${summary.year} Wrapped`}</div>
                <div style={{ fontSize: 28, color: theme.muted }}>{summary.profile.name}</div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              {rows.map(([label, value], idx) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    padding: "24px 0",
                    borderBottom: idx < rows.length - 1 ? `2px solid ${theme.line}` : "none",
                    fontSize: 34,
                  }}
                >
                  <span style={{ color: theme.secondary }}>{label}</span>
                  <strong style={{ fontWeight: 500 }}>{value}</strong>
                </div>
              ))}
            </div>
          </div>
        );
      }
    }
  }

  return (
    <div style={baseFrameStyle}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          paddingBottom: "22px",
          borderBottom: `2px solid ${theme.line}`,
          fontSize: 28,
          color: theme.muted,
        }}
      >
        <span style={{ fontFamily: "JetBrains Mono" }}>{indexLabel}</span>
        <span>{chapterTitle}</span>
      </div>

      {renderBody()}

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          paddingTop: "22px",
          borderTop: `2px solid ${theme.line}`,
          fontSize: 26,
          color: theme.muted,
        }}
      >
        <span>{summary.watermark}</span>
        <span style={{ fontFamily: "JetBrains Mono" }}>{String(summary.year)}</span>
      </div>
    </div>
  );
}
