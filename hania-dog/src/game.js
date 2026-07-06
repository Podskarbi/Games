(function () {
  const KEY = "haniaDogHouse.v1";
  const AI_KEY = "haniaDogAiEndpoint";
  const LANG_KEY = "kidsGamesLanguage";
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  const copy = {
    en: {
      ready: "ready to play",
      happy: "Happy",
      food: "Food",
      energy: "Energy",
      clean: "Clean",
      pet: "Pet",
      feed: "Feed",
      play: "Play",
      brush: "Brush",
      build: "Build",
      settings: "Parent AI setup",
      dogName: "Dog name",
      nameDialog: "Name your dog",
      endpoint: "AI story endpoint",
      help: "Optional. The game sends only pet-game state to your own Claude Haiku proxy. Leave empty for offline surprises.",
      reset: "Reset game",
      save: "Save",
      tinyIdea: "A tiny idea",
      story: "story",
      offline: "offline",
      ai: "Haiku",
      moods: {
        sleepy: "getting sleepy",
        hungry: "sniffing for dinner",
        muddy: "ready for a bath",
        playful: "bouncing with ideas",
        cozy: "feeling cozy"
      },
      lines: {
        hello: "Tap {name}, place a cozy bed, or throw the ball across the sunny room.",
        pet: "{name} leans into the cuddle and does a tiny happy dance.",
        feed: "{name} crunches happily, then checks the bowl for one last magical crumb.",
        play: "{name} chases the tennis ball, skids on the rug, and brings it back proudly.",
        brush: "{name}'s fur becomes fluffy and shiny enough for a pretend movie premiere.",
        walk: "{name} trots to the sunny window and watches the clouds like they are sheep.",
        bed: "{name} circles the new bed twice and decides it is perfect for pancake naps.",
        bowl: "{name} taps the new bowl with one paw like a very serious restaurant critic.",
        toybox: "{name} hides the squeaky carrot in the toy basket and looks extremely innocent.",
        house: "{name} peeks into the little house, then invites the tennis ball inside first.",
        tunnel: "{name} zips through the tunnel and pops out with a triumphant tail wag.",
        tap: "{name} pads over to the spot you picked and gives it a careful sniff."
      }
    },
    pl: {
      ready: "gotowa do zabawy",
      happy: "Radość",
      food: "Jedzenie",
      energy: "Energia",
      clean: "Czystość",
      pet: "Głaszcz",
      feed: "Karm",
      play: "Baw się",
      brush: "Czyść",
      build: "Buduj",
      settings: "Ustawienia AI",
      dogName: "Imię pieska",
      nameDialog: "Nazwij pieska",
      endpoint: "Adres AI",
      help: "Opcjonalnie. Gra wysyła tylko stan zabawy do Twojego proxy Claude Haiku. Puste pole oznacza niespodzianki offline.",
      reset: "Reset gry",
      save: "Zapisz",
      tinyIdea: "Mały pomysł",
      story: "opowieść",
      offline: "offline",
      ai: "Haiku",
      moods: {
        sleepy: "robi się śpiąca",
        hungry: "węszy za kolacją",
        muddy: "czeka na kąpiel",
        playful: "skacze od pomysłów",
        cozy: "czuje się przytulnie"
      },
      lines: {
        hello: "Dotknij {name}, postaw miękkie legowisko albo rzuć piłkę po słonecznym pokoju.",
        pet: "{name} wtula się w głaskanie i robi mały taniec szczęścia.",
        feed: "{name} chrupie radośnie, a potem szuka w misce ostatniego magicznego okruszka.",
        play: "{name} goni piłkę, ślizga się na dywanie i wraca bardzo dumna.",
        brush: "Sierść {name} robi się puszysta i błyszcząca jak w filmie.",
        walk: "{name} truchta do słonecznego okna i ogląda chmury.",
        bed: "{name} obchodzi nowe legowisko dwa razy i uznaje je za idealne.",
        bowl: "{name} stuka łapką w nową miskę jak poważna recenzentka restauracji.",
        toybox: "{name} chowa piszczącą marchewkę w koszu i wygląda bardzo niewinnie.",
        house: "{name} zagląda do domku, a potem zaprasza tam najpierw piłkę.",
        tunnel: "{name} przelatuje przez tunel i wyskakuje z triumfalnym machaniem ogona.",
        tap: "{name} podchodzi do wybranego miejsca i bardzo dokładnie je wącha."
      }
    }
  };

  const itemNames = ["bed", "bowl", "toybox", "house", "tunnel"];
  const anchors = {
    bed: [-4.2, 0, -2.6],
    bowl: [3.8, 0, 1.3],
    toybox: [4.3, 0, -2.5],
    house: [-4.6, 0, 2.2],
    tunnel: [0.1, 0, -3.1]
  };

  const state = loadState();
  let lang = localStorage.getItem(LANG_KEY) === "pl" ? "pl" : "en";
  let endpoint = localStorage.getItem(AI_KEY) || "";
  let scene, camera, renderer, clock, raycaster, pointer;
  let room, dog, ball, bowlFood, targetSpot, foodBites, brush, sparkleGroup;
  let itemObjects = {};
  let dogRoot, body, head, tail, leftEar, rightEar, frontLegs, backLegs;
  let walkTarget = null;
  let action = "idle";
  let actionUntil = 0;
  let ballFlight = null;
  let carriedBall = false;
  let activeSequence = null;
  let eatSession = null;
  let brushSession = null;
  let playSession = null;
  let nextExploreAt = 0;
  let built = {};
  let lastSave = 0;
  let dragging = false;
  let lastPointer = { x: 0, y: 0 };
  let cameraYaw = 0.18;
  let cameraPitch = 0.86;
  let cameraRadius = 9.8;
  const textureCache = {};

  const $ = (id) => document.getElementById(id);

  function loadState() {
    const defaults = {
      petName: "Luna",
      stats: { happy: 95, food: 82, energy: 78, clean: 90 },
      items: [],
      lastTick: Date.now()
    };
    try {
      return Object.assign(defaults, JSON.parse(localStorage.getItem(KEY) || "{}"));
    } catch {
      return defaults;
    }
  }

  function saveState(force) {
    const now = Date.now();
    if (!force && now - lastSave < 800) return;
    lastSave = now;
    state.lastTick = now;
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  function init() {
    built = Object.fromEntries(state.items.map((name) => [name, true]));
    applyTimeDrift();
    setupScene();
    setupUi();
    rebuildItems();
    updateStats();
    setMoment("hello");
    animate();
  }

  function applyTimeDrift() {
    const minutes = clamp((Date.now() - (state.lastTick || Date.now())) / 60000, 0, 180);
    state.stats.food = clamp(state.stats.food - minutes * 0.18, 18, 100);
    state.stats.energy = clamp(state.stats.energy - minutes * 0.12, 20, 100);
    state.stats.clean = clamp(state.stats.clean - minutes * 0.09, 25, 100);
    state.stats.happy = clamp(state.stats.happy - minutes * 0.08, 25, 100);
  }

  function setupScene() {
    const canvas = $("scene");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xb8eaff);
    scene.fog = new THREE.Fog(0xb8eaff, 22, 46);

    camera = new THREE.PerspectiveCamera(44, 1, 0.1, 80);
    clock = new THREE.Clock();
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();

    const hemi = new THREE.HemisphereLight(0xffffff, 0x8ac286, 0.55);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight(0xfff1cd, 1.18);
    sun.position.set(-5, 9, 5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 35;
    sun.shadow.camera.left = -12;
    sun.shadow.camera.right = 12;
    sun.shadow.camera.top = 12;
    sun.shadow.camera.bottom = -12;
    scene.add(sun);

    const fill = new THREE.DirectionalLight(0x87ccff, 0.42);
    fill.position.set(6, 5, -5);
    scene.add(fill);

    room = new THREE.Group();
    scene.add(room);
    buildRoom();
    dog = buildDog();
    dog.rotation.y = 1.75;
    scene.add(dog);
    ball = makeBall();
    ball.position.set(1.9, 0.25, 2.2);
    scene.add(ball);
    targetSpot = makeTargetSpot();
    scene.add(targetSpot);
    brush = makeBrush();
    scene.add(brush);
    sparkleGroup = new THREE.Group();
    sparkleGroup.userData.ignoreTap = true;
    scene.add(sparkleGroup);

    updateCamera();
    window.addEventListener("resize", resize);
    resize();
    setupPointer(canvas);
  }

  function colorParts(hex) {
    return {
      r: (hex >> 16) & 255,
      g: (hex >> 8) & 255,
      b: hex & 255
    };
  }

  function shade(color, amount) {
    const c = colorParts(color);
    const n = (v) => clamp(Math.round(v + amount), 0, 255).toString(16).padStart(2, "0");
    return "#" + n(c.r) + n(c.g) + n(c.b);
  }

  function hex(color) {
    return "#" + color.toString(16).padStart(6, "0");
  }

  function makeTexture(kind, color, repeatX, repeatY) {
    const key = [kind, color, repeatX || 1, repeatY || 1].join(":");
    if (textureCache[key]) return textureCache[key];
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = hex(color);
    ctx.fillRect(0, 0, 256, 256);

    if (kind === "wood") {
      for (let x = 0; x < 256; x += 64) {
        ctx.fillStyle = shade(color, (x % 128 ? -8 : 10));
        ctx.fillRect(x, 0, 62, 256);
        ctx.fillStyle = shade(color, -32);
        ctx.fillRect(x + 62, 0, 2, 256);
      }
      for (let y = 0; y < 256; y += 42) {
        ctx.fillStyle = "rgba(118, 70, 34, 0.22)";
        ctx.fillRect(0, y, 256, 1);
      }
      for (let i = 0; i < 95; i++) {
        const y = (i * 37) % 256;
        const x = (i * 71) % 256;
        const len = 34 + (i % 7) * 11;
        ctx.strokeStyle = i % 3 ? "rgba(126, 78, 39, 0.22)" : "rgba(255,255,255,0.18)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + len * 0.28, y - 5, x + len * 0.72, y + 7, x + len, y);
        ctx.stroke();
      }
    }

    if (kind === "wall") {
      for (let i = 0; i < 430; i++) {
        const v = i % 2 ? "rgba(255,255,255,0.24)" : "rgba(185,165,132,0.13)";
        ctx.fillStyle = v;
        ctx.fillRect((i * 47) % 256, (i * 83) % 256, 1 + (i % 2), 1);
      }
      ctx.strokeStyle = "rgba(210, 190, 160, 0.1)";
      for (let y = 16; y < 256; y += 28) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.quadraticCurveTo(80, y + 3, 160, y - 2);
        ctx.quadraticCurveTo(210, y - 4, 256, y + 1);
        ctx.stroke();
      }
    }

    if (kind === "fabric") {
      ctx.strokeStyle = "rgba(255,255,255,0.2)";
      for (let i = 0; i < 256; i += 8) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + 18, 256);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(256, i + 12);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(80,60,80,0.1)";
      for (let i = 4; i < 256; i += 16) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, 256);
        ctx.stroke();
      }
    }

    if (kind === "fur") {
      for (let i = 0; i < 180; i++) {
        const x = (i * 59) % 256;
        const y = (i * 101) % 256;
        ctx.strokeStyle = i % 2 ? "rgba(255,235,190,0.16)" : "rgba(70,35,20,0.16)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 12 + (i % 8), y + 3 - (i % 5));
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeatX || 1, repeatY || 1);
    if ("colorSpace" in texture && THREE.SRGBColorSpace) texture.colorSpace = THREE.SRGBColorSpace;
    else texture.encoding = THREE.sRGBEncoding;
    textureCache[key] = texture;
    return texture;
  }

  function mat(color, roughness, metalness, textureKind, repeatX, repeatY) {
    const material = new THREE.MeshStandardMaterial({
      color: textureKind ? 0xffffff : color,
      map: textureKind ? makeTexture(textureKind, color, repeatX, repeatY) : null,
      roughness: roughness == null ? 0.78 : roughness,
      metalness: metalness || 0
    });
    return material;
  }

  function softMat(color, roughness) {
    return mat(color, roughness == null ? 0.92 : roughness, 0, "fabric", 1.5, 1.5);
  }

  function marker(color, opacity) {
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    return material;
  }

  function mesh(geo, material, x, y, z) {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  }

  function buildRoom() {
    const floorMat = mat(0xf2dca8, 0.74, 0, "wood", 4.4, 3.2);
    const wallMat = mat(0xf9f1df, 0.88, 0, "wall", 4, 2);
    const trimMat = mat(0x7ec7e8, 0.72);
    const rugMat = softMat(0xff8ab2, 0.96);
    const floor = mesh(new THREE.BoxGeometry(12, 0.22, 9), floorMat, 0, -0.12, 0);
    room.add(floor);

    const backWall = mesh(new THREE.BoxGeometry(12, 4.8, 0.28), wallMat, 0, 2.25, -4.45);
    const leftWall = mesh(new THREE.BoxGeometry(0.28, 4.8, 9), wallMat, -5.9, 2.25, 0);
    room.add(backWall, leftWall);

    const baseMat = mat(0xffffff, 0.68);
    room.add(mesh(new THREE.BoxGeometry(12.05, 0.24, 0.16), baseMat, 0, 0.24, -4.2));
    room.add(mesh(new THREE.BoxGeometry(0.16, 0.24, 8.75), baseMat, -5.66, 0.24, 0.02));
    for (let x = -5.4; x < 5.7; x += 1.2) {
      const groove = mesh(new THREE.BoxGeometry(0.018, 0.008, 8.55), mat(0x9f6a34, 0.9), x, 0.006, 0.08);
      groove.receiveShadow = false;
      room.add(groove);
    }

    const rug = mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.055, 64), rugMat, 0, 0.025, 0.8);
    rug.scale.z = 0.68;
    rug.receiveShadow = true;
    room.add(rug);
    for (let i = 0; i < 18; i++) {
      const fringeA = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 6), mat(0xffc2d5, 0.92), -1.9 + i * 0.22, 0.065, -0.72);
      const fringeB = mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.28, 6), mat(0xffc2d5, 0.92), -1.9 + i * 0.22, 0.065, 2.32);
      fringeA.rotation.x = Math.PI / 2;
      fringeB.rotation.x = Math.PI / 2;
      room.add(fringeA, fringeB);
    }

    const windowFrame = mesh(new THREE.BoxGeometry(3.15, 2.05, 0.12), trimMat, 2.6, 2.75, -4.26);
    const glass = mesh(new THREE.BoxGeometry(2.65, 1.55, 0.08), mat(0x9ee7ff, 0.18), 2.6, 2.75, -4.18);
    const crossA = mesh(new THREE.BoxGeometry(2.82, 0.12, 0.13), trimMat, 2.6, 2.75, -4.09);
    const crossB = mesh(new THREE.BoxGeometry(0.12, 1.78, 0.13), trimMat, 2.6, 2.75, -4.08);
    room.add(windowFrame, glass, crossA, crossB);

    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 3.6), marker(0xffe7a8, 0.16 - i * 0.025));
      beam.rotation.x = -Math.PI / 2;
      beam.rotation.z = -0.35;
      beam.position.set(1.45 + i * 0.72, 0.035, -1.05 + i * 0.28);
      beam.userData.ignoreTap = true;
      room.add(beam);
    }
    const windowShadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.4), marker(0x6ab7dc, 0.08));
    windowShadow.rotation.x = -Math.PI / 2;
    windowShadow.rotation.z = -0.35;
    windowShadow.position.set(2.15, 0.038, -1.1);
    windowShadow.userData.ignoreTap = true;
    room.add(windowShadow);

    const sun = mesh(new THREE.SphereGeometry(0.22, 24, 24), mat(0xffd75a, 0.5), 3.55, 3.22, -4.01);
    room.add(sun);
    for (let i = 0; i < 7; i++) {
      const cloud = mesh(new THREE.SphereGeometry(0.18 + i % 2 * 0.04, 16, 16), mat(0xffffff, 0.9), 1.55 + i * 0.24, 3.04 + Math.sin(i) * 0.05, -4.02);
      cloud.scale.y = 0.72;
      room.add(cloud);
    }

    const shelf = mesh(new THREE.BoxGeometry(2.8, 0.2, 0.35), mat(0xb77942, 0.68), -3.8, 2.25, -4.08);
    const bookColors = [0xff6b98, 0x4bb7ff, 0x64cc7a, 0xffc44f, 0x9c7cff];
    room.add(shelf);
    bookColors.forEach((c, i) => {
      room.add(mesh(new THREE.BoxGeometry(0.18, 0.62 + (i % 2) * 0.18, 0.25), mat(c, 0.7), -4.8 + i * 0.32, 2.66, -4.0));
    });
    const tinyPlant = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.22, 16), mat(0xf2a65a, 0.8), -3.26, 2.5, -4.0);
    const leaves = mesh(new THREE.SphereGeometry(0.18, 16, 12), mat(0x6fc36a, 0.78), -3.26, 2.72, -4.0);
    leaves.scale.set(1.15, 0.85, 0.85);
    room.add(tinyPlant, leaves);

    for (let i = 0; i < 4; i++) {
      const pillow = mesh(new THREE.SphereGeometry(0.38, 24, 16), softMat([0x7ed7ff, 0xffd36b, 0xa3e889, 0xff94ba][i], 0.92), -4.9, 0.35, -0.9 + i * 0.6);
      pillow.scale.set(1.0, 0.32, 0.65);
      room.add(pillow);
    }
  }

  function buildDog() {
    dogRoot = new THREE.Group();
    dogRoot.position.set(0, 0, 0.8);
    dogRoot.userData.pet = true;

    const fur = mat(0x8e542b, 0.92, 0, "fur", 1.3, 1.1);
    const cream = mat(0xf1c78a, 0.9, 0, "fur", 1.1, 1.1);
    const patchMat = mat(0x5d321f, 0.94, 0, "fur", 1, 1);
    const dark = mat(0x241a16, 0.55);
    const pink = mat(0xff87a6, 0.68);
    const collarMat = mat(0x3aa7e4, 0.5);

    body = mesh(new THREE.SphereGeometry(0.82, 32, 24), fur, 0, 0.86, 0);
    body.scale.set(1.52, 0.78, 0.86);
    dogRoot.add(body);

    const chest = mesh(new THREE.SphereGeometry(0.45, 32, 18), cream, -0.56, 0.82, 0.02);
    chest.scale.set(0.75, 0.85, 0.42);
    dogRoot.add(chest);
    const backPatch = mesh(new THREE.SphereGeometry(0.52, 24, 16), patchMat, 0.28, 1.08, -0.38);
    backPatch.scale.set(1.05, 0.22, 0.54);
    backPatch.rotation.x = -0.34;
    dogRoot.add(backPatch);

    head = mesh(new THREE.SphereGeometry(0.66, 32, 24), fur, -1.22, 1.45, 0);
    head.scale.set(1.02, 0.9, 0.88);
    dogRoot.add(head);
    const facePatch = mesh(new THREE.SphereGeometry(0.32, 24, 16), patchMat, -1.42, 1.56, 0.3);
    facePatch.scale.set(0.85, 0.48, 0.36);
    facePatch.rotation.y = -0.4;
    dogRoot.add(facePatch);

    const muzzle = mesh(new THREE.SphereGeometry(0.37, 32, 18), cream, -1.72, 1.33, 0);
    muzzle.scale.set(0.9, 0.56, 0.68);
    dogRoot.add(muzzle);

    const nose = mesh(new THREE.SphereGeometry(0.105, 18, 12), dark, -2.04, 1.39, 0);
    nose.scale.set(1.15, 0.72, 0.86);
    dogRoot.add(nose);

    const eyeGeo = new THREE.SphereGeometry(0.075, 16, 12);
    const eyeL = mesh(eyeGeo, dark, -1.72, 1.58, -0.27);
    const eyeR = mesh(eyeGeo, dark, -1.72, 1.58, 0.27);
    const shineL = mesh(new THREE.SphereGeometry(0.025, 10, 8), mat(0xffffff, 0.2), -1.775, 1.61, -0.295);
    const shineR = mesh(new THREE.SphereGeometry(0.025, 10, 8), mat(0xffffff, 0.2), -1.775, 1.61, 0.245);
    const lidL = mesh(new THREE.SphereGeometry(0.09, 14, 8), fur, -1.71, 1.64, -0.27);
    const lidR = mesh(new THREE.SphereGeometry(0.09, 14, 8), fur, -1.71, 1.64, 0.27);
    lidL.scale.set(1.05, 0.22, 0.72);
    lidR.scale.set(1.05, 0.22, 0.72);
    dogRoot.add(eyeL, eyeR, shineL, shineR, lidL, lidR);
    [0.13, 0.22, 0.3].forEach((offset, i) => {
      const leftDot = mesh(new THREE.SphereGeometry(0.022, 8, 6), dark, -1.99, 1.36 - i * 0.045, -offset);
      const rightDot = mesh(new THREE.SphereGeometry(0.022, 8, 6), dark, -1.99, 1.36 - i * 0.045, offset);
      dogRoot.add(leftDot, rightDot);
    });

    leftEar = mesh(new THREE.SphereGeometry(0.32, 24, 16), fur, -1.12, 1.38, -0.58);
    rightEar = mesh(new THREE.SphereGeometry(0.32, 24, 16), fur, -1.12, 1.38, 0.58);
    leftEar.scale.set(0.58, 1.5, 0.36);
    rightEar.scale.set(0.58, 1.5, 0.36);
    leftEar.rotation.x = 0.28;
    rightEar.rotation.x = -0.28;
    const innerL = mesh(new THREE.SphereGeometry(0.22, 18, 12), pink, -1.16, 1.32, -0.61);
    const innerR = mesh(new THREE.SphereGeometry(0.22, 18, 12), pink, -1.16, 1.32, 0.61);
    innerL.scale.set(0.38, 1.05, 0.2);
    innerR.scale.set(0.38, 1.05, 0.2);
    innerL.rotation.x = 0.28;
    innerR.rotation.x = -0.28;
    dogRoot.add(leftEar, rightEar, innerL, innerR);

    const collar = mesh(new THREE.TorusGeometry(0.45, 0.045, 10, 36), collarMat, -0.92, 1.24, 0);
    collar.rotation.y = Math.PI / 2;
    collar.scale.y = 0.78;
    const tag = mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.025, 18), mat(0xffd75a, 0.35, 0.08), -1.24, 1.08, 0);
    tag.rotation.y = Math.PI / 2;
    dogRoot.add(collar, tag);

    tail = new THREE.Group();
    const tailPart = mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.72, 18), fur, 0, 0.32, 0);
    const tailTip = mesh(new THREE.CylinderGeometry(0.065, 0.11, 0.48, 18), cream, -0.18, 0.78, 0);
    tailPart.rotation.z = -0.58;
    tailTip.rotation.z = -0.98;
    tail.add(tailPart, tailTip);
    tail.position.set(1.16, 1.14, 0.0);
    tail.rotation.z = 0.85;
    dogRoot.add(tail);

    frontLegs = [];
    backLegs = [];
    [[-0.62, -0.36], [-0.62, 0.36], [0.62, -0.36], [0.62, 0.36]].forEach((p, i) => {
      const leg = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.82, 18), fur, p[0], 0.38, p[1]);
      const paw = mesh(new THREE.SphereGeometry(0.22, 18, 12), cream, p[0] - 0.06, 0.04, p[1]);
      paw.scale.set(1.2, 0.4, 0.86);
      const pad = mesh(new THREE.SphereGeometry(0.075, 12, 8), dark, p[0] - 0.2, 0.055, p[1]);
      pad.scale.set(1.15, 0.22, 0.72);
      dogRoot.add(leg, paw, pad);
      (i < 2 ? frontLegs : backLegs).push(leg);
    });

    const tongue = mesh(new THREE.SphereGeometry(0.1, 12, 8), pink, -1.9, 1.15, 0);
    tongue.scale.set(0.6, 0.26, 0.8);
    dogRoot.add(tongue);

    return dogRoot;
  }

  function makeBall() {
    const g = new THREE.Group();
    const b = mesh(new THREE.SphereGeometry(0.25, 32, 18), mat(0xdfff50, 0.72, 0, "fabric", 1.6, 1.6), 0, 0, 0);
    const stripeA = mesh(new THREE.TorusGeometry(0.252, 0.018, 8, 48), mat(0xffffff, 0.5), 0, 0, 0);
    const stripeB = mesh(new THREE.TorusGeometry(0.252, 0.014, 8, 48), mat(0xffffff, 0.5), 0, 0, 0);
    stripeA.rotation.y = Math.PI / 2;
    stripeA.rotation.x = 0.42;
    stripeB.rotation.y = Math.PI / 2;
    stripeB.rotation.x = -0.42;
    g.add(b, stripeA, stripeB);
    g.userData.ball = true;
    return g;
  }

  function makeTargetSpot() {
    const spot = mesh(new THREE.RingGeometry(0.32, 0.46, 36), mat(0xffffff, 0.5), 0, 0.04, 0);
    spot.rotation.x = -Math.PI / 2;
    spot.material.transparent = true;
    spot.material.opacity = 0;
    spot.userData.ignoreTap = true;
    return spot;
  }

  function makeBrush() {
    const g = new THREE.Group();
    const handle = mesh(new THREE.BoxGeometry(0.16, 0.12, 0.92), mat(0x49aee3, 0.58), 0, 0, 0);
    const head = mesh(new THREE.BoxGeometry(0.42, 0.16, 0.28), mat(0xffc44f, 0.62), 0, 0.03, -0.5);
    for (let i = 0; i < 5; i++) {
      const bristle = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 8), mat(0xffffff, 0.45), -0.16 + i * 0.08, -0.11, -0.5);
      bristle.rotation.x = Math.PI / 2;
      g.add(bristle);
    }
    g.add(handle, head);
    g.visible = false;
    g.userData.ignoreTap = true;
    return g;
  }

  function makeFoodBite() {
    const bite = mesh(new THREE.SphereGeometry(0.075, 12, 8), mat(0x7a4c2a, 0.9, 0, "fur", 0.7, 0.7), 0, 0, 0);
    bite.scale.set(1.25 + Math.random() * 0.25, 0.62 + Math.random() * 0.22, 0.85 + Math.random() * 0.28);
    bite.rotation.set(Math.random() * 0.8, Math.random() * 0.8, Math.random() * 0.8);
    bite.userData.ignoreTap = true;
    return bite;
  }

  function refillFoodBites() {
    if (!bowlFood) return;
    if (!foodBites) foodBites = [];
    foodBites.forEach((bite) => scene.remove(bite));
    foodBites = [];
    const center = built.bowl ? new THREE.Vector3(...anchors.bowl) : new THREE.Vector3(2.85, 0, 1.45);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const bite = makeFoodBite();
      bite.position.set(center.x + Math.cos(a) * 0.18, 0.42 + (i % 3) * 0.018, center.z + Math.sin(a) * 0.13);
      foodBites.push(bite);
      scene.add(bite);
    }
  }

  function sparkleAt(position, t) {
    if (!sparkleGroup || sparkleGroup.children.length > 28) return;
    const s = mesh(new THREE.SphereGeometry(0.045, 10, 8), mat(0xffffff, 0.2), position.x, position.y, position.z);
    s.material.transparent = true;
    s.material.opacity = 0.86;
    s.userData.birth = t;
    s.userData.ignoreTap = true;
    sparkleGroup.add(s);
  }

  function makeBed() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.95, 0.18, 1.38), softMat(0x65c4e8, 0.94), 0, 0.09, 0));
    const cushion = mesh(new THREE.SphereGeometry(0.72, 32, 16), softMat(0xfff2cc, 0.96), 0, 0.34, 0);
    cushion.scale.set(1.32, 0.3, 0.82);
    g.add(cushion);
    [-0.94, 0.94].forEach((x) => {
      const side = mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.48, 20), softMat(0x49aee3, 0.94), x, 0.34, 0);
      side.rotation.x = Math.PI / 2;
      g.add(side);
    });
    const back = mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.74, 20), softMat(0x49aee3, 0.94), 0, 0.36, -0.62);
    back.rotation.z = Math.PI / 2;
    g.add(back);
    const pillow = mesh(new THREE.SphereGeometry(0.34, 24, 14), softMat(0xffffff, 0.96), -0.38, 0.5, -0.18);
    pillow.scale.set(1.12, 0.28, 0.72);
    pillow.rotation.z = 0.08;
    g.add(pillow);
    return g;
  }

  function makeBowl() {
    const g = new THREE.Group();
    const bowl = mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.28, 36, 1, true), mat(0xff6b98, 0.5), 0, 0.18, 0);
    const rim = mesh(new THREE.TorusGeometry(0.48, 0.055, 10, 36), mat(0xff8daf, 0.45), 0, 0.32, 0);
    bowlFood = new THREE.Group();
    bowlFood.userData.ignoreTap = true;
    const foodBase = mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.045, 28), mat(0x7a4c2a, 0.86), 0, 0.35, 0);
    bowlFood.add(foodBase);
    for (let i = 0; i < 10; i++) {
      const nibble = makeFoodBite();
      const a = i * 1.85;
      nibble.position.set(Math.cos(a) * 0.19, 0.39 + (i % 3) * 0.015, Math.sin(a) * 0.14);
      nibble.scale.multiplyScalar(0.82);
      bowlFood.add(nibble);
    }
    g.add(bowl, rim, bowlFood);
    return g;
  }

  function makeToybox() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.25, 0.62, 0.82), mat(0xffc44f, 0.78, 0, "wood", 1.2, 0.8), 0, 0.31, 0));
    g.add(mesh(new THREE.BoxGeometry(1.38, 0.12, 0.94), mat(0xb77942, 0.65), 0, 0.68, 0));
    const bone = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 12), mat(0xfff8df, 0.82), 0, 0.95, 0);
    bone.rotation.z = Math.PI / 2;
    g.add(bone);
    [-0.42, 0.42].forEach((x) => {
      g.add(mesh(new THREE.SphereGeometry(0.13, 16, 10), mat(0xfff8df, 0.82), x, 0.95, 0));
      g.add(mesh(new THREE.SphereGeometry(0.13, 16, 10), mat(0xfff8df, 0.82), x, 0.95, 0.17));
    });
    const rope = mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 28), mat(0x4bb7ff, 0.86, 0, "fabric", 1, 1), -0.34, 0.82, -0.24);
    rope.rotation.x = Math.PI / 2;
    const toyBall = mesh(new THREE.SphereGeometry(0.14, 18, 12), mat(0x64cc7a, 0.72, 0, "fabric", 1, 1), 0.38, 0.84, -0.18);
    const carrot = mesh(new THREE.ConeGeometry(0.11, 0.42, 16), mat(0xff8a3d, 0.84), 0.22, 0.88, 0.24);
    carrot.rotation.z = -0.72;
    const carrotTop = mesh(new THREE.SphereGeometry(0.09, 12, 8), mat(0x58b65a, 0.82), 0.08, 1.04, 0.28);
    carrotTop.scale.set(0.75, 1.1, 0.6);
    g.add(rope, toyBall, carrot, carrotTop);
    return g;
  }

  function makeHouse() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.7, 1.35, 1.45), mat(0xffe0a3, 0.75), 0, 0.68, 0));
    const roof = mesh(new THREE.ConeGeometry(1.45, 0.7, 4), mat(0xe87852, 0.72), 0, 1.58, 0);
    roof.rotation.y = Math.PI / 4;
    roof.scale.z = 1.25;
    g.add(roof);
    const door = mesh(new THREE.BoxGeometry(0.58, 0.82, 0.08), mat(0x7b4d2b, 0.72), -0.02, 0.43, 0.76);
    g.add(door);
    return g;
  }

  function makeTunnel() {
    const g = new THREE.Group();
    const tunnel = mesh(new THREE.CylinderGeometry(0.66, 0.66, 1.95, 32, 1, true, 0, Math.PI), softMat(0x9c7cff, 0.96), 0, 0.58, 0);
    tunnel.rotation.z = Math.PI / 2;
    tunnel.rotation.y = Math.PI;
    g.add(tunnel);
    for (let i = 0; i < 6; i++) {
      const rib = mesh(new THREE.TorusGeometry(0.66, 0.025, 8, 32, Math.PI), mat(0x7e62d8, 0.7), -0.82 + i * 0.33, 0.58, 0);
      rib.rotation.z = Math.PI / 2;
      rib.rotation.y = Math.PI / 2;
      g.add(rib);
    }
    g.add(mesh(new THREE.BoxGeometry(1.95, 0.08, 1.28), softMat(0xd4c6ff, 0.92), 0, 0.05, 0));
    return g;
  }

  function rebuildItems() {
    scene.children.filter((obj) => obj.userData.builtItem).forEach((obj) => scene.remove(obj));
    itemObjects = {};
    bowlFood = null;
    state.items.forEach((name) => addBuiltItem(name, false));
    updateBuildButtons();
  }

  function addBuiltItem(name, celebrate) {
    if (!itemNames.includes(name)) return;
    const makers = { bed: makeBed, bowl: makeBowl, toybox: makeToybox, house: makeHouse, tunnel: makeTunnel };
    if (itemObjects[name] && !itemObjects[name].userData.builtItem) scene.remove(itemObjects[name]);
    const g = makers[name]();
    g.position.fromArray(anchors[name]);
    g.userData.builtItem = name;
    itemObjects[name] = g;
    scene.add(g);
    built[name] = true;
    if (!state.items.includes(name)) state.items.push(name);
    updateBuildButtons();
    saveState(true);
    if (celebrate) {
      dogReact("happy", 1.7);
      nudgeStats({ happy: 8, energy: -2 });
      setMoment(name);
      askAi(name);
      startItemUse(name);
    }
  }

  function setupUi() {
    $("renameBtn").addEventListener("click", openNameDialog);
    $("settingsBtn").addEventListener("click", openSettings);
    $("langBtn").addEventListener("click", () => {
      lang = lang === "pl" ? "en" : "pl";
      localStorage.setItem(LANG_KEY, lang);
      applyLanguage();
      updateStats();
      setMoment("hello", true);
    });
    $("buildBtn").addEventListener("click", () => $("buildTray").classList.toggle("hidden"));
    document.querySelectorAll(".action-btn[data-action]").forEach((btn) => {
      btn.addEventListener("click", () => perform(btn.dataset.action));
    });
    document.querySelectorAll(".build-choice").forEach((btn) => {
      btn.addEventListener("click", () => addBuiltItem(btn.dataset.build, true));
    });
    $("saveNameBtn").addEventListener("click", () => updatePetName($("quickDogNameInput").value, true));
    $("saveSettingsBtn").addEventListener("click", () => {
      updatePetName($("dogNameInput").value, false);
      endpoint = $("endpointInput").value.trim();
      localStorage.setItem(AI_KEY, endpoint);
      saveState(true);
      applyLanguage();
    });
    $("resetBtn").addEventListener("click", () => {
      localStorage.removeItem(KEY);
      location.reload();
    });
    applyLanguage();
  }

  function cleanPetName(value) {
    return (value || "Luna").trim().replace(/\s+/g, " ").slice(0, 18) || "Luna";
  }

  function updatePetName(value, refreshMoment) {
    state.petName = cleanPetName(value);
    $("dogNameInput").value = state.petName;
    $("quickDogNameInput").value = state.petName;
    saveState(true);
    applyLanguage();
    if (refreshMoment) setMoment("hello", true);
  }

  function applyLanguage() {
    const t = copy[lang];
    document.documentElement.lang = lang;
    $("langBtn").textContent = lang === "pl" ? "EN" : "PL";
    $("petName").textContent = state.petName;
    $("renameBtn").title = t.nameDialog;
    $("renameBtn").setAttribute("aria-label", t.nameDialog);
    $("happyLabel").textContent = t.happy;
    $("foodLabel").textContent = t.food;
    $("energyLabel").textContent = t.energy;
    $("cleanLabel").textContent = t.clean;
    $("petAction").textContent = t.pet;
    $("feedAction").textContent = t.feed;
    $("playAction").textContent = t.play;
    $("brushAction").textContent = t.brush;
    $("buildAction").textContent = t.build;
    $("settingsTitle").textContent = t.settings;
    $("dogNameLabel").textContent = t.dogName;
    $("nameDialogTitle").textContent = t.nameDialog;
    $("quickDogNameLabel").textContent = t.dogName;
    $("endpointLabel").textContent = t.endpoint;
    $("endpointHelp").textContent = t.help;
    $("resetBtn").textContent = t.reset;
    $("saveSettingsBtn").textContent = t.save;
    $("saveNameBtn").textContent = t.save;
    updateMoodText();
  }

  function openNameDialog() {
    $("quickDogNameInput").value = state.petName;
    $("nameDialog").showModal();
    setTimeout(() => {
      $("quickDogNameInput").focus();
      $("quickDogNameInput").select();
    }, 0);
  }

  function openSettings() {
    $("dogNameInput").value = state.petName;
    $("endpointInput").value = endpoint;
    $("settingsDialog").showModal();
  }

  function perform(kind) {
    if (kind === "pet") {
      startPet();
      nudgeStats({ happy: 9, energy: 1 });
    }
    if (kind === "feed") {
      startFeed();
      nudgeStats({ food: 18, happy: 4, clean: -2 });
    }
    if (kind === "play") {
      startPlay();
      nudgeStats({ happy: 14, energy: -8, food: -3, clean: -3 });
    }
    if (kind === "brush") {
      startBrush();
      nudgeStats({ clean: 18, happy: 6 });
    }
    setMoment(kind);
    askAi(kind);
  }

  function dogReact(kind, seconds) {
    action = kind;
    actionUntil = clock.elapsedTime + seconds;
    if (kind === "happy") walkTarget = null;
  }

  function moveTo(x, z, next, radius) {
    walkTarget = new THREE.Vector3(x, 0, z);
    activeSequence = { next, radius: radius || 0.12 };
    targetSpot.position.set(x, 0.045, z);
    targetSpot.material.opacity = 0.65;
    action = "walk";
    actionUntil = 0;
  }

  function startPet() {
    activeSequence = null;
    dogReact("happy", 1.8);
  }

  function startFeed() {
    const bowl = built.bowl ? anchors.bowl : [3.1, 0, 1.35];
    if (!built.bowl && !itemObjects.bowl) {
      const temporaryBowl = makeBowl();
      temporaryBowl.position.set(bowl[0], 0, bowl[2]);
      temporaryBowl.userData.ignoreTap = true;
      scene.add(temporaryBowl);
      itemObjects.bowl = temporaryBowl;
    }
    refillFoodBites();
    moveTo(bowl[0] - 0.55, bowl[2] + 0.08, "eat", 0.14);
  }

  function startPlay() {
    carriedBall = false;
    playSession = { phase: "throw" };
    throwBall();
    dogReact("play", 3.2);
  }

  function startBrush() {
    moveTo(dog.position.x, dog.position.z, "brush", 0.22);
  }

  function bedSleepSpot() {
    return { x: anchors.bed[0] - 0.15, z: anchors.bed[2] };
  }

  function bedApproachSpot() {
    return { x: anchors.bed[0] + 0.8, z: anchors.bed[2] + 0.48 };
  }

  function startItemUse(name) {
    if (name === "bed") {
      const spot = bedApproachSpot();
      moveTo(spot.x, spot.z, "sleep", 0.32);
    }
    if (name === "toybox") moveTo(anchors.toybox[0] - 0.7, anchors.toybox[2] + 0.15, "toybox", 0.18);
    if (name === "house") moveTo(anchors.house[0] + 0.75, anchors.house[2] - 0.1, "house", 0.18);
    if (name === "tunnel") moveTo(anchors.tunnel[0] - 1.0, anchors.tunnel[2], "tunnel", 0.18);
    if (name === "bowl") startFeed();
  }

  function beginSequence(next) {
    activeSequence = null;
    if (!next) {
      dogReact("idle", 0.4);
      return;
    }
    if (next === "eat") {
      eatSession = { start: clock.elapsedTime, nextBite: 0 };
      dogReact("eat", 3.4);
      dog.rotation.y = Math.PI;
    }
    if (next === "brush") {
      brushSession = { start: clock.elapsedTime };
      dogReact("brush", 3.2);
    }
    if (next === "sleep") {
      const spot = bedSleepSpot();
      dog.position.x = spot.x;
      dog.position.z = spot.z;
      dogReact("sleep", 8.5);
      dog.rotation.y = Math.PI;
      state.stats.energy = clamp(state.stats.energy + 12, 0, 100);
      updateStats();
    }
    if (next === "toybox" || next === "house") dogReact("sniff", 2.5);
    if (next === "tunnel") {
      dogReact("zoom", 2.8);
      walkTarget = new THREE.Vector3(anchors.tunnel[0] + 1.1, 0, anchors.tunnel[2]);
    }
  }

  function throwBall() {
    ballFlight = {
      t: 0,
      from: ball.position.clone(),
      to: new THREE.Vector3(-2.7 + Math.random() * 1.6, 0.25, 1.55 + Math.random() * 1.4)
    };
  }

  function nudgeStats(delta) {
    Object.keys(delta).forEach((key) => {
      state.stats[key] = clamp(Math.round(state.stats[key] + delta[key]), 0, 100);
    });
    updateStats();
    saveState();
  }

  function updateStats() {
    ["happy", "food", "energy", "clean"].forEach((key) => {
      const val = Math.round(state.stats[key]);
      $(key + "Value").textContent = val;
      $(key + "Value").closest(".meter").style.setProperty("--v", (100 - val) + "%");
    });
    updateMoodText();
  }

  function updateMoodText() {
    const t = copy[lang];
    let mood = "cozy";
    if (state.stats.energy < 38) mood = "sleepy";
    else if (state.stats.food < 38) mood = "hungry";
    else if (state.stats.clean < 42) mood = "muddy";
    else if (state.stats.happy > 82) mood = "playful";
    $("moodText").textContent = t.moods[mood] || t.ready;
  }

  function setMoment(key, noSave) {
    const t = copy[lang];
    $("momentTag").textContent = t.tinyIdea;
    $("aiBadge").textContent = endpoint ? t.story : t.offline;
    const line = (t.lines[key] || t.lines.hello).replaceAll("{name}", state.petName);
    $("momentText").textContent = line;
    if (!noSave) saveState();
  }

  async function askAi(kind) {
    if (!endpoint) return;
    const badge = $("aiBadge");
    badge.textContent = "...";
    const payload = {
      petName: state.petName,
      action: kind,
      stats: state.stats,
      items: state.items,
      locale: lang
    };
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload)
      });
      if (!res.ok) throw new Error("AI endpoint failed");
      const data = await res.json();
      if (data.tag) $("momentTag").textContent = String(data.tag).slice(0, 34);
      if (data.line) $("momentText").textContent = String(data.line).slice(0, 180);
      badge.textContent = copy[lang].ai;
    } catch {
      badge.textContent = copy[lang].offline;
    }
  }

  function updateBuildButtons() {
    document.querySelectorAll(".build-choice").forEach((btn) => {
      btn.classList.toggle("built", !!built[btn.dataset.build]);
      btn.disabled = !!built[btn.dataset.build];
    });
  }

  function setupPointer(canvas) {
    canvas.addEventListener("pointerdown", (e) => {
      dragging = false;
      lastPointer = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      const dx = e.clientX - lastPointer.x;
      const dy = e.clientY - lastPointer.y;
      lastPointer = { x: e.clientX, y: e.clientY };
      if (Math.abs(dx) + Math.abs(dy) > 2) dragging = true;
      if (e.buttons) {
        cameraYaw -= dx * 0.006;
        cameraPitch = clamp(cameraPitch - dy * 0.005, 0.5, 1.18);
      }
    });
    canvas.addEventListener("pointerup", (e) => {
      if (!dragging) handleTap(e);
    });
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      cameraRadius = clamp(cameraRadius + Math.sign(e.deltaY) * 0.6, 7, 13);
    }, { passive: false });
  }

  function handleTap(e) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(scene.children, true)
      .filter((hit) => !hit.object.userData.ignoreTap);
    if (!hits.length) return;
    const dogHit = hits.find((hit) => {
      let obj = hit.object;
      while (obj) {
        if (obj.userData.pet) return true;
        obj = obj.parent;
      }
      return false;
    });
    if (dogHit) {
      perform("pet");
      return;
    }
    const floorHit = hits.find((hit) => hit.point.y < 0.12);
    if (floorHit) {
      const p = floorHit.point;
      walkTarget = new THREE.Vector3(clamp(p.x, -4.6, 4.8), 0, clamp(p.z, -3.3, 3.35));
      targetSpot.position.set(walkTarget.x, 0.045, walkTarget.z);
      targetSpot.material.opacity = 0.9;
      dogReact("walk", 1.6);
      setMoment("tap");
    }
  }

  function resize() {
    const w = innerWidth;
    const h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  function updateCamera() {
    const narrow = innerWidth < 620;
    const target = new THREE.Vector3(narrow ? -0.55 : 0, 1.05, 0);
    const fitRadius = cameraRadius * (narrow ? 1.32 : 1);
    camera.position.set(
      target.x + Math.sin(cameraYaw) * Math.sin(cameraPitch) * fitRadius,
      target.y + Math.cos(cameraPitch) * fitRadius,
      target.z + Math.cos(cameraYaw) * Math.sin(cameraPitch) * fitRadius
    );
    camera.lookAt(target);
  }

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    updateCamera();
    updateDog(dt, t);
    updateBall(dt);
    updateSparkles(dt, t);
    driftNeeds(dt);
    renderer.render(scene, camera);
  }

  function updateDog(dt, t) {
    if (actionUntil && t > actionUntil) {
      action = "idle";
      actionUntil = 0;
    }

    maybeExplore(t);

    if (walkTarget) {
      const dx = walkTarget.x - dog.position.x;
      const dz = walkTarget.z - dog.position.z;
      const dist = Math.hypot(dx, dz);
      const arrival = activeSequence ? activeSequence.radius : 0.05;
      if (dist > arrival) {
        const speed = action === "play" || action === "zoom" ? 2.85 : 1.7;
        dog.position.x += (dx / dist) * speed * dt;
        dog.position.z += (dz / dist) * speed * dt;
        dog.rotation.y = Math.atan2(dz, -dx);
      } else {
        if (action === "eat") dog.rotation.y = Math.PI;
        if (activeSequence) beginSequence(activeSequence.next);
        walkTarget = null;
      }
    }

    updateEating(t);
    updateBrushing(t);
    updateFetch(t);

    const sleeping = action === "sleep";
    const sniffing = action === "sniff";
    const eating = action === "eat";
    const wag = action === "happy" || action === "play" || action === "walk" || action === "brush" ? 1.3 : sleeping ? 0.16 : 0.55;
    const breath = Math.sin(t * (sleeping ? 1.15 : 2.2));
    dog.position.y = sleeping ? 0.16 + breath * 0.01 : Math.sin(t * 4.2) * 0.018;
    body.scale.set(
      (sleeping ? 1.36 : 1.52) + breath * 0.015,
      (sleeping ? 0.7 : 0.78) + breath * 0.024,
      (sleeping ? 0.96 : 0.86) + breath * 0.012
    );
    body.rotation.z = sleeping ? -0.12 + breath * 0.02 : body.rotation.z * 0.86;
    head.rotation.z = sleeping ? -0.52 + breath * 0.025 : sniffing ? Math.sin(t * 7) * 0.1 : Math.sin(t * 1.7) * 0.035;
    head.rotation.y = sleeping ? 0.72 + breath * 0.03 : eating ? -0.42 + Math.sin(t * 13) * 0.08 : sniffing ? -0.18 + Math.sin(t * 9) * 0.09 : Math.sin(t * 1.3) * 0.05;
    head.position.y = 1.45;
    tail.rotation.y = Math.sin(t * 9.5) * 0.62 * wag;
    tail.rotation.z = (sleeping ? 1.35 : 0.85) + Math.sin(t * 7) * 0.18 * wag;
    leftEar.rotation.z = -0.18 + (sleeping ? 0.16 : 0) + Math.sin(t * 3) * 0.035;
    rightEar.rotation.z = 0.18 - (sleeping ? 0.16 : 0) - Math.sin(t * 3) * 0.035;

    const stepping = walkTarget || action === "play" || action === "zoom";
    const stride = stepping ? Math.sin(t * (action === "zoom" ? 15 : 10)) * 0.55 : Math.sin(t * 2.2) * 0.04;
    frontLegs[0].rotation.z = stride;
    frontLegs[1].rotation.z = -stride;
    backLegs[0].rotation.z = -stride;
    backLegs[1].rotation.z = stride;
    frontLegs.forEach((leg, i) => {
      leg.rotation.x = sleeping ? 1.0 + i * 0.12 : sniffing ? 0.18 : 0;
      leg.rotation.z += sleeping ? (i ? -0.32 : 0.32) : 0;
    });
    backLegs.forEach((leg, i) => {
      leg.rotation.x = sleeping ? -0.9 - i * 0.1 : 0;
      leg.rotation.z += sleeping ? (i ? 0.28 : -0.28) : 0;
    });

    dog.rotation.x *= 0.85;
    if (action === "happy") dog.rotation.z = Math.sin(t * 10) * 0.025;
    else if (sleeping) dog.rotation.z = -0.08 + breath * 0.015;
    else dog.rotation.z *= 0.9;

    if (targetSpot.material.opacity > 0) targetSpot.material.opacity = Math.max(0, targetSpot.material.opacity - dt * 0.8);
    if (bowlFood) bowlFood.visible = state.stats.food < 98 || action === "eat";
  }

  function dogPoint(forward, height, side) {
    const yaw = dog.rotation.y;
    return new THREE.Vector3(
      dog.position.x - Math.cos(yaw) * forward + Math.sin(yaw) * (side || 0),
      height,
      dog.position.z + Math.sin(yaw) * forward + Math.cos(yaw) * (side || 0)
    );
  }

  function updateEating(t) {
    if (!eatSession || action !== "eat") return;
    if (foodBites && foodBites.length && t > eatSession.nextBite) {
      const bite = foodBites.shift();
      scene.remove(bite);
      eatSession.nextBite = t + 0.28;
    }
    if (foodBites && foodBites.length) {
      const bite = foodBites[0];
      bite.position.lerp(dogPoint(1.52, 1.22, 0), 0.08);
    }
    if (t - eatSession.start > 3.2) eatSession = null;
  }

  function updateBrushing(t) {
    if (!brush) return;
    if (!brushSession || action !== "brush") {
      brush.visible = false;
      return;
    }
    const sweep = Math.sin((t - brushSession.start) * 9);
    const brushPoint = dogPoint(0.18, 1.48 + sweep * 0.08, 0.52);
    brush.visible = true;
    brush.position.copy(brushPoint);
    brush.rotation.set(0.35, dog.rotation.y + 0.2, 0.35 + sweep * 0.3);
    if (Math.random() < 0.28) sparkleAt(dogPoint(0.28, 1.42, 0.46), t);
    if (t - brushSession.start > 3) brushSession = null;
  }

  function updateFetch(t) {
    if (!playSession || ballFlight) return;
    if (playSession.phase === "throw") {
      playSession.phase = "chase";
      walkTarget = ball.position.clone();
      walkTarget.y = 0;
    } else if (playSession.phase === "chase" && dog.position.distanceTo(ball.position) < 0.65) {
      carriedBall = true;
      playSession.phase = "return";
      walkTarget = new THREE.Vector3(0.15, 0, 1.15);
    } else if (playSession.phase === "return" && dog.position.distanceTo(new THREE.Vector3(0.15, 0, 1.15)) < 0.55) {
      carriedBall = false;
      ball.position.set(dog.position.x - 0.92, 0.25, dog.position.z);
      dogReact("happy", 1.5);
      playSession = null;
    }
    if (carriedBall) ball.position.copy(dogPoint(1.48, 1.08, 0));
  }

  function updateSparkles(dt, t) {
    if (!sparkleGroup) return;
    [...sparkleGroup.children].forEach((s) => {
      const age = t - s.userData.birth;
      s.position.y += dt * 0.55;
      s.material.opacity = Math.max(0, 0.86 - age * 1.7);
      s.scale.setScalar(1 + age * 1.8);
      if (age > 0.55) sparkleGroup.remove(s);
    });
  }

  function maybeExplore(t) {
    if (walkTarget || activeSequence || action !== "idle" || t < nextExploreAt) return;
    nextExploreAt = t + 6 + Math.random() * 8;
    const available = state.items.filter((name) => built[name]);
    if (!available.length || Math.random() < 0.35) {
      moveTo(-3.8 + Math.random() * 7.4, -2.6 + Math.random() * 5.4, null, 0.2);
      return;
    }
    startItemUse(available[Math.floor(Math.random() * available.length)]);
  }

  function updateBall(dt) {
    if (!ballFlight) {
      ball.rotation.x += dt * 0.6;
      ball.rotation.z += dt * 0.5;
      return;
    }
    ballFlight.t = Math.min(1, ballFlight.t + dt * 1.4);
    const k = ballFlight.t;
    ball.position.lerpVectors(ballFlight.from, ballFlight.to, k);
    ball.position.y = 0.25 + Math.sin(k * Math.PI) * 1.25;
    ball.rotation.x += dt * 8;
    ball.rotation.z += dt * 6;
    if (k >= 1) {
      walkTarget = ballFlight.to.clone();
      ballFlight = null;
    }
  }

  function driftNeeds(dt) {
    const rate = dt / 60;
    state.stats.food = clamp(state.stats.food - rate * 0.55, 0, 100);
    state.stats.energy = clamp(state.stats.energy - rate * 0.35, 0, 100);
    state.stats.clean = clamp(state.stats.clean - rate * 0.28, 0, 100);
    state.stats.happy = clamp(state.stats.happy - rate * 0.2, 0, 100);
    if (Math.random() < dt * 0.07) updateStats();
    saveState();
  }

  init();
})();
