import type { StaticImageData } from "next/image";

import lutherProfile from "@/public/media/luther-profile.png";
import flower4youHero from "@/public/media/projects/flower4you/flower4you-hero.png";
import flower4youMessage from "@/public/media/projects/flower4you/flower4you-message.png";
import flower4youPreview from "@/public/media/projects/flower4you/flower4you-preview.png";
import gimikDiscoverVenues from "@/public/media/projects/gimik/gimik-discover-venues.png";
import gimikFeed from "@/public/media/projects/gimik/gimik-feed.png";
import gimikFriends from "@/public/media/projects/gimik/gimik-friends.png";
import gimikHero from "@/public/media/projects/gimik/gimik-hero.png";
import iskedHome from "@/public/media/projects/isked/isked-home.jpg";
import iskedReviewScan from "@/public/media/projects/isked/isked-review-scan.jpg";
import iskedScanCrop from "@/public/media/projects/isked/isked-scan-crop.jpg";
import iskedScheduleMatrix from "@/public/media/projects/isked/isked-schedule-matrix.jpg";
import registrarDashboard from "@/public/media/projects/isu-registrar/registrar-dashboard.png";
import registrarLogin from "@/public/media/projects/isu-registrar/registrar-login.png";
import registrarScheduler from "@/public/media/projects/isu-registrar/registrar-scheduler.png";
import registrarStudentSchedule from "@/public/media/projects/isu-registrar/registrar-student-schedule.png";
import peerdropBroadcasting from "@/public/media/projects/peer-drop/peerdrop-broadcasting.png";
import peerdropHero from "@/public/media/projects/peer-drop/peerdrop-hero.png";
import peerdropReceive from "@/public/media/projects/peer-drop/peerdrop-receive.png";
import peerdropTransferComplete from "@/public/media/projects/peer-drop/peerdrop-transfer-complete.png";
import peerdropWorkflow from "@/public/media/projects/peer-drop/peerdrop-workflow.png";
import taraConfirmed from "@/public/media/projects/tara-ba/tara-confirmed.png";
import taraCreatePlan from "@/public/media/projects/tara-ba/tara-create-plan.png";
import taraHero from "@/public/media/projects/tara-ba/tara-hero.png";
import taybolCreateRoom from "@/public/media/projects/taybol/taybol-create-room.png";
import taybolGames from "@/public/media/projects/taybol/taybol-games.png";
import taybolHero from "@/public/media/projects/taybol/taybol-hero.png";
import taybolHowToPlay from "@/public/media/projects/taybol/taybol-how-to-play.png";
import archiveDashboard from "@/public/media/projects/the-archive/archive-dashboard.jpg";
import archiveFinance from "@/public/media/projects/the-archive/archive-finance.jpg";
import archiveLockScreen from "@/public/media/projects/the-archive/archive-lock-screen.jpg";
import archiveTasks from "@/public/media/projects/the-archive/archive-tasks.jpg";
import archiveVault from "@/public/media/projects/the-archive/archive-vault.jpg";
import togethercamHome from "@/public/media/projects/togethercam/togethercam-home.png";
import togethercamJoinRoom from "@/public/media/projects/togethercam/togethercam-join-room.png";
import togethercamModeSelect from "@/public/media/projects/togethercam/togethercam-mode-select.png";
import togethercamPhotoCount from "@/public/media/projects/togethercam/togethercam-photo-count.png";
import togethercamShowcase from "@/public/media/projects/togethercam/togethercam-showcase.jpg";

const LOCAL_MEDIA: Record<string, StaticImageData> = {
  "/media/luther-profile.png": lutherProfile,
  "/media/projects/flower4you/flower4you-hero.png": flower4youHero,
  "/media/projects/flower4you/flower4you-message.png": flower4youMessage,
  "/media/projects/flower4you/flower4you-preview.png": flower4youPreview,
  "/media/projects/gimik/gimik-discover-venues.png": gimikDiscoverVenues,
  "/media/projects/gimik/gimik-feed.png": gimikFeed,
  "/media/projects/gimik/gimik-friends.png": gimikFriends,
  "/media/projects/gimik/gimik-hero.png": gimikHero,
  "/media/projects/isked/isked-home.jpg": iskedHome,
  "/media/projects/isked/isked-review-scan.jpg": iskedReviewScan,
  "/media/projects/isked/isked-scan-crop.jpg": iskedScanCrop,
  "/media/projects/isked/isked-schedule-matrix.jpg": iskedScheduleMatrix,
  "/media/projects/isu-registrar/registrar-dashboard.png": registrarDashboard,
  "/media/projects/isu-registrar/registrar-login.png": registrarLogin,
  "/media/projects/isu-registrar/registrar-scheduler.png": registrarScheduler,
  "/media/projects/isu-registrar/registrar-student-schedule.png": registrarStudentSchedule,
  "/media/projects/peer-drop/peerdrop-broadcasting.png": peerdropBroadcasting,
  "/media/projects/peer-drop/peerdrop-hero.png": peerdropHero,
  "/media/projects/peer-drop/peerdrop-receive.png": peerdropReceive,
  "/media/projects/peer-drop/peerdrop-transfer-complete.png": peerdropTransferComplete,
  "/media/projects/peer-drop/peerdrop-workflow.png": peerdropWorkflow,
  "/media/projects/tara-ba/tara-confirmed.png": taraConfirmed,
  "/media/projects/tara-ba/tara-create-plan.png": taraCreatePlan,
  "/media/projects/tara-ba/tara-hero.png": taraHero,
  "/media/projects/taybol/taybol-create-room.png": taybolCreateRoom,
  "/media/projects/taybol/taybol-games.png": taybolGames,
  "/media/projects/taybol/taybol-hero.png": taybolHero,
  "/media/projects/taybol/taybol-how-to-play.png": taybolHowToPlay,
  "/media/projects/the-archive/archive-dashboard.jpg": archiveDashboard,
  "/media/projects/the-archive/archive-finance.jpg": archiveFinance,
  "/media/projects/the-archive/archive-lock-screen.jpg": archiveLockScreen,
  "/media/projects/the-archive/archive-tasks.jpg": archiveTasks,
  "/media/projects/the-archive/archive-vault.jpg": archiveVault,
  "/media/projects/togethercam/togethercam-home.png": togethercamHome,
  "/media/projects/togethercam/togethercam-join-room.png": togethercamJoinRoom,
  "/media/projects/togethercam/togethercam-mode-select.png": togethercamModeSelect,
  "/media/projects/togethercam/togethercam-photo-count.png": togethercamPhotoCount,
  "/media/projects/togethercam/togethercam-showcase.jpg": togethercamShowcase,
};

export function resolveLocalMedia(url: string): StaticImageData | null {
  return LOCAL_MEDIA[url] ?? null;
}
