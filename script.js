(() => {
  "use strict";

  const THREE = window.THREE;

  const elements = {
    introScreen: document.querySelector("#introScreen"),
    simulationScreen: document.querySelector("#simulationScreen"),
    enterSimulationButton: document.querySelector("#enterSimulationButton"),
    homeButton: document.querySelector("#homeButton"),
    canvasMount: document.querySelector("#canvasMount"),
    pendulum2dCanvas: document.querySelector("#pendulum2dCanvas"),
    simulationStage: document.querySelector("#simulationStage"),
    viewport3d: document.querySelector("#viewport3d"),
    stageModeLabel: document.querySelector("#stageModeLabel"),
    sceneLegend: document.querySelector(".scene-legend"),
    simulationStatus: document.querySelector("#simulationStatus"),
    stageError: document.querySelector("#stageError"),
    startButton: document.querySelector("#startButton"),
    pauseButton: document.querySelector("#pauseButton"),
    resumeButton: document.querySelector("#resumeButton"),
    stepButton: document.querySelector("#stepButton"),
    resetButton: document.querySelector("#resetButton"),
    viewBothBtn: document.querySelector("#viewBothBtn"),
    view3dBtn: document.querySelector("#view3dBtn"),
    view2dBtn: document.querySelector("#view2dBtn"),
    camPerspectiveBtn: document.querySelector("#camPerspectiveBtn"),
    camFrontBtn: document.querySelector("#camFrontBtn"),
    toggleVectorsBtn: document.querySelector("#toggleVectorsBtn"),
    angleSlider: document.querySelector("#angleSlider"),
    angleOutput: document.querySelector("#angleOutput"),
    metricTime: document.querySelector("#metricTime"),
    metricThetaRad: document.querySelector("#metricThetaRad"),
    metricThetaDeg: document.querySelector("#metricThetaDeg"),
    metricOmegaVel: document.querySelector("#metricOmegaVel"),
    metricVelState: document.querySelector("#metricVelState"),
    metricAlpha: document.querySelector("#metricAlpha"),
    metricLinearDisp: document.querySelector("#metricLinearDisp"),
    metricLinearVel: document.querySelector("#metricLinearVel"),
    metricLinearAcc: document.querySelector("#metricLinearAcc"),
    metricOmega: document.querySelector("#metricOmega"),
    metricPeriod: document.querySelector("#metricPeriod"),
    metricFreq: document.querySelector("#metricFreq"),
    metricAmpLinear: document.querySelector("#metricAmpLinear"),
    metricAmpAngular: document.querySelector("#metricAmpAngular"),
    graphTabs: Array.from(document.querySelectorAll(".graph-tab")),
    graphCanvas: document.querySelector("#graphCanvas"),
    graphEquation: document.querySelector("#graphEquation"),
    graphCaption: document.querySelector("#graphCaption"),
    guideStepCounter: document.querySelector("#guideStepCounter"),
    guideStepPills: document.querySelector("#guideStepPills"),
    guideTitle: document.querySelector("#guideTitle"),
    guideBlocks: document.querySelector("#guideBlocks"),
    guidePrevBtn: document.querySelector("#guidePrevBtn"),
    guideNextBtn: document.querySelector("#guideNextBtn"),
  };

  // Fixed ideal small-angle pendulum constants (Phases 1–6).
  const pendulum = Object.freeze({
    lengthMeters: 2.0,
    gravityMetersPerSecondSquared: 9.81,
  });

  const angularFrequency = Math.sqrt(
    pendulum.gravityMetersPerSecondSquared / pendulum.lengthMeters,
  );
  const periodSeconds = (2 * Math.PI) / angularFrequency;
  const frequencyHz = 1 / periodSeconds;

  const state = {
    initialAngleDegrees: 12,
    initialAngleRadians: degreesToRadians(12),
    elapsedSeconds: 0,
    mode: "idle", // "idle" | "running" | "paused"
    lastFrameTime: null,
    viewMode: "both", // "both" | "3d" | "2d"
    showVectors: true,
    graphType: "displacement", // "displacement" | "velocity" | "acceleration"
    guideStep: 0,
    history: [],
    lastSampleTime: -1,
  };

  const sceneRefs = {
    ready: false,
    animationFrameId: null,
    renderer: null,
    scene: null,
    camera: null,
    pivot: null,
    bob: null,
    rod: null,
    trajectory: null,
    velocityArrow: null,
    accelerationArrow: null,
    raycaster: null,
    dragPlane: null,
  };

  const cameraState = {
    theta: 0.56,
    phi: 1.22,
    radius: 8.8,
    target: { x: 0, y: -0.25, z: 0 },
  };

  const pointerState3D = {
    mode: null, // "orbit" | "bob" | null
    pointerId: null,
    lastX: 0,
    lastY: 0,
  };

  const pointerState2D = {
    draggingBob: false,
    pointerId: null,
    layout: { pivotX: 0, pivotY: 0, pxPerMeter: 100, bobX: 0, bobY: 0, bobRadius: 16 },
  };

  const TIME_WINDOW_SECONDS = 8.0;
  const MAX_HISTORY_POINTS = 500;

  function degreesToRadians(degrees) {
    return (degrees * Math.PI) / 180;
  }

  function radiansToDegrees(radians) {
    return (radians * 180) / Math.PI;
  }

  function formatSigned(value, decimals) {
    const rounded = Math.abs(value) < 0.5 * Math.pow(10, -decimals) ? 0 : value;
    const prefix = rounded > 0 ? "+" : "";
    return `${prefix}${rounded.toFixed(decimals)}`;
  }

  /**
   * Computes exact ideal small-angle SHM quantities at time t:
   *   x(t) = a cos(omega * t + phi) with phi = 0 at release from rest at theta0
   *   theta(t) = theta0 * cos(omega * t)
   *   thetaDot(t) = -theta0 * omega * sin(omega * t)
   *   alpha(t) = -omega^2 * theta(t)
   */
  function evaluateSHM(timeSeconds) {
    const theta0 = state.initialAngleRadians;
    const phase = angularFrequency * timeSeconds;
    const theta = theta0 * Math.cos(phase);
    const omegaVel = -theta0 * angularFrequency * Math.sin(phase);
    const alpha = -angularFrequency * angularFrequency * theta;

    const L = pendulum.lengthMeters;
    return {
      theta,
      thetaDeg: radiansToDegrees(theta),
      omegaVel,
      alpha,
      s: L * theta,
      v: L * omegaVel,
      a: L * alpha,
    };
  }

  function recordHistorySample(force = false) {
    if (!force && state.elapsedSeconds - state.lastSampleTime < 0.016) {
      return;
    }
    state.lastSampleTime = state.elapsedSeconds;
    const m = evaluateSHM(state.elapsedSeconds);
    state.history.push({
      t: state.elapsedSeconds,
      s: m.s,
      v: m.v,
      a: m.a,
    });
    if (state.history.length > MAX_HISTORY_POINTS) {
      state.history.shift();
    }
  }

  function showStageError(message) {
    elements.stageError.textContent = message;
    elements.stageError.hidden = false;
  }

  function applyCameraTransform() {
    if (!sceneRefs.camera) return;
    const { theta, phi, radius, target } = cameraState;
    const sinPhi = Math.sin(phi);
    sceneRefs.camera.position.set(
      target.x + radius * sinPhi * Math.sin(theta),
      target.y + radius * Math.cos(phi),
      target.z + radius * sinPhi * Math.cos(theta),
    );
    sceneRefs.camera.lookAt(target.x, target.y, target.z);
  }

  function buildScene() {
    if (!THREE) {
      showStageError("3D renderer unavailable — you can still use the 2D Schematic view.");
      return false;
    }

    const scene = new THREE.Scene();

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    sceneRefs.camera = camera;
    applyCameraTransform();

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    elements.canvasMount.appendChild(renderer.domElement);

    const ambientLight = new THREE.HemisphereLight(0xffffff, 0xc7dce3, 1.55);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xffffff, 1.7);
    keyLight.position.set(3.5, 5, 4);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbf2f0, 0.8);
    rimLight.position.set(-3, 1, -2);
    scene.add(rimLight);

    const pivot = new THREE.Vector3(0, 1.95, 0);
    const bob = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 36, 24),
      new THREE.MeshStandardMaterial({
        color: 0x0d7e74,
        emissive: 0x053833,
        emissiveIntensity: 0.25,
        roughness: 0.3,
        metalness: 0.15,
      }),
    );
    scene.add(bob);

    const pivotHousing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.18, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b5863, roughness: 0.4, metalness: 0.35 }),
    );
    pivotHousing.rotation.z = Math.PI / 2;
    pivotHousing.position.copy(pivot);
    scene.add(pivotHousing);

    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 1, 14),
      new THREE.MeshStandardMaterial({ color: 0x3b5863, roughness: 0.45, metalness: 0.35 }),
    );
    scene.add(rod);

    const equilibriumGeometry = new THREE.BufferGeometry().setFromPoints([
      pivot,
      new THREE.Vector3(0, pivot.y - pendulum.lengthMeters, 0),
    ]);
    const equilibriumLine = new THREE.Line(
      equilibriumGeometry,
      new THREE.LineDashedMaterial({
        color: 0x45606b,
        dashSize: 0.1,
        gapSize: 0.09,
        transparent: true,
        opacity: 0.75,
      }),
    );
    equilibriumLine.computeLineDistances();
    scene.add(equilibriumLine);

    const trajectory = new THREE.Line(
      new THREE.BufferGeometry(),
      new THREE.LineBasicMaterial({ color: 0x0d7e74, transparent: true, opacity: 0.75 }),
    );
    scene.add(trajectory);

    const swingPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(4.6, 4.6),
      new THREE.MeshBasicMaterial({
        color: 0x0d7e74,
        transparent: true,
        opacity: 0.04,
        side: THREE.DoubleSide,
      }),
    );
    swingPlane.position.set(0, -0.1, -0.08);
    scene.add(swingPlane);

    const grid = new THREE.GridHelper(6.4, 16, 0x8fb3bf, 0xc9dde3);
    grid.position.y = pivot.y - pendulum.lengthMeters - 0.36;
    grid.material.transparent = true;
    grid.material.opacity = 0.65;
    scene.add(grid);

    const velocityArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      0.5,
      0xc76d00,
      0.16,
      0.09,
    );
    scene.add(velocityArrow);

    const accelerationArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(),
      0.5,
      0xc93b2b,
      0.16,
      0.09,
    );
    scene.add(accelerationArrow);

    sceneRefs.scene = scene;
    sceneRefs.renderer = renderer;
    sceneRefs.pivot = pivot;
    sceneRefs.bob = bob;
    sceneRefs.rod = rod;
    sceneRefs.trajectory = trajectory;
    sceneRefs.velocityArrow = velocityArrow;
    sceneRefs.accelerationArrow = accelerationArrow;
    sceneRefs.raycaster = new THREE.Raycaster();
    sceneRefs.dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
    sceneRefs.ready = true;

    updateTrajectoryArc();
    resizeAllCanvases();
    updatePendulumVisuals(evaluateSHM(state.elapsedSeconds));
    renderScene();
    return true;
  }

  function updateTrajectoryArc() {
    if (!sceneRefs.ready) return;
    const points = [];
    const count = 48;
    const maxAngle = state.initialAngleRadians;
    for (let i = 0; i <= count; i += 1) {
      const angle = -maxAngle + (2 * maxAngle * i) / count;
      points.push(
        new THREE.Vector3(
          pendulum.lengthMeters * Math.sin(angle),
          sceneRefs.pivot.y - pendulum.lengthMeters * Math.cos(angle),
          0,
        ),
      );
    }
    sceneRefs.trajectory.geometry.dispose();
    sceneRefs.trajectory.geometry = new THREE.BufferGeometry().setFromPoints(points);
  }

  function updatePendulumVisuals(m) {
    if (sceneRefs.ready) {
      const L = pendulum.lengthMeters;
      const bobPosition = new THREE.Vector3(
        L * Math.sin(m.theta),
        sceneRefs.pivot.y - L * Math.cos(m.theta),
        0,
      );

      sceneRefs.bob.position.copy(bobPosition);

      const rodVector = bobPosition.clone().sub(sceneRefs.pivot);
      const rodLength = rodVector.length();
      const midpoint = sceneRefs.pivot.clone().add(bobPosition).multiplyScalar(0.5);

      sceneRefs.rod.position.copy(midpoint);
      sceneRefs.rod.scale.set(1, rodLength, 1);
      sceneRefs.rod.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        rodVector.normalize(),
      );

      const tangent = new THREE.Vector3(Math.cos(m.theta), Math.sin(m.theta), 0);

      if (state.showVectors && Math.abs(m.v) > 0.02) {
        sceneRefs.velocityArrow.visible = true;
        sceneRefs.velocityArrow.position.copy(bobPosition);
        sceneRefs.velocityArrow.setDirection(tangent.clone().multiplyScalar(Math.sign(m.v)));
        const len = Math.min(Math.abs(m.v) * 0.65, 1.5);
        sceneRefs.velocityArrow.setLength(len, Math.min(0.15, len * 0.35), 0.08);
      } else {
        sceneRefs.velocityArrow.visible = false;
      }

      if (state.showVectors && Math.abs(m.a) > 0.05) {
        sceneRefs.accelerationArrow.visible = true;
        sceneRefs.accelerationArrow.position.copy(bobPosition);
        sceneRefs.accelerationArrow.setDirection(tangent.clone().multiplyScalar(Math.sign(m.a)));
        const len = Math.min(Math.abs(m.a) * 0.32, 1.5);
        sceneRefs.accelerationArrow.setLength(len, Math.min(0.15, len * 0.35), 0.08);
      } else {
        sceneRefs.accelerationArrow.visible = false;
      }
    }

    draw2DPendulum(m);
  }

  function draw2DArrow(ctx, x1, y1, x2, y2, color, label) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;

    const angle = Math.atan2(dy, dx);
    const head = Math.min(10, len * 0.35);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();

    if (label) {
      ctx.font = "bold 12px Inter, sans-serif";
      ctx.textAlign = dx >= 0 ? "left" : "right";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x2 + (dx >= 0 ? 6 : -6), y2 + (dy >= 0 ? 6 : -6));
    }
    ctx.restore();
  }

  function draw2DPendulum(m) {
    if (state.viewMode === "3d") return;
    const canvas = elements.pendulum2dCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    // Subtle engineering paper grid
    ctx.strokeStyle = "rgba(15, 68, 84, 0.06)";
    ctx.lineWidth = 1;
    const gridStep = 28;
    for (let gx = (w / 2) % gridStep; gx < w; gx += gridStep) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, h);
      ctx.stroke();
    }
    for (let gy = 36; gy < h; gy += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(w, gy);
      ctx.stroke();
    }

    const pivotX = w / 2;
    const pivotY = Math.max(46, h * 0.16);
    const rodPx = Math.min(h * 0.66, w * 0.68);
    const pxPerMeter = rodPx / pendulum.lengthMeters;
    const bobRadius = Math.max(13, Math.min(19, rodPx * 0.075));

    // Hatched rigid support (matching Fig(a) in notes)
    const supportW = Math.min(w * 0.56, 200);
    ctx.strokeStyle = "#2b4752";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pivotX - supportW / 2, pivotY);
    ctx.lineTo(pivotX + supportW / 2, pivotY);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    for (let sx = pivotX - supportW / 2 + 8; sx <= pivotX + supportW / 2; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, pivotY);
      ctx.lineTo(sx - 7, pivotY - 9);
      ctx.stroke();
    }

    // Dashed equilibrium line & O marker
    const eqBobY = pivotY + rodPx;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "rgba(69, 96, 107, 0.7)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, eqBobY + 18);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#45606b";
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillText("O (mean)", pivotX, eqBobY + 22);

    // Trajectory arc (-theta0 to +theta0)
    const theta0 = state.initialAngleRadians;
    ctx.strokeStyle = "rgba(13, 126, 116, 0.45)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, rodPx, Math.PI / 2 - theta0, Math.PI / 2 + theta0);
    ctx.stroke();

    // Extreme position ghost markers
    [-theta0, theta0].forEach((extAngle) => {
      const gx = pivotX + rodPx * Math.sin(extAngle);
      const gy = pivotY + rodPx * Math.cos(extAngle);
      ctx.fillStyle = "rgba(13, 126, 116, 0.16)";
      ctx.beginPath();
      ctx.arc(gx, gy, bobRadius * 0.65, 0, Math.PI * 2);
      ctx.fill();
    });

    // Angle sector at pivot
    if (Math.abs(m.theta) > 0.01) {
      const startA = Math.PI / 2;
      const endA = Math.PI / 2 - m.theta;
      ctx.fillStyle = "rgba(13, 126, 116, 0.12)";
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.arc(pivotX, pivotY, rodPx * 0.28, Math.min(startA, endA), Math.max(startA, endA));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#0d7e74";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, rodPx * 0.28, Math.min(startA, endA), Math.max(startA, endA));
      ctx.stroke();

      const midA = (startA + endA) / 2;
      ctx.fillStyle = "#095e56";
      ctx.font = "bold 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        `θ = ${m.thetaDeg.toFixed(1)}°`,
        pivotX + rodPx * 0.38 * Math.cos(midA),
        pivotY + rodPx * 0.38 * Math.sin(midA),
      );
    }

    // Current bob position
    const bobX = pivotX + rodPx * Math.sin(m.theta);
    const bobY = pivotY + rodPx * Math.cos(m.theta);

    pointerState2D.layout = { pivotX, pivotY, pxPerMeter, bobX, bobY, bobRadius };

    // Rod / thread
    ctx.strokeStyle = "#2b4752";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Pivot pin
    ctx.fillStyle = "#2b4752";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Displacement indicator x from O
    if (Math.abs(bobX - pivotX) > 10) {
      const dispY = bobY + bobRadius + 16;
      ctx.strokeStyle = "#0d7e74";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pivotX, dispY);
      ctx.lineTo(bobX, dispY);
      ctx.stroke();
      ctx.fillStyle = "#095e56";
      ctx.font = "600 11px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(`x = ${formatSigned(m.s, 2)} m`, (pivotX + bobX) / 2, dispY + 3);
    }

    // Bob sphere with highlight
    const grad = ctx.createRadialGradient(
      bobX - bobRadius * 0.3,
      bobY - bobRadius * 0.3,
      bobRadius * 0.15,
      bobX,
      bobY,
      bobRadius,
    );
    grad.addColorStop(0, "#39b5a9");
    grad.addColorStop(1, "#095e56");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#06403a";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 11px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("m", bobX, bobY);

    // 2D Vectors (tangent in screen coords: +theta is (+cos theta, -sin theta))
    if (state.showVectors) {
      const tx = Math.cos(m.theta);
      const ty = -Math.sin(m.theta);

      if (Math.abs(m.v) > 0.02) {
        const vLen = Math.min(Math.abs(m.v) * 48, 76) * Math.sign(m.v);
        draw2DArrow(ctx, bobX, bobY, bobX + tx * vLen, bobY + ty * vLen, "#c76d00", "v");
      }
      if (Math.abs(m.a) > 0.05) {
        const aLen = Math.min(Math.abs(m.a) * 24, 72) * Math.sign(m.a);
        draw2DArrow(ctx, bobX, bobY, bobX + tx * aLen, bobY + ty * aLen, "#c93b2b", "a");
      }
    }
  }

  function updateMeasurementsUI(m) {
    elements.metricTime.textContent = `t = ${state.elapsedSeconds.toFixed(2)} s`;

    elements.metricThetaRad.textContent = `${formatSigned(m.theta, 3)} rad`;
    elements.metricThetaDeg.textContent = `${formatSigned(m.thetaDeg, 1)}°`;
    elements.metricOmegaVel.textContent = `${formatSigned(m.omegaVel, 2)} rad/s`;

    const absTheta = Math.abs(m.theta);
    const theta0 = state.initialAngleRadians;
    if (absTheta < theta0 * 0.08) {
      elements.metricVelState.textContent = "Maximum at equilibrium";
    } else if (absTheta > theta0 * 0.96) {
      elements.metricVelState.textContent = "Zero at extreme";
    } else {
      elements.metricVelState.textContent = m.omegaVel * m.theta < 0 ? "Moving toward O" : "Moving toward extreme";
    }

    elements.metricAlpha.textContent = `${formatSigned(m.alpha, 2)} rad/s²`;
    elements.metricLinearDisp.textContent = `${formatSigned(m.s, 3)} m`;
    elements.metricLinearVel.textContent = `${formatSigned(m.v, 2)} m/s`;
    elements.metricLinearAcc.textContent = `${formatSigned(m.a, 2)} m/s²`;

    elements.metricOmega.textContent = `${angularFrequency.toFixed(2)} rad/s`;
    elements.metricPeriod.textContent = `${periodSeconds.toFixed(2)} s`;
    elements.metricFreq.textContent = `${frequencyHz.toFixed(2)} Hz`;

    const ampLinear = pendulum.lengthMeters * theta0;
    elements.metricAmpLinear.textContent = `${ampLinear.toFixed(3)} m`;
    elements.metricAmpAngular.textContent = `${theta0.toFixed(3)} rad (${state.initialAngleDegrees}°)`;
  }

  function drawGraph() {
    const canvas = elements.graphCanvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    const padLeft = 52;
    const padRight = 16;
    const padTop = 18;
    const padBottom = 30;
    const plotW = w - padLeft - padRight;
    const plotH = h - padTop - padBottom;
    const midY = padTop + plotH / 2;

    const ampS = pendulum.lengthMeters * state.initialAngleRadians;
    const ampV = ampS * angularFrequency;
    const ampA = ampS * angularFrequency * angularFrequency;

    const config = {
      displacement: {
        key: "s",
        yLabel: "x (m)",
        maxVal: ampS,
        color: "#0d7e74",
      },
      velocity: {
        key: "v",
        yLabel: "v (m/s)",
        maxVal: ampV,
        color: "#c76d00",
      },
      acceleration: {
        key: "a",
        yLabel: "a (m/s²)",
        maxVal: ampA,
        color: "#c93b2b",
      },
    }[state.graphType];

    // Subtle grid lines
    ctx.strokeStyle = "rgba(15, 68, 84, 0.1)";
    ctx.lineWidth = 1;
    [padTop, padTop + plotH * 0.25, padTop + plotH * 0.75, padTop + plotH].forEach((y) => {
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(padLeft + plotW, y);
      ctx.stroke();
    });

    // Axes: vertical axis + zero horizontal line
    ctx.strokeStyle = "rgba(15, 36, 44, 0.35)";
    ctx.beginPath();
    ctx.moveTo(padLeft, padTop);
    ctx.lineTo(padLeft, padTop + plotH);
    ctx.moveTo(padLeft, midY);
    ctx.lineTo(padLeft + plotW, midY);
    ctx.stroke();

    // Y-axis ticks (+max, 0, -max)
    ctx.fillStyle = "#45606b";
    ctx.font = "11px Inter, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${config.maxVal.toFixed(2)}`, padLeft - 6, padTop + 4);
    ctx.fillText("0", padLeft - 6, midY);
    ctx.fillText(`-${config.maxVal.toFixed(2)}`, padLeft - 6, padTop + plotH - 4);

    // Y-axis label
    ctx.fillStyle = config.color;
    ctx.font = "bold 11px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(config.yLabel, padLeft + 6, padTop + 8);

    const tEnd = Math.max(TIME_WINDOW_SECONDS, state.elapsedSeconds);
    const tStart = Math.max(0, tEnd - TIME_WINDOW_SECONDS);

    ctx.fillStyle = "#45606b";
    ctx.font = "11px Inter, sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText(`${tStart.toFixed(1)} s`, padLeft, padTop + plotH + 6);
    ctx.textAlign = "center";
    ctx.fillText("time t (s)", padLeft + plotW / 2, padTop + plotH + 6);
    ctx.textAlign = "right";
    ctx.fillText(`${tEnd.toFixed(1)} s`, padLeft + plotW, padTop + plotH + 6);

    const visible = state.history.filter((pt) => pt.t >= tStart);
    if (visible.length === 0) return;

    const toX = (t) => padLeft + ((t - tStart) / TIME_WINDOW_SECONDS) * plotW;
    const toY = (val) => midY - (val / Math.max(1e-6, config.maxVal)) * (plotH * 0.44);

    if (visible.length >= 2) {
      ctx.strokeStyle = config.color;
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      visible.forEach((pt, idx) => {
        const x = toX(pt.t);
        const y = toY(pt[config.key]);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    const last = visible[visible.length - 1];
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = config.color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(toX(last.t), toY(last[config.key]), 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function resizeAllCanvases() {
    if (sceneRefs.ready && state.viewMode !== "2d") {
      const { clientWidth: width, clientHeight: height } = elements.viewport3d;
      if (width > 0 && height > 0) {
        sceneRefs.camera.aspect = width / height;
        sceneRefs.camera.updateProjectionMatrix();
        sceneRefs.renderer.setSize(width, height, false);
      }
    }
    draw2DPendulum(evaluateSHM(state.elapsedSeconds));
    drawGraph();
  }

  function renderScene() {
    if (sceneRefs.ready && state.viewMode !== "2d") {
      sceneRefs.renderer.render(sceneRefs.scene, sceneRefs.camera);
    }
  }

  function animate(currentFrameTime) {
    sceneRefs.animationFrameId = requestAnimationFrame(animate);

    if (state.mode === "running" && pointerState3D.mode !== "bob" && !pointerState2D.draggingBob) {
      if (state.lastFrameTime !== null) {
        const delta = Math.min((currentFrameTime - state.lastFrameTime) / 1000, 0.1);
        state.elapsedSeconds += delta;
        recordHistorySample();
      }
      state.lastFrameTime = currentFrameTime;
      const m = evaluateSHM(state.elapsedSeconds);
      updatePendulumVisuals(m);
      updateMeasurementsUI(m);
      drawGraph();
    }

    renderScene();
  }

  function updateControlState() {
    const isIdle = state.mode === "idle";
    const isRunning = state.mode === "running";
    const isPaused = state.mode === "paused";

    elements.startButton.disabled = !isIdle;
    elements.pauseButton.disabled = !isRunning;
    elements.resumeButton.disabled = !isPaused;
    elements.stepButton.disabled = isRunning;
    elements.resetButton.disabled = false;

    if (isIdle) {
      elements.simulationStatus.textContent = "Ready at the starting position.";
    } else if (isRunning) {
      elements.simulationStatus.textContent = "Running — ideal small-angle SHM.";
    } else {
      elements.simulationStatus.textContent = "Paused — inspect the measurements or step forward.";
    }
  }

  function startSimulation() {
    state.elapsedSeconds = 0;
    state.history = [];
    state.lastSampleTime = -1;
    recordHistorySample(true);
    state.lastFrameTime = performance.now();
    state.mode = "running";
    const m = evaluateSHM(0);
    updatePendulumVisuals(m);
    updateMeasurementsUI(m);
    drawGraph();
    updateControlState();
  }

  function pauseSimulation() {
    if (state.mode !== "running") return;
    state.mode = "paused";
    state.lastFrameTime = null;
    updateControlState();
  }

  function resumeSimulation() {
    if (state.mode !== "paused") return;
    state.lastFrameTime = performance.now();
    state.mode = "running";
    updateControlState();
  }

  function stepSimulation() {
    if (state.mode === "running") return;
    if (state.mode === "idle") {
      state.history = [];
      state.lastSampleTime = -1;
      recordHistorySample(true);
      state.mode = "paused";
    }
    state.elapsedSeconds += 0.02;
    recordHistorySample(true);
    const m = evaluateSHM(state.elapsedSeconds);
    updatePendulumVisuals(m);
    updateMeasurementsUI(m);
    drawGraph();
    renderScene();
    updateControlState();
  }

  function resetSimulation() {
    state.mode = "idle";
    state.elapsedSeconds = 0;
    state.lastFrameTime = null;
    state.history = [];
    state.lastSampleTime = -1;
    recordHistorySample(true);
    const m = evaluateSHM(0);
    updatePendulumVisuals(m);
    updateMeasurementsUI(m);
    drawGraph();
    renderScene();
    updateControlState();
  }

  function setInitialAngle(degrees) {
    const clamped = Math.max(2, Math.min(15, Math.round(degrees)));
    state.initialAngleDegrees = clamped;
    state.initialAngleRadians = degreesToRadians(clamped);
    elements.angleSlider.value = String(clamped);
    elements.angleOutput.textContent = `${clamped}° (${state.initialAngleRadians.toFixed(3)} rad)`;

    updateTrajectoryArc();
    if (state.mode === "idle") {
      state.history = [];
      state.lastSampleTime = -1;
      recordHistorySample(true);
    }
    const m = evaluateSHM(state.elapsedSeconds);
    updatePendulumVisuals(m);
    updateMeasurementsUI(m);
    drawGraph();
    renderScene();
  }

  // Phase 5: Concept Guide strictly aligned to the 8-page handwritten PDF notes,
  // with Definitions of all related terms presented BEFORE each concept explanation.
  const guideSteps = [
    {
      pill: "1. Intro & SHM",
      title: "1. Simple Harmonic Motion & Examples (Page 1)",
      definitions: [
        "Periodic Motion: Motion that repeats itself after equal intervals of time.",
        "Simple Harmonic Motion (SHM): A fundamental type of periodic motion where the restoring force is directly proportional to displacement from equilibrium and directed toward equilibrium.",
        "Equilibrium (Mean) Position (O): The central resting position where net restoring force on the bob is zero.",
        "Oscillation: One complete back-and-forth motion about the equilibrium position.",
      ],
      blocks: [
        {
          label: "Concept & Examples from Notes",
          text: "Many physical and engineering systems perform oscillations approximately described by SHM: (a) oscillation of a pendulum, (b) oscillation of a mass attached to a spring, (c) oscillation in an electrical circuit, (d) vibration of atoms in a solid, and (e) sound and mechanical waves.",
        },
        {
          label: "Connection to Simulator",
          text: "Press Start and watch both the 3D and 2D pendulum swing symmetrically across the dashed mean position O.",
        },
      ],
    },
    {
      pill: "2. Restoring Force",
      title: "2. Restoring Force & F_R = −kx (Page 1)",
      definitions: [
        "Displacement (x): Distance and direction of the oscillating body measured away from the equilibrium (mean) position O.",
        "Restoring Force (F_R): The force that acts to bring the displaced body back toward its equilibrium position.",
        "Force Constant (k): Constant of proportionality relating restoring force to displacement (units: N/m).",
      ],
      blocks: [
        {
          label: "Concept from Notes (Fig. a)",
          text: "Consider a bob of mass m attached to a massless thread hanging from a rigid support. Displacement x is measured away from the mean position, while the restoring force F_R tries to bring the bob back toward the mean position. Therefore F_R is directly proportional to −x.",
        },
      ],
      equation: "F_R ∝ −x   ⇒   F_R = −k x   ... Eq (1)",
      note: "Pendulum vs. General SHM: F_R = −kx is the general linear restoring-force law (exact for a spring). For a simple pendulum at small angle θ, the tangential restoring force is −mg sin(θ) ≈ −(mg/L)x, giving an effective force constant k_eff = mg/L.",
    },
    {
      pill: "3. Differential Eq.",
      title: "3. Newton's 2nd Law & Differential Equation (Page 2)",
      definitions: [
        "Mass (m): Amount of matter in the bob (kg), representing inertia.",
        "Acceleration (a = d²x/dt²): Rate of change of velocity with respect to time (m/s²).",
        "Angular Frequency (ω): Defined as ω = √(k/m) for general SHM (or √(g/L) for a small-angle pendulum), with dimension [T⁻¹] (units: rad/s).",
      ],
      blocks: [
        {
          label: "Derivation from Notes",
          text: "By Newton's second law, F = m a⃗ (Eq 2). Comparing Eq (1) and Eq (2): m a⃗ = −k x⃗ ⇒ a⃗ + (k/m) x⃗ = 0. Assuming ω² = k/m (dimensionally verified: [k]/[m] = (N/m)/kg = 1/s² = [T⁻²]), we obtain the differential equation of SHM:",
        },
      ],
      equation: "d²x/dt² + ω² x = 0   ... Eq (3)\n(Pendulum: d²θ/dt² + (g/L) θ = 0)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "Check the live measurements: whenever displacement x is positive (+), acceleration a is negative (−), satisfying a = −ω²x.",
        },
      ],
    },
    {
      pill: "4. Integration",
      title: "4. Integrating the Differential Equation (Pages 2–3)",
      definitions: [
        "Differential Equation: An equation relating a function (x) to its derivatives (dx/dt, d²x/dt²).",
        "Integration Constant (C): A constant introduced when integrating an indefinite differential equation, determined by initial boundary conditions.",
      ],
      blocks: [
        {
          label: "Steps from Notes",
          text: "Multiply Eq (3) by 2(dx/dt) on both sides and integrate with respect to dt: ∫ 2(dx/dt)(d²x/dt²) dt + ∫ 2(dx/dt)ω² x dt = C (Eq 4). Using substitution v = dx/dt on the first integral I₁ gives (dx/dt)² (Eq 5), and integrating the second term I₂ gives ω² x² (Eq 6).",
        },
      ],
      equation: "I₁ + I₂ = C   ⇒   (dx/dt)² + ω² x² = C   ... Eq (7)",
      note: "Notation note: Page 3 of the notes temporarily writes m = dx/dt as a dummy integration variable in I₁; that temporary symbol represents velocity dx/dt, not the bob's mass m.",
    },
    {
      pill: "5. Velocity vs x",
      title: "5. Boundary Condition & Velocity Relation (Page 4)",
      definitions: [
        "Amplitude (a): The maximum displacement of the bob from the equilibrium position (units: m).",
        "Extreme Position: The turning point x = ±a where the bob momentarily comes to rest before reversing direction.",
        "Boundary Condition: A known physical state (here dx/dt = 0 at x = a) used to evaluate the integration constant C.",
      ],
      blocks: [
        {
          label: "Derivation from Notes",
          text: "At maximum displacement x = a, the bob comes to rest, so velocity dx/dt = 0 (Eq 8). Putting this into Eq (7) gives 0 + ω²a² = C ⇒ C = ω²a². Substituting C back yields:",
        },
      ],
      equation: "(dx/dt)² = ω²(a² − x²)   ⇒   dx/dt = ±ω √(a² − x²)   ... Eq (9)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "Notice in the live measurements that when x = ±a, velocity v is 0.00 m/s; at equilibrium x = 0, speed reaches its maximum ±ωa.",
        },
      ],
    },
    {
      pill: "6. General Solution",
      title: "6. Sinusoidal Displacement Solution (Page 5)",
      definitions: [
        "Displacement x(t): Position of the bob at any time t relative to equilibrium.",
        "Time Period (T): Time required for one complete oscillation (T = 2π/ω).",
        "Phase Constant (φ): Constant angle determining the initial state of motion at t = 0.",
      ],
      blocks: [
        {
          label: "Two Valid Solutions in Notes",
          text: "Integrating the (+) branch of Eq (9) gives x = a sin(ωt + ψ) (Eq 10). Integrating the (−) branch gives x = a cos(ωt + φ) (Eq 11). Choosing Eq (11) as the standard form (Eq 12): x(t) = a cos(ωt + φ). At t = 0: if x = a ⇒ φ = 0; if x = 0 ⇒ φ = ±π/2; if x = −a ⇒ φ = π.",
        },
      ],
      equation: "x(t) = a cos(ωt + φ)   ... Eq (12)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "Our simulator releases the pendulum from rest at x = +a at t = 0, so φ = 0 and x(t) = a cos(ωt) — look at Graph 1 (Displacement) starting at its positive peak +a!",
        },
      ],
    },
    {
      pill: "7. Velocity Eq.",
      title: "7. Velocity of SHM (Page 6)",
      definitions: [
        "Instantaneous Velocity (v⃗ = dx/dt): Rate of change of displacement at a given instant t (units: m/s).",
        "Maximum Speed (v_max = aω): Peak speed achieved as the bob passes through the equilibrium position O.",
      ],
      blocks: [
        {
          label: "Derivation from Notes",
          text: "Starting from displacement x = a cos(ωt + φ), differentiate with respect to time t using the chain rule:",
        },
      ],
      equation: "v = dx/dt = d/dt [a cos(ωt + φ)] = −aω sin(ωt + φ)   ... Eq (13)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "Switch to Graph 2 (Velocity). Notice it starts at 0 when displacement is maximum (+a), reaches −aω as it passes O going left, and is 90° out of phase with x(t).",
        },
      ],
    },
    {
      pill: "8. Total Energy",
      title: "8. Kinetic, Potential & Total Energy of SHM (Pages 6–8)",
      definitions: [
        "Kinetic Energy (E_K): Energy possessed by the bob due to its motion, E_K = ½ m v² (units: Joules, J).",
        "Potential Energy (E_P): Work done to displace the bob from zero-potential equilibrium O to position x against the restoring force (units: J).",
        "Total Mechanical Energy (E): Sum of kinetic and potential energies, E = E_K + E_P.",
      ],
      blocks: [
        {
          label: "Kinetic & Potential Energy from Notes",
          text: "Using v from Eq (13), kinetic energy is E_K = ½ m a² ω² sin²(ωt + φ) (Eq 14). For small displacement dx against F_R = −kx, work is W = ∫₀ˣ −(−kx) dx = ½ kx². Using k = mω² and Eq (12), potential energy is E_P = ½ m ω² a² cos²(ωt + φ) (Eq 15).",
        },
      ],
      equation: "E = E_K + E_P = ½ m a² ω² sin²(ωt + φ) + ½ m a² ω² cos²(ωt + φ) = ½ m a² ω²",
      note: "Scientific completion & note: Page 8 of the notes writes out E = E_K + E_P as the sum of the sin² and cos² terms; factoring ½ma²ω² and applying sin²(ωt+φ) + cos²(ωt+φ) = 1 shows that total energy E = ½ma²ω² remains constant over time in ideal SHM. (Also in Page 7, writing applied work directly with F_ext = −F_R = +kx gives the same positive W = +½kx².)",
    },
  ];

  function renderGuidePills() {
    elements.guideStepPills.innerHTML = "";
    guideSteps.forEach((step, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `guide-pill${idx === state.guideStep ? " is-active" : ""}`;
      btn.textContent = step.pill;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", String(idx === state.guideStep));
      btn.addEventListener("click", () => {
        state.guideStep = idx;
        renderGuideStep();
      });
      elements.guideStepPills.appendChild(btn);
    });
  }

  function renderGuideStep() {
    const step = guideSteps[state.guideStep];
    elements.guideStepCounter.textContent = `Step ${state.guideStep + 1} of ${guideSteps.length}`;
    elements.guideTitle.textContent = step.title;
    elements.guidePrevBtn.disabled = state.guideStep === 0;
    elements.guideNextBtn.disabled = state.guideStep === guideSteps.length - 1;

    Array.from(elements.guideStepPills.children).forEach((pill, idx) => {
      const active = idx === state.guideStep;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-selected", String(active));
    });

    const container = elements.guideBlocks;
    container.innerHTML = "";

    // Definitions of related terms FIRST (as requested)
    if (step.definitions && step.definitions.length > 0) {
      const defBox = document.createElement("div");
      defBox.className = "guide-defs-box";
      const defTitle = document.createElement("span");
      defTitle.className = "guide-defs-title";
      defTitle.textContent = "Definitions of Related Terms";
      const ul = document.createElement("ul");
      ul.className = "guide-defs-list";
      step.definitions.forEach((item) => {
        const li = document.createElement("li");
        const colonIdx = item.indexOf(":");
        if (colonIdx > 0) {
          const strong = document.createElement("strong");
          strong.textContent = item.slice(0, colonIdx + 1);
          li.appendChild(strong);
          li.appendChild(document.createTextNode(item.slice(colonIdx + 1)));
        } else {
          li.textContent = item;
        }
        ul.appendChild(li);
      });
      defBox.appendChild(defTitle);
      defBox.appendChild(ul);
      container.appendChild(defBox);
    }

    const appendBlocks = (list) => {
      if (!list) return;
      list.forEach((b) => {
        const div = document.createElement("div");
        div.className = "guide-block";
        const label = document.createElement("span");
        label.className = "guide-block-label";
        label.textContent = b.label;
        const p = document.createElement("p");
        p.textContent = b.text;
        div.appendChild(label);
        div.appendChild(p);
        container.appendChild(div);
      });
    };

    appendBlocks(step.blocks);

    if (step.equation) {
      const eq = document.createElement("div");
      eq.className = "guide-equation-box";
      eq.textContent = step.equation;
      container.appendChild(eq);
    }

    if (step.note) {
      const note = document.createElement("div");
      note.className = "guide-note-box";
      note.textContent = step.note;
      container.appendChild(note);
    }

    appendBlocks(step.blocksAfter);
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    elements.simulationStage.classList.remove("mode-both", "mode-3d", "mode-2d");
    elements.simulationStage.classList.add(`mode-${mode}`);

    elements.viewBothBtn.classList.toggle("is-active", mode === "both");
    elements.view3dBtn.classList.toggle("is-active", mode === "3d");
    elements.view2dBtn.classList.toggle("is-active", mode === "2d");

    const labels = {
      both: "3D + 2D view",
      "3d": "3D view",
      "2d": "2D schematic",
    };
    elements.stageModeLabel.textContent = labels[mode];

    const showCamControls = mode !== "2d";
    elements.camPerspectiveBtn.hidden = !showCamControls;
    elements.camFrontBtn.hidden = !showCamControls;

    requestAnimationFrame(() => {
      resizeAllCanvases();
      renderScene();
    });
  }

  function bindControls() {
    elements.angleSlider.addEventListener("input", () => {
      setInitialAngle(parseInt(elements.angleSlider.value, 10));
    });

    elements.viewBothBtn.addEventListener("click", () => setViewMode("both"));
    elements.view3dBtn.addEventListener("click", () => setViewMode("3d"));
    elements.view2dBtn.addEventListener("click", () => setViewMode("2d"));

    elements.camPerspectiveBtn.addEventListener("click", () => {
      cameraState.theta = 0.56;
      cameraState.phi = 1.22;
      cameraState.radius = 8.8;
      applyCameraTransform();
      elements.camPerspectiveBtn.classList.add("is-active");
      elements.camFrontBtn.classList.remove("is-active");
      renderScene();
    });

    elements.camFrontBtn.addEventListener("click", () => {
      cameraState.theta = 0;
      cameraState.phi = Math.PI / 2;
      cameraState.radius = 8.4;
      applyCameraTransform();
      elements.camFrontBtn.classList.add("is-active");
      elements.camPerspectiveBtn.classList.remove("is-active");
      renderScene();
    });

    elements.toggleVectorsBtn.addEventListener("click", () => {
      state.showVectors = !state.showVectors;
      elements.toggleVectorsBtn.classList.toggle("is-active", state.showVectors);
      elements.toggleVectorsBtn.setAttribute("aria-pressed", String(state.showVectors));
      elements.sceneLegend.classList.toggle("vectors-hidden", !state.showVectors);
      updatePendulumVisuals(evaluateSHM(state.elapsedSeconds));
      renderScene();
    });

    const graphMeta = {
      displacement: {
        eq: "x(t) = a cos(ωt + φ)  [with φ = 0 at x(0) = a]",
        cap: "Approximate linear displacement x(t) in metres versus time t in seconds. Positive values are right of O; negative values are left.",
      },
      velocity: {
        eq: "v(t) = dx/dt = −aω sin(ωt + φ)",
        cap: "Approximate linear velocity v(t) in m/s versus time t. Velocity is zero at maximum displacement and maximum at equilibrium O.",
      },
      acceleration: {
        eq: "a(t) = −ω² x(t) = −aω² cos(ωt + φ)",
        cap: "Approximate linear acceleration a(t) in m/s² versus time t. Acceleration is always opposite in sign to displacement.",
      },
    };

    elements.graphTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.graphType = tab.dataset.graph;
        elements.graphTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        elements.graphEquation.textContent = graphMeta[state.graphType].eq;
        elements.graphCaption.textContent = graphMeta[state.graphType].cap;
        drawGraph();
      });
    });

    elements.guidePrevBtn.addEventListener("click", () => {
      if (state.guideStep > 0) {
        state.guideStep -= 1;
        renderGuideStep();
      }
    });

    elements.guideNextBtn.addEventListener("click", () => {
      if (state.guideStep < guideSteps.length - 1) {
        state.guideStep += 1;
        renderGuideStep();
      }
    });
  }

  function getPointerNDC(event) {
    const rect = elements.canvasMount.getBoundingClientRect();
    return new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
  }

  function bindSceneInteractions() {
    const mount = elements.canvasMount;

    mount.addEventListener("pointerdown", (event) => {
      if (!sceneRefs.ready) return;
      const ndc = getPointerNDC(event);
      sceneRefs.raycaster.setFromCamera(ndc, sceneRefs.camera);
      const hits = sceneRefs.raycaster.intersectObject(sceneRefs.bob, false);

      pointerState3D.pointerId = event.pointerId;
      pointerState3D.lastX = event.clientX;
      pointerState3D.lastY = event.clientY;

      if (hits.length > 0 && state.mode === "idle") {
        pointerState3D.mode = "bob";
        mount.classList.add("is-dragging-bob");
      } else {
        pointerState3D.mode = "orbit";
      }
      mount.setPointerCapture(event.pointerId);
    });

    mount.addEventListener("pointermove", (event) => {
      if (!sceneRefs.ready) return;

      if (pointerState3D.mode === "bob") {
        const ndc = getPointerNDC(event);
        sceneRefs.raycaster.setFromCamera(ndc, sceneRefs.camera);
        const intersection = new THREE.Vector3();
        if (sceneRefs.raycaster.ray.intersectPlane(sceneRefs.dragPlane, intersection)) {
          const dx = intersection.x - sceneRefs.pivot.x;
          const dy = sceneRefs.pivot.y - intersection.y;
          const angleDeg = Math.abs(radiansToDegrees(Math.atan2(dx, Math.max(0.1, dy))));
          setInitialAngle(angleDeg);
        }
        return;
      }

      if (pointerState3D.mode === "orbit") {
        const dx = event.clientX - pointerState3D.lastX;
        const dy = event.clientY - pointerState3D.lastY;
        pointerState3D.lastX = event.clientX;
        pointerState3D.lastY = event.clientY;

        cameraState.theta -= dx * 0.008;
        cameraState.phi = Math.max(0.35, Math.min(Math.PI - 0.35, cameraState.phi - dy * 0.008));
        applyCameraTransform();
        elements.camPerspectiveBtn.classList.remove("is-active");
        elements.camFrontBtn.classList.remove("is-active");
        renderScene();
        return;
      }

      const ndc = getPointerNDC(event);
      sceneRefs.raycaster.setFromCamera(ndc, sceneRefs.camera);
      const hits = sceneRefs.raycaster.intersectObject(sceneRefs.bob, false);
      mount.classList.toggle("is-hovering-bob", hits.length > 0 && state.mode === "idle");
    });

    const end3D = (event) => {
      if (pointerState3D.mode && event.pointerId === pointerState3D.pointerId) {
        pointerState3D.mode = null;
        pointerState3D.pointerId = null;
        mount.classList.remove("is-dragging-bob");
      }
    };

    mount.addEventListener("pointerup", end3D);
    mount.addEventListener("pointercancel", end3D);

    mount.addEventListener(
      "wheel",
      (event) => {
        if (!sceneRefs.ready) return;
        event.preventDefault();
        cameraState.radius = Math.max(4.5, Math.min(13.5, cameraState.radius + event.deltaY * 0.006));
        applyCameraTransform();
        renderScene();
      },
      { passive: false },
    );

    // 2D Canvas Bob Dragging (when idle)
    const canvas2d = elements.pendulum2dCanvas;
    const get2DCoords = (event) => {
      const rect = canvas2d.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    canvas2d.addEventListener("pointerdown", (event) => {
      if (state.mode !== "idle") return;
      const pos = get2DCoords(event);
      const { bobX, bobY, bobRadius } = pointerState2D.layout;
      if (Math.hypot(pos.x - bobX, pos.y - bobY) <= bobRadius + 10) {
        pointerState2D.draggingBob = true;
        pointerState2D.pointerId = event.pointerId;
        canvas2d.classList.add("is-dragging-bob");
        canvas2d.setPointerCapture(event.pointerId);
      }
    });

    canvas2d.addEventListener("pointermove", (event) => {
      const pos = get2DCoords(event);
      const { pivotX, pivotY, bobX, bobY, bobRadius } = pointerState2D.layout;

      if (pointerState2D.draggingBob) {
        const dx = pos.x - pivotX;
        const dy = Math.max(10, pos.y - pivotY);
        const angleDeg = Math.abs(radiansToDegrees(Math.atan2(dx, dy)));
        setInitialAngle(angleDeg);
        return;
      }

      const nearBob = state.mode === "idle" && Math.hypot(pos.x - bobX, pos.y - bobY) <= bobRadius + 10;
      canvas2d.classList.toggle("is-hovering-bob", nearBob);
    });

    const end2D = (event) => {
      if (pointerState2D.draggingBob && event.pointerId === pointerState2D.pointerId) {
        pointerState2D.draggingBob = false;
        pointerState2D.pointerId = null;
        canvas2d.classList.remove("is-dragging-bob");
      }
    };

    canvas2d.addEventListener("pointerup", end2D);
    canvas2d.addEventListener("pointercancel", end2D);
  }

  function enterSimulation() {
    elements.introScreen.hidden = true;
    elements.simulationScreen.hidden = false;

    if (!sceneRefs.ready) {
      buildScene();
    }
    if (!sceneRefs.animationFrameId) {
      sceneRefs.animationFrameId = requestAnimationFrame(animate);
    }

    requestAnimationFrame(() => {
      resizeAllCanvases();
      const m = evaluateSHM(state.elapsedSeconds);
      updatePendulumVisuals(m);
      updateMeasurementsUI(m);
      drawGraph();
      renderScene();
    });
    elements.startButton.focus();
  }

  function returnToIntroduction(event) {
    event.preventDefault();
    resetSimulation();
    elements.simulationScreen.hidden = true;
    elements.introScreen.hidden = false;
    elements.enterSimulationButton.focus();
  }

  elements.enterSimulationButton.addEventListener("click", enterSimulation);
  elements.homeButton.addEventListener("click", returnToIntroduction);
  elements.startButton.addEventListener("click", startSimulation);
  elements.pauseButton.addEventListener("click", pauseSimulation);
  elements.resumeButton.addEventListener("click", resumeSimulation);
  elements.stepButton.addEventListener("click", stepSimulation);
  elements.resetButton.addEventListener("click", resetSimulation);

  window.addEventListener("resize", resizeAllCanvases);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && state.mode === "running") {
      state.lastFrameTime = performance.now();
    }
  });

  document.addEventListener("keydown", (event) => {
    if (elements.simulationScreen.hidden) return;
    const tag = event.target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA") return;

    if (event.code === "Space" && tag !== "BUTTON" && tag !== "A") {
      event.preventDefault();
      if (state.mode === "idle") startSimulation();
      else if (state.mode === "running") pauseSimulation();
      else resumeSimulation();
    } else if (event.key === "r" || event.key === "R") {
      resetSimulation();
    } else if (event.code === "ArrowRight" && state.mode !== "running") {
      stepSimulation();
    }
  });

  if ("ResizeObserver" in window) {
    const resizeObserver = new ResizeObserver(resizeAllCanvases);
    resizeObserver.observe(elements.simulationStage);
  }

  bindControls();
  bindSceneInteractions();
  renderGuidePills();
  renderGuideStep();
  recordHistorySample(true);
  updateMeasurementsUI(evaluateSHM(0));
  updateControlState();
})();
