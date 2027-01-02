import assert from "node:assert/strict";
import test from "node:test";
import { getGithubYearBounds, toGithubYearStats, type GithubYearGraphqlData } from "../lib/github.ts";

test("getGithubYearBounds returns full UTC year bounds and clamps current year", () => {
  assert.deepEqual(getGithubYearBounds(2025, new Date("2026-05-01T00:00:00.000Z")), {
    from: "2025-01-01T00:00:00.000Z",
    to: "2025-12-31T23:59:59.999Z",
  });
  assert.deepEqual(getGithubYearBounds(2026, new Date("2026-05-01T12:00:00.000Z")), {
    from: "2026-01-01T00:00:00.000Z",
    to: "2026-05-01T12:00:00.000Z",
  });
});

test("toGithubYearStats excludes private repositories, computes peakMonth, and keeps private contribution count", () => {
  const payload: GithubYearGraphqlData = {
    user: {
      login: "loterrr",
      contributionsCollection: {
        totalCommitContributions: 200,
        totalPullRequestContributions: 18,
        totalIssueContributions: 4,
        totalRepositoryContributions: 5,
        restrictedContributionsCount: 37,
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [
                { date: "2026-01-10", contributionCount: 2, weekday: 6 },
                { date: "2026-12-01", contributionCount: 8, weekday: 2 },
                { date: "2026-12-02", contributionCount: 9, weekday: 3 },
                { date: "2026-12-03", contributionCount: 0, weekday: 4 },
              ],
            },
          ],
        },
        commitContributionsByRepository: [
          {
            repository: {
              name: "secret-private-repo",
              isPrivate: true,
              primaryLanguage: { name: "TypeScript", color: "#3178c6" },
            },
            contributions: { totalCount: 140 },
          },
          {
            repository: {
              name: "tab-wheel",
              isPrivate: false,
              primaryLanguage: { name: "C++", color: "#f34b7d" },
            },
            contributions: { totalCount: 60 },
          },
        ],
      },
      repositories: {
        totalCount: 18,
        nodes: [
          {
            isFork: false,
            languages: {
              edges: [{ size: 1000, node: { name: "TypeScript", color: "#3178c6" } }],
            },
          },
        ],
      },
    },
  };

  const stats = toGithubYearStats(payload, 2026);
  assert.ok(stats);
  assert.equal(stats.contributions.total, 19);
  assert.equal(stats.contributions.activeDays, 3);
  assert.equal(stats.contributions.longestStreak, 2);
  assert.equal(stats.contributions.privateContributions, 37);
  assert.equal(stats.contributions.peakMonth, "December");
  assert.equal(stats.publicRepositories, 18);
  assert.deepEqual(stats.topRepositories, [
    { name: "tab-wheel", language: "C++", color: "#f34b7d", commits: 60 },
  ]);
  assert.equal(stats.heatmap.length, 112);
});

test("toGithubYearStats returns null when user is null", () => {
  assert.equal(toGithubYearStats({ user: null }, 2026), null);
});

test("toGithubYearStats returns em-dash peakMonth when all days have zero contributions", () => {
  const emptyYear: GithubYearGraphqlData = {
    user: {
      login: "loterrr",
      contributionsCollection: {
        totalCommitContributions: 0,
        totalPullRequestContributions: 0,
        totalIssueContributions: 0,
        totalRepositoryContributions: 0,
        restrictedContributionsCount: 0,
        contributionCalendar: {
          weeks: [{ contributionDays: [{ date: "2026-01-01", contributionCount: 0, weekday: 4 }] }],
        },
        commitContributionsByRepository: [],
      },
      repositories: { totalCount: 0, nodes: [] },
    },
  };
  const stats = toGithubYearStats(emptyYear, 2026);
  assert.ok(stats);
  assert.equal(stats.contributions.peakMonth, "—");
});

test("toGithubYearStats excludes adjacent-year days in boundary calendar weeks", () => {
  const payload: GithubYearGraphqlData = {
    user: {
      login: "loterrr",
      contributionsCollection: {
        totalCommitContributions: 5,
        totalPullRequestContributions: 0,
        totalIssueContributions: 0,
        totalRepositoryContributions: 0,
        restrictedContributionsCount: 0,
        contributionCalendar: {
          weeks: [
            {
              contributionDays: [
                { date: "2025-12-30", contributionCount: 20, weekday: 2 },
                { date: "2025-12-31", contributionCount: 15, weekday: 3 },
                { date: "2026-01-01", contributionCount: 3, weekday: 4 },
              ],
            },
            {
              contributionDays: [
                { date: "2026-12-31", contributionCount: 2, weekday: 4 },
                { date: "2027-01-01", contributionCount: 50, weekday: 5 },
              ],
            },
          ],
        },
        commitContributionsByRepository: [],
      },
      repositories: { totalCount: 1, nodes: [] },
    },
  };

  const stats = toGithubYearStats(payload, 2026);
  assert.ok(stats);
  assert.equal(stats.contributions.total, 5);
  assert.equal(stats.contributions.activeDays, 2);
  assert.equal(stats.contributions.longestStreak, 1);
  assert.equal(stats.contributions.peakMonth, "January");
});
