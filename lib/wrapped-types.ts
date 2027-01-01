export const WRAPPED_CARD_IDS = [
  "cover",
  "code",
  "cadence",
  "repos",
  "stack",
  "spotlight",
  "builds",
  "reach",
  "yoy",
  "likes",
  "persona",
  "summary",
] as const;

export type WrappedCardId = (typeof WRAPPED_CARD_IDS)[number];

export type WrappedThemeId = "paper" | "carbon" | "botanical" | "swiss" | "cyanotype";

export type WrappedTransitionKind = "slide" | "curtain" | "depth";

export type WrappedProjectItem = {
  id: string;
  title: string;
  category: string;
  status: "published" | "draft";
  featured: boolean;
  publishedAt: string | null;
  thumbnailUrl: string | null;
  tags: string[];
  techStack: string[];
  likes: number;
};

export type WrappedGithubYearStats = {
  username: string;
  year: number;
  contributions: {
    total: number;
    commits: number;
    pullRequests: number;
    issues: number;
    newRepositories: number;
    privateContributions: number;
    activeDays: number;
    longestStreak: number;
    peakMonth: string;
  };
  publicRepositories: number;
  topRepositories: Array<{
    name: string;
    language: string;
    color: string;
    commits: number;
  }>;
  languages: Array<{
    name: string;
    color: string;
    percent: number;
  }>;
  heatmap: Array<0 | 1 | 2 | 3 | 4>;
  monthly: Array<{
    month: string;
    commits: number;
  }>;
  busiestDay: {
    date: string;
    count: number;
  } | null;
  weekdaySplit: {
    weekdayPct: number;
    weekendPct: number;
    peakDayName: string;
  };
};

export type WrappedLocationItem = {
  city: string;
  province: string;
  country: string;
  visits: number;
  uniqueVisitors: number;
};

export type WrappedFeaturedQuote = {
  name: string;
  body: string;
  projectTitle: string;
  createdAt: string;
};

export type WrappedDbYearStats = {
  year: number;
  totalVisits: number;
  uniqueVisitors: number;
  topLocations: WrappedLocationItem[];
  totalLikes: number;
  approvedComments: number;
  topProjects: Array<{
    projectId: string;
    likes: number;
  }>;
  featuredQuote: WrappedFeaturedQuote | null;
};

export type WrappedPreviousYearStats = {
  year: number;
  totalVisits: number;
  uniqueVisitors: number;
  totalLikes: number;
  approvedComments: number;
  projectCount: number;
};

export type WrappedPersona = {
  title: string;
  evidence: Array<[string, string]>;
};

export type WrappedSummary = {
  year: number;
  includeUndated: boolean;
  includeDrafts: boolean;
  profile: {
    name: string;
    handle: string;
    role: string;
    avatarUrl: string;
  };
  watermark: string;
  projects: WrappedProjectItem[];
  topBuild: WrappedProjectItem | null;
  spotlightBuild: WrappedProjectItem | null;
  topStack: string[];
  github: WrappedGithubYearStats | null;
  db: WrappedDbYearStats;
  previousYear: WrappedPreviousYearStats | null;
  persona: WrappedPersona;
};
