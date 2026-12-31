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
    position: "relative" as const,
    overflow: "hidden" as const,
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
        const coverStats: Array<[string, string]> = gh
          ? [
              ["Builds", numberFormat.format(summary.projects.length)],
              ["Contributions", numberFormat.format(gh.contributions.total)],
              ["Visits", numberFormat.format(db.totalVisits)],
            ]
          : [
              ["Builds", numberFormat.format(summary.projects.length)],
              ["Visits", numberFormat.format(db.totalVisits)],
              ["Likes", numberFormat.format(db.totalLikes)],
            ];

        return (
          <div
            style={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              flex: 1,
              padding: "54px 0 46px",
            }}
          >
            {/* Masthead */}
            <div style={{ display: "flex", flexDirection: "column", gap: "26px" }}>
              <div style={{ display: "flex" }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "14px",
                    padding: "12px 26px",
                    borderRadius: "999px",
                    backgroundColor: theme.accentSoft,
                    border: `2px solid ${theme.border}`,
                    fontFamily: "JetBrains Mono",
                    fontSize: 24,
                    letterSpacing: "0.08em",
                    color: theme.ink,
                  }}
                >
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      borderRadius: "999px",
                      backgroundColor: theme.accent,
                    }}
                  />
                  <span>ANNUAL EDITION · 09 CHAPTERS</span>
                </div>
              </div>

              <div
                style={{
                  fontFamily: "Bodoni Moda",
                  fontSize: 286,
                  lineHeight: 0.88,
                  letterSpacing: "-0.04em",
                  color: theme.ink,
                }}
              >
                {String(summary.year)}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "26px" }}>
                <span style={{ fontFamily: "Bodoni Moda", fontSize: 48, color: theme.ink, lineHeight: 1.05 }}>
                  Portfolio Wrapped
                </span>
                <div
                  style={{
                    flex: 1,
                    height: 2,
                    backgroundColor: theme.accent,
                    opacity: 0.72,
                  }}
                />
                <span
                  style={{
                    fontFamily: "JetBrains Mono",
                    fontSize: 22,
                    letterSpacing: "0.08em",
                    color: theme.muted,
                  }}
                >
                  YEAR IN REVIEW
                </span>
              </div>
            </div>

            {/* Elevated creator card */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "36px",
                padding: "40px",
                borderRadius: "34px",
                backgroundColor: theme.surface,
                border: `2px solid ${theme.border}`,
              }}
            >
              {assets.avatarDataUri ? (
                <img
                  src={assets.avatarDataUri}
                  width={210}
                  height={210}
                  style={{
                    borderRadius: "34px",
                    objectFit: "cover",
                    border: `3px solid ${theme.accent}`,
                    flexShrink: 0,
                  }}
                />
              ) : null}
              <div style={{ display: "flex", flexDirection: "column", gap: "12px", flex: 1 }}>
                <div
                  style={{
                    fontFamily: "Bodoni Moda",
                    fontSize: 50,
                    lineHeight: 1.1,
                    color: theme.ink,
                  }}
                >
                  {summary.profile.name}
                </div>
                <div style={{ fontFamily: "JetBrains Mono", fontSize: 30, color: theme.accent }}>
                  {summary.profile.handle}
                </div>
                <div style={{ fontSize: 30, color: theme.muted }}>{summary.profile.role}</div>
              </div>
            </div>

            {/* 3-stat editorial ledger */}
            <div
              style={{
                display: "flex",
                borderTop: `2px solid ${theme.line}`,
                paddingTop: "42px",
              }}
            >
              {coverStats.map(([label, value], idx) => (
                <div
                  key={label}
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    flex: 1,
                    gap: "12px",
                    paddingLeft: idx === 0 ? 0 : 28,
                    paddingRight: idx === 2 ? 0 : 20,
                    borderLeft: idx === 0 ? "none" : `2px solid ${theme.line}`,
                  }}
                >
                  <span
                    style={{
                      fontFamily: "Bodoni Moda",
                      fontSize: 68,
                      lineHeight: 1,
                      color: theme.ink,
                    }}
                  >
                    {value}
                  </span>
                  <span
                    style={{
                      fontFamily: "JetBrains Mono",
                      fontSize: 24,
                      letterSpacing: "0.08em",
                      color: theme.muted,
                    }}
                  >
                    {label.toUpperCase()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case "code": {
        if (!gh) {
          return (
            <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", flex: 1, gap: "24px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 80, lineHeight: 1.08, color: theme.ink }}>
                GitHub stats unavailable
              </div>
              <div style={{ fontSize: 32, color: theme.secondary }}>
                Configure GITHUB_TOKEN to include annual repository and streak telemetry
              </div>
            </div>
          );
        }
        const rows = 7;
        const cols = 16;
        const matrixRows = Array.from({ length: rows }, (_, r) =>
          Array.from({ length: cols }, (_, c) => gh.heatmap[c * rows + r] ?? 0),
        );
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.95, letterSpacing: "-0.03em" }}>
                {numberFormat.format(gh.contributions.total)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>
                contributions across {numberFormat.format(gh.contributions.activeDays)} active days
              </div>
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
                <strong style={{ fontSize: 36, fontWeight: 500 }}>{gh.contributions.longestStreak} days</strong>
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
                {gh ? `${numberFormat.format(gh.publicRepositories)} public repositories` : "Public repositories"}
              </div>
              <div style={{ fontSize: 32, color: theme.secondary }}>
                {gh ? `${numberFormat.format(gh.contributions.newRepositories)} new repositories started in ${summary.year}` : "Repository activity unavailable"}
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
                        #{idx + 1} {repo.name}
                      </span>
                      <span style={{ fontSize: 26, color: theme.muted }}>{repo.language}</span>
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
                <div style={{ fontSize: 30, color: theme.muted }}>No public repository commits recorded in {summary.year}</div>
              )}
            </div>
          </div>
        );
      }

      case "stack": {
        const langs = gh?.languages ?? [];
        const lead = langs[0];
        const shades = [theme.accent, theme.ink, theme.secondary, theme.muted, theme.line];
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 82, lineHeight: 1.06 }}>
                {lead ? `${lead.name} led at ${lead.percent}%` : `${summary.topStack[0] ?? "TypeScript"} led the stack`}
              </div>
              <div style={{ fontSize: 30, color: theme.secondary }}>
                {lead ? "Share of public repository bytes" : "Primary technologies across shipped builds"}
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
                        <strong style={{ fontWeight: 500 }}>{l.percent}%</strong>
                      </div>
                    ))}
                  </div>
                </>
              ) : null}
            </div>

            <div style={{ borderTop: `2px solid ${theme.line}`, paddingTop: "20px", fontSize: 28, color: theme.muted }}>
              {summary.topStack.join(" · ") || "TypeScript · React · Next.js"}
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
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.94 }}>
                {String(summary.projects.length)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>projects in this edition</div>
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
        const places = db.topLocations.slice(0, 4);
        const maxVisits = places[0]?.visits || 1;
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "40px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 168, lineHeight: 0.94 }}>
                {numberFormat.format(db.uniqueVisitors)}
              </div>
              <div style={{ fontSize: 34, color: theme.secondary }}>
                people explored {numberFormat.format(db.totalVisits)} visits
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
                      <span style={{ color: theme.secondary }}>{pl.city}, {pl.country}</span>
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
                <div style={{ fontSize: 30, color: theme.muted }}>No visits recorded in {summary.year} yet</div>
              )}
            </div>
          </div>
        );
      }

      case "likes": {
        const heroUri = topBuild?.thumbnailUrl ? assets.projectImages[topBuild.thumbnailUrl] : undefined;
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
              <div style={{ fontSize: 30, color: theme.muted }}>
                {topBuild
                  ? `${topBuild.title} · ${numberFormat.format(topBuild.likes)} of ${numberFormat.format(db.totalLikes)} total likes`
                  : `${numberFormat.format(db.totalLikes)} total likes`}
              </div>
            </div>

            {db.featuredQuote ? (
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                <div style={{ fontFamily: "Bodoni Moda", fontSize: 54, lineHeight: 1.2, color: theme.ink }}>
                  “{db.featuredQuote.body}”
                </div>
                <div style={{ fontSize: 28, color: theme.muted }}>
                  {db.featuredQuote.name} · {db.featuredQuote.projectTitle}
                </div>
              </div>
            ) : (
              <div style={{ fontFamily: "Bodoni Moda", fontSize: 56, lineHeight: 1.15, color: theme.secondary }}>
                {numberFormat.format(db.totalLikes)} likes and {numberFormat.format(db.approvedComments)} approved comments in {summary.year}
              </div>
            )}
          </div>
        );
      }

      case "persona": {
        return (
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", flex: 1, padding: "48px 0" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              <div style={{ fontSize: 30, color: theme.muted }}>Earned from {summary.year} work</div>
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
          ["Lead language", gh?.languages[0]?.name ?? summary.topStack[0] ?? "TypeScript"],
          ["Contributions", gh ? numberFormat.format(gh.contributions.total) : "—"],
          ["Longest streak", gh ? `${gh.contributions.longestStreak} days` : "—"],
          ["Portfolio visits", numberFormat.format(db.totalVisits)],
          ["Total likes", numberFormat.format(db.totalLikes)],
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
                <div style={{ fontFamily: "Bodoni Moda", fontSize: 64, lineHeight: 1 }}>{summary.year} Wrapped</div>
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
      {cardId === "cover" ? (
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            display: "flex",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: -140,
              left: 220,
              width: 1240,
              height: 1240,
              borderRadius: "999px",
              backgroundImage: `radial-gradient(circle, ${theme.accentSoft} 0%, transparent 65%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 940,
              left: -320,
              width: 1040,
              height: 1040,
              borderRadius: "999px",
              backgroundImage: `radial-gradient(circle, ${theme.accentSoft} 0%, transparent 65%)`,
            }}
          />
          <svg
            width={1080}
            height={1920}
            viewBox="0 0 1080 1920"
            style={{ position: "absolute", top: 0, left: 0 }}
          >
            <circle cx={820} cy={480} r={390} fill="none" stroke={theme.line} strokeWidth={2} />
            <circle cx={820} cy={480} r={530} fill="none" stroke={theme.line} strokeWidth={2} />
            <circle
              cx={820}
              cy={480}
              r={285}
              fill="none"
              stroke={theme.accent}
              strokeWidth={2}
              strokeDasharray="12 18"
              strokeOpacity={0.42}
            />
            <line x1={956} y1={210} x2={1004} y2={210} stroke={theme.muted} strokeWidth={2} strokeOpacity={0.45} />
            <line x1={980} y1={186} x2={980} y2={234} stroke={theme.muted} strokeWidth={2} strokeOpacity={0.45} />
            <line x1={76} y1={1460} x2={124} y2={1460} stroke={theme.muted} strokeWidth={2} strokeOpacity={0.45} />
            <line x1={100} y1={1436} x2={100} y2={1484} stroke={theme.muted} strokeWidth={2} strokeOpacity={0.45} />
          </svg>
        </div>
      ) : null}

      <div
        style={{
          position: "relative",
          zIndex: 1,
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
          position: "relative",
          zIndex: 1,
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
