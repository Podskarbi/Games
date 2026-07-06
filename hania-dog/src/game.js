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
        hello: "Tap Luna, place a cozy bed, or throw the ball across the sunny room.",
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
        hello: "Dotknij Lunę, postaw miękkie legowisko albo rzuć piłkę po słonecznym pokoju.",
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
  let room, dog, ball, bowlFood, targetSpot;
  let dogRoot, body, head, tail, leftEar, rightEar, frontLegs, backLegs;
  let walkTarget = null;
  let action = "idle";
  let actionUntil = 0;
  let ballFlight = null;
  let built = {};
  let lastSave = 0;
  let dragging = false;
  let lastPointer = { x: 0, y: 0 };
  let cameraYaw = 0.18;
  let cameraPitch = 0.86;
  let cameraRadius = 9.8;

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
    scene.add(dog);
    ball = makeBall();
    ball.position.set(1.9, 0.25, 2.2);
    scene.add(ball);
    targetSpot = makeTargetSpot();
    scene.add(targetSpot);

    updateCamera();
    window.addEventListener("resize", resize);
    resize();
    setupPointer(canvas);
  }

  function mat(color, roughness, metalness) {
    const material = new THREE.MeshStandardMaterial({
      color,
      roughness: roughness == null ? 0.78 : roughness,
      metalness: metalness || 0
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
    const floorMat = mat(0xf2dca8, 0.62);
    const wallMat = mat(0xf9f1df, 0.82);
    const trimMat = mat(0x7ec7e8, 0.72);
    const rugMat = mat(0xff8ab2, 0.9);
    const floor = mesh(new THREE.BoxGeometry(12, 0.22, 9), floorMat, 0, -0.12, 0);
    room.add(floor);

    const backWall = mesh(new THREE.BoxGeometry(12, 4.8, 0.28), wallMat, 0, 2.25, -4.45);
    const leftWall = mesh(new THREE.BoxGeometry(0.28, 4.8, 9), wallMat, -5.9, 2.25, 0);
    room.add(backWall, leftWall);

    const rug = mesh(new THREE.CylinderGeometry(2.25, 2.25, 0.055, 64), rugMat, 0, 0.025, 0.8);
    rug.scale.z = 0.68;
    rug.receiveShadow = true;
    room.add(rug);

    const windowFrame = mesh(new THREE.BoxGeometry(3.15, 2.05, 0.12), trimMat, 2.6, 2.75, -4.26);
    const glass = mesh(new THREE.BoxGeometry(2.65, 1.55, 0.08), mat(0x9ee7ff, 0.18), 2.6, 2.75, -4.18);
    const crossA = mesh(new THREE.BoxGeometry(2.82, 0.12, 0.13), trimMat, 2.6, 2.75, -4.09);
    const crossB = mesh(new THREE.BoxGeometry(0.12, 1.78, 0.13), trimMat, 2.6, 2.75, -4.08);
    room.add(windowFrame, glass, crossA, crossB);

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

    for (let i = 0; i < 4; i++) {
      const pillow = mesh(new THREE.SphereGeometry(0.38, 24, 16), mat([0x7ed7ff, 0xffd36b, 0xa3e889, 0xff94ba][i], 0.86), -4.9, 0.35, -0.9 + i * 0.6);
      pillow.scale.set(1.0, 0.32, 0.65);
      room.add(pillow);
    }
  }

  function buildDog() {
    dogRoot = new THREE.Group();
    dogRoot.position.set(0, 0, 0.8);
    dogRoot.userData.pet = true;

    const fur = mat(0x8e542b, 0.86);
    const cream = mat(0xf1c78a, 0.8);
    const dark = mat(0x241a16, 0.55);
    const pink = mat(0xff87a6, 0.68);

    body = mesh(new THREE.SphereGeometry(0.82, 32, 24), fur, 0, 0.86, 0);
    body.scale.set(1.45, 0.82, 0.82);
    dogRoot.add(body);

    const chest = mesh(new THREE.SphereGeometry(0.45, 32, 18), cream, -0.56, 0.82, 0.02);
    chest.scale.set(0.75, 0.85, 0.42);
    dogRoot.add(chest);

    head = mesh(new THREE.SphereGeometry(0.66, 32, 24), fur, -1.22, 1.45, 0);
    head.scale.set(1.0, 0.92, 0.9);
    dogRoot.add(head);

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
    dogRoot.add(eyeL, eyeR, shineL, shineR);

    leftEar = mesh(new THREE.SphereGeometry(0.32, 24, 16), fur, -1.12, 1.38, -0.58);
    rightEar = mesh(new THREE.SphereGeometry(0.32, 24, 16), fur, -1.12, 1.38, 0.58);
    leftEar.scale.set(0.65, 1.42, 0.42);
    rightEar.scale.set(0.65, 1.42, 0.42);
    leftEar.rotation.x = 0.28;
    rightEar.rotation.x = -0.28;
    dogRoot.add(leftEar, rightEar);

    tail = new THREE.Group();
    const tailPart = mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.98, 18), fur, 0, 0.45, 0);
    tailPart.rotation.z = -0.7;
    tail.add(tailPart);
    tail.position.set(1.16, 1.14, 0.0);
    tail.rotation.z = 0.85;
    dogRoot.add(tail);

    frontLegs = [];
    backLegs = [];
    [[-0.62, -0.36], [-0.62, 0.36], [0.62, -0.36], [0.62, 0.36]].forEach((p, i) => {
      const leg = mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.82, 18), fur, p[0], 0.38, p[1]);
      const paw = mesh(new THREE.SphereGeometry(0.22, 18, 12), cream, p[0] - 0.06, 0.04, p[1]);
      paw.scale.set(1.2, 0.4, 0.86);
      dogRoot.add(leg, paw);
      (i < 2 ? frontLegs : backLegs).push(leg);
    });

    const tongue = mesh(new THREE.SphereGeometry(0.1, 12, 8), pink, -1.9, 1.15, 0);
    tongue.scale.set(0.6, 0.26, 0.8);
    dogRoot.add(tongue);

    return dogRoot;
  }

  function makeBall() {
    const g = new THREE.Group();
    const b = mesh(new THREE.SphereGeometry(0.25, 32, 18), mat(0xdfff50, 0.5), 0, 0, 0);
    const stripe = mesh(new THREE.TorusGeometry(0.252, 0.018, 8, 48), mat(0xffffff, 0.5), 0, 0, 0);
    stripe.rotation.y = Math.PI / 2;
    g.add(b, stripe);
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

  function makeBed() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.9, 0.28, 1.35), mat(0x7ed7ff, 0.82), 0, 0.14, 0));
    const cushion = mesh(new THREE.SphereGeometry(0.72, 32, 16), mat(0xfff2cc, 0.92), 0, 0.36, 0);
    cushion.scale.set(1.25, 0.28, 0.78);
    g.add(cushion);
    [[-1, 0], [1, 0]].forEach(([x]) => g.add(mesh(new THREE.BoxGeometry(0.16, 0.45, 1.48), mat(0x49aee3, 0.7), x, 0.28, 0)));
    return g;
  }

  function makeBowl() {
    const g = new THREE.Group();
    const bowl = mesh(new THREE.CylinderGeometry(0.48, 0.34, 0.28, 36, 1, true), mat(0xff6b98, 0.5), 0, 0.18, 0);
    const rim = mesh(new THREE.TorusGeometry(0.48, 0.055, 10, 36), mat(0xff8daf, 0.45), 0, 0.32, 0);
    bowlFood = mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.06, 28), mat(0x7a4c2a, 0.8), 0, 0.36, 0);
    g.add(bowl, rim, bowlFood);
    return g;
  }

  function makeToybox() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.BoxGeometry(1.25, 0.62, 0.82), mat(0xffc44f, 0.7), 0, 0.31, 0));
    g.add(mesh(new THREE.BoxGeometry(1.38, 0.12, 0.94), mat(0xb77942, 0.65), 0, 0.68, 0));
    const bone = mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.75, 12), mat(0xfff8df, 0.82), 0, 0.95, 0);
    bone.rotation.z = Math.PI / 2;
    g.add(bone);
    [-0.42, 0.42].forEach((x) => {
      g.add(mesh(new THREE.SphereGeometry(0.13, 16, 10), mat(0xfff8df, 0.82), x, 0.95, 0));
      g.add(mesh(new THREE.SphereGeometry(0.13, 16, 10), mat(0xfff8df, 0.82), x, 0.95, 0.17));
    });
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
    const tunnel = mesh(new THREE.TorusGeometry(0.62, 0.18, 18, 44, Math.PI), mat(0x9c7cff, 0.65), 0, 0.62, 0);
    tunnel.rotation.z = Math.PI / 2;
    tunnel.rotation.y = Math.PI / 2;
    tunnel.scale.x = 1.55;
    g.add(tunnel);
    g.add(mesh(new THREE.BoxGeometry(1.85, 0.08, 1.4), mat(0xd4c6ff, 0.86), 0, 0.05, 0));
    return g;
  }

  function rebuildItems() {
    scene.children.filter((obj) => obj.userData.builtItem).forEach((obj) => scene.remove(obj));
    state.items.forEach((name) => addBuiltItem(name, false));
    updateBuildButtons();
  }

  function addBuiltItem(name, celebrate) {
    if (!itemNames.includes(name)) return;
    const makers = { bed: makeBed, bowl: makeBowl, toybox: makeToybox, house: makeHouse, tunnel: makeTunnel };
    const g = makers[name]();
    g.position.fromArray(anchors[name]);
    g.userData.builtItem = name;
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
    }
  }

  function setupUi() {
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
    $("saveSettingsBtn").addEventListener("click", () => {
      state.petName = ($("dogNameInput").value || "Luna").trim().slice(0, 18) || "Luna";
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

  function applyLanguage() {
    const t = copy[lang];
    document.documentElement.lang = lang;
    $("langBtn").textContent = lang === "pl" ? "EN" : "PL";
    $("petName").textContent = state.petName;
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
    $("endpointLabel").textContent = t.endpoint;
    $("endpointHelp").textContent = t.help;
    $("resetBtn").textContent = t.reset;
    $("saveSettingsBtn").textContent = t.save;
    updateMoodText();
  }

  function openSettings() {
    $("dogNameInput").value = state.petName;
    $("endpointInput").value = endpoint;
    $("settingsDialog").showModal();
  }

  function perform(kind) {
    if (kind === "pet") {
      dogReact("happy", 1.8);
      nudgeStats({ happy: 9, energy: 1 });
    }
    if (kind === "feed") {
      dogReact("eat", 2.2);
      nudgeStats({ food: 18, happy: 4, clean: -2 });
    }
    if (kind === "play") {
      throwBall();
      dogReact("play", 2.6);
      nudgeStats({ happy: 14, energy: -8, food: -3, clean: -3 });
    }
    if (kind === "brush") {
      dogReact("happy", 2);
      nudgeStats({ clean: 18, happy: 6 });
    }
    setMoment(kind);
    askAi(kind);
  }

  function dogReact(kind, seconds) {
    action = kind;
    actionUntil = clock.elapsedTime + seconds;
    if (kind === "eat") walkTarget = new THREE.Vector3(3.55, 0, 1.3);
    if (kind === "happy") walkTarget = null;
    if (kind === "play") walkTarget = new THREE.Vector3(1.9, 0, 2.2);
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
    driftNeeds(dt);
    renderer.render(scene, camera);
  }

  function updateDog(dt, t) {
    if (actionUntil && t > actionUntil) {
      action = "idle";
      actionUntil = 0;
    }

    if (walkTarget) {
      const dx = walkTarget.x - dog.position.x;
      const dz = walkTarget.z - dog.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.05) {
        const speed = action === "play" ? 2.7 : 1.7;
        dog.position.x += (dx / dist) * speed * dt;
        dog.position.z += (dz / dist) * speed * dt;
        dog.rotation.y = Math.atan2(dx, dz) - Math.PI / 2;
      } else {
        if (action === "eat") dog.rotation.y = Math.PI;
        walkTarget = null;
      }
    }

    const wag = action === "happy" || action === "play" || action === "walk" ? 1.3 : 0.55;
    dog.position.y = Math.sin(t * 4.2) * 0.018;
    body.scale.y = 0.82 + Math.sin(t * 2.2) * 0.025;
    head.rotation.z = Math.sin(t * 1.7) * 0.035;
    head.rotation.y = action === "eat" ? -0.22 + Math.sin(t * 8) * 0.04 : Math.sin(t * 1.3) * 0.05;
    tail.rotation.y = Math.sin(t * 9.5) * 0.62 * wag;
    tail.rotation.z = 0.85 + Math.sin(t * 7) * 0.18 * wag;
    leftEar.rotation.z = -0.18 + Math.sin(t * 3) * 0.035;
    rightEar.rotation.z = 0.18 - Math.sin(t * 3) * 0.035;

    const stepping = walkTarget || action === "play";
    const stride = stepping ? Math.sin(t * 10) * 0.55 : Math.sin(t * 2.2) * 0.04;
    frontLegs[0].rotation.z = stride;
    frontLegs[1].rotation.z = -stride;
    backLegs[0].rotation.z = -stride;
    backLegs[1].rotation.z = stride;

    if (action === "happy") dog.rotation.z = Math.sin(t * 10) * 0.025;
    else dog.rotation.z *= 0.9;

    if (targetSpot.material.opacity > 0) targetSpot.material.opacity = Math.max(0, targetSpot.material.opacity - dt * 0.8);
    if (bowlFood) bowlFood.visible = state.stats.food < 98 || action === "eat";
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
