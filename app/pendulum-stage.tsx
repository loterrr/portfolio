"use client";

import { useEffect, useRef, useState } from "react";

const QUESTIONS = [
  "NEED A DEV?",
  "NEED AN APP?",
  "OFFLINE AI?",
  "SHIP FASTER?",
] as const;

const ANSWER = "LET'S BUILD.";

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value));
}

function createRoundedSquareShape(
  THREE: typeof import("three"),
  size: number,
  radius: number,
) {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);
  return shape;
}

function drawMonogramCanvas(canvas: HTMLCanvasElement, editorialFamily: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const size = canvas.width;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = "#f5f5f2";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `400 ${Math.round(size * 0.62)}px ${editorialFamily}`;
  ctx.fillText("L", size / 2, size / 2 + size * 0.03);
}

function createShadowCanvas() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const gradient = ctx.createRadialGradient(64, 64, 10, 64, 64, 60);
    gradient.addColorStop(0, "rgba(16, 16, 16, 0.34)");
    gradient.addColorStop(0.55, "rgba(16, 16, 16, 0.12)");
    gradient.addColorStop(1, "rgba(16, 16, 16, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 128, 128);
  }
  return canvas;
}

export default function PendulumStage() {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLButtonElement>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [webglReady, setWebglReady] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  const physicsRef = useRef({
    width: 0,
    height: 0,
    pivotOffset: 140,
    cordLength: 240,
    naturalAngle: 0.45,
    maxAngle: 0.68,
    theta: -0.45,
    omega: 0,
    prevOmegaSign: 1,
    isDragging: false,
    hasDragged: false,
    startX: 0,
    startY: 0,
    lastPointerTime: 0,
    suppressNextClick: false,
    initializedAngle: false,
  });

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(media.matches);
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      setWebglReady(false);
      return;
    }

    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    let cancelled = false;
    let frameId = 0;
    let isVisible = true;
    let lastTimestamp = 0;
    let resizeObserver: ResizeObserver | null = null;
    let intersectionObserver: IntersectionObserver | null = null;
    let cleanupScene: (() => void) | null = null;

    const handleVisibility = () => {
      if (!document.hidden && isVisible) {
        lastTimestamp = performance.now();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    void import("three")
      .then((THREE) => {
        if (cancelled) return;

        let renderer: import("three").WebGLRenderer;
        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: true,
            powerPreference: "low-power",
          });
        } catch {
          setWebglReady(false);
          return;
        }

        const onContextLost = (event: Event) => {
          event.preventDefault();
          setWebglReady(false);
        };
        canvas.addEventListener("webglcontextlost", onContextLost);

        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.setClearColor(0x000000, 0);

        const scene = new THREE.Scene();
        const fovDeg = 28;
        const camera = new THREE.PerspectiveCamera(fovDeg, 1, 10, 4000);

        const ambientLight = new THREE.AmbientLight(0xffffff, 1.15);
        scene.add(ambientLight);

        const keyLight = new THREE.DirectionalLight(0xfffaf0, 2.2);
        keyLight.position.set(-140, 220, 280);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0xdce6f5, 1.1);
        rimLight.position.set(180, -120, 140);
        scene.add(rimLight);

        const cordGeometry = new THREE.CylinderGeometry(0.7, 0.7, 1, 8);
        const cordMaterial = new THREE.MeshStandardMaterial({
          color: 0x383834,
          roughness: 0.55,
          metalness: 0.25,
        });
        const cordMesh = new THREE.Mesh(cordGeometry, cordMaterial);
        scene.add(cordMesh);

        const shadowCanvas = createShadowCanvas();
        const shadowTexture = new THREE.CanvasTexture(shadowCanvas);
        const shadowGeometry = new THREE.PlaneGeometry(1, 1);
        const shadowMaterial = new THREE.MeshBasicMaterial({
          map: shadowTexture,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
        });
        const shadowMesh = new THREE.Mesh(shadowGeometry, shadowMaterial);
        shadowMesh.position.z = -12;
        scene.add(shadowMesh);

        const bobAnchor = new THREE.Group();
        const tileTiltGroup = new THREE.Group();
        bobAnchor.add(tileTiltGroup);
        scene.add(bobAnchor);

        const eyeletGeometry = new THREE.TorusGeometry(3.2, 0.9, 10, 24);
        const eyeletMaterial = new THREE.MeshStandardMaterial({
          color: 0x52524e,
          roughness: 0.35,
          metalness: 0.65,
        });
        const eyeletMesh = new THREE.Mesh(eyeletGeometry, eyeletMaterial);
        bobAnchor.add(eyeletMesh);

        const tileMaterial = new THREE.MeshPhysicalMaterial({
          color: 0x141414,
          roughness: 0.24,
          metalness: 0.12,
          clearcoat: 0.88,
          clearcoatRoughness: 0.18,
        });

        const monogramCanvas = document.createElement("canvas");
        monogramCanvas.width = 256;
        monogramCanvas.height = 256;
        const getEditorialFamily = () => {
          const raw = getComputedStyle(stage).getPropertyValue("--font-editorial").trim();
          return raw ? `${raw}, Georgia, serif` : "Georgia, serif";
        };
        drawMonogramCanvas(monogramCanvas, getEditorialFamily());

        const monogramTexture = new THREE.CanvasTexture(monogramCanvas);
        monogramTexture.colorSpace = THREE.SRGBColorSpace;
        monogramTexture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

        const monogramGeometry = new THREE.PlaneGeometry(1, 1);
        const monogramMaterial = new THREE.MeshBasicMaterial({
          map: monogramTexture,
          transparent: true,
          depthWrite: false,
        });
        const monogramMesh = new THREE.Mesh(monogramGeometry, monogramMaterial);
        tileTiltGroup.add(monogramMesh);

        let tileGeometry: import("three").ExtrudeGeometry | null = null;
        let tileMesh: import("three").Mesh | null = null;
        let currentTileSize = 0;
        let eyeletOffset = 20;

        void document.fonts?.ready.then(() => {
          if (cancelled) return;
          drawMonogramCanvas(monogramCanvas, getEditorialFamily());
          monogramTexture.needsUpdate = true;
        });

        const syncDimensions = () => {
          const rect = stage.getBoundingClientRect();
          const W = rect.width;
          const H = rect.height;
          const state = physicsRef.current;
          state.width = W;
          state.height = H;
          if (W <= 0 || H <= 0) return;

          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(W, H, false);
          camera.aspect = W / H;
          const camZ = H / 2 / Math.tan((fovDeg * Math.PI) / 360);
          camera.position.set(0, 0, camZ);
          camera.updateProjectionMatrix();

          const tileSize = Math.round(Math.min(42, Math.max(34, H * 0.25)));
          const tileRestY = H * 0.72;
          const pivotOffset = Math.max(H * 0.85, W * 0.42);
          const cordLength = pivotOffset + tileRestY;
          const swingHalfSpan = Math.min(W * 0.37, H * 0.85);
          const naturalAngle = Math.asin(Math.min(0.55, swingHalfSpan / cordLength));
          const maxAngle = Math.min(0.75, naturalAngle * 1.48);

          state.pivotOffset = pivotOffset;
          state.cordLength = cordLength;
          state.naturalAngle = naturalAngle;
          state.maxAngle = maxAngle;
          if (!state.initializedAngle) {
            state.theta = -naturalAngle;
            state.initializedAngle = true;
          } else {
            state.theta = clamp(state.theta, -maxAngle, maxAngle);
          }

          if (tileSize !== currentTileSize) {
            currentTileSize = tileSize;
            eyeletOffset = tileSize / 2 + 2.5;
            if (tileMesh) tileTiltGroup.remove(tileMesh);
            if (tileGeometry) tileGeometry.dispose();

            const shape = createRoundedSquareShape(THREE, tileSize, tileSize * 0.24);
            tileGeometry = new THREE.ExtrudeGeometry(shape, {
              depth: 6,
              bevelEnabled: true,
              bevelThickness: 2.4,
              bevelSize: 2.4,
              bevelSegments: 5,
              curveSegments: 16,
            });
            tileGeometry.center();
            tileMesh = new THREE.Mesh(tileGeometry, tileMaterial);
            tileTiltGroup.add(tileMesh);

            eyeletMesh.position.set(0, eyeletOffset, 0);
            monogramMesh.scale.set(tileSize * 0.88, tileSize * 0.88, 1);
            monogramMesh.position.set(0, 0, 3 + 2.4 + 0.15);
            shadowMesh.scale.set(tileSize * 1.85, tileSize * 1.85, 1);
          }
        };

        syncDimensions();
        setWebglReady(true);

        resizeObserver = new ResizeObserver(() => {
          syncDimensions();
        });
        resizeObserver.observe(stage);

        intersectionObserver = new IntersectionObserver(
          (entries) => {
            isVisible = Boolean(entries[0]?.isIntersecting);
            if (isVisible) lastTimestamp = performance.now();
          },
          { threshold: 0.05 },
        );
        intersectionObserver.observe(stage);

        const step = (now: number) => {
          if (cancelled) return;
          frameId = requestAnimationFrame(step);

          const state = physicsRef.current;
          if (document.hidden || !isVisible || state.width <= 0 || state.height <= 0) {
            lastTimestamp = now;
            return;
          }

          const dt = lastTimestamp ? Math.min(0.05, (now - lastTimestamp) / 1000) : 0.016;
          lastTimestamp = now;

          const gravityK = 5.6;
          if (!state.isDragging) {
            const alpha = -gravityK * Math.sin(state.theta);
            state.omega += alpha * dt;

            // Gentle energy regulator keeps natural amplitude steady while damping strong throws.
            const targetEnergy = gravityK * (1 - Math.cos(state.naturalAngle));
            const currentEnergy =
              0.5 * state.omega * state.omega + gravityK * (1 - Math.cos(state.theta));
            const energyError = targetEnergy - currentEnergy;
            const regulator = clamp(energyError * 0.35, -1.6, 0.9);
            state.omega += state.omega * regulator * dt;
            state.theta += state.omega * dt;

            if (state.theta > state.maxAngle) {
              state.theta = state.maxAngle;
              state.omega = -Math.abs(state.omega) * 0.45;
            } else if (state.theta < -state.maxAngle) {
              state.theta = -state.maxAngle;
              state.omega = Math.abs(state.omega) * 0.45;
            }

            const omegaSign = state.omega > 0 ? 1 : -1;
            if (
              state.prevOmegaSign > 0 &&
              omegaSign <= 0 &&
              state.theta > state.naturalAngle * 0.72
            ) {
              // Rotate question only at the right turnaround where the base question layer is off-text.
              setQuestionIndex((prev) => (prev + 1) % QUESTIONS.length);
            }
            state.prevOmegaSign = omegaSign;
          }

          const W = state.width;
          const H = state.height;
          const pivotY = H / 2 + state.pivotOffset;
          const sinT = Math.sin(state.theta);
          const cosT = Math.cos(state.theta);
          const tanT = Math.tan(state.theta);

          const bobX = state.cordLength * sinT;
          const bobY = pivotY - state.cordLength * cosT;
          const bobCssX = W / 2 + bobX;
          const bobCssY = H / 2 - bobY;

          bobAnchor.position.set(bobX, bobY, 0);
          bobAnchor.rotation.z = state.theta;

          const targetYaw = clamp(state.omega * 0.22, -0.55, 0.55);
          const targetPitch = clamp(Math.abs(state.omega) * 0.08, 0, 0.22);
          const tiltEase = Math.min(1, dt * 12);
          tileTiltGroup.rotation.y += (targetYaw - tileTiltGroup.rotation.y) * tiltEase;
          tileTiltGroup.rotation.x += (targetPitch - tileTiltGroup.rotation.x) * tiltEase;

          const cordSpan = Math.max(1, state.cordLength - eyeletOffset);
          cordMesh.scale.set(1, cordSpan, 1);
          cordMesh.position.set((cordSpan / 2) * sinT, pivotY - (cordSpan / 2) * cosT, 0);
          cordMesh.rotation.z = state.theta;

          shadowMesh.position.set(bobX + 5, bobY - 6, -12);

          if (answerRef.current) {
            const topPct = ((W / 2 + state.pivotOffset * tanT) / W) * 100;
            const botPct = ((W / 2 + (state.pivotOffset + H) * tanT) / W) * 100;
            answerRef.current.style.clipPath = `polygon(0% 0%, ${topPct.toFixed(2)}% 0%, ${botPct.toFixed(2)}% 100%, 0% 100%)`;
          }

          if (handleRef.current) {
            handleRef.current.style.transform = `translate3d(${(bobCssX - 24).toFixed(1)}px, ${(bobCssY - 24).toFixed(1)}px, 0)`;
          }

          renderer.render(scene, camera);
        };

        frameId = requestAnimationFrame(step);

        cleanupScene = () => {
          cancelAnimationFrame(frameId);
          canvas.removeEventListener("webglcontextlost", onContextLost);
          resizeObserver?.disconnect();
          intersectionObserver?.disconnect();
          cordGeometry.dispose();
          cordMaterial.dispose();
          shadowGeometry.dispose();
          shadowMaterial.dispose();
          shadowTexture.dispose();
          eyeletGeometry.dispose();
          eyeletMaterial.dispose();
          tileMaterial.dispose();
          if (tileGeometry) tileGeometry.dispose();
          monogramGeometry.dispose();
          monogramMaterial.dispose();
          monogramTexture.dispose();
          renderer.dispose();
        };
      })
      .catch(() => {
        if (!cancelled) setWebglReady(false);
      });

    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", handleVisibility);
      cleanupScene?.();
    };
  }, [reducedMotion]);

  function pointerToAngle(clientX: number, clientY: number) {
    const stage = stageRef.current;
    const state = physicsRef.current;
    if (!stage) return state.theta;
    const rect = stage.getBoundingClientRect();
    const pointerX = clientX - rect.left;
    const pointerY = clientY - rect.top;
    const raw = Math.atan2(pointerX - rect.width / 2, pointerY + state.pivotOffset);
    return clamp(raw, -state.maxAngle, state.maxAngle);
  }

  function handlePointerDown(event: React.PointerEvent<HTMLButtonElement>) {
    if (!webglReady || reducedMotion) return;
    event.preventDefault();
    event.stopPropagation();
    const state = physicsRef.current;
    state.isDragging = true;
    state.hasDragged = false;
    state.startX = event.clientX;
    state.startY = event.clientY;
    state.lastPointerTime = performance.now();
    state.suppressNextClick = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: React.PointerEvent<HTMLButtonElement>) {
    const state = physicsRef.current;
    if (!state.isDragging) return;
    if (!state.hasDragged) {
      const dist = Math.hypot(event.clientX - state.startX, event.clientY - state.startY);
      if (dist < 4) return;
      state.hasDragged = true;
      state.suppressNextClick = true;
      state.theta = pointerToAngle(event.clientX, event.clientY);
      state.omega = 0;
      state.lastPointerTime = performance.now();
      return;
    }
    const now = performance.now();
    const dt = Math.max(0.008, (now - state.lastPointerTime) / 1000);
    const nextTheta = pointerToAngle(event.clientX, event.clientY);
    const instOmega = clamp((nextTheta - state.theta) / dt, -9, 9);
    state.omega = state.omega * 0.45 + instOmega * 0.55;
    state.theta = nextTheta;
    state.lastPointerTime = now;
  }

  function releaseDrag(event: React.PointerEvent<HTMLButtonElement>) {
    const state = physicsRef.current;
    if (!state.isDragging) return;
    state.isDragging = false;
    const wasDragged = state.hasDragged;
    state.hasDragged = false;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
    if (wasDragged) {
      window.setTimeout(() => {
        physicsRef.current.suppressNextClick = false;
      }, 0);
    }
  }

  function handleStageClick(event: React.MouseEvent<HTMLDivElement>) {
    if (!webglReady || reducedMotion) return;
    const state = physicsRef.current;
    if (state.suppressNextClick) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    state.omega = clamp(state.omega + (clickX < rect.width / 2 ? 2.1 : -2.1), -8, 8);
  }

  function handleHandleClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (!webglReady || reducedMotion) return;
    event.stopPropagation();
    const state = physicsRef.current;
    if (state.suppressNextClick) {
      state.suppressNextClick = false;
      return;
    }
    state.omega = clamp(state.omega + 2.1, -8, 8);
  }

  const activeQuestion = QUESTIONS[questionIndex];

  return (
    <div
      ref={stageRef}
      className="pendulum-stage"
      data-fallback={!webglReady ? "true" : undefined}
      onClick={handleStageClick}
    >
      <div className="pendulum-layer pendulum-layer-question" aria-hidden="true">
        <span className="pendulum-headline">{activeQuestion}</span>
      </div>
      <div
        ref={answerRef}
        className="pendulum-layer pendulum-layer-answer"
        aria-hidden="true"
        style={!webglReady ? { clipPath: "none" } : undefined}
      >
        <span className="pendulum-headline">{ANSWER}</span>
      </div>
      {!webglReady && (
        <div className="pendulum-fallback" aria-hidden="true">
          <span className="pendulum-fallback-cord" />
          <span className="pendulum-fallback-tile">L</span>
        </div>
      )}
      <canvas
        ref={canvasRef}
        className="pendulum-canvas"
        aria-hidden="true"
        style={!webglReady ? { display: "none" } : undefined}
      />
      {webglReady && (
        <button
          ref={handleRef}
          type="button"
          className={`pendulum-handle${dragging ? " is-dragging" : ""}`}
          aria-label="Drag or click to swing pendulum"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={releaseDrag}
          onPointerCancel={releaseDrag}
          onClick={handleHandleClick}
        />
      )}
      <p className="sr-only">
        Need a developer, need an app, offline AI, or ship faster? Let&apos;s build.
      </p>
    </div>
  );
}
