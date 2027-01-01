import type { WrappedGithubYearStats } from "./wrapped-types.ts";

export type GithubStats = {
  username: string;
  profileUrl: string;
  from: string;
  to: string;
  contributions: {
    total: number;
    activeDays: number;
    longestStreak: number;
    includesPrivate: boolean;
  };
  repositories: number;
  weeks: Array<{ days: Array<{ date: string; count: number; weekday: number; level: 0 | 1 | 2 | 3 | 4 }> }>;
  languages: Array<{ name: string; color: string; percent: number }>;
};

export type GithubGraphqlData = {
  user: {
    login: string;
    url: string;
    contributionsCollection: {
      restrictedContributionsCount: number;
      contributionCalendar: {
        weeks: Array<{ contributionDays: Array<{ date: string; contributionCount: number; weekday: number }> }>;
      };
    };
    repositories: {
      totalCount: number;
      nodes: Array<{
        isFork: boolean;
        languages: { edges: Array<{ size: number; node: { name: string; color: string | null } }> };
      }>;
    };
  } | null;
};

type ContributionDay = { date: string; count: number };
type ContributionWeek = { days: ReadonlyArray<ContributionDay> };
type Language = { name: string; color: string | null; size: number };
type LanguageRepository = { isFork: boolean; languages: ReadonlyArray<Language> };

const GITHUB_USERNAME = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const DAY = 86_400_000;
const OTHER_COLOR = "#6e7681";

export function githubUsername(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (url.hostname !== "github.com" && url.hostname !== "www.github.com") return null;
    const username = url.pathname.split("/").filter(Boolean)[0] ?? "";
    return GITHUB_USERNAME.test(username) ? username : null;
  } catch {
    return null;
  }
}

export function summarizeContributions(weeks: ReadonlyArray<ContributionWeek>) {
  const counts = new Map<string, number>();
  for (const day of weeks.flatMap((week) => week.days)) {
    const count = Math.max(0, Math.trunc(day.count));
    if (!Number.isFinite(count)) continue;
    counts.set(day.date, (counts.get(day.date) ?? 0) + count);
  }
  const days = [...counts].sort(([a], [b]) => a.localeCompare(b));
  const total = days.reduce((sum, [, count]) => sum + count, 0);
  const activeDays = days.filter(([, count]) => count > 0).length;
  let longestStreak = 0;
  let streak = 0;
  let previous: number | null = null;
  for (const [date, count] of days) {
    const time = Date.parse(`${date}T00:00:00Z`);
    if (!Number.isFinite(time)) { previous = null; continue; }
    if (count > 0) {
      streak = previous !== null && time - previous === DAY ? streak + 1 : 1;
      longestStreak = Math.max(longestStreak, streak);
    } else {
      streak = 0;
    }
    previous = time;
  }
  return { total, activeDays, longestStreak };
}

export function contributionLevel(count: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (max <= 1) return 4;
  const ratio = count / max;
  if (ratio <= 0.25) return 1;
  if (ratio <= 0.5) return 2;
  if (ratio <= 0.75) return 3;
  return 4;
}

export function aggregateLanguages(repositories: ReadonlyArray<LanguageRepository>) {
  const totals = new Map<string, { name: string; color: string; size: number }>();
  for (const repository of repositories) {
    if (repository.isFork) continue;
    for (const language of repository.languages) {
      if (!Number.isFinite(language.size) || language.size <= 0) continue;
      const name = language.name.trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const current = totals.get(key);
      if (current) current.size += language.size;
      else totals.set(key, { name, color: language.color || "#8b949e", size: language.size });
    }
  }
  const total = [...totals.values()].reduce((sum, language) => sum + language.size, 0);
  if (!total) return [];
  const sorted = [...totals.values()].sort((a, b) => b.size - a.size);
  const languages = sorted.slice(0, 5).map((language) => ({
    name: language.name,
    color: language.color,
    percent: Math.round((language.size / total) * 100),
  }));
  const other = 100 - languages.reduce((sum, language) => sum + language.percent, 0);
  if (sorted.length > 5 && other > 0) languages.push({ name: "Other", color: OTHER_COLOR, percent: other });
  return languages;
}

export function toGithubStats(data: GithubGraphqlData, from: string, to: string): GithubStats | null {
  const user = data.user;
  if (!user) return null;
  const rawWeeks = user.contributionsCollection.contributionCalendar.weeks;
  const summary = summarizeContributions(rawWeeks.map((week) => ({
    days: week.contributionDays.map((day) => ({ date: day.date, count: day.contributionCount })),
  })));
  const max = rawWeeks.reduce((highest, week) => week.contributionDays.reduce((weekHighest, day) => Math.max(weekHighest, day.contributionCount), highest), 0);
  const languages = aggregateLanguages(user.repositories.nodes.map((repository) => ({
    isFork: repository.isFork,
    languages: repository.languages.edges.map((edge) => ({
      name: edge.node.name,
      color: edge.node.color,
      size: edge.size,
    })),
  })));
  return {
    username: user.login,
    profileUrl: user.url,
    from,
    to,
    contributions: {
      ...summary,
      includesPrivate: user.contributionsCollection.restrictedContributionsCount > 0,
    },
    repositories: user.repositories.totalCount,
    weeks: rawWeeks.map((week) => ({
      days: week.contributionDays.map((day) => ({
        date: day.date,
        count: day.contributionCount,
        weekday: day.weekday,
        level: contributionLevel(day.contributionCount, max),
      })),
    })),
    languages,
  };
}

export type GithubYearGraphqlData = {
  user: {
    login: string;
    contributionsCollection: {
      totalCommitContributions: number;
      totalPullRequestContributions: number;
      totalIssueContributions: number;
      totalRepositoryContributions: number;
      restrictedContributionsCount: number;
      contributionCalendar: {
        weeks: Array<{ contributionDays: Array<{ date: string; contributionCount: number; weekday: number }> }>;
      };
      commitContributionsByRepository: Array<{
        repository: {
          name: string;
          isPrivate: boolean;
          primaryLanguage: { name: string; color: string | null } | null;
        };
        contributions: { totalCount: number };
      }>;
    };
    repositories: {
      totalCount: number;
      nodes: Array<{
        isFork: boolean;
        languages: { edges: Array<{ size: number; node: { name: string; color: string | null } }> };
      }>;
    };
  } | null;
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export function getGithubYearBounds(year: number, now = new Date()): { from: string; to: string } {
  const from = new Date(Date.UTC(year, 0, 1, 0, 0, 0, 0));
  const yearEnd = new Date(Date.UTC(year, 11, 31, 23, 59, 59, 999));
  const to = now.getTime() < yearEnd.getTime() && now.getUTCFullYear() === year ? now : yearEnd;
  return { from: from.toISOString(), to: to.toISOString() };
}

function downsampleHeatmap(days: ReadonlyArray<{ count: number }>, max: number): Array<0 | 1 | 2 | 3 | 4> {
  const cells = 112;
  if (days.length === 0) return Array.from({ length: cells }, () => 0);
  const out: Array<0 | 1 | 2 | 3 | 4> = [];
  for (let i = 0; i < cells; i++) {
    const start = Math.floor((i * days.length) / cells);
    const end = Math.max(start + 1, Math.floor(((i + 1) * days.length) / cells));
    let bucketPeak = 0;
    for (let j = start; j < end && j < days.length; j++) {
      bucketPeak = Math.max(bucketPeak, days[j].count);
    }
    out.push(contributionLevel(bucketPeak, max));
  }
  return out;
}

export function toGithubYearStats(data: GithubYearGraphqlData, year: number): WrappedGithubYearStats | null {
  const user = data.user;
  if (!user) return null;

  const col = user.contributionsCollection;
  const rawWeeks = col.contributionCalendar.weeks;
  const flatDays = rawWeeks.flatMap((week) =>
    week.contributionDays.map((day) => ({
      date: day.date,
      count: day.contributionCount,
      weekday: day.weekday,
    })),
  );
  const summary = summarizeContributions(
    rawWeeks.map((week) => ({
      days: week.contributionDays.map((day) => ({ date: day.date, count: day.contributionCount })),
    })),
  );
  const max = flatDays.reduce((highest, day) => Math.max(highest, day.count), 0);

  const monthTotals = new Array<number>(12).fill(0);
  const weekdayTotals = new Array<number>(7).fill(0);
  let busiestDay: { date: string; count: number } | null = null;
  let weekdaySum = 0;
  let weekendSum = 0;

  for (const day of flatDays) {
    const count = Math.max(0, day.count);
    const monthIndex = Number(day.date.slice(5, 7)) - 1;
    if (monthIndex >= 0 && monthIndex < 12) {
      monthTotals[monthIndex] += count;
    }
    if (day.weekday >= 0 && day.weekday < 7) {
      weekdayTotals[day.weekday] += count;
      if (day.weekday === 0 || day.weekday === 6) weekendSum += count;
      else weekdaySum += count;
    }
    if (count > 0 && (!busiestDay || count > busiestDay.count)) {
      busiestDay = { date: day.date, count };
    }
  }
  let peakMonthIdx = 0;
  for (let i = 1; i < 12; i++) {
    if (monthTotals[i] > monthTotals[peakMonthIdx]) peakMonthIdx = i;
  }

  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  let peakDayIdx = 0;
  for (let i = 1; i < 7; i++) {
    if (weekdayTotals[i] > weekdayTotals[peakDayIdx]) peakDayIdx = i;
  }
  const splitTotal = weekdaySum + weekendSum;
  const weekdayPct = splitTotal > 0 ? Math.round((weekdaySum / splitTotal) * 100) : 0;
  const weekendPct = splitTotal > 0 ? 100 - weekdayPct : 0;

  const monthly = MONTH_NAMES.map((name, idx) => ({
    month: name.slice(0, 3),
    commits: monthTotals[idx],
  }));

  const topRepositories = col.commitContributionsByRepository
    .filter((item) => !item.repository.isPrivate && item.contributions.totalCount > 0)
    .sort((a, b) => b.contributions.totalCount - a.contributions.totalCount)
    .slice(0, 5)
    .map((item) => ({
      name: item.repository.name,
      language: item.repository.primaryLanguage?.name ?? "Code",
      color: item.repository.primaryLanguage?.color ?? OTHER_COLOR,
      commits: item.contributions.totalCount,
    }));

  const languages = aggregateLanguages(
    user.repositories.nodes.map((repository) => ({
      isFork: repository.isFork,
      languages: repository.languages.edges.map((edge) => ({
        name: edge.node.name,
        color: edge.node.color,
        size: edge.size,
      })),
    })),
  );

  return {
    username: user.login,
    year,
    contributions: {
      total: summary.total,
      commits: col.totalCommitContributions,
      pullRequests: col.totalPullRequestContributions,
      issues: col.totalIssueContributions,
      newRepositories: col.totalRepositoryContributions,
      privateContributions: col.restrictedContributionsCount,
      activeDays: summary.activeDays,
      longestStreak: summary.longestStreak,
      peakMonth: summary.total > 0 ? MONTH_NAMES[peakMonthIdx] : "—",
    },
    publicRepositories: user.repositories.totalCount,
    topRepositories,
    languages,
    heatmap: downsampleHeatmap(flatDays, max),
    monthly,
    busiestDay,
    weekdaySplit: {
      weekdayPct,
      weekendPct,
      peakDayName: summary.total > 0 ? dayNames[peakDayIdx] : "—",
    },
  };
}
