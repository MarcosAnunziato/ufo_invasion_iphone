import { useState, useEffect, useRef } from "react";
import {
  VocabItem,
  Enemy,
  Bullet,
  Particle,
  FloatingFeedback,
  Star,
  NebulaStar,
  BossShipState,
  PlayerPlane,
} from "./types";
import { VOCAB_DEFAULT, IDIOMS, VOCAB_PHASE2 } from "./data";
import {
  drawStars,
  drawNebulaStars,
  drawGoldStars,
  drawCockpitDashboard,
  drawF15,
  drawFeedbacks,
  drawEnemy,
  drawBoss,
  drawMiniF15,
} from "./renderer";

const GAME_SEC = 180;
const BULLET_SPD = 14;
const SHOOT_CD_MAX = 16;
const MANEUVER_DUR = 88;
const SPD_TBL = [0, 0.8, 1.4, 2.2, 3.1, 4.3];

export default function App() {
  // --- High level screens ---
  const [currentScreen, setCurrentScreen] = useState<"name" | "phase" | "menu" | "playing" | "inter" | "gameover">("name");
  const [playerName, setPlayerName] = useState("");
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(GAME_SEC);
  const [correctHits, setCorrectHits] = useState(0);
  const [wrongHits, setWrongHits] = useState(0);
  const [speedLevel, setSpeedLevel] = useState(1);
  const [phase, setPhase] = useState(1);
  const [targetWord, setTargetWord] = useState<VocabItem | null>(null);

  // --- Vocabulary state ---
  const [vocabInput1, setVocabInput1] = useState("");
  const [vocabInput2, setVocabInput2] = useState("");
  const [vocabMsg, setVocabMsg] = useState("");
  const [hintVisible, setHintVisible] = useState(true);
  const [githubUrl, setGithubUrl] = useState("");
  const [isFetchingGithub, setIsFetchingGithub] = useState(false);

  // --- Sound settings ---
  const [soundShot, setSoundShot] = useState(true);
  const [soundEngine, setSoundEngine] = useState(true);
  const [soundExplosion, setSoundExplosion] = useState(true);
  const [showSoundsPanel, setShowSoundsPanel] = useState(false);

  // --- Internal state and AI prompt toggles ---
  const [isPromptOpen, setIsPromptOpen] = useState(false);
  const [promptCopied, setPromptCopied] = useState(false);
  const [phaseAnnounce, setPhaseAnnounce] = useState(0);
  const [bossAnnounce, setBossAnnounce] = useState(0);
  const [wrongWordsList, setWrongWordsList] = useState<VocabItem[]>([]);

  // --- Refs for Performance and Canvas loops ---
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<"name" | "phase" | "menu" | "playing" | "inter" | "gameover">("name");
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const timeLeftRef = useRef(GAME_SEC);
  const correctHitsRef = useRef(0);
  const wrongHitsRef = useRef(0);
  const speedRef = useRef(1);
  const phaseRef = useRef(1);
  const targetRef = useRef<VocabItem | null>(null);

  const correctOnScrRef = useRef(false);
  const wordPoolRef = useRef<VocabItem[]>([]);
  const streakRef = useRef(0);
  const frameRef = useRef(0);
  const spawnTimerRef = useRef(0);
  const frameClockRef = useRef(0);
  const wrongWordsRef = useRef<VocabItem[]>([]);

  // Entities
  const bulletsRef = useRef<Bullet[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const particlesRef = useRef<Particle[]>([]);
  const feedbacksRef = useRef<FloatingFeedback[]>([]);
  const starsRef = useRef<Star[]>([]);
  const nebulaStarsRef = useRef<NebulaStar[]>([]);
  const goldStarsRef = useRef<NebulaStar[]>([]);

  // Input states
  const keysRef = useRef<Record<string, boolean>>({});
  const mouseXRef = useRef(window.innerWidth / 2);
  const mouseLastMoveRef = useRef(-100);
  const mouseBtnRef = useRef(false);

  // Jet player coordinate
  const playerRef = useRef<PlayerPlane>({
    x: window.innerWidth / 2,
    y: window.innerHeight - 85,
    baseY: window.innerHeight - 85,
    vx: 0,
    shootCD: 0,
    maneuver: null,
  });

  // Boss state
  const bossShipRef = useRef<BossShipState>({
    active: false,
    x: 0,
    y: -200,
    targetY: 0,
    health: 3,
    maxHealth: 3,
    idiom: null,
    optionShips: [],
    timer: 0,
    maxTimer: 1400,
    enterDone: false,
    angle: 0,
    flashTimer: 0,
    nextAt: 8,
  });

  const activePhaseStartScoreRef = useRef(0);

  // Vocab configuration refs
  const vocabPhase1BaseRef = useRef<VocabItem[]>([]);
  const vocabPhase2CustomRef = useRef<VocabItem[] | null>(null);

  // Audio nodes
  const acRef = useRef<AudioContext | null>(null);
  const engineNodesRef = useRef<{
    turbine: OscillatorNode;
    rumble: OscillatorNode;
    bpf: BiquadFilterNode;
    master: GainNode;
  } | null>(null);

  const isMobile = typeof window !== "undefined" && (("ontouchstart" in window) || navigator.maxTouchPoints > 0);

  // Sync refs to React State
  const syncState = () => {
    setScore(scoreRef.current);
    setLives(livesRef.current);
    setTimeLeft(timeLeftRef.current);
    setCorrectHits(correctHitsRef.current);
    setWrongHits(wrongHitsRef.current);
    setPhase(phaseRef.current);
    setTargetWord(targetRef.current);
  };

  // --- LocalStorage Loader ---
  useEffect(() => {
    const savedName = localStorage.getItem("ufo_player_name") || "";
    if (savedName) {
      setPlayerName(savedName);
      setScreen("phase");
    } else {
      setScreen("name");
    }

    try {
      const saved = localStorage.getItem("ufoVocab");
      if (saved) {
        const data = JSON.parse(saved);
        if (data) {
          let words: VocabItem[] = Array.isArray(data.words) ? data.words : [];
          const phrases: VocabItem[] = Array.isArray(data.phrases) ? data.phrases : [];
          if (Array.isArray(data) && words.length === 0) {
            words = data;
          }
          const wordsFromPhrases: VocabItem[] = [];
          for (let k = 0; k < phrases.length; k++) {
            if (phrases[k].enigma) {
              wordsFromPhrases.push({ pt: phrases[k].pt, en: phrases[k].enigma || "" });
            }
          }
          const f1 = words.concat(wordsFromPhrases);
          if (f1.length > 0) {
            vocabPhase1BaseRef.current = f1;
          }
          vocabPhase2CustomRef.current = phrases.length > 0 ? phrases : null;

          const wText = words.map((w) => `${w.en} = ${w.pt}`).join("\n");
          const pText = phrases
            .map((p) => {
              const base = `${p.en} = ${p.pt} = ${p.ptFrase || ""}`;
              return p.enigma ? `${base} = ${p.enigma}` : base;
            })
            .join("\n");

          setVocabInput1(wText);
          setVocabInput2(pText);
          setVocabMsg(`${words.length + phrases.length} entradas restauradas.`);
        }
      } else {
        vocabPhase1BaseRef.current = VOCAB_DEFAULT;
      }
    } catch (e) {
      vocabPhase1BaseRef.current = VOCAB_DEFAULT;
    }
  }, []);

  const setScreen = (sc: "name" | "phase" | "menu" | "playing" | "inter" | "gameover") => {
    stateRef.current = sc;
    setCurrentScreen(sc);
  };

  // Get Audio Context safely
  const getAudioContext = () => {
    if (!acRef.current) {
      acRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    if (acRef.current.state === "suspended") {
      acRef.current.resume();
    }
    return acRef.current;
  };

  const playShotSound = () => {
    if (!soundShot) return;
    try {
      const ac = getAudioContext();
      const t = ac.currentTime;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.connect(g);
      g.connect(ac.destination);
      o.type = "square";
      o.frequency.setValueAtTime(700, t);
      o.frequency.exponentialRampToValueAtTime(90, t + 0.09);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.start(t);
      o.stop(t + 0.09);
    } catch (e) {}
  };

  const playExplosionSound = () => {
    if (!soundExplosion) return;
    try {
      const ac = getAudioContext();
      const t = ac.currentTime;
      const sr = ac.sampleRate;
      const buf = ac.createBuffer(1, Math.floor(sr * 0.45), sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        d[i] = Math.random() * 2 - 1;
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const lpf = ac.createBiquadFilter();
      lpf.type = "lowpass";
      lpf.frequency.value = 380;
      const g = ac.createGain();
      src.connect(lpf);
      lpf.connect(g);
      g.connect(ac.destination);
      g.gain.setValueAtTime(0.45, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      src.start(t);
      src.stop(t + 0.45);
    } catch (e) {}
  };

  const ensureEngine = () => {
    try {
      const ac = getAudioContext();
      if (engineNodesRef.current) return;

      const master = ac.createGain();
      master.gain.value = 0;
      master.connect(ac.destination);

      const turbine = ac.createOscillator();
      turbine.type = "sawtooth";
      turbine.frequency.value = 380;
      const tg = ac.createGain();
      tg.gain.value = 0.22;
      turbine.connect(tg);
      tg.connect(master);
      turbine.start();

      const rumble = ac.createOscillator();
      rumble.type = "square";
      rumble.frequency.value = 90;
      const rg = ac.createGain();
      rg.gain.value = 0.11;
      rumble.connect(rg);
      rg.connect(master);
      rumble.start();

      const sr = ac.sampleRate;
      const bufLen = Math.floor(sr * 2);
      const noiseBuf = ac.createBuffer(1, bufLen, sr);
      const nd = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        nd[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ac.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;
      const bpf = ac.createBiquadFilter();
      bpf.type = "bandpass";
      bpf.frequency.value = 2800;
      bpf.Q.value = 1.4;
      const ng = ac.createGain();
      ng.gain.value = 0.15;
      noiseSrc.connect(bpf);
      bpf.connect(ng);
      ng.connect(master);
      noiseSrc.start();

      engineNodesRef.current = { turbine, rumble, bpf, master };
    } catch (e) {}
  };

  const setEngineActive = (active: boolean) => {
    if (!soundEngine) {
      if (engineNodesRef.current) engineNodesRef.current.master.gain.value = 0;
      return;
    }
    ensureEngine();
    if (!engineNodesRef.current) return;
    try {
      const ac = getAudioContext();
      const t = ac.currentTime;
      if (active) {
        const tFreq = playerRef.current.maneuver ? 720 : 290 + speedRef.current * 55;
        const rFreq = playerRef.current.maneuver ? 155 : 65 + speedRef.current * 12;
        const hFreq = playerRef.current.maneuver ? 5000 : 2000 + speedRef.current * 350;
        engineNodesRef.current.turbine.frequency.setTargetAtTime(tFreq, t, 0.07);
        engineNodesRef.current.rumble.frequency.setTargetAtTime(rFreq, t, 0.07);
        engineNodesRef.current.bpf.frequency.setTargetAtTime(hFreq, t, 0.07);
        engineNodesRef.current.master.gain.setTargetAtTime(0.09, t, 0.06);
      } else {
        engineNodesRef.current.master.gain.setTargetAtTime(0, t, 0.14);
      }
    } catch (e) {}
  };

  const stopEngine = () => {
    try {
      if (engineNodesRef.current && acRef.current) {
        engineNodesRef.current.master.gain.setValueAtTime(0, acRef.current.currentTime);
      }
    } catch (e) {}
  };

  // --- Entity Generator Helpers ---
  const shuffleAr = (arr: VocabItem[]) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  };

  const applyHintVisibility = (currentP: number) => {
    const phraseEl = document.getElementById("bbPhrase");
    const btn = document.getElementById("bbHintToggle");
    if (!phraseEl) return;

    if (currentP === 2) {
      if (btn) {
        btn.style.display = "inline-block";
        btn.textContent = hintVisible ? "▼ DICA" : "► DICA";
        btn.classList.toggle("off", !hintVisible);
      }
      phraseEl.style.opacity = hintVisible ? "1" : "0";
      phraseEl.style.visibility = hintVisible ? "visible" : "hidden";
    } else if (currentP === 3) {
      if (btn) btn.style.display = "none";
      phraseEl.style.opacity = "0";
      phraseEl.style.visibility = "hidden";
    } else {
      if (btn) btn.style.display = "none";
      phraseEl.style.opacity = "1";
      phraseEl.style.visibility = "visible";
    }
  };

  const pickNewTarget = () => {
    if (wordPoolRef.current.length === 0) {
      const activeVocab = vocabPhase1BaseRef.current.length > 0 ? vocabPhase1BaseRef.current : VOCAB_DEFAULT;
      wordPoolRef.current = shuffleAr(activeVocab);
    }
    const currentT = wordPoolRef.current.pop();
    if (currentT) {
      targetRef.current = currentT;
      setTargetWord(currentT);
      correctOnScrRef.current = false;

      const el = document.getElementById("bbWord");
      if (el) {
        el.textContent = currentT.pt.toUpperCase();
        el.classList.remove("pulse");
        void el.offsetWidth;
        el.classList.add("pulse");
      }
      const hint = currentT.ptFrase ? `"${currentT.ptFrase}"` : `"${currentT.en}"`;
      const phr = document.getElementById("bbPhrase");
      if (phr) phr.textContent = hint;

      applyHintVisibility(phaseRef.current);
    }
  };

  const getDistractor = () => {
    const activeVocab = vocabPhase1BaseRef.current.length > 0 ? vocabPhase1BaseRef.current : VOCAB_DEFAULT;
    const pool = activeVocab.filter((v) => v.en !== targetRef.current?.en);
    return pool[Math.floor(Math.random() * pool.length)] || activeVocab[0];
  };

  const spawnEnemy = () => {
    const isCorrect = !correctOnScrRef.current;
    const vocabItem = isCorrect ? targetRef.current : getDistractor();
    if (!vocabItem) return;

    const rSize = window.innerWidth < 740 ? 24 : 30;
    const amp = rSize + 14 + Math.random() * 36;
    const bx = amp + Math.random() * (window.innerWidth - 2 * amp);
    const sOff = Math.random() * 0.25;

    enemiesRef.current.push({
      baseX: bx,
      x: bx,
      y: -rSize - 10,
      speed: SPD_TBL[speedRef.current] + sOff,
      spdOff: sOff,
      amp,
      phase: Math.random() * Math.PI * 2,
      word: vocabItem.en,
      ptWord: vocabItem.pt || "",
      isCorrect,
      radius: rSize,
      angle: Math.random() * Math.PI * 2,
      angVel: (Math.random() - 0.5) * 0.04,
      spinAngle: Math.random() * Math.PI * 2,
      spinSpeed: 0.036 + Math.random() * 0.02,
    });

    if (isCorrect) correctOnScrRef.current = true;
  };

  const burstParticles = (x: number, y: number, n: number, color: string, spd: number) => {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = spd * (0.35 + Math.random() * 0.65);
      particlesRef.current.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 1.0,
        decay: 0.019 + Math.random() * 0.022,
        size: 1.8 + Math.random() * 3.2,
        color,
      });
    }
  };

  const addFeedback = (text: string, color: string, x: number, y: number) => {
    feedbacksRef.current.push({ text, color, x, y, life: 1.0 });
  };

  // --- Boss Mothership Logic ---
  const spawnBossShip = () => {
    if (bossShipRef.current.active) return;
    const selectedIdiom = IDIOMS[Math.floor(Math.random() * IDIOMS.length)];

    bossShipRef.current.active = true;
    bossShipRef.current.x = window.innerWidth / 2;
    bossShipRef.current.y = -200;
    bossShipRef.current.targetY = (window.innerWidth < 740 ? 200 : 230) + 72;
    bossShipRef.current.health = 3;
    bossShipRef.current.maxHealth = 3;
    bossShipRef.current.enterDone = false;
    bossShipRef.current.timer = bossShipRef.current.maxTimer;
    bossShipRef.current.angle = 0;
    bossShipRef.current.flashTimer = 0;
    bossShipRef.current.idiom = selectedIdiom;

    setBossAnnounce(130);

    const bbLbl = document.getElementById("bbLabel");
    if (bbLbl) bbLbl.textContent = "COMPLETE A EXPRESSAO";
    const bbW = document.getElementById("bbWord");
    if (bbW) bbW.textContent = selectedIdiom.phrase;
    const bbPh = document.getElementById("bbPhrase");
    if (bbPh) bbPh.textContent = "Qual palavra completa a expressao?";
    const hintBtn = document.getElementById("bbHintToggle");
    if (hintBtn) hintBtn.style.display = "none";

    const opts = [selectedIdiom.key].concat(selectedIdiom.wrong.slice(0, 3));
    for (let i = opts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = opts[i];
      opts[i] = opts[j];
      opts[j] = t;
    }

    bossShipRef.current.optionShips = [];
    const spacing = (window.innerWidth - 120) / (opts.length - 1);
    const sizeOffset = window.innerWidth < 740 ? 24 : 30;

    for (let i = 0; i < opts.length; i++) {
      bossShipRef.current.optionShips.push({
        x: 60 + i * spacing,
        y: -80 - i * 55,
        targetY: bossShipRef.current.targetY + 100,
        word: opts[i],
        isAnswer: opts[i] === selectedIdiom.key,
        alive: true,
        phase: Math.random() * Math.PI * 2,
        angle: 0,
      });
    }
  };

  const restoreBillboard = () => {
    const lbl =
      phaseRef.current === 3
        ? "ACERTE O CARTÃO CORRETO"
        : phaseRef.current === 2
        ? "ENCONTRE A FRASE EM INGLES"
        : "ENCONTRE A TRADUCAO EM INGLES";
    const bbLbl = document.getElementById("bbLabel");
    if (bbLbl) bbLbl.textContent = lbl;

    if (targetRef.current) {
      const el = document.getElementById("bbWord");
      if (el) el.textContent = targetRef.current.pt.toUpperCase();
      const hint = targetRef.current.ptFrase ? `"${targetRef.current.ptFrase}"` : `"${targetRef.current.en}"`;
      const phr = document.getElementById("bbPhrase");
      if (phr) phr.textContent = hint;
    }

    applyHintVisibility(phaseRef.current);
  };

  const bossUpdate = () => {
    const boss = bossShipRef.current;
    if (!boss.active) return;

    if (!boss.enterDone) {
      boss.y += (boss.targetY - boss.y) * 0.06;
      if (Math.abs(boss.y - boss.targetY) < 2) {
        boss.y = boss.targetY;
        boss.enterDone = true;
      }
      for (let i = 0; i < boss.optionShips.length; i++) {
        const os = boss.optionShips[i];
        if (os.alive) os.y += (os.targetY - os.y) * 0.055;
      }
      return;
    }

    boss.angle += 0.018;
    boss.timer--;
    if (boss.flashTimer > 0) boss.flashTimer--;
    boss.y = boss.targetY + Math.sin(frameRef.current * 0.04) * 9;

    for (let i = 0; i < boss.optionShips.length; i++) {
      const os = boss.optionShips[i];
      if (!os.alive) continue;
      os.phase += 0.025;
      os.angle += 0.025;
      os.y = os.targetY + Math.sin(os.phase) * 10;
    }

    const collisionRadius = 5 + (window.innerWidth < 740 ? 24 : 30) * 0.68;

    // Bullets vs Boss option ships
    for (let bi = bulletsRef.current.length - 1; bi >= 0; bi--) {
      const b = bulletsRef.current[bi];
      for (let oi = 0; oi < boss.optionShips.length; oi++) {
        const os = boss.optionShips[oi];
        if (!os.alive) continue;
        const dx = b.x - os.x;
        const dy = b.y - os.y;
        if (dx * dx + dy * dy < collisionRadius * collisionRadius) {
          bulletsRef.current.splice(bi, 1);
          os.alive = false;
          if (os.isAnswer) {
            boss.health--;
            boss.flashTimer = 22;
            playExplosionSound();
            burstParticles(os.x, os.y, 22, "#ff8800", 5);
            burstParticles(os.x, os.y, 10, "#ffffff", 3);
            correctHitsRef.current++;
            streakRef.current++;
            const bbonus = 200 * speedRef.current;
            scoreRef.current += bbonus;
            updateScoreAndSync(scoreRef.current, true);
            addFeedback(`ACERTOU! BOSS -1 HP +${bbonus}`, "#ffcc00", boss.x, boss.y - 70);

            for (let k = 0; k < boss.optionShips.length; k++) {
              boss.optionShips[k].alive = false;
            }

            if (boss.health <= 0) {
              const bKillBonus = 600 * speedRef.current;
              scoreRef.current += bKillBonus;
              updateScoreAndSync(scoreRef.current, true);
              addFeedback(`BOSS DESTRUIDO! +${bKillBonus}`, "#ffe600", boss.x, boss.y - 50);
              burstParticles(boss.x, boss.y, 60, "#ff8800", 7);
              burstParticles(boss.x, boss.y, 30, "#ffffff", 5);
              playExplosionSound();
              boss.active = false;
              boss.nextAt = correctHitsRef.current + 8;
              restoreBillboard();
            } else {
              setTimeout(() => {
                if (!boss.active || boss.health <= 0) return;
                for (let k = 0; k < boss.optionShips.length; k++) {
                  boss.optionShips[k].alive = true;
                  boss.optionShips[k].y = boss.optionShips[k].targetY - 70;
                }
              }, 900);
            }
          } else {
            burstParticles(os.x, os.y, 10, "#ff4400", 3);
            addFeedback("ERRADO!", "#ff4400", os.x, os.y - 38);
            setTimeout(() => {
              if (boss.active && boss.health > 0) {
                os.alive = true;
                os.y = os.targetY - 60;
              }
            }, 500);
          }
          break;
        }
      }
    }

    if (boss.timer <= 0) {
      addFeedback("BOSS ESCAPOU!", "#ff8800", boss.x, boss.y);
      burstParticles(boss.x, boss.y, 20, "#ff6600", 4);
      boss.active = false;
      boss.nextAt = correctHitsRef.current + 8;
      restoreBillboard();
    }
  };

  const updateScoreAndSync = (newVal: number, animFlash: boolean) => {
    setScore(newVal);
    if (animFlash) {
      const el = document.getElementById("scoreVal");
      if (el) {
        el.classList.remove("flash");
        void el.offsetWidth;
        el.classList.add("flash");
      }
    }
  };

  // --- Keyboard & Mouse binding ---
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      keysRef.current[e.code] = true;
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].indexOf(e.code) >= 0) {
        e.preventDefault();
      }
      if (e.code === "KeyF") {
        toggleFullScreen();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysRef.current[e.code] = false;
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseXRef.current = e.clientX;
      mouseLastMoveRef.current = frameRef.current;
    };

    const handleMouseDown = (e: MouseEvent) => {
      if (e.button === 0) mouseBtnRef.current = true;
    };

    const handleMouseUp = (e: MouseEvent) => {
      if (e.button === 0) mouseBtnRef.current = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mouseup", handleMouseUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  // --- Core Lifecycle loop ---
  useEffect(() => {
    let animId: number;

    const gameLoop = () => {
      if (stateRef.current === "playing") {
        frameRef.current++;

        // Clock timer counting
        frameClockRef.current++;
        if (frameClockRef.current >= 60) {
          frameClockRef.current = 0;
          timeLeftRef.current--;
        }

        if (timeLeftRef.current <= 0) {
          if (phaseRef.current === 1 || phaseRef.current === 2) {
            showInterScreen();
          } else {
            endTheGame("timeout");
          }
          syncState();
          animId = requestAnimationFrame(gameLoop);
          return;
        }

        // Star scrolling
        const stars = starsRef.current;
        for (let i = 0; i < stars.length; i++) {
          stars[i].y += stars[i].spd * (0.4 + speedRef.current * 0.28);
          if (stars[i].y > window.innerHeight + 2) {
            stars[i].y = -2;
            stars[i].x = Math.random() * window.innerWidth;
          }
        }

        // Lateral flight kinematics (prefer mouse coords if moved recently)
        const mouseRecent = frameRef.current - mouseLastMoveRef.current < 10;
        const P = playerRef.current;
        if (mouseRecent && !keysRef.current["ArrowLeft"] && !keysRef.current["ArrowRight"] && !keysRef.current["KeyA"] && !keysRef.current["KeyD"]) {
          P.vx = (mouseXRef.current - P.x) * 0.15;
        } else {
          if (keysRef.current["ArrowLeft"] || keysRef.current["KeyA"]) {
            P.vx = -7;
          } else if (keysRef.current["ArrowRight"] || keysRef.current["KeyD"]) {
            P.vx = 7;
          } else {
            P.vx *= 0.8;
          }
        }
        P.x = Math.max(20, Math.min(window.innerWidth - 20, P.x + P.vx));

        // Engine sound modulation based on maneuvers
        setEngineActive(Math.abs(P.vx) > 0.5 || !!P.maneuver);

        // Vertical fighter loop maneuver calculation
        if ((keysRef.current["ArrowUp"] || keysRef.current["KeyW"]) && !P.maneuver) {
          P.maneuver = { t: 0, maxH: Math.min(260, P.baseY - (window.innerWidth < 740 ? 200 : 230) - 28) };
        }

        if (P.maneuver) {
          P.maneuver.t += 1 / MANEUVER_DUR;
          if (P.maneuver.t >= 1) {
            P.maneuver = null;
            P.y = P.baseY;
          } else {
            P.y = P.baseY - P.maneuver.maxH * Math.sin(P.maneuver.t * Math.PI);
          }
        }

        // Weapon firing rate limiter
        P.shootCD = Math.max(0, P.shootCD - 1);
        if ((keysRef.current["Space"] || mouseBtnRef.current) && P.shootCD === 0) {
          bulletsRef.current.push({ x: P.x, y: P.y - 32, vy: -BULLET_SPD, radius: 5, life: 1.0 });
          P.shootCD = SHOOT_CD_MAX;
          playShotSound();
        }

        // Bullet travel update
        for (let i = bulletsRef.current.length - 1; i >= 0; i--) {
          bulletsRef.current[i].y += bulletsRef.current[i].vy;
          bulletsRef.current[i].life -= 0.004;
          if (bulletsRef.current[i].y < -20 || bulletsRef.current[i].life <= 0) {
            bulletsRef.current.splice(i, 1);
          }
        }

        // OVNI Alien craft kinematic step
        const sizeOffset = window.innerWidth < 740 ? 24 : 30;
        for (let i = enemiesRef.current.length - 1; i >= 0; i--) {
          const e = enemiesRef.current[i];
          e.phase += 0.023;
          e.angle += e.angVel;
          if (phaseRef.current === 3) {
            e.spinAngle += e.spinSpeed;
          }
          e.x = e.baseX + Math.sin(e.phase) * e.amp;
          e.y += e.speed;

          if (e.y > window.innerHeight + sizeOffset + 15) {
            if (e.isCorrect) correctOnScrRef.current = false;
            enemiesRef.current.splice(i, 1);
            livesRef.current--;
            streakRef.current = 0;
            if (livesRef.current <= 0) {
              livesRef.current = 3;
            }
            updateLivesBar();
            addFeedback("VIDA PERDIDA!", "#ff4444", window.innerWidth / 2, window.innerHeight * 0.45);
          }
        }

        // Bullet vs OVNI space collision tests
        const bArray = bulletsRef.current;
        const eArray = enemiesRef.current;
        outer: for (let bi = bArray.length - 1; bi >= 0; bi--) {
          const b = bArray[bi];
          for (let ei = eArray.length - 1; ei >= 0; ei--) {
            const e = eArray[ei];
            const dx = b.x - e.x;
            const dy = b.y - e.y;
            if (dx * dx + dy * dy < (b.radius + e.radius) * (b.radius + e.radius)) {
              bArray.splice(bi, 1);
              if (e.isCorrect) {
                streakRef.current++;
                correctHitsRef.current++;

                // Launch boss fights
                if (correctHitsRef.current >= bossShipRef.current.nextAt && !bossShipRef.current.active) {
                  spawnBossShip();
                }

                const base = 100 * speedRef.current;
                const bonus = streakRef.current >= 3 ? Math.round(base * 1.5) : base;
                scoreRef.current += bonus;

                updateScoreAndSync(scoreRef.current, true);
                addFeedback(streakRef.current >= 3 ? `COMBO x${streakRef.current}! +${bonus}` : `+${bonus}`, "#22ff88", e.x, e.y - 50);
                burstParticles(e.x, e.y, 22, "#22ff88", 4.5);
                burstParticles(e.x, e.y, 10, "#ffffff", 2.5);
                playExplosionSound();

                eArray.splice(ei, 1);
                pickNewTarget();
              } else {
                streakRef.current = 0;
                wrongHitsRef.current++;

                if (targetRef.current) {
                  const targetVal = targetRef.current;
                  if (!wrongWordsRef.current.some((w) => w.pt === targetVal.pt)) {
                    wrongWordsRef.current.push(targetVal);
                    setWrongWordsList([...wrongWordsRef.current]);
                  }
                }

                scoreRef.current = Math.max(0, scoreRef.current - 50);
                updateScoreAndSync(scoreRef.current, false);
                addFeedback("ERRADO! -50", "#ff4400", e.x, e.y - 50);
                burstParticles(e.x, e.y, 10, "#ff4400", 3);

                const bb = document.getElementById("billboard");
                if (bb) {
                  bb.classList.remove("err");
                  void bb.offsetWidth;
                  bb.classList.add("err");
                }

                eArray.splice(ei, 1);
                if (e.isCorrect) {
                  correctOnScrRef.current = false;
                }
              }
              break outer;
            }
          }
        }

        // Spawn timer step
        spawnTimerRef.current++;
        const SI = Math.max(42, 115 - speedRef.current * 14);
        if (spawnTimerRef.current >= SI) {
          spawnTimerRef.current = 0;
          const maxNow = 4 + speedRef.current;
          if (!correctOnScrRef.current && eArray.length >= maxNow) {
            for (let i = 0; i < eArray.length; i++) {
              if (!eArray[i].isCorrect) {
                eArray.splice(i, 1);
                break;
              }
            }
          }
          if (eArray.length < maxNow && !bossShipRef.current.active) {
            spawnEnemy();
          }
        }

        // Particle dynamics
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.x += p.vx;
          p.y += p.vy;
          p.vx *= 0.95;
          p.vy *= 0.95;
          p.life -= p.decay;
          if (p.life <= 0) particlesRef.current.splice(i, 1);
        }

        // Score tagging floaters positioning
        for (let i = feedbacksRef.current.length - 1; i >= 0; i--) {
          feedbacksRef.current[i].y -= 1.3;
          feedbacksRef.current[i].life -= 0.017;
          if (feedbacksRef.current[i].life <= 0) feedbacksRef.current.splice(i, 1);
        }

        bossUpdate();

        // Canvas Redraw Sequence
        drawGameCanvas();
        syncState();
      } else if (stateRef.current === "inter") {
        // Redraw passive background during result pause
        drawPassiveBackground();
      } else {
        // Menu or Selector screens passive star sweep
        const stars = starsRef.current;
        for (let i = 0; i < stars.length; i++) {
          stars[i].y += stars[i].spd * 0.45;
          if (stars[i].y > window.innerHeight) {
            stars[i].y = 0;
            stars[i].x = Math.random() * window.innerWidth;
          }
        }
        drawPassiveBackground();
      }

      animId = requestAnimationFrame(gameLoop);
    };

    animId = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const updateLivesBar = () => {
    setLives(livesRef.current);
  };

  const drawPassiveBackground = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#00060e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawStars(ctx, starsRef.current, frameRef.current);
  };

  const drawGameCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.fillStyle = "#00060e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Draw active star fields
    drawStars(ctx, starsRef.current, frameRef.current);

    if (phaseRef.current === 2) {
      const nStars = nebulaStarsRef.current;
      for (let i = 0; i < nStars.length; i++) {
        nStars[i].y += nStars[i].spd * (0.3 + speedRef.current * 0.12);
        if (nStars[i].y > canvas.height + 4) {
          nStars[i].y = -4;
          nStars[i].x = Math.random() * canvas.width;
        }
      }
      drawNebulaStars(ctx, nStars, frameRef.current);
    }

    if (phaseRef.current === 3) {
      const gStars = goldStarsRef.current;
      for (let i = 0; i < gStars.length; i++) {
        gStars[i].y += gStars[i].spd * (0.3 + speedRef.current * 0.12);
        if (gStars[i].y > canvas.height + 4) {
          gStars[i].y = -4;
          gStars[i].x = Math.random() * canvas.width;
        }
      }
      drawGoldStars(ctx, gStars, frameRef.current);
    }

    // Interactive lower ground field lines
    const lineY = playerRef.current.baseY + 18;
    const gg = ctx.createLinearGradient(0, lineY, 0, canvas.height);
    if (phaseRef.current === 3) {
      gg.addColorStop(0, "rgba(260, 80, 0, 0.18)");
      gg.addColorStop(1, "rgba(100, 50, 0, 0)");
    } else if (phaseRef.current === 2) {
      gg.addColorStop(0, "rgba(100, 0, 200, 0.18)");
      gg.addColorStop(1, "rgba(60, 0, 120, 0)");
    } else {
      gg.addColorStop(0, "rgba(0, 140, 255, 0.15)");
      gg.addColorStop(1, "rgba(0, 80, 180, 0)");
    }
    ctx.fillStyle = gg;
    ctx.fillRect(0, lineY, canvas.width, canvas.height - lineY);

    ctx.save();
    ctx.setLineDash([12, 8]);
    ctx.strokeStyle =
      phaseRef.current === 3
        ? "rgba(255,160,20,0.22)"
        : phaseRef.current === 2
        ? "rgba(170,68,255,0.22)"
        : "rgba(0,180,255,0.2)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, lineY + 2);
    ctx.lineTo(canvas.width, lineY + 2);
    ctx.stroke();
    ctx.restore();

    // Spawned interactive enemies
    for (let i = 0; i < enemiesRef.current.length; i++) {
      drawEnemy(ctx, enemiesRef.current[i], frameRef.current, phaseRef.current);
    }

    // Dual active bullets
    const bullets = bulletsRef.current;
    for (let i = 0; i < bullets.length; i++) {
      const b = bullets[i];
      ctx.save();
      ctx.globalAlpha = b.life;
      ctx.fillStyle = "#00ffee";
      ctx.shadowColor = "#00ffee";
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Star physics explosion particles
    const particles = particlesRef.current;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Active jet rendering
    drawF15(ctx, playerRef.current, frameRef.current);

    // active boss ship
    drawBoss(ctx, bossShipRef.current, frameRef.current);

    // Cockpit dashboard instrumentation panel
    drawCockpitDashboard(
      ctx,
      playerRef.current,
      speedRef.current,
      timeLeftRef.current,
      livesRef.current,
      wrongHitsRef.current,
      enemiesRef.current,
      canvas.width,
      canvas.height,
      frameRef.current
    );

    // Floating feedback popup tags
    drawFeedbacks(ctx, feedbacksRef.current);

    // Phase transition active text announcements
    if (phaseAnnounce > 0) {
      setPhaseAnnounce((prev) => prev - 1);
      const alpha = phaseAnnounce > 120 ? 1 : phaseAnnounce / 120;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 60px Courier New";

      if (phaseRef.current === 3) {
        ctx.fillStyle = "#ffaa00";
        ctx.shadowColor = "#ff7700";
        ctx.shadowBlur = 44;
        ctx.fillText("FASE 3", canvas.width / 2, canvas.height / 2 - 28);
        ctx.font = "bold 20px Courier New";
        ctx.fillStyle = "#ffdd88";
        ctx.shadowColor = "#ffaa00";
        ctx.shadowBlur = 20;
        ctx.fillText("Flash Cards", canvas.width / 2, canvas.height / 2 + 22);
      } else {
        ctx.fillStyle = "#cc66ff";
        ctx.shadowColor = "#aa44ff";
        ctx.shadowBlur = 40;
        ctx.fillText("FASE 2", canvas.width / 2, canvas.height / 2 - 28);
        ctx.font = "bold 20px Courier New";
        ctx.fillStyle = "#ffaaff";
        ctx.shadowColor = "#cc88ff";
        ctx.shadowBlur = 18;
        ctx.fillText("Vocabulario Contextual", canvas.width / 2, canvas.height / 2 + 22);
      }
      ctx.restore();
    }

    // Mothership announcement warnings
    if (bossAnnounce > 0) {
      setBossAnnounce((prev) => prev - 1);
      const alphaVal = bossAnnounce > 80 ? 1 : bossAnnounce / 80;
      ctx.save();
      ctx.globalAlpha = alphaVal;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 52px Courier New";
      ctx.fillStyle = "#ff8800";
      ctx.shadowColor = "#ff5500";
      ctx.shadowBlur = 36;
      ctx.fillText("⚠ BOSS! ⚠", canvas.width / 2, canvas.height / 2 - 20);
      ctx.font = "bold 16px Courier New";
      ctx.fillStyle = "#ffcc88";
      ctx.shadowColor = "#ff8800";
      ctx.shadowBlur = 16;
      ctx.fillText("Complete a expressao idiomatica!", canvas.width / 2, canvas.height / 2 + 22);
      ctx.restore();
    }

    // Active score multiplier loop combo streaks
    if (streakRef.current >= 3) {
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = "#ffcc00";
      ctx.shadowColor = "#ffcc00";
      ctx.shadowBlur = 14;
      ctx.font = "bold 13px Courier New";
      ctx.fillText(`COMBO x${streakRef.current} +50%!`, canvas.width / 2, (window.innerWidth < 740 ? 200 : 230) + 12);
      ctx.globalAlpha = 1.0;
    }
  };

  // Resize canvas safely
  const handleResize = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const baseMarg = window.innerWidth < 740 ? 100 : 85;
    playerRef.current.baseY = canvas.height - baseMarg;
    if (!playerRef.current.maneuver) {
      playerRef.current.y = playerRef.current.baseY;
    }
  };

  useEffect(() => {
    window.addEventListener("resize", handleResize);
    handleResize();

    // Initialize parallax objects
    const sList = [];
    for (let i = 0; i < 220; i++) {
      sList.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: Math.random() * 1.6 + 0.3,
        a: 0.2 + Math.random() * 0.7,
        tw: Math.random() * Math.PI * 2,
        spd: 0.06 + Math.random() * 0.18,
      });
    }
    starsRef.current = sList;

    // Phase 2 color elements
    const cList = [];
    const nebulaColors = ["#ff44ff", "#6644ff", "#44aaff", "#aa44ff", "#44ffcc", "#ff4488"];
    for (let i = 0; i < 100; i++) {
      cList.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.8 + Math.random() * 3.5,
        color: nebulaColors[Math.floor(Math.random() * nebulaColors.length)],
        tw: Math.random() * Math.PI * 2,
        spd: 0.04 + Math.random() * 0.12,
        pulse: 0.4 + Math.random() * 0.6,
      });
    }
    nebulaStarsRef.current = cList;

    // Phase 3 shiny gold elements
    const gList = [];
    const goldColors = ["#ffaa00", "#ffcc44", "#ff8800", "#ffdd88", "#ffd000", "#ff6600"];
    for (let i = 0; i < 110; i++) {
      gList.push({
        x: Math.random() * window.innerWidth,
        y: Math.random() * window.innerHeight,
        r: 0.7 + Math.random() * 3.2,
        color: goldColors[Math.floor(Math.random() * goldColors.length)],
        tw: Math.random() * Math.PI * 2,
        spd: 0.04 + Math.random() * 0.14,
        pulse: 0.3 + Math.random() * 0.7,
      });
    }
    goldStarsRef.current = gList;

    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // --- Vocabulary custom parser core ---
  const parseInputField1 = (val: string) => {
    const list: VocabItem[] = [];
    const lines = val.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith("#")) continue;
      const parts = line.split("=");
      if (parts.length >= 2) {
        const en = parts[0].trim();
        const pt = parts[1].trim();
        if (en && pt) list.push({ pt, en });
      }
    }
    return list;
  };

  const parseInputField2 = (val: string) => {
    const list: VocabItem[] = [];
    const lines = val.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line || line.startsWith("#")) continue;
      const parts = line.split("=");
      if (parts.length === 2) {
        const en = parts[0].trim();
        const pt = parts[1].trim();
        if (en && pt) list.push({ pt, en, ptFrase: "", enigma: "" });
      } else if (parts.length === 3) {
        const en = parts[0].trim();
        const pt = parts[1].trim();
        const ptF = parts[2].trim();
        if (en && pt) list.push({ pt, en, ptFrase: ptF, enigma: "" });
      } else if (parts.length >= 4) {
        const en = parts[0].trim();
        const pt = parts[1].trim();
        const ptF = parts[2].trim();
        const enKey = parts[3].trim();
        if (en && pt) list.push({ pt, en, ptFrase: ptF, enigma: enKey });
      }
    }
    return list;
  };

  const handleApplyCustomVocab = () => {
    const words = parseInputField1(vocabInput1);
    const phrases = parseInputField2(vocabInput2);

    if (words.length + phrases.length === 0) {
      setVocabMsg("Nenhum vocabulario encontrado. Verifique os paineis.");
      return;
    }

    const wText = words.length > 0 ? `${words.length} palavra${words.length > 1 ? "s" : ""}` : "";
    const pText = phrases.length > 0 ? `${phrases.length} frase${phrases.length > 1 ? "s" : ""}` : "";
    setVocabMsg(`OK: ${[wText, pText].filter(Boolean).join(" + ")}. Inicie a missao!`);

    vocabPhase1BaseRef.current = words.length > 0 ? words : VOCAB_DEFAULT;
    vocabPhase2CustomRef.current = phrases.length > 0 ? phrases : null;

    try {
      localStorage.setItem("ufoVocab", JSON.stringify({ words, phrases }));
    } catch (e) {}
  };

  const handleResetVocab = () => {
    vocabPhase1BaseRef.current = VOCAB_DEFAULT;
    vocabPhase2CustomRef.current = null;
    wordPoolRef.current = [];
    setVocabInput1("");
    setVocabInput2("");
    setVocabMsg(`Vocabulario padrao restaurado (${VOCAB_DEFAULT.length} palavras).`);
    try {
      localStorage.removeItem("ufoVocab");
    } catch (e) {}
  };

  const handleLoadFromGithub = async (targetPhase: 1 | 2) => {
    if (!githubUrl) {
      setVocabMsg("Por favor, cole um link válido do GitHub.");
      return;
    }

    let url = githubUrl.trim();
    // Convert generic GitHub blob URL format to raw raw.githubusercontent.com format automatically
    if (url.includes("github.com") && !url.includes("raw.githubusercontent.com")) {
      url = url
        .replace("github.com", "raw.githubusercontent.com")
        .replace("/blob/", "/");
    }

    setIsFetchingGithub(true);
    setVocabMsg("Baixando arquivo do GitHub...");

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Status HTTP: ${response.status}`);
      }
      const text = await response.text();
      if (!text || text.trim() === "") {
        throw new Error("O arquivo obtido está vazio.");
      }
      
      if (targetPhase === 1) {
        setVocabInput1(text);
        setVocabMsg("✓ Carregado com sucesso na FASE 1 - PALAVRAS! Lembra-te de clicar em 'Aplicar Vocabulario'.");
      } else {
        setVocabInput2(text);
        setVocabMsg("✓ Carregado com sucesso na FASE 2 - FRASES! Lembra-te de clicar em 'Aplicar Vocabulario'.");
      }
    } catch (err: any) {
      console.error(err);
      setVocabMsg(`Erro ao ler GitHub: ${err.message || err}. Certifique-se de que o repositório seja PÚBLICO.`);
    } finally {
      setIsFetchingGithub(false);
    }
  };

  // Copy AI Prompt handler
  const handleCopyPrompt = () => {
    const el = document.getElementById("promptText") as HTMLTextAreaElement | null;
    if (!el) return;
    if (navigator.clipboard) {
      navigator.clipboard
        .writeText(el.value)
        .then(() => {
          setPromptCopied(true);
          setTimeout(() => setPromptCopied(false), 2000);
        })
        .catch(() => {
          el.select();
          document.execCommand("copy");
          setPromptCopied(true);
          setTimeout(() => setPromptCopied(false), 2000);
        });
    } else {
      el.select();
      document.execCommand("copy");
      setPromptCopied(true);
      setTimeout(() => setPromptCopied(false), 2000);
    }
  };

  // --- Navigation actions ---
  const handleConfirmPilotName = () => {
    const nm = playerName.trim().toUpperCase().replace(/[^A-Za-z0-9 \-_]/g, "");
    if (!nm) return;
    setPlayerName(nm);
    localStorage.setItem("ufo_player_name", nm);
    setScreen("phase");
  };

  const handleActiveSpeedSelect = (level: number) => {
    setSpeedLevel(level);
    speedRef.current = level;
    for (let i = 0; i < enemiesRef.current.length; i++) {
      enemiesRef.current[i].speed = SPD_TBL[level] + enemiesRef.current[i].spdOff;
    }
  };

  const handleManeuverButtonDown = (e: any) => {
    e.preventDefault();
    keysRef.current["ArrowUp"] = true;
  };

  const handleManeuverButtonUp = (e: any) => {
    e.preventDefault();
    keysRef.current["ArrowUp"] = false;
  };

  const getBestPhaseScore = (ph: number) => {
    return parseInt(localStorage.getItem(`ufo_best_p${ph}`) || "0", 10);
  };

  const saveBestPhaseScore = (ph: number, sc: number) => {
    if (sc > getBestPhaseScore(ph)) {
      localStorage.setItem(`ufo_best_p${ph}`, String(sc));
    }
  };

  const checkUnlockedPhase = (ph: number) => {
    if (ph === 1) return true;
    if (ph === 2) return getBestPhaseScore(1) >= 300;
    if (ph === 3) return getBestPhaseScore(2) >= 500;
    return false;
  };

  const toggleFullScreen = () => {
    const el = document.documentElement;
    const isFS = document.fullscreenElement || (document as any).webkitFullscreenElement;
    if (!isFS) {
      const rq = el.requestFullscreen || (el as any).webkitRequestFullscreen || (el as any).mozRequestFullScreen;
      if (rq) rq.call(el);
    } else {
      const ex = document.exitFullscreen || (document as any).webkitExitFullscreen || (document as any).mozCancelFullScreen;
      if (ex) ex.call(document);
    }
  };

  // --- Trigger Start actions ---
  const launchGameAtPhase = (levelPhase: number) => {
    if (!checkUnlockedPhase(levelPhase)) return;

    // Reset loop variables
    const baseMarg = window.innerWidth < 740 ? 100 : 85;
    playerRef.current = {
      x: window.innerWidth / 2,
      y: window.innerHeight - baseMarg,
      baseY: window.innerHeight - baseMarg,
      vx: 0,
      shootCD: 0,
      maneuver: null,
    };

    mouseXRef.current = window.innerWidth / 2;
    mouseLastMoveRef.current = -120;
    mouseBtnRef.current = false;

    scoreRef.current = 0;
    activePhaseStartScoreRef.current = 0;
    livesRef.current = 3;
    frameRef.current = 0;
    spawnTimerRef.current = 0;
    correctHitsRef.current = 0;
    wrongHitsRef.current = 0;
    wrongWordsRef.current = [];
    setWrongWordsList([]);
    streakRef.current = 0;
    frameClockRef.current = 0;
    timeLeftRef.current = GAME_SEC;

    phaseRef.current = levelPhase;
    setPhase(levelPhase);
    setPhaseAnnounce(0);
    setHintVisible(true);

    const bbLbl = document.getElementById("bbLabel");
    if (bbLbl) bbLbl.textContent = levelPhase === 3 ? "ACERTE O CARTÃO CORRETO" : "ENCONTRE A TRADUCAO EM INGLES";

    const customWords = parseInputField1(vocabInput1);
    vocabPhase1BaseRef.current = customWords.length > 0 ? customWords : VOCAB_DEFAULT;

    bulletsRef.current = [];
    enemiesRef.current = [];
    particlesRef.current = [];
    feedbacksRef.current = [];
    wordPoolRef.current = [];

    bossShipRef.current = {
      active: false,
      x: 0,
      y: -200,
      targetY: 0,
      health: 3,
      maxHealth: 3,
      idiom: null,
      optionShips: [],
      timer: 0,
      maxTimer: 1400,
      enterDone: false,
      angle: 0,
      flashTimer: 0,
      nextAt: 8,
    };
    setBossAnnounce(0);

    ensureEngine();

    for (let i = 0; i < 3; i++) {
      spawnEnemy();
      if (enemiesRef.current.length > 0) {
        enemiesRef.current[enemiesRef.current.length - 1].y = -(window.innerWidth < 740 ? 24 : 30) - 20 - i * 110;
      }
    }

    setScreen("playing");
    setEngineActive(true);
    pickNewTarget();
    syncState();
  };

  const showInterScreen = () => {
    setScreen("inter");
    setEngineActive(false);
    saveBestPhaseScore(phaseRef.current, scoreRef.current - activePhaseStartScoreRef.current);
  };

  const handleAcceptNextPhase = () => {
    if (phaseRef.current === 1) {
      phaseRef.current = 2;
      setPhase(2);
      activePhaseStartScoreRef.current = scoreRef.current;
      timeLeftRef.current = GAME_SEC;
      frameClockRef.current = 0;

      const f2Custom = vocabPhase2CustomRef.current;
      const vocabOption = f2Custom ? f2Custom : VOCAB_PHASE2;
      vocabPhase1BaseRef.current = vocabOption;

      wordPoolRef.current = [];
      enemiesRef.current = [];
      correctOnScrRef.current = false;
      ensureEngine();

      const bbLbl = document.getElementById("bbLabel");
      if (bbLbl) bbLbl.textContent = "ENCONTRE A FRASE EM INGLES";
      setHintVisible(true);
      pickNewTarget();
      setPhaseAnnounce(150);
      setScreen("playing");
    } else if (phaseRef.current === 2) {
      phaseRef.current = 3;
      setPhase(3);
      activePhaseStartScoreRef.current = scoreRef.current;
      timeLeftRef.current = GAME_SEC;
      frameClockRef.current = 0;

      const customWords = parseInputField1(vocabInput1);
      vocabPhase1BaseRef.current = customWords.length > 0 ? customWords : VOCAB_DEFAULT;

      wordPoolRef.current = [];
      enemiesRef.current = [];
      correctOnScrRef.current = false;
      ensureEngine();

      const bbLbl = document.getElementById("bbLabel");
      if (bbLbl) bbLbl.textContent = "ACERTE O CARTÃO CORRETO";
      setHintVisible(false);
      pickNewTarget();
      setPhaseAnnounce(150);
      setScreen("playing");
    }
  };

  const endTheGame = (reason: "timeout" | "victory") => {
    setScreen("gameover");
    stopEngine();
    saveBestPhaseScore(phaseRef.current, scoreRef.current - activePhaseStartScoreRef.current);
    syncState();
  };

  // Format countdown text helper
  const formatTimeMinutes = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins < 10 ? "0" : ""}${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <div className="relative w-full h-screen overflow-hidden select-none bg-black">
      <canvas ref={canvasRef} id="c" className="absolute inset-0 block w-full h-full" />

      {/* MOBILE COMBAT ATAQUE TRIGGER */}
      {isMobile && currentScreen === "playing" && (
        <button
          id="maneuverBtn"
          className="flex flex-col items-center justify-center pointer-events-auto"
          onTouchStart={handleManeuverButtonDown}
          onTouchEnd={handleManeuverButtonUp}
          onTouchCancel={handleManeuverButtonUp}
          style={{ display: "flex" }}
        >
          <span>↑</span>
          <span className="text-[9px] tracking-wider leading-none mt-1">ATAQUE</span>
        </button>
      )}

      {/* TOPBAR HUD */}
      {currentScreen === "playing" && (
        <div id="topbar" className="pointer-events-auto">
          <div className="tb-grp">
            <button className="tb-btn text-[#0ff] font-bold" id="fsBtn" onClick={toggleFullScreen} title="Tela Cheia (F)">
              ⛶
            </button>
            <div className="hud-it">
              <span className="hud-lb">PONTOS</span>
              <span className="hud-vl" id="scoreVal">
                {score}
              </span>
            </div>
            <div className="hud-it">
              <span className="hud-lb">VIDAS</span>
              <span className="hud-vl" id="livesVal" style={{ color: lives <= 1 ? "#ff4444" : "#f44" }}>
                {"♥".repeat(Math.max(0, lives)) || "X"}
              </span>
            </div>
          </div>

          <div className="tb-center">
            <div className="stat-box">
              <span className="stat-lb">TEMPO</span>
              <span className={`stat-vl ${timeLeft <= 30 ? "danger text-[#f44]" : "text-[#0ff]"}`} id="timerVal">
                {formatTimeMinutes(timeLeft)}
              </span>
            </div>
            <div className="stat-sep" />
            <div className="stat-box">
              <span className="stat-lb">ACERTOS</span>
              <span className="stat-vl text-[#22ff88]" style={{ textShadow: "0 0 10px #22ff88" }}>
                {correctHits}
              </span>
            </div>
            <div className="stat-sep" />
            <div className="stat-box">
              <span className="stat-lb">ERROS</span>
              <span className="stat-vl text-[#ff4444]" style={{ textShadow: "0 0 10px #ff4444" }}>
                {wrongHits}
              </span>
            </div>
          </div>

          <div className="tb-grp">
            <div id="speedRow">
              <span className="spd-lb">VEL</span>
              {[1, 2, 3, 4, 5].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => handleActiveSpeedSelect(lvl)}
                  className={`spd-btn ${speedLevel === lvl ? "active" : ""}`}
                >
                  {lvl}
                </button>
              ))}
            </div>
            <button className="tb-btn ml-1" id="sndBtn" title="Configurar Sons" onClick={() => setShowSoundsPanel(!showSoundsPanel)}>
              ♬
            </button>
          </div>
        </div>
      )}

      {/* AUDIO CONFIG PANEL */}
      {showSoundsPanel && currentScreen === "playing" && (
        <div id="sndPanel" style={{ display: "block" }} className="pointer-events-auto">
          <div className="snd-title">CONFIGURACAO DE SOM</div>
          <label className="snd-row">
            <span>Tiro</span>
            <input type="checkbox" checked={soundShot} onChange={(e) => setSoundShot(e.target.checked)} />
          </label>
          <label className="snd-row">
            <span>Motor do F-15</span>
            <input
              type="checkbox"
              checked={soundEngine}
              onChange={(e) => {
                setSoundEngine(e.target.checked);
                if (!e.target.checked && engineNodesRef.current) {
                  engineNodesRef.current.master.gain.value = 0;
                }
              }}
            />
          </label>
          <label className="snd-row">
            <span>Explosão Alienígena</span>
            <input type="checkbox" checked={soundExplosion} onChange={(e) => setSoundExplosion(e.target.checked)} />
          </label>
        </div>
      )}

      {/* BILLBOARD TRANSLATION FLASH CARD */}
      {currentScreen === "playing" && (
        <div id="billboard" style={{ display: "block" }}>
          <div id="bbTopRow">
            <span className="bb-lb" id="bbLabel">
              {phase === 3 ? "ACERTE O CARTÃO CORRETO" : "ENCONTRE A TRADUCAO EM INGLES"}
            </span>
            <button
              id="bbHintToggle"
              onClick={() => {
                setHintVisible(!hintVisible);
                applyHintVisibility(phase);
              }}
              className="pointer-events-auto"
              style={{ display: phase === 2 ? "inline-block" : "none" }}
            >
              DICA
            </button>
          </div>
          <div id="bbWord">{targetWord ? targetWord.pt.toUpperCase() : "---"}</div>
          <div id="bbPhrase" style={{ opacity: hintVisible ? 1 : 0, visibility: hintVisible ? "visible" : "hidden" }}>
            {targetWord ? (targetWord.ptFrase ? `"${targetWord.ptFrase}"` : `"${targetWord.en}"`) : ""}
          </div>
        </div>
      )}

      {/* SCREEN 1: IDENTIFY PILOT */}
      {currentScreen === "name" && (
        <div className="screen" id="nameScreen">
          <div className="bento-hero-wrap">
            <div className="bento-glow-spot" />
            <h1>★ UFO INVASION ★</h1>
            <div className="sub">IDENTIFIQUE SEU PILOTO</div>
            <input
              type="text"
              className="pilot-input"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="SEU NOME"
              maxLength={16}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirmPilotName();
              }}
            />
            <button className="btn" onClick={handleConfirmPilotName}>
              CONFIRMAR
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 2: PHASE SELECTION */}
      {currentScreen === "phase" && (
        <div className="screen" id="phaseScreen">
          <h1>★ UFO INVASION ★</h1>
          <div id="pilotBadge">PILOTO: {playerName || "???"}</div>
          <div className="sub !mb-0">SELECIONE A FASE</div>

          <div className="phase-formation flex gap-4 md:gap-8 items-end my-4 md:my-6">
            {/* PHASE 1 */}
            <div className="phase-card" onClick={() => launchGameAtPhase(1)}>
              <canvas
                id="pcanvas1"
                width={80}
                height={100}
                ref={(el) => {
                  if (el) {
                    const ctx = el.getContext("2d");
                    if (ctx) drawMiniF15(ctx, 80, 100, "#5599bb", false);
                  }
                }}
              />
              <div className="phase-num">I</div>
              <div className="phase-pname text-[8px] tracking-wider text-cyan-300">VOCABULÁRIO</div>
              <div className="phase-best text-[10px] text-cyan-200">{`MELHOR: ${getBestPhaseScore(1)} pts`}</div>
              <div className="phase-play-btn">▶ JOGAR</div>
            </div>

            {/* PHASE 2 */}
            <div className={`phase-card ph2 ${!checkUnlockedPhase(2) ? "locked" : ""}`} onClick={() => launchGameAtPhase(2)}>
              <canvas
                id="pcanvas2"
                width={80}
                height={100}
                ref={(el) => {
                  if (el) {
                    const ctx = el.getContext("2d");
                    if (ctx) drawMiniF15(ctx, 80, 100, "#aa44ff", !checkUnlockedPhase(2));
                  }
                }}
              />
              <div className="phase-num">II</div>
              <div className="phase-pname text-[8px] tracking-wider text-purple-300">FRASES</div>
              {checkUnlockedPhase(2) ? (
                <>
                  <div className="phase-best text-[10px] text-purple-200">{`MELHOR: ${getBestPhaseScore(2)} pts`}</div>
                  <div className="phase-play-btn">▶ JOGAR</div>
                </>
              ) : (
                <div className="phase-lock-txt text-gray-400">
                  🔒
                  <br />
                  FASE 1: {getBestPhaseScore(1)}/300 pts
                </div>
              )}
            </div>

            {/* PHASE 3 */}
            <div className={`phase-card ph3 ${!checkUnlockedPhase(3) ? "locked" : ""}`} onClick={() => launchGameAtPhase(3)}>
              <canvas
                id="pcanvas3"
                width={80}
                height={100}
                ref={(el) => {
                  if (el) {
                    const ctx = el.getContext("2d");
                    if (ctx) drawMiniF15(ctx, 80, 100, "#ff8800", !checkUnlockedPhase(3));
                  }
                }}
              />
              <div className="phase-num">III</div>
              <div className="phase-pname text-[8px] tracking-wider text-orange-400">FLASH CARDS</div>
              {checkUnlockedPhase(3) ? (
                <>
                  <div className="phase-best text-[10px] text-orange-200">{`MELHOR: ${getBestPhaseScore(3)} pts`}</div>
                  <div className="phase-play-btn">▶ JOGAR</div>
                </>
              ) : (
                <div className="phase-lock-txt text-gray-400">
                  🔒
                  <br />
                  FASE 2: {getBestPhaseScore(2)}/500 pts
                </div>
              )}
            </div>
          </div>

          <button className="phase-menu-link" onClick={() => setScreen("menu")}>
            ⚙ CONFIGURAR VOCABULÁRIO
          </button>
        </div>
      )}

      {/* SCREEN 3: MENU / CUSTOM RULES */}
      {currentScreen === "menu" && (
        <div className="screen" id="menuScreen">
          <h1 className="!text-[28px] md:!text-[44px]">★ UFO INVASION ★</h1>
          <div className="sub !mb-4">
            Destrua a nave com a traducao correta!
            <br />
            Sobreviva 3 minutos e acerte o maximo!
          </div>

          {/* AI GENERATOR PANEL */}
          <div id="promptPanel" className="pointer-events-auto">
            <div id="promptHeader" onClick={() => setIsPromptOpen(!isPromptOpen)}>
              <span id="promptHeaderLabel">♦ PROMPT PARA IA — GERAR VOCABULARIO ♦</span>
              <span id="promptToggleIcon" className={isPromptOpen ? "open" : ""}>
                ▶
              </span>
            </div>
            <div id="promptBody" className={isPromptOpen ? "open" : ""}>
              <textarea
                id="promptText"
                readOnly
                value={`Você receberá um texto em inglês. Sua tarefa é gerar duas estruturas:

1. Tradução linha a linha:
   - Para cada frase ou verso do texto, escreva primeiro em inglês e depois coloque o sinal de igual (=) seguido da tradução em português.
   - Exemplo:
     Can't Take My Eyes Off You = Não consigo tirar meus olhos de você

2. Vocabulário extraído:
   - Liste 50 palavras relevantes retiradas do mesmo texto.
   - Para cada palavra, escreva primeiro em inglês e depois coloque o sinal de igual (=) seguido da tradução em português.
   - Exemplo:
     Eyes = Olhos
     Love = Amor
     Baby = Querida

Texto: [cole aqui o texto selecionado]`}
              />
              <div className="prompt-copy-row">
                <span id="promptCopyMsg" className={`prompt-copy-msg ${promptCopied ? "opacity-100" : "opacity-0"}`}>
                  Copiado!
                </span>
                <button className="pbtn" onClick={handleCopyPrompt}>
                  ❏ Copiar prompt
                </button>
              </div>
            </div>
          </div>

          {/* CONTROL MATRIX */}
          <table className="ctrl">
            <tbody>
              <tr>
                <td className="k">TOQUE</td>
                <td className="d">Arraste para mover, segure para atirar</td>
              </tr>
              <tr>
                <td className="k">↑ ATAQUE</td>
                <td className="d">Botao de investida parabolica (celular)</td>
              </tr>
              <tr>
                <td className="k">MOUSE</td>
                <td className="d">Mover F-15 (segue o cursor)</td>
              </tr>
              <tr>
                <td className="k">CLIQUE ESQ</td>
                <td className="d">Atirar</td>
              </tr>
              <tr>
                <td className="k">A / Seta Esq</td>
                <td className="d">Mover F-15 para esquerda</td>
              </tr>
              <tr>
                <td className="k">D / Seta Dir</td>
                <td className="d">Mover F-15 para direita</td>
              </tr>
              <tr>
                <td className="k">W / Seta Cima</td>
                <td className="d">Investida parabolica (arco)</td>
              </tr>
              <tr>
                <td className="k">ESPACO</td>
                <td className="d">Atirar</td>
              </tr>
            </tbody>
          </table>

          {/* DIALOG CUSTOM FIELDS */}
          <div id="vocabSection" className="pointer-events-auto flex flex-col gap-4">
            {/* CARREGAR DO GITHUB BENTO PANEL */}
            <div className="vocab-panel !border-[#222] !bg-[#111] p-4 flex flex-col gap-3">
              <div className="text-gray-400 text-[10px] font-extrabold uppercase tracking-widest flex items-center justify-between">
                <span>✦ CAPTURAR DIRETAMENTE DO GITHUB</span>
                <span className="text-[9px] text-[#ffaa00] font-mono">Formato: Chave = Valor</span>
              </div>
              <div className="flex gap-2 flex-col sm:flex-row">
                <input
                  type="text"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="Cole o link do seu arquivo aqui (ex: https://github.com/.../vocab.txt)"
                  className="flex-1 bg-[#1a1a1a] text-white placeholder-gray-600 border border-[#2d2d30] rounded-xl px-4 py-2.5 text-xs outline-none focus:border-blue-500 transition-all font-mono"
                />
                <div className="flex gap-2">
                  <button
                    className="vbtn flex-1 sm:flex-none uppercase text-[10px] font-bold whitespace-nowrap !bg-blue-600/90 !border-blue-500 hover:!bg-blue-600 text-white active:scale-95 duration-100"
                    disabled={isFetchingGithub}
                    onClick={() => handleLoadFromGithub(1)}
                  >
                    {isFetchingGithub ? "Carregando..." : "➔ Fase 1"}
                  </button>
                  <button
                    className="vbtn flex-1 sm:flex-none uppercase text-[10px] font-bold whitespace-nowrap !bg-purple-600/90 !border-purple-500 hover:!bg-purple-600 text-white active:scale-95 duration-100"
                    disabled={isFetchingGithub}
                    onClick={() => handleLoadFromGithub(2)}
                  >
                    {isFetchingGithub ? "Carregando..." : "➔ Fase 2"}
                  </button>
                </div>
              </div>
              <p className="text-[9px] text-gray-500 leading-normal">
                Suporta links de navegação comuns ou URLs <span className="font-semibold text-gray-400">Raw</span>. Certifique-se de que o arquivo esteja em um repositório público! Elas serão importadas para a caixa de texto abaixo.
              </p>
            </div>

            <div className="vocab-panels">
              <div className="vocab-panel">
                <div className="vocab-title">♦ FASE 1 — PALAVRAS ♦</div>
                <textarea
                  className="vocab-textarea"
                  value={vocabInput1}
                  onChange={(e) => setVocabInput1(e.target.value)}
                  placeholder={`# UFO mostra a palavra EN, billboard mostra PT\nApple = Maca\nDog = Cachorro\nChair = Cadeira\nWater = Agua\nBook = Livro`}
                />
                <div className="text-[9px] text-[#0cc] opacity-60 text-center">UFO mostra EN | Billboard mostra PT</div>
              </div>

              <div className="vocab-panel p2">
                <div className="vocab-title">♦ FASE 2 — FRASES ♦</div>
                <textarea
                  className="vocab-textarea"
                  value={vocabInput2}
                  onChange={(e) => setVocabInput2(e.target.value)}
                  placeholder={`# Frase EN = Palavra PT = Frase PT = Chave EN\nPlease bring my bill = Conta = Por favor traga minha conta = bill\nCan I see the menu = Cardapio = Posso ver o cardapio = menu`}
                />
                <div className="text-[9px] text-purple-400 opacity-60 text-center">Frase EN = PT = Frase PT = Chave</div>
              </div>
            </div>

            <div className="vocab-btns mt-3">
              <button className="vbtn" onClick={handleApplyCustomVocab}>
                Aplicar Vocabulario
              </button>
              <button className="vbtn vbtn-reset" onClick={handleResetVocab}>
                Restaurar Padrao
              </button>
            </div>
            <div id="vocabMsg" className="mt-1 text-center font-mono">
              {vocabMsg}
            </div>
          </div>

          <div className="flex gap-4 items-center mt-3 justify-center">
            <button className="back-btn !m-0" onClick={() => setScreen("phase")}>
              ◀ VOLTAR
            </button>
            <button className="btn" onClick={() => launchGameAtPhase(1)}>
              INICIAR MISSAO
            </button>
          </div>
        </div>
      )}

      {/* SCREEN 4: ROUND CLEAR INTERMISSION */}
      {currentScreen === "inter" && (
        <div className="screen" id="interScreen">
          <div className="bento-hero-wrap !max-w-xl">
            <div className="bento-glow-spot" />
            <h2>♦ FASE {phase} CONCLUÍDA ♦</h2>
            <div className="sub">RESULTADOS DA RODADA</div>

            <div className="inter-stats">
              <div className="inter-stat">
                <div className="lbl">TEMPO</div>
                <div className="val">{formatTimeMinutes(GAME_SEC - timeLeft)}</div>
              </div>
              <div className="inter-stat">
                <div className="lbl">ACERTOS</div>
                <div className="val green">{correctHits}</div>
              </div>
              <div className="inter-stat">
                <div className="lbl">ERROS</div>
                <div className="val red">{wrongHits}</div>
              </div>
            </div>

            <div id="interQuestion" className="text-[14px] text-gray-400 font-medium tracking-wide mb-6">
              Deseja continuar para a FASE {phase + 1}?
            </div>

            <div className="inter-btns">
              <button className="ibtn ibtn-yes" onClick={handleAcceptNextPhase}>
                ▶ SIM, FASE {phase + 1}
              </button>
              <button className="ibtn ibtn-no" onClick={() => endTheGame("victory")}>
                ■ ENCERRAR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SCREEN 5: GAME OVER / RESULTS */}
      {currentScreen === "gameover" && (
        <div className="screen" id="goScreen">
          <div className="bento-hero-wrap !max-w-md">
            <div className="bento-glow-spot" />
            <h1>★ UFO INVASION ★</h1>
            <div className="sub text-[14px] text-yellow-500 font-semibold tracking-wider uppercase mb-6">
              Missão Finalizada!
            </div>

            <div className="p-6 bg-[#1a1a1a] border border-[#2d2d30] rounded-[1.5rem] text-center w-full mb-6 relative overflow-hidden">
              <div className="text-[9px] text-[#ffaa00] tracking-widest uppercase mb-3 font-extrabold">RESUMO DAS LINHAS DE COMBATE</div>
              <div className="text-[11px] text-gray-500 tracking-widest uppercase">PONTOS OBTIDOS</div>
              <div className="text-[44px] font-bold font-mono text-white animate-pulse mb-3">
                {score}
              </div>

              <div className="flex justify-around items-center mt-4 pt-4 border-t border-[#27272a]">
                <div>
                  <div className="text-[10px] text-gray-500 tracking-wider">ACERTOS</div>
                  <div className="text-[28px] font-bold font-mono text-[#10b981]">{correctHits}</div>
                </div>
                <div className="w-px h-8 bg-[#2d2d30]" />
                <div>
                  <div className="text-[10px] text-gray-500 tracking-wider">ERROS</div>
                  <div className="text-[28px] font-bold font-mono text-[#ef4444]">{wrongHits}</div>
                </div>
              </div>
            </div>

            {/* PALAVRAS ERRADAS PARA REVISAR REVIEW PANEL */}
            <div
              id="goReview"
              className="p-4 bg-[#1a1a1a]/40 border border-[#2d2d30] rounded-xl mb-6 w-full max-h-[140px] overflow-y-auto pointer-events-auto"
            >
              <div className="text-[10px] text-red-300 tracking-widest text-center mb-3 font-semibold uppercase">CONCEITOS PARA REVISAR</div>
              {wrongWordsList.length === 0 ? (
                <div className="text-center font-mono text-[11px] text-gray-400 opacity-60">Nenhum erro registrado nesta missão! Excelente piloto.</div>
              ) : (
                <div className="space-y-1">
                  {wrongWordsList.map((item, idx) => (
                    <div key={idx} className="err-row flex justify-between items-center text-[13px]">
                      <span className="err-pt truncate max-w-[130px] pr-2">{item.pt}</span>
                      <span className="err-arr-pt select-none text-red-400">➔</span>
                      <span className="err-en truncate max-w-[130px] pl-2">{item.en}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div id="goPilot" className="text-[12px] text-cyan-400 font-mono tracking-widest mb-4 opacity-85">
              {playerName ? `PILOTO: ${playerName}` : ""}
            </div>

            <button className="btn pointer-events-auto" onClick={() => setScreen("phase")}>
              SELECIONAR FASE
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
