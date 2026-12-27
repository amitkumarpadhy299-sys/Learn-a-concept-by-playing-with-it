(() => {
  "use strict";

  const THREE = window.THREE;

  const elements = {
    introScreen: document.querySelector("#introScreen"),
    simulationScreen: document.querySelector("#simulationScreen"),
    enterSimulationButton: document.querySelector("#enterSimulationButton"),
    homeButton: document.querySelector("#homeButton"),
    simulationStage: document.querySelector("#simulationStage"),
    viewport2d: document.querySelector("#viewport2d"),
    viewport3d: document.querySelector("#viewport3d"),
    viewportDiagrams: document.querySelector("#viewportDiagrams"),
    canvasMount: document.querySelector("#canvasMount"),
    pendulum2dCanvas: document.querySelector("#pendulum2dCanvas"),
    diagramCanvas: document.querySelector("#diagramCanvas"),
    diagramExplanation: document.querySelector("#diagramExplanation"),
    diagramInertiaNote: document.querySelector("#diagramInertiaNote"),
    stageOverlayTools: document.querySelector("#stageOverlayTools"),
    diagramSubTools: document.querySelector("#diagramSubTools"),
    sceneLegend: document.querySelector("#sceneLegend"),
    simulationStatus: document.querySelector("#simulationStatus"),
    stageError: document.querySelector("#stageError"),
    startButton: document.querySelector("#startButton"),
    pauseButton: document.querySelector("#pauseButton"),
    resumeButton: document.querySelector("#resumeButton"),
    stepButton: document.querySelector("#stepButton"),
    resetButton: document.querySelector("#resetButton"),
    viewButtons: Array.from(document.querySelectorAll(".stage-view-tabs [data-view]")),
    diagramButtons: Array.from(document.querySelectorAll("#diagramSubTools [data-diagram]")),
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
    learningModeButtons: Array.from(document.querySelectorAll("[data-learning-mode]")),
    guidedPanel: document.querySelector("#guidedPanel"),
    freeExplorePanel: document.querySelector("#freeExplorePanel"),
    notesGuidePanel: document.querySelector("#notesGuidePanel"),
    questionCounter: document.querySelector("#questionCounter"),
    questionText: document.querySelector("#questionText"),
    questionOptions: document.querySelector("#questionOptions"),
    checkAnswerBtn: document.querySelector("#checkAnswerBtn"),
    prevQuestionBtn: document.querySelector("#prevQuestionBtn"),
    nextQuestionBtn: document.querySelector("#nextQuestionBtn"),
    questionFeedback: document.querySelector("#questionFeedback"),
    feedbackStatus: document.querySelector("#feedbackStatus"),
    feedbackObserve: document.querySelector("#feedbackObserve"),
    feedbackExplain: document.querySelector("#feedbackExplain"),
    quickChallenges: document.querySelector("#quickChallenges"),
    graphTabs: Array.from(document.querySelectorAll(".graph-tab")),
    graphCanvasWrap: document.querySelector("#graphCanvasWrap"),
    graphCanvas: document.querySelector("#graphCanvas"),
    graphEquation: document.querySelector("#graphEquation"),
    guideStepCounter: document.querySelector("#guideStepCounter"),
    guideStepPills: document.querySelector("#guideStepPills"),
    guideTitle: document.querySelector("#guideTitle"),
    guideBlocks: document.querySelector("#guideBlocks"),
    guidePrevBtn: document.querySelector("#guidePrevBtn"),
    guideNextBtn: document.querySelector("#guideNextBtn"),
  };

  // Fixed ideal small-angle pendulum constants.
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
    viewMode: "2d", // Default: "2d" | "3d" | "diagrams"
    diagramType: "basic", // "basic" | "three-pos"
    learningMode: "guided", // "guided" | "free" | "notes"
    showVectors: true,
    graphType: "all", // "all" | "displacement" | "velocity" | "acceleration"
    questionIndex: 0,
    selectedOption: null,
    questionChecked: false,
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
    mode: null,
    pointerId: null,
    lastX: 0,
    lastY: 0,
  };

  const pointerState2D = {
    draggingBob: false,
    pointerId: null,
    layout: { pivotX: 0, pivotY: 0, bobX: 0, bobY: 0, bobRadius: 18 },
  };

  const TIME_WINDOW_SECONDS = 8.0;
  const MAX_HISTORY_POINTS = 550;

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

  function prepareHiDPICanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: rect.width, h: rect.height };
  }

  /**
   * Exact ideal small-angle SHM model (released from rest at +theta0):
   *   theta(t) = theta0 * cos(omega * t)
   *   thetaDot(t) = -theta0 * omega * sin(omega * t)
   *   alpha(t) = -omega^2 * theta(t)
   * Approximate linear quantities along the arc: x ≈ L*theta, v ≈ L*thetaDot, a ≈ L*alpha.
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

  function build3DScene() {
    if (sceneRefs.ready) return true;
    if (!THREE) {
      showStageError("3D renderer unavailable — use the 2D Simulation or Diagrams view.");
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

    scene.add(new THREE.HemisphereLight(0xffffff, 0xc7dce3, 1.55));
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

    const equilibriumLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([
        pivot,
        new THREE.Vector3(0, pivot.y - pendulum.lengthMeters, 0),
      ]),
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

  function update3DPendulum(m) {
    if (!sceneRefs.ready) return;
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

  function drawPillLabel(ctx, text, x, y, color, options = {}) {
    const font = options.font || "bold 11.5px Inter, sans-serif";
    const align = options.align || "center";
    const padX = options.padX ?? 6;
    const padY = options.padY ?? 3;

    ctx.save();
    ctx.font = font;
    const metrics = ctx.measureText(text);
    const textW = metrics.width;
    const boxW = textW + padX * 2;
    const boxH = 18 + (padY - 3) * 2;

    let boxX = x - boxW / 2;
    if (align === "left") boxX = x;
    else if (align === "right") boxX = x - boxW;

    let boxY = y - boxH / 2;

    if (options.boundsW) {
      boxX = Math.max(6, Math.min(options.boundsW - boxW - 6, boxX));
    }
    if (options.boundsH) {
      boxY = Math.max(6, Math.min(options.boundsH - boxH - 6, boxY));
    }

    ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
    ctx.strokeStyle = "rgba(15, 68, 84, 0.16)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(boxX, boxY, boxW, boxH, 5);
    } else {
      ctx.rect(boxX, boxY, boxW, boxH);
    }
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, boxX + boxW / 2, boxY + boxH / 2 + 0.5);
    ctx.restore();
  }

  function drawArrow2D(ctx, x1, y1, x2, y2, color, label, labelOffset = { x: 0, y: 0 }, dashed = false, bounds = null) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;

    const angle = Math.atan2(dy, dx);
    const head = Math.min(10, len * 0.34);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.4;
    if (dashed) ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    if (label) {
      const lx = x2 + Math.cos(angle) * 14 + labelOffset.x;
      const ly = y2 + Math.sin(angle) * 14 + labelOffset.y;
      drawPillLabel(ctx, label, lx, ly, color, {
        boundsW: bounds ? bounds.w : undefined,
        boundsH: bounds ? bounds.h : undefined,
      });
    }
  }

  function drawSupport2D(ctx, pivotX, pivotY, width) {
    ctx.save();
    ctx.strokeStyle = "#2b4752";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pivotX - width / 2, pivotY);
    ctx.lineTo(pivotX + width / 2, pivotY);
    ctx.stroke();

    ctx.lineWidth = 1.2;
    for (let sx = pivotX - width / 2 + 8; sx <= pivotX + width / 2; sx += 12) {
      ctx.beginPath();
      ctx.moveTo(sx, pivotY);
      ctx.lineTo(sx - 7, pivotY - 9);
      ctx.stroke();
    }
    ctx.restore();
  }

  function draw2DPendulum(m) {
    if (state.viewMode !== "2d") return;
    const surface = prepareHiDPICanvas(elements.pendulum2dCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    // Subtle scientific grid
    ctx.strokeStyle = "rgba(15, 68, 84, 0.06)";
    ctx.lineWidth = 1;
    const gridStep = 32;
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
    const pivotY = Math.max(48, h * 0.14);
    const rodPx = Math.min(h * 0.64, w * 0.7);
    const bobRadius = Math.max(16, Math.min(23, rodPx * 0.08));

    drawSupport2D(ctx, pivotX, pivotY, Math.min(w * 0.44, 240));

    // Dashed equilibrium line & O marker
    const eqBobY = pivotY + rodPx;
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "rgba(69, 96, 107, 0.72)";
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, eqBobY + 18);
    ctx.stroke();
    ctx.restore();

    drawPillLabel(ctx, "Equilibrium (O)", pivotX, eqBobY + 32, "#45606b", {
      boundsW: w,
      boundsH: h,
    });

    // Trajectory arc (-theta0 to +theta0)
    const theta0 = state.initialAngleRadians;
    ctx.strokeStyle = "rgba(13, 126, 116, 0.45)";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, rodPx, Math.PI / 2 - theta0, Math.PI / 2 + theta0);
    ctx.stroke();

    // Extreme markers (-a and +a)
    [-theta0, theta0].forEach((extAngle, idx) => {
      const gx = pivotX + rodPx * Math.sin(extAngle);
      const gy = pivotY + rodPx * Math.cos(extAngle);
      ctx.fillStyle = "rgba(13, 126, 116, 0.16)";
      ctx.beginPath();
      ctx.arc(gx, gy, bobRadius * 0.54, 0, Math.PI * 2);
      ctx.fill();

      drawPillLabel(
        ctx,
        idx === 0 ? "−a" : "+a",
        gx + (idx === 0 ? -bobRadius - 12 : bobRadius + 12),
        gy,
        "#45606b",
        { font: "bold 11px Inter, sans-serif", boundsW: w, boundsH: h },
      );
    });

    // Angle sector at pivot
    if (Math.abs(m.theta) > 0.008) {
      const startA = Math.PI / 2;
      const endA = Math.PI / 2 - m.theta;
      ctx.fillStyle = "rgba(13, 126, 116, 0.12)";
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.arc(pivotX, pivotY, rodPx * 0.28, Math.min(startA, endA), Math.max(startA, endA));
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = "#0d7e74";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(pivotX, pivotY, rodPx * 0.28, Math.min(startA, endA), Math.max(startA, endA));
      ctx.stroke();

      const midA = (startA + endA) / 2;
      const labelDist = rodPx * 0.39;
      const sideBias = Math.abs(m.thetaDeg) < 7 ? Math.sign(m.theta || 1) * 28 : 0;
      drawPillLabel(
        ctx,
        `θ = ${m.thetaDeg.toFixed(1)}°`,
        pivotX + labelDist * Math.cos(midA) + sideBias,
        pivotY + labelDist * Math.sin(midA),
        "#095e56",
        { boundsW: w, boundsH: h },
      );
    }

    // Current bob position
    const bobX = pivotX + rodPx * Math.sin(m.theta);
    const bobY = pivotY + rodPx * Math.cos(m.theta);
    pointerState2D.layout = { pivotX, pivotY, bobX, bobY, bobRadius };

    // Rod / string
    ctx.strokeStyle = "#2b4752";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    // Pivot pin
    ctx.fillStyle = "#2b4752";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 5, 0, Math.PI * 2);
    ctx.fill();

    // Bob sphere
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
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("m", bobX, bobY);

    // Velocity & restoring acceleration vectors (separated radially when collinear)
    if (state.showVectors) {
      const tx = Math.cos(m.theta);
      const ty = -Math.sin(m.theta);
      const rx = Math.sin(m.theta);
      const ry = Math.cos(m.theta);

      if (Math.abs(m.v) > 0.02) {
        const vLen = Math.min(Math.abs(m.v) * 65, 94) * Math.sign(m.v);
        const vx1 = bobX - rx * 4;
        const vy1 = bobY - ry * 4;
        drawArrow2D(
          ctx,
          vx1,
          vy1,
          vx1 + tx * vLen,
          vy1 + ty * vLen,
          "#c76d00",
          "v",
          { x: -rx * 12, y: -ry * 12 },
          false,
          { w, h },
        );
      }
      if (Math.abs(m.a) > 0.05) {
        const aLen = Math.min(Math.abs(m.a) * 32, 90) * Math.sign(m.a);
        const ax1 = bobX + rx * 5;
        const ay1 = bobY + ry * 5;
        drawArrow2D(
          ctx,
          ax1,
          ay1,
          ax1 + tx * aLen,
          ay1 + ty * aLen,
          "#c93b2b",
          "a",
          { x: rx * 14, y: ry * 14 },
          false,
          { w, h },
        );
      }
    }
  }

  function drawDiagrams() {
    if (state.viewMode !== "diagrams") return;
    const surface = prepareHiDPICanvas(elements.diagramCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    if (state.diagramType === "basic") {
      drawBasicPendulumDiagram(ctx, w, h);
    } else {
      drawThreePositionDiagram(ctx, w, h);
    }
  }

  function drawBasicPendulumDiagram(ctx, w, h) {
    const pivotX = w * 0.42;
    const pivotY = Math.max(36, h * 0.11);
    const rodPx = Math.min(h * 0.46, w * 0.4);
    const theta = degreesToRadians(28);
    const bobRadius = Math.max(14, Math.min(18, rodPx * 0.12));

    drawSupport2D(ctx, pivotX, pivotY, Math.min(w * 0.36, 170));

    // Vertical reference (equilibrium)
    ctx.save();
    ctx.setLineDash([6, 5]);
    ctx.strokeStyle = "#45606b";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, pivotY + rodPx + 20);
    ctx.stroke();
    ctx.restore();

    drawPillLabel(ctx, "Equilibrium (O)", pivotX - 60, pivotY + rodPx * 0.62, "#45606b", {
      boundsW: w,
      boundsH: h,
    });

    // Arc path
    ctx.strokeStyle = "rgba(13, 126, 116, 0.35)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, rodPx, Math.PI / 2 - 0.56, Math.PI / 2 + 0.56);
    ctx.stroke();

    const bobX = pivotX + rodPx * Math.sin(theta);
    const bobY = pivotY + rodPx * Math.cos(theta);

    // Angle arc theta
    ctx.strokeStyle = "#0d7e74";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, rodPx * 0.3, Math.PI / 2 - theta, Math.PI / 2);
    ctx.stroke();
    drawPillLabel(
      ctx,
      "θ",
      pivotX + rodPx * 0.41 * Math.sin(theta * 0.5),
      pivotY + rodPx * 0.41 * Math.cos(theta * 0.5),
      "#095e56",
      { boundsW: w, boundsH: h },
    );

    // String L
    ctx.strokeStyle = "#2b4752";
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(bobX, bobY);
    ctx.stroke();

    drawPillLabel(
      ctx,
      "L (length)",
      pivotX + rodPx * 0.44 * Math.sin(theta) + 46,
      pivotY + rodPx * 0.44 * Math.cos(theta) - 8,
      "#0f242c",
      { boundsW: w, boundsH: h },
    );

    // Pivot dot & label
    ctx.fillStyle = "#2b4752";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    drawPillLabel(ctx, "Pivot", pivotX + 36, pivotY - 18, "#0f242c", {
      boundsW: w,
      boundsH: h,
    });

    // Forces in inertial frame:
    // 1. Tension T along string toward pivot
    const ux = -Math.sin(theta);
    const uy = -Math.cos(theta);
    const tLen = rodPx * 0.48;
    const tTipX = bobX + ux * tLen;
    const tTipY = bobY + uy * tLen;
    drawArrow2D(ctx, bobX, bobY, tTipX, tTipY, "#2563eb", null);
    drawPillLabel(ctx, "T (Tension)", tTipX - 48, tTipY + 8, "#2563eb", {
      boundsW: w,
      boundsH: h,
    });

    // 2. Weight mg straight down
    const wLen = Math.max(58, Math.min(78, h - bobY - 22));
    drawArrow2D(ctx, bobX, bobY, bobX, bobY + wLen, "#45606b", null);
    drawPillLabel(ctx, "mg (Weight)", bobX - 50, bobY + wLen - 12, "#45606b", {
      boundsW: w,
      boundsH: h,
    });

    // 3. Radial component mg cos(theta) (dashed)
    const radLen = wLen * Math.cos(theta);
    const cosTipX = bobX + Math.sin(theta) * radLen;
    const cosTipY = bobY + Math.cos(theta) * radLen;
    drawArrow2D(ctx, bobX, bobY, cosTipX, cosTipY, "#66808a", null, { x: 0, y: 0 }, true);
    drawPillLabel(ctx, "mg cosθ", cosTipX + 40, cosTipY - 6, "#66808a", {
      boundsW: w,
      boundsH: h,
    });

    // 4. Tangential restoring force mg sin(theta)
    const tanLen = Math.max(36, wLen * Math.sin(theta));
    const tx = -Math.cos(theta);
    const ty = Math.sin(theta);
    const sinTipX = bobX + tx * tanLen;
    const sinTipY = bobY + ty * tanLen;
    drawArrow2D(ctx, bobX, bobY, sinTipX, sinTipY, "#c93b2b", null);
    drawPillLabel(ctx, "mg sinθ (restoring)", sinTipX - 66, sinTipY - 16, "#c93b2b", {
      boundsW: w,
      boundsH: h,
    });

    // Bob m
    ctx.fillStyle = "#0d7e74";
    ctx.beginPath();
    ctx.arc(bobX, bobY, bobRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#06403a";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("m", bobX, bobY);

    elements.diagramExplanation.textContent =
      "Basic Pendulum (Free-Body Diagram): Weight (mg) acts vertically downward and tension (T) pulls along the string toward the pivot. Resolving mg gives radial mg cos θ (balanced by tension) and tangential mg sin θ directed toward equilibrium O.";
    elements.diagramInertiaNote.textContent =
      "Inertial-frame note: Only gravity (mg) and tension (T) act on the bob. No separate 'inertial force' pushes the bob.";
  }

  function drawThreePositionDiagram(ctx, w, h) {
    const pivotX = w / 2;
    const pivotY = Math.max(34, h * 0.1);
    const rodPx = Math.min(h * 0.45, w * 0.36);
    const thetaMax = degreesToRadians(38);
    const bobRadius = Math.max(13, Math.min(16, rodPx * 0.11));

    drawSupport2D(ctx, pivotX, pivotY, Math.min(w * 0.45, 220));

    // Arc path
    ctx.strokeStyle = "rgba(13, 126, 116, 0.35)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, rodPx, Math.PI / 2 - thetaMax - 0.08, Math.PI / 2 + thetaMax + 0.08);
    ctx.stroke();

    // Dashed equilibrium vertical
    ctx.save();
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = "#45606b";
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(pivotX, pivotY + rodPx);
    ctx.stroke();
    ctx.restore();

    const positions = [
      { label: "Left Extreme", sub: "x = −a · v = 0", angle: -thetaMax, forceSign: +1 },
      { label: "Equilibrium (O)", sub: "x = 0 · F_rest = 0", angle: 0, forceSign: 0 },
      { label: "Right Extreme", sub: "x = +a · v = 0", angle: thetaMax, forceSign: -1 },
    ];

    positions.forEach((pos) => {
      const bx = pivotX + rodPx * Math.sin(pos.angle);
      const by = pivotY + rodPx * Math.cos(pos.angle);

      // String
      ctx.strokeStyle = pos.angle === 0 ? "#2b4752" : "#66808a";
      ctx.lineWidth = pos.angle === 0 ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(pivotX, pivotY);
      ctx.lineTo(bx, by);
      ctx.stroke();

      if (pos.forceSign !== 0) {
        // Tangential restoring force pointing toward O
        const tx = Math.cos(pos.angle) * pos.forceSign;
        const ty = -Math.sin(pos.angle) * pos.forceSign;
        const arrowLen = Math.min(46, rodPx * 0.34);
        const tipX = bx + tx * arrowLen;
        const tipY = by + ty * arrowLen;
        drawArrow2D(ctx, bx, by, tipX, tipY, "#c93b2b", null);
        // Place mg sin theta cleanly ABOVE the arrow inside the open space
        drawPillLabel(
          ctx,
          "mg sinθ",
          (bx + tipX) / 2 + pos.forceSign * 4,
          (by + tipY) / 2 - 18,
          "#c93b2b",
          { font: "bold 11px Inter, sans-serif", boundsW: w, boundsH: h },
        );
      } else {
        // Equilibrium O: T up, mg down, v_max horizontal right
        const tLen = Math.min(48, rodPx * 0.36);
        const mgLen = Math.min(42, Math.max(30, h - by - 68));
        const vLen = Math.min(42, rodPx * 0.32);

        drawArrow2D(ctx, bx, by, bx, by - tLen, "#2563eb", null);
        drawPillLabel(ctx, "T", bx - 18, by - tLen * 0.65, "#2563eb", {
          boundsW: w,
          boundsH: h,
        });

        drawArrow2D(ctx, bx, by, bx, by + mgLen, "#45606b", null);
        drawPillLabel(ctx, "mg", bx - 22, by + mgLen * 0.62, "#45606b", {
          boundsW: w,
          boundsH: h,
        });

        drawArrow2D(ctx, bx, by, bx + vLen, by, "#c76d00", null);
        drawPillLabel(ctx, "v_max", bx + vLen * 0.68, by + 18, "#c76d00", {
          boundsW: w,
          boundsH: h,
        });
      }

      // Bob
      ctx.fillStyle = pos.angle === 0 ? "#0d7e74" : "#3a8f87";
      ctx.beginPath();
      ctx.arc(bx, by, bobRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#06403a";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Position title & state placed well clear of arrows
      const textShiftX = pos.angle < 0 ? -16 : pos.angle > 0 ? 18 : 0;
      const baseTextY = pos.angle === 0 ? Math.min(h - 32, by + 66) : by + bobRadius + 20;
      ctx.fillStyle = "#0f242c";
      ctx.font = "bold 11.5px Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pos.label, bx + textShiftX, baseTextY);

      ctx.fillStyle = "#45606b";
      ctx.font = "600 10.5px Inter, sans-serif";
      ctx.fillText(pos.sub, bx + textShiftX, baseTextY + 15);
    });

    // Pivot pin
    ctx.fillStyle = "#2b4752";
    ctx.beginPath();
    ctx.arc(pivotX, pivotY, 4.5, 0, Math.PI * 2);
    ctx.fill();

    elements.diagramExplanation.textContent =
      "Three-Position Comparison: At both extremes (±a), velocity is instantaneously zero while the tangential restoring force mg sin θ pulls toward O. At equilibrium O, tangential restoring force is zero and speed is maximum.";
    elements.diagramInertiaNote.textContent =
      "Why it does not stop at O: Because of inertia, the moving bob keeps going through equilibrium even though the restoring force becomes zero there (inertia is a property of mass, not an extra force).";
  }

  function updateMeasurementsUI(m) {
    elements.metricTime.textContent = `t = ${state.elapsedSeconds.toFixed(2)} s`;

    elements.metricThetaRad.textContent = `${formatSigned(m.theta, 3)} rad`;
    elements.metricThetaDeg.textContent = `${formatSigned(m.thetaDeg, 1)}°`;
    elements.metricOmegaVel.textContent = `${formatSigned(m.omegaVel, 2)} rad/s`;

    const absTheta = Math.abs(m.theta);
    const theta0 = state.initialAngleRadians;
    if (absTheta < theta0 * 0.08) {
      elements.metricVelState.textContent = "Maximum at O";
    } else if (absTheta > theta0 * 0.96) {
      elements.metricVelState.textContent = "Zero at extreme";
    } else {
      elements.metricVelState.textContent = m.omegaVel * m.theta < 0 ? "Moving toward O" : "Moving to extreme";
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

  function drawSinglePlot(ctx, box, series, tStart, currentT, currentValue) {
    const { x, y, w, h, key, label, maxVal, color } = { ...box, ...series };
    const midY = y + h / 2;

    // Horizontal grid lines
    ctx.strokeStyle = "rgba(15, 68, 84, 0.09)";
    ctx.lineWidth = 1;
    [y, y + h * 0.25, y + h * 0.75, y + h].forEach((gy) => {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x + w, gy);
      ctx.stroke();
    });

    // Axes: left vertical & zero horizontal
    ctx.strokeStyle = "rgba(15, 36, 44, 0.35)";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y + h);
    ctx.moveTo(x, midY);
    ctx.lineTo(x + w, midY);
    ctx.stroke();

    // Ticks
    ctx.fillStyle = "#45606b";
    ctx.font = "10.5px Inter, sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(`+${maxVal.toFixed(2)}`, x - 6, y + 4);
    ctx.fillText("0", x - 6, midY);
    ctx.fillText(`-${maxVal.toFixed(2)}`, x - 6, y + h - 4);

    // Label
    ctx.fillStyle = color;
    ctx.font = "bold 11px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(label, x + 6, y + 8);

    const visible = state.history.filter((pt) => pt.t >= tStart);
    const toX = (t) => x + ((t - tStart) / TIME_WINDOW_SECONDS) * w;
    const toY = (val) => midY - (val / Math.max(1e-6, maxVal)) * (h * 0.43);

    if (visible.length >= 1) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      visible.forEach((pt, idx) => {
        const px = toX(pt.t);
        const py = toY(pt[key]);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.lineTo(toX(currentT), toY(currentValue));
      ctx.stroke();
    }

    const markerX = toX(currentT);
    const markerY = toY(currentValue);
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(markerX, markerY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  function drawGraph() {
    const surface = prepareHiDPICanvas(elements.graphCanvas);
    if (!surface) return;
    const { ctx, w, h } = surface;
    ctx.clearRect(0, 0, w, h);

    const ampS = pendulum.lengthMeters * state.initialAngleRadians;
    const ampV = ampS * angularFrequency;
    const ampA = ampS * angularFrequency * angularFrequency;
    const currentM = evaluateSHM(state.elapsedSeconds);

    const seriesMap = {
      displacement: { key: "s", label: "x (m) — Displacement", maxVal: ampS, color: "#0d7e74", cur: currentM.s },
      velocity: { key: "v", label: "v (m/s) — Velocity", maxVal: ampV, color: "#c76d00", cur: currentM.v },
      acceleration: { key: "a", label: "a (m/s²) — Acceleration", maxVal: ampA, color: "#c93b2b", cur: currentM.a },
    };

    const padLeft = 50;
    const padRight = 14;
    const padTop = 12;
    const padBottom = 26;
    const plotW = w - padLeft - padRight;

    const tEnd = Math.max(TIME_WINDOW_SECONDS, state.elapsedSeconds);
    const tStart = Math.max(0, tEnd - TIME_WINDOW_SECONDS);
    const markerX = padLeft + ((state.elapsedSeconds - tStart) / TIME_WINDOW_SECONDS) * plotW;

    if (state.graphType === "all") {
      const gap = 12;
      const totalPlotH = h - padTop - padBottom - gap * 2;
      const subH = totalPlotH / 3;
      const keys = ["displacement", "velocity", "acceleration"];

      keys.forEach((k, idx) => {
        const subY = padTop + idx * (subH + gap);
        const s = seriesMap[k];
        drawSinglePlot(ctx, { x: padLeft, y: subY, w: plotW, h: subH }, s, tStart, state.elapsedSeconds, s.cur);
      });

      // Synchronised moving vertical time marker across all 3 graphs
      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(15, 36, 44, 0.5)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(markerX, padTop);
      ctx.lineTo(markerX, h - padBottom);
      ctx.stroke();
      ctx.restore();
    } else {
      const subH = h - padTop - padBottom;
      const s = seriesMap[state.graphType];
      drawSinglePlot(
        ctx,
        { x: padLeft, y: padTop, w: plotW, h: subH },
        s,
        tStart,
        state.elapsedSeconds,
        s.cur,
      );

      ctx.save();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = "rgba(15, 36, 44, 0.45)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(markerX, padTop);
      ctx.lineTo(markerX, h - padBottom);
      ctx.stroke();
      ctx.restore();
    }

    // Shared X-axis time ticks
    ctx.fillStyle = "#45606b";
    ctx.font = "11px Inter, sans-serif";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    ctx.fillText(`${tStart.toFixed(1)} s`, padLeft, h - padBottom + 6);
    ctx.textAlign = "center";
    ctx.fillText(`time t (s) · marker at ${state.elapsedSeconds.toFixed(2)} s`, padLeft + plotW / 2, h - padBottom + 6);
    ctx.textAlign = "right";
    ctx.fillText(`${tEnd.toFixed(1)} s`, padLeft + plotW, h - padBottom + 6);
  }

  function resizeAllCanvases() {
    if (sceneRefs.ready && state.viewMode === "3d") {
      const { clientWidth: width, clientHeight: height } = elements.viewport3d;
      if (width > 0 && height > 0) {
        sceneRefs.camera.aspect = width / height;
        sceneRefs.camera.updateProjectionMatrix();
        sceneRefs.renderer.setSize(width, height, false);
      }
    }
    const m = evaluateSHM(state.elapsedSeconds);
    draw2DPendulum(m);
    drawDiagrams();
    drawGraph();
  }

  function render3DScene() {
    if (sceneRefs.ready && state.viewMode === "3d") {
      sceneRefs.renderer.render(sceneRefs.scene, sceneRefs.camera);
    }
  }

  function syncAllViews() {
    const m = evaluateSHM(state.elapsedSeconds);
    if (state.viewMode === "2d") {
      draw2DPendulum(m);
    } else if (state.viewMode === "3d") {
      update3DPendulum(m);
      render3DScene();
    } else {
      drawDiagrams();
    }
    updateMeasurementsUI(m);
    drawGraph();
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
      syncAllViews();
    } else if (state.viewMode === "3d") {
      render3DScene();
    }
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
      elements.simulationStatus.textContent = "Paused — inspect the state, switch views, or step forward.";
    }
  }

  function startSimulation() {
    state.elapsedSeconds = 0;
    state.history = [];
    state.lastSampleTime = -1;
    recordHistorySample(true);
    state.lastFrameTime = performance.now();
    state.mode = "running";
    syncAllViews();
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
    syncAllViews();
    updateControlState();
  }

  function resetSimulation() {
    state.mode = "idle";
    state.elapsedSeconds = 0;
    state.lastFrameTime = null;
    state.history = [];
    state.lastSampleTime = -1;
    recordHistorySample(true);
    syncAllViews();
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
    syncAllViews();
  }

  function setViewMode(mode) {
    state.viewMode = mode;

    elements.viewButtons.forEach((btn) => {
      const active = btn.dataset.view === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    elements.viewport2d.hidden = mode !== "2d";
    elements.viewport3d.hidden = mode !== "3d";
    elements.viewportDiagrams.hidden = mode !== "diagrams";

    const isDiagrams = mode === "diagrams";
    elements.stageOverlayTools.hidden = isDiagrams;
    elements.diagramSubTools.hidden = !isDiagrams;
    elements.sceneLegend.hidden = isDiagrams;

    elements.camPerspectiveBtn.hidden = mode !== "3d";
    elements.camFrontBtn.hidden = mode !== "3d";

    if (mode === "3d" && !sceneRefs.ready) {
      build3DScene();
    }

    requestAnimationFrame(() => {
      resizeAllCanvases();
      syncAllViews();
    });
  }

  function setDiagramType(type) {
    state.diagramType = type;
    elements.diagramButtons.forEach((btn) => {
      const active = btn.dataset.diagram === type;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    drawDiagrams();
  }

  function setLearningMode(mode) {
    state.learningMode = mode;
    elements.learningModeButtons.forEach((btn) => {
      const active = btn.dataset.learningMode === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-selected", String(active));
    });

    elements.guidedPanel.hidden = mode !== "guided";
    elements.freeExplorePanel.hidden = mode !== "free";
    elements.notesGuidePanel.hidden = mode !== "notes";
  }

  // Guided Learning Conceptual Questions (Predict -> Check -> Observe -> Explain)
  const guidedQuestions = [
    {
      question: "At the equilibrium position (x = 0), what are the pendulum bob's speed and tangential restoring force?",
      options: [
        "Speed is zero, and restoring force is maximum.",
        "Speed is maximum, and tangential restoring force is zero.",
        "Both speed and restoring force are maximum.",
        "Both speed and restoring force are zero.",
      ],
      correctIndex: 1,
      observe: "Observe: Press Start and watch the bob pass through O while checking Speed (v) and Acceleration (a) in Live Measurements.",
      explanation: "At O, θ = 0 so the tangential restoring force mg sin θ = 0 and acceleration is zero. All mechanical energy is kinetic here, giving maximum speed.",
    },
    {
      question: "At maximum displacement (x = +a), what are the bob's velocity and restoring acceleration?",
      options: [
        "Velocity is zero, and acceleration is maximum pointing back toward O.",
        "Velocity is maximum, and acceleration is zero.",
        "Velocity is zero, and acceleration is also zero.",
        "Velocity points outward, and acceleration points outward.",
      ],
      correctIndex: 0,
      observe: "Observe: Click Reset (t = 0.00 s) or Step right before a turning point, and look at the red acceleration arrow (a) and orange velocity arrow (v).",
      explanation: "At the extreme position the bob momentarily stops to reverse direction (v = 0), while displacement is largest so a = −ω²a has maximum magnitude toward O.",
    },
    {
      question: "When the bob reaches equilibrium O, the tangential restoring force becomes zero. Why does the bob keep moving past O instead of stopping?",
      options: [
        "A forward 'force of inertia' pushes it across O.",
        "Because of inertia (property of mass), a body in motion continues moving unless a force stops it.",
        "Gravity pulls it sideways past O.",
        "Tension increases to push it forward.",
      ],
      correctIndex: 1,
      observe: "Observe: Open Diagrams → Three-Position Pendulum to compare the forces at O and the extremes.",
      explanation: "In an inertial frame, inertia is not an extra force. Since tangential force is zero at O, nothing stops the bob immediately—its existing velocity carries it past O, where the restoring force then opposes and slows it.",
    },
    {
      question: "In this small-angle model, if you increase Initial Angular Displacement (θ₀) from 6° to 14°, what happens to the time period T?",
      options: [
        "The time period T more than doubles.",
        "The time period T decreases because the bob moves faster.",
        "The time period T stays the same (2.84 s).",
        "The time period T becomes zero.",
      ],
      correctIndex: 2,
      observe: "Observe: Drag the Initial Angular Displacement slider from 6° to 14° and watch Time Period (T) and Speed (v).",
      explanation: "For small angles (sin θ ≈ θ), T = 2π√(L/g) depends only on length L and gravity g—not on amplitude. A larger swing travels farther, but its higher speed keeps T constant.",
    },
    {
      question: "Look at the synchronised x(t) and v(t) graphs. What is the phase relationship between displacement and velocity?",
      options: [
        "They are in phase (0° difference): both peak at the exact same time.",
        "They are 180° out of phase: when x is +a, v is −v_max.",
        "They differ by 90° (π/2 rad): when |x| is maximum, v is zero.",
        "They are completely unrelated.",
      ],
      correctIndex: 2,
      observe: "Observe: Run the pendulum and trace the vertical moving time marker across the top two graphs in 'All 3 Synced'.",
      explanation: "Since x(t) = a cos(ωt) and v(t) = −aω sin(ωt), they differ by 90° (a quarter cycle). By contrast, x(t) and a(t) = −ω²x(t) are 180° out of phase.",
    },
  ];

  const freeExploreChallenges = [
    {
      title: "Test 1: Does amplitude change the period T?",
      body: "Set θ₀ = 4° and press Start, then Reset and try θ₀ = 15°. Compare Time Period (T) and peak Speed (v) in Live Measurements.",
    },
    {
      title: "Test 2: Spot the 90° and 180° phase shifts",
      body: "Run with 'All 3 Synced' selected. Pause right when the vertical time marker crosses x(t) = 0: verify that |v(t)| is at a peak and a(t) = 0.",
    },
    {
      title: "Test 3: Compare forces at the 3 key positions",
      body: "Switch to Diagrams → Three-Position Pendulum to connect what you see in the animation with the free-body arrows mg, T, and mg sin θ.",
    },
  ];

  function renderGuidedQuestion() {
    const q = guidedQuestions[state.questionIndex];
    elements.questionCounter.textContent = `Question ${state.questionIndex + 1} of ${guidedQuestions.length}`;
    elements.questionText.textContent = q.question;
    elements.prevQuestionBtn.disabled = state.questionIndex === 0;
    elements.nextQuestionBtn.disabled = state.questionIndex === guidedQuestions.length - 1;

    elements.questionOptions.innerHTML = "";
    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.textContent = optText;
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", String(state.selectedOption === idx));

      if (state.selectedOption === idx) {
        btn.classList.add("is-selected");
      }
      if (state.questionChecked) {
        btn.disabled = true;
        if (idx === q.correctIndex) {
          btn.classList.add("is-correct");
        } else if (idx === state.selectedOption) {
          btn.classList.add("is-wrong");
        }
      }

      btn.addEventListener("click", () => {
        if (state.questionChecked) return;
        state.selectedOption = idx;
        elements.checkAnswerBtn.disabled = false;
        renderGuidedQuestion();
      });

      elements.questionOptions.appendChild(btn);
    });

    elements.checkAnswerBtn.disabled = state.selectedOption === null || state.questionChecked;

    if (state.questionChecked) {
      const isRight = state.selectedOption === q.correctIndex;
      elements.questionFeedback.hidden = false;
      elements.feedbackStatus.textContent = isRight
        ? "Correct prediction!"
        : "Not quite — compare your prediction with the simulator:";
      elements.feedbackStatus.className = `feedback-status ${isRight ? "is-right" : "is-wrong"}`;
      elements.feedbackObserve.textContent = q.observe;
      elements.feedbackExplain.textContent = q.explanation;
    } else {
      elements.questionFeedback.hidden = true;
    }
  }

  function renderFreeExploreChallenges() {
    elements.quickChallenges.innerHTML = "";
    freeExploreChallenges.forEach((c, idx) => {
      const details = document.createElement("details");
      details.className = "challenge-item";
      if (idx === 0) details.open = true;
      const summary = document.createElement("summary");
      summary.textContent = c.title;
      const p = document.createElement("p");
      p.textContent = c.body;
      details.appendChild(summary);
      details.appendChild(p);
      elements.quickChallenges.appendChild(details);
    });
  }

  // Concept Guide strictly aligned to the 8-page PDF notes (Definitions FIRST)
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
          text: "Press Start in 2D Simulation and watch the bob swing symmetrically across the dashed equilibrium line O.",
        },
      ],
    },
    {
      pill: "2. Restoring Force",
      title: "2. Restoring Force & F_R = −kx (Page 1)",
      definitions: [
        "Displacement (x): Distance and direction of the oscillating body measured away from the equilibrium position O.",
        "Restoring Force (F_R): The force that acts to bring the displaced body back toward its equilibrium position.",
        "Force Constant (k): Constant of proportionality relating restoring force to displacement (units: N/m).",
      ],
      blocks: [
        {
          label: "Concept from Notes (Fig. a)",
          text: "Consider a bob of mass m attached to a massless thread hanging from a rigid support. Displacement x is measured away from the mean position, while the restoring force F_R tries to bring the bob back toward O. Thus F_R ∝ −x.",
        },
      ],
      equation: "F_R ∝ −x   ⇒   F_R = −k x   ... Eq (1)",
      note: "Pendulum vs. General SHM: F_R = −kx is exact for an ideal spring. For a simple pendulum at small angle θ, the tangential restoring force is −mg sin(θ) ≈ −(mg/L)x, giving an effective force constant k_eff = mg/L.",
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
          text: "Check Live Measurements: whenever x is positive (+), acceleration a is negative (−), satisfying a = −ω²x.",
        },
      ],
    },
    {
      pill: "4. Integration",
      title: "4. Integrating the Differential Equation (Pages 2–3)",
      definitions: [
        "Differential Equation: An equation relating a function (x) to its derivatives (dx/dt, d²x/dt²).",
        "Integration Constant (C): A constant introduced when integrating an indefinite differential equation, found from boundary conditions.",
      ],
      blocks: [
        {
          label: "Steps from Notes",
          text: "Multiply Eq (3) by 2(dx/dt) on both sides and integrate with respect to dt: ∫ 2(dx/dt)(d²x/dt²) dt + ∫ 2(dx/dt)ω² x dt = C (Eq 4). Integrating I₁ gives (dx/dt)² (Eq 5), and integrating I₂ gives ω² x² (Eq 6).",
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
        "Boundary Condition: A known physical state (here dx/dt = 0 at x = a) used to evaluate the constant C.",
      ],
      blocks: [
        {
          label: "Derivation from Notes",
          text: "At maximum displacement x = a, the bob comes to rest, so dx/dt = 0 (Eq 8). Putting this into Eq (7) gives 0 + ω²a² = C ⇒ C = ω²a². Substituting C back yields:",
        },
      ],
      equation: "(dx/dt)² = ω²(a² − x²)   ⇒   dx/dt = ±ω √(a² − x²)   ... Eq (9)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "At x = ±a, velocity v is 0.00 m/s; at equilibrium x = 0, speed reaches its maximum ±ωa.",
        },
      ],
    },
    {
      pill: "6. General Solution",
      title: "6. Sinusoidal Displacement Solution (Page 5)",
      definitions: [
        "Displacement x(t): Position of the bob at time t relative to equilibrium.",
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
          text: "Our simulator releases the pendulum from rest at x = +a at t = 0, so φ = 0 and x(t) = a cos(ωt).",
        },
      ],
    },
    {
      pill: "7. Velocity Eq.",
      title: "7. Velocity of SHM (Page 6)",
      definitions: [
        "Instantaneous Velocity (v⃗ = dx/dt): Rate of change of displacement at instant t (units: m/s).",
        "Maximum Speed (v_max = aω): Peak speed achieved as the bob passes through equilibrium O.",
      ],
      blocks: [
        {
          label: "Derivation from Notes",
          text: "Starting from x = a cos(ωt + φ), differentiate with respect to time t using the chain rule:",
        },
      ],
      equation: "v = dx/dt = d/dt [a cos(ωt + φ)] = −aω sin(ωt + φ)   ... Eq (13)",
      blocksAfter: [
        {
          label: "Connection to Simulator",
          text: "In 'All 3 Synced', notice v(t) starts at 0 when x(t) is +a, and reaches its negative peak −aω as the bob passes O moving left.",
        },
      ],
    },
    {
      pill: "8. Total Energy",
      title: "8. Kinetic, Potential & Total Energy of SHM (Pages 6–8)",
      definitions: [
        "Kinetic Energy (E_K): Energy due to motion, E_K = ½ m v² (units: J).",
        "Potential Energy (E_P): Work done to displace the bob from zero-potential equilibrium O to position x against the restoring force (units: J).",
        "Total Mechanical Energy (E): Sum of kinetic and potential energies, E = E_K + E_P.",
      ],
      blocks: [
        {
          label: "Kinetic & Potential Energy from Notes",
          text: "Using v from Eq (13), E_K = ½ m a² ω² sin²(ωt + φ) (Eq 14). Integrating work W = ∫₀ˣ −(−kx) dx = ½ kx² and using k = mω² gives E_P = ½ m ω² a² cos²(ωt + φ) (Eq 15).",
        },
      ],
      equation: "E = E_K + E_P = ½ m a² ω² sin²(ωt + φ) + ½ m a² ω² cos²(ωt + φ) = ½ m a² ω²",
      note: "Scientific completion: Page 8 of the notes writes E = E_K + E_P as the sum of the sin² and cos² terms; factoring ½ma²ω² and using sin² + cos² = 1 shows total energy E = ½ma²ω² stays constant in ideal SHM.",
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

  function bindControls() {
    elements.angleSlider.addEventListener("input", () => {
      setInitialAngle(parseInt(elements.angleSlider.value, 10));
    });

    elements.viewButtons.forEach((btn) => {
      btn.addEventListener("click", () => setViewMode(btn.dataset.view));
    });

    elements.diagramButtons.forEach((btn) => {
      btn.addEventListener("click", () => setDiagramType(btn.dataset.diagram));
    });

    elements.learningModeButtons.forEach((btn) => {
      btn.addEventListener("click", () => setLearningMode(btn.dataset.learningMode));
    });

    elements.camPerspectiveBtn.addEventListener("click", () => {
      cameraState.theta = 0.56;
      cameraState.phi = 1.22;
      cameraState.radius = 8.8;
      applyCameraTransform();
      elements.camPerspectiveBtn.classList.add("is-active");
      elements.camFrontBtn.classList.remove("is-active");
      render3DScene();
    });

    elements.camFrontBtn.addEventListener("click", () => {
      cameraState.theta = 0;
      cameraState.phi = Math.PI / 2;
      cameraState.radius = 8.4;
      applyCameraTransform();
      elements.camFrontBtn.classList.add("is-active");
      elements.camPerspectiveBtn.classList.remove("is-active");
      render3DScene();
    });

    elements.toggleVectorsBtn.addEventListener("click", () => {
      state.showVectors = !state.showVectors;
      elements.toggleVectorsBtn.classList.toggle("is-active", state.showVectors);
      elements.toggleVectorsBtn.setAttribute("aria-pressed", String(state.showVectors));
      elements.sceneLegend.classList.toggle("vectors-hidden", !state.showVectors);
      syncAllViews();
    });

    const graphEqMap = {
      all: "x(t) = a cos(ωt)  ·  v(t) = −aω sin(ωt)  ·  a(t) = −ω²x(t)",
      displacement: "x(t) = a cos(ωt + φ)   [φ = 0 at release from x = +a]",
      velocity: "v(t) = dx/dt = −aω sin(ωt + φ)   [90° phase difference from x]",
      acceleration: "a(t) = −ω² x(t) = −aω² cos(ωt + φ)   [180° phase difference from x]",
    };

    elements.graphTabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        state.graphType = tab.dataset.graph;
        elements.graphTabs.forEach((t) => {
          const active = t === tab;
          t.classList.toggle("is-active", active);
          t.setAttribute("aria-selected", String(active));
        });
        elements.graphCanvasWrap.classList.toggle("is-single", state.graphType !== "all");
        elements.graphEquation.textContent = graphEqMap[state.graphType];
        requestAnimationFrame(drawGraph);
      });
    });

    elements.checkAnswerBtn.addEventListener("click", () => {
      if (state.selectedOption === null) return;
      state.questionChecked = true;
      renderGuidedQuestion();
    });

    elements.prevQuestionBtn.addEventListener("click", () => {
      if (state.questionIndex > 0) {
        state.questionIndex -= 1;
        state.selectedOption = null;
        state.questionChecked = false;
        renderGuidedQuestion();
      }
    });

    elements.nextQuestionBtn.addEventListener("click", () => {
      if (state.questionIndex < guidedQuestions.length - 1) {
        state.questionIndex += 1;
        state.selectedOption = null;
        state.questionChecked = false;
        renderGuidedQuestion();
      }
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
        render3DScene();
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
        render3DScene();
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
      if (Math.hypot(pos.x - bobX, pos.y - bobY) <= bobRadius + 12) {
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

      const nearBob = state.mode === "idle" && Math.hypot(pos.x - bobX, pos.y - bobY) <= bobRadius + 12;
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

    if (!sceneRefs.animationFrameId) {
      sceneRefs.animationFrameId = requestAnimationFrame(animate);
    }

    requestAnimationFrame(() => {
      setViewMode(state.viewMode);
      resizeAllCanvases();
      syncAllViews();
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
  renderGuidedQuestion();
  renderFreeExploreChallenges();
  renderGuidePills();
  renderGuideStep();
  recordHistorySample(true);
  updateMeasurementsUI(evaluateSHM(0));
  updateControlState();
})();
