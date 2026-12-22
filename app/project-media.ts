import { getImageProps, type StaticImageData } from "next/image";

import lutherProfile from "@/public/media/luther-profile.png";
import colorscanExport from "@/public/media/projects/colorscan/colorscan-export.png";
import colorscanHero from "@/public/media/projects/colorscan/colorscan-hero.png";
import colorscanHistory from "@/public/media/projects/colorscan/colorscan-history.png";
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
import tinyFarmHero from "@/public/media/projects/tiny-farm/tiny-farm-hero.png";
import tinyFarmMenu from "@/public/media/projects/tiny-farm/tiny-farm-menu.png";
import tinyFarmTitle from "@/public/media/projects/tiny-farm/tiny-farm-title.png";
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
  "/media/projects/colorscan/colorscan-export.png": colorscanExport,
  "/media/projects/colorscan/colorscan-hero.png": colorscanHero,
  "/media/projects/colorscan/colorscan-history.png": colorscanHistory,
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
  "/media/projects/tiny-farm/tiny-farm-hero.png": tinyFarmHero,
  "/media/projects/tiny-farm/tiny-farm-menu.png": tinyFarmMenu,
  "/media/projects/tiny-farm/tiny-farm-title.png": tinyFarmTitle,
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

export const REEL_PREVIEW_SIZES = "(max-width: 699px) 100vw, 960px";

export function resolveLocalMedia(url: string): StaticImageData | null {
  return LOCAL_MEDIA[url] ?? null;
}

let preloadStarted = false;

function preloadSingleMedia(url: string): Promise<void> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.decoding = "async";
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve();
    };
    const timer = window.setTimeout(finish, 15_000);
    img.onload = finish;
    img.onerror = finish;

    if (url.startsWith("/")) {
      const local = resolveLocalMedia(url);
      const { props } = getImageProps({ src: local ?? url, alt: "", fill: true, sizes: REEL_PREVIEW_SIZES });
      if (props.sizes) img.sizes = props.sizes;
      if (props.srcSet) img.srcset = props.srcSet;
      img.src = props.src;
    } else {
      img.src = url;
    }
  });
}

export function preloadProjectMedia(urls: readonly string[]): void {
  if (typeof window === "undefined" || preloadStarted || urls.length === 0) return;
  const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (nav.connection?.saveData) return;
  preloadStarted = true;

  const queue = [...urls];
  const run = () => {
    let cursor = 0;
    const workerCount = Math.min(4, queue.length);
    for (let i = 0; i < workerCount; i += 1) {
      void (async () => {
        while (cursor < queue.length) {
          const url = queue[cursor++];
          await preloadSingleMedia(url);
        }
      })();
    }
  };

  const schedule = () => {
    const requestIdle = (window as Window & { requestIdleCallback?: (cb: () => void, options?: { timeout?: number }) => number }).requestIdleCallback;
    if (requestIdle) {
      requestIdle(() => run(), { timeout: 1000 });
    } else {
      window.setTimeout(run, 150);
    }
  };

  if (document.readyState === "complete") {
    schedule();
  } else {
    window.addEventListener("load", schedule, { once: true });
  }
}
