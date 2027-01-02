import { unstable_cache } from "next/cache";
import { profile } from "../portfolio.ts";
import {
  getGithubYearBounds,
  githubUsername,
  toGithubStats,
  toGithubYearStats,
  type GithubGraphqlData,
  type GithubStats,
  type GithubYearGraphqlData,
} from "../github.ts";
import type { WrappedGithubYearStats } from "../wrapped-types.ts";

const ENDPOINT = "https://api.github.com/graphql";
const QUERY = `query PortfolioGithubStats($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    url
    contributionsCollection(from: $from, to: $to) {
      restrictedContributionsCount
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount
      nodes {
        isFork
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}`;

async function request(username: string): Promise<GithubStats> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured");
  const to = new Date();
  const from = new Date(to);
  from.setUTCFullYear(from.getUTCFullYear() - 1);
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "loter-portfolio",
    },
    body: JSON.stringify({
      query: QUERY,
      variables: { login: username, from: from.toISOString(), to: to.toISOString() },
    }),
    signal: AbortSignal.timeout(3000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const payload = await response.json() as { data?: GithubGraphqlData; errors?: unknown[] };
  if (!payload.data || payload.errors?.length) throw new Error("GitHub returned an invalid response");
  const stats = toGithubStats(payload.data, from.toISOString(), to.toISOString());
  if (!stats) throw new Error("GitHub profile was not found");
  return stats;
}

const cachedRequest = unstable_cache(request, ["github-stats"], { revalidate: 21_600, tags: ["github-stats"] });

export async function getGithubStats(): Promise<GithubStats | null> {
  if (!process.env.GITHUB_TOKEN) return null;
  const username = githubUsername(profile.socialLinks.github);
  if (!username) return null;
  try {
    return await cachedRequest(username);
  } catch {
    return null;
  }
}

const YEAR_QUERY = `query PortfolioGithubYearStats($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    contributionsCollection(from: $from, to: $to) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
      commitContributionsByRepository(maxRepositories: 100) {
        repository {
          name
          isPrivate
          primaryLanguage {
            name
            color
          }
        }
        contributions {
          totalCount
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC) {
      totalCount
      nodes {
        isFork
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}`;

async function requestYear(username: string, year: number): Promise<WrappedGithubYearStats> {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is not configured");
  const { from, to } = getGithubYearBounds(year);
  const response = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "User-Agent": "loter-portfolio",
    },
    body: JSON.stringify({
      query: YEAR_QUERY,
      variables: { login: username, from, to },
    }),
    signal: AbortSignal.timeout(4000),
  });
  if (!response.ok) throw new Error(`GitHub returned ${response.status}`);
  const payload = (await response.json()) as { data?: GithubYearGraphqlData; errors?: unknown[] };
  if (!payload.data || payload.errors?.length) throw new Error("GitHub returned an invalid response");
  const stats = toGithubYearStats(payload.data, year);
  if (!stats) throw new Error("GitHub profile was not found");
  return stats;
}

const cachedYearRequest = unstable_cache(requestYear, ["github-year-stats"], {
  revalidate: 21_600,
  tags: ["github-stats"],
});

export async function getGithubYearStats(year: number): Promise<WrappedGithubYearStats | null> {
  if (!process.env.GITHUB_TOKEN) return null;
  const username = githubUsername(profile.socialLinks.github);
  if (!username) return null;
  try {
    return await cachedYearRequest(username, year);
  } catch {
    return null;
  }
}
