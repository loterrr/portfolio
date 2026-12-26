export type ProjectInteraction = {
  projectId: string;
  liked: boolean;
  like_count: number;
  comment_count: number;
};

export type ProjectComment = {
  id: string;
  projectId: string;
  name: string;
  body: string;
  createdAt: string;
  status: "pending" | "approved";
};

export type CommentPage = { comments: ProjectComment[]; nextCursor: string | null };

export type LocationBreakdown = {
  city: string;
  province: string;
  country: string;
  visits: number;
  uniqueVisitors: number;
  lastVisitedAt: string;
};

export type RecentVisit = {
  id: string;
  city: string;
  province: string;
  country: string;
  visitedAt: string;
};

export type ProjectEngagement = {
  projectId: string;
  title: string;
  likes: number;
  approvedComments: number;
  pendingComments: number;
};

export type AnalyticsSummary = {
  totalVisits: number;
  uniqueVisitors: number;
  visitsLast24h: number;
  visitsLast7d: number;
  totalLikes: number;
  totalComments: number;
  approvedComments: number;
  pendingComments: number;
  locations: LocationBreakdown[];
  recentVisits: RecentVisit[];
  projectEngagement: ProjectEngagement[];
};
