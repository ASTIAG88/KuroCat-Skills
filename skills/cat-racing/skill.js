// Meow Racers · 猫眯赛车 — Thehsy, MIT
(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrap = (x, size) => ((x % size) + size) % size;
  const TAU = Math.PI * 2;
  const { sin, cos, abs, round, floor } = Math;
  const shortTime = ms => {
    if (ms == null) return '--:--.---';
    const pad = (x, n = 2) => String(x).padStart(n, '0');
    const t = Math.max(0, round(ms));
    return pad(floor(t / 60000)) + ':' + pad(floor(t / 1000) % 60) + '.' + pad(t % 1000, 3);
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const api = window.KuroSkill;
  let english = false;
  const tr = (zh, en) => english ? en : zh;
  const nameOf = item => tr(item.zh, item.en);
  const garage = $('garage');
  const game = $('game');
  const panel = $('panel');
  const content = $('content');
  let race = null;

  const tracks = [
    {
      zh: '灯塔海湾', en: 'Beacon Bay', length: 1080,
      // Control points in map coordinates, resampled by arc length below.
      path: [[0,35], [60,35], [85,54], [114,54], [135,29], [126,5],
        [80,-11], [46,-2], [10,-14], [-20,-3], [-22,23]],
      sky: ['#168ff8', '#55d6ff', '#fffbc8'], grass: ['#69cd76', '#86dc74'],
      road: ['#657795', '#687b99'], kerb: '#ff4d43', fog: '#caefff', edge: '#fffce3',
      pads: [[.089, 2.2], [.415, -2.4], [.768, 1.8]]
    },
    {
      zh: '樱花山道', en: 'Sakura Pass', length: 1296,
      path: [[0,36], [42,36], [63,13], [83,32], [108,45], [133,30],
        [130,6], [110,-2], [102,-26], [73,-36], [36,-14], [4,-28], [-24,-14], [-28,15]],
      sky: ['#7777ea', '#ffb6cd', '#ffe7a8'], grass: ['#b3cc82', '#d6d98b'],
      road: ['#716e91', '#767296'], kerb: '#f14c80', fog: '#ffdfed', edge: '#ffeac8',
      pads: [[.054, -2.8], [.308, 1.8], [.595, -2.2], [.869, 1]]
    },
    {
      zh: '霓虹夜城', en: 'Neon City', length: 1512,
      path: [[0,37], [43,37], [61,16], [87,40], [113,39], [115,13], [139,3],
        [136,-25], [105,-40], [80,-15], [56,-40], [30,-36], [20,-10],
        [-8,-21], [-29,0], [-22,30]],
      sky: ['#121850', '#5033a8', '#fe79bd'], grass: ['#254586', '#2a4988'],
      road: ['#373965', '#3e4274'], kerb: '#ff4da0', fog: '#997fff', edge: '#72f9ff',
      pads: [[.053, 2.3], [.258, 0], [.491, -2.5], [.69, 1.7], [.93, -2]]
    },
    {
      zh: '书桌大作战', en: 'Desk Dash', length: 1188,
      path: [[0,34],[48,34],[78,8],[109,27],[137,11],[129,-19],[69,-27],
        [48,-3],[19,-5],[-8,-28],[-36,-21],[-36,17]],
      sky: ['#efa384','#ffdeab','#fff1c2'], grass: ['#e9a771','#efb783'],
      road: ['#756589','#7e6b8f'], kerb: '#ff7b53', fog: '#ffd7a3', edge: '#fff6c8',
      pads: [[.086,0],[.29,-2],[.50,2],[.73,0],[.88,-2.2]]
    }
  ];
  const cars = [
    {
      zh: '草莓闪电', en: 'Berry Bolt', type: ['均衡型', 'All-round'], number: '07',
      paint: ['#ff9071', '#ff433e', '#ce1635', '#8d1640'], trim: '#fff7da',
      top: 45, accel: 15.8, steer: 10.8, grip: 1, boost: 1.8
    },
    {
      zh: '薄荷旋风', en: 'Mint Drift', type: ['灵巧型', 'Agile'], number: '23',
      paint: ['#9bffe4', '#10d6c0', '#0388aa', '#1e4f76'], trim: '#fff198',
      top: 43.6, accel: 19.8, steer: 11.7, grip: 1.2, boost: 2.0
    },
    {
      zh: '星夜飞梭', en: 'Star Jet', type: ['极速型', 'Speed'], number: '88',
      paint: ['#a89bff', '#7757fb', '#5035bd', '#2f2668'], trim: '#6bfbff',
      top: 47.8, accel: 13.4, steer: 10.1, grip: .88, boost: 1.85
    }
  ];
  const cats = [
    { zh: '橘子', en: 'Mikan', fur: '#ffae45', light: '#ffcf68', shade: '#ec7430', mark: '#ca5726', bib: '#fff5da' },
    { zh: '乌米', en: 'Inky', fur: '#354262', light: '#52627a', shade: '#27334c', mark: '#1b2542', bib: '#fff5e9' },
    { zh: '奶芙', en: 'Mochi', fur: '#fffdfa', light: '#ffffff', shade: '#e0d1e2', mark: '#ffa046', bib: '#fffefa' },
    { zh: '银豆', en: 'Pip', fur: '#a8bad3', light: '#d6e4ec', shade: '#7684a8', mark: '#5e6d96', bib: '#fff8ef' }
  ];

  // Keep a closed, bounded schema. A time trial ghost has one [ms, lateral cm]
  // sample every 6 m. It contains vehicle coordinates, never an input stream.
  const defaults = {
    track: 0, car: 0, paint: 0, cat: 0, song: 5, laps: 2, trial: false, items: false, auto: true,
    musicVolume: 75, fxVolume: 85, engine: true,
    ghost: true, mute: false, effects: true, desktop: true, usePet: true, camera: true, scenes: true, mirror:true, replay:true
  };
  let prefs = { ...defaults };
  const records = {};
  const recent = [];
  // Four permanent stamps per track. Old records can prove finishes and wins.
  const stamps = tracks.map(() => 0);
  // Personal bests for one-lap item races. No per-input timing history.
  const goldRecords = tracks.map(() => 0);
  // A personal best per track, capped at the sticker target. No dates,
  // daily resets or extra input history. Only completed item races count.
  const stickerGoals = [2,3,4,2];
  const stickerKinds = ['wave','bloom','neon','pencil'];
  const tricks = tracks.map(() => 0);
  const hasSticker = id => tricks[id] >= stickerGoals[id];
  const stickerCount = () => tracks.reduce((n,_,i)=>n+Number(hasSticker(i)),0);
  const stickerTitle = id => tr(['浪花猫','樱花猫','闪电猫','飞跃猫'][id],['Surf cat','Petal cat','Neon cat','Jump cat'][id]);
  const trickLabel = id => tr(['破浪','双樱','连门','越障'][id],['Surf','Pairs','Gates','Jumps'][id]);
  const progressText = id => trickLabel(id)+' '+tricks[id]+'/'+stickerGoals[id];
  function completeTrick(r) {
    const id = r.route;
    const score = id===2 ? r.maxChain : r.routeScore;
    r.wonSticker = !hasSticker(id) && score>=stickerGoals[id];
    tricks[id] = Math.max(tricks[id],Math.min(score,stickerGoals[id]));
  }

  const stampLabels = () => [
    tr('完赛', 'Finish'), tr('弹射起跑', 'Launch'), tr('收集 5 鱼', '5 fish'), tr('夺冠', 'Win')
  ];
  const earned = mask => stampLabels().filter((_, i) => mask & (1 << i));
  const laps = () => prefs.trial || prefs.items ? 1 : prefs.laps;
  // Road times are not comparable with the first-generation handling model.
  const recordKey = (track,n,trial,items=false,road=false,bay=false) =>
    track+(items?'-items':(trial?'-solo':'-'+n)+(bay?'-sky':road?'-v2':''));
  const currentKey = () => recordKey(prefs.track,laps(),prefs.trial,prefs.items,!prefs.items,!prefs.items && prefs.track===0);
  const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  const indexLimit = { track: tracks.length - 1, car: 2, paint: 4, cat: 3, song: 5, laps: 3,
    musicVolume: 100, fxVolume: 100 };
  const maxTime = 24 * 60 * 60 * 1000;
  const storageKey = 'championship-v1';
  let storageState = 'loading';
  let writing = false, dirty = false, slowWrite = false;

  // A lap stores the four finishing positions, never the driver's name or photo.
  const awards=[10,7,4,1];
  const freshTour=()=>({rounds:[],album:[],cups:0,podiums:0,gold:0,best:0,fastest:0,wear:0,masters:0,proBest:0});
  const isMasters=rounds=>rounds[0]?.expert===true;
  const cupName=expert=>expert ? tr('高手杯','Masters') : tr('经典杯','Classic');
  let tour=freshTour();
  let garageMode=null;

  function readTour(data) {
    const clean=freshTour();
    if (!data || typeof data!=='object') return clean;
    const restoreRounds=(rounds,complete)=>{
      if (!Array.isArray(rounds) || (complete ? rounds.length!==4 : rounds.length>3)) return [];
      const out=[];
      for (const stage of rounds) {
        if (!stage || !Array.isArray(stage.order) || stage.order.length!==4 ||
            !stage.order.every(id=>inRange(id,0,3)) || new Set(stage.order).size!==4 ||
            !inRange(stage.ms,1,maxTime) || !inRange(stage.car,0,2) || !inRange(stage.cat,0,petSlot) ||
            !inRange(stage.jets,0,9999)) return [];
        const {order,ms,car,cat,jets}=stage;
        const round={order,ms,car,cat,jets};
        if (stage.expert===true) round.expert=true;
        if (out.length && isMasters(out)!==Boolean(round.expert)) return [];
        out.push(round);
      }
      return out;
    };
    clean.rounds=restoreRounds(data.rounds,false);
    if (Array.isArray(data.album)) clean.album=data.album.slice(0,6).map(x=>restoreRounds(x,true)).filter(x=>x.length===4);
    if (inRange(data.cups,0,limit)) clean.cups=data.cups;
    if (inRange(data.podiums,0,clean.cups)) clean.podiums=data.podiums;
    if (inRange(data.gold,0,clean.podiums)) clean.gold=data.gold;
    if (inRange(data.best,0,40)) clean.best=data.best;
    if (inRange(data.masters,0,clean.gold)) clean.masters=data.masters;
    if (inRange(data.proBest,0,clean.best)) clean.proBest=data.proBest;
    if (inRange(data.fastest,4,maxTime*4)) clean.fastest=data.fastest;
    if (inRange(data.wear,0,7)) clean.wear=data.wear & unlocked(clean);
    return clean;
  }

  function unlocked(stats) {
    return (stats.cups ? 1 : 0) | (stats.podiums ? 2 : 0) | (stats.gold ? 4 : 0);
  }

  function standings(rounds) {
    const table=[0,1,2,3].map(id=>({
      id, points:rounds.reduce((sum,s)=>sum+awards[s.order.indexOf(id)],0),
      wins:rounds.filter(s=>s.order[0]===id).length,
      last:rounds.length ? rounds.at(-1).order.indexOf(id) : id
    }));
    return table.sort((a,b)=>b.points-a.points || b.wins-a.wins || a.last-b.last);
  }

  function scoreStage(r,entry) {
    const grid=r.rivals.slice().sort((a,b)=>{
      if (a.finished!==b.finished) return a.finished ? -1 : 1;
      return a.finished ? a.finishMs-b.finishMs : b.d-a.d;
    }).map(ai=>ai.role+1);
    grid.splice(r.rank-1,0,0);
    const {ms,car,cat}=entry;
    const stage={order:grid,ms,car,cat,jets:Math.min(9999,r.jets)};
    if (r.expert) stage.expert=true;
    tour.rounds.push(stage);
    r.rounds=tour.rounds;
    const table=standings(r.rounds);
    r.totalRank=1+table.findIndex(a=>a.id===0);
    if (r.rounds.length<4) return;
    const before=unlocked(tour);
    tour.cups=Math.min(limit,tour.cups+1);
    if (r.totalRank<=3) tour.podiums=Math.min(limit,tour.podiums+1);
    if (r.totalRank===1) tour.gold=Math.min(limit,tour.gold+1);
    tour.best=Math.max(tour.best,table[r.totalRank-1].points);
    if (r.expert) {
      if (r.totalRank===1) tour.masters=Math.min(limit,tour.masters+1);
      tour.proBest=Math.max(tour.proBest,table[r.totalRank-1].points);
    }
    const total=r.rounds.reduce((sum,stage)=>sum+stage.ms,0);
    if (!tour.fastest || total<tour.fastest) tour.fastest=total;
    r.prizes=unlocked(tour) & ~before;
    tour.album.unshift(tour.rounds);
    tour.album.length=Math.min(6,tour.album.length);
    tour.rounds=[];
  }

  const finishRank = r => r.rounds?.length===4 ? r.totalRank : r.rank;

  function raceHighlight(r) {
    if (r.rounds?.length===4 && r.rounds.every(s=>s.order[0]===0)) {
      r.sweep=true;
      return tr('四站全胜！','Clean sweep!');
    }
    if (r.rounds?.length===4) {
      if (r.totalRank!==1) return tr('总榜第'+r.totalRank+'名','CUP #'+r.totalRank);
      return standings(r.rounds.slice(0,3))[0].id!==0 ? tr('逆转夺杯！','Comeback!') : tr('夺杯啦！','CUP WIN!');
    }
    if (r.rank!==1 || prefs.trial) return '';
    if (r.midRank>=3) return tr('逆转夺冠！','Comeback!');
    if (r.margin?.metres<6) {
      r.photoFinish=true;
      return tr('压线险胜！','Photo finish!');
    }
    return '';
  }

  function readResult(row, allowGhost) {
    if (!row || !inRange(row.track, 0, tracks.length - 1) || !inRange(row.car, 0, 2) ||
        !inRange(row.cat, 0, petSlot) || !inRange(row.laps, 1, 3) ||
        typeof row.trial !== 'boolean' || !inRange(row.ms, 1, maxTime) ||
        !inRange(row.rank, 1, 6) || (row.trial && (row.laps !== 1 || row.rank !== 1))) return;
    const { track, car, cat, trial, laps, ms, rank, ghost } = row;
    const result = { track, car, cat, trial, laps, ms, rank };
    if (row.items === true && !trial && laps === 1 && rank <= 4) result.items = true;
    if (row.road===true && !result.items) result.road=true;
    if(row.bay===true && result.road && track===0) result.bay=true;
    if (allowGhost && trial && Array.isArray(ghost) && ghost.length === tracks[track].length / 6 + 1 &&
        ghost.every((pt, i) => Array.isArray(pt) && pt.length === 2 &&
          inRange(pt[0], 0, ms) && inRange(pt[1], -720, 720) &&
          (i === 0 ? pt[0] === 0 : pt[0] > ghost[i - 1][0])) && ghost.at(-1)[0] === ms) {
      result.ghost = ghost;
    }
    return result;
  }

  // Club ledger. Store only integers and route/garage indices; photos never enter it.
  const durations = [30000, 300000, 1200000];
  const emptyClub = () => ({ metres: 0, starts: 0, wins: 0, outings: 0, hearts: 0, trips: [] });
  let club = emptyClub();
  let trip = null, passenger = null, rideView = null, replay = null, lesson = null;
  let rideTimer = 0, rideFrame = 0, lastRide = 0, nextTap = 0, delight = 0, chatter = 0;
  let lastSlot = -1;
  const journey = $('trip');
  const limit = 999999999;
  const add = (key, n) => { club[key] = Math.min(limit, club[key] + n); };
  const km = m => (m / 1000).toFixed(1) + ' km';
  const countHearts = mask => (mask & 1) + ((mask >> 1) & 1) + ((mask >> 2) & 1);
  const getLesson = id => (id===0 && records['0-solo-sky']) ||
    records[recordKey(id,1,true,false,true)] || records[recordKey(id,1,true)];
  const remaining = () => trip ? clamp(trip.hold || trip.until - Date.now(), 0, trip.duration) : 0;
  const fraction = () => trip ? 1 - remaining() / trip.duration : 0;
  const clock = ms => shortTime(Math.ceil(ms / 1000) * 1000).slice(0, -4);
  const tripName = t => nameOf(tracks[t.track]) + (t.learn ? tr(' · 代驾', ' · Replay') : '');
  const mileage = t => t.learn ? tracks[t.track].length : t.duration / 100;
  const stopTimer = () => { clearTimeout(rideTimer); cancelAnimationFrame(rideFrame); };
  const supportsTimer = () => api?.dock?.supportsCountdown && storageState === 'ready';

  function readTrip(t) {
    if (!t || !inRange(t.track, 0, tracks.length - 1) || !inRange(t.car, 0, 2) ||
      !inRange(t.cat, 0, petSlot) || !inRange(t.mask, 0, 7) ||
      !inRange(t.until, 1, 8640000000000000) || typeof t.learn !== 'boolean' ||
      !(t.learn ? inRange(t.duration, 1000, maxTime) : durations.includes(t.duration)) ||
      !inRange(t.hold, 0, t.duration)) return null;
    const { track, car, cat, mask, until, learn, duration, hold } = t;
    return { track, car, cat, mask, until, learn, duration, hold };
  }

  function restoreClub(data) {
    for (const k of ['metres','hearts','starts','wins','outings']) {
      if (inRange(data.club?.[k], 0, limit)) club[k] = data.club[k];
    }
    if (Array.isArray(data.club?.trips)) club.trips = data.club.trips.slice(0, 10).map(readTrip).filter(Boolean);
    trip = readTrip(data.trip);
    if (trip?.learn && !getLesson(trip.track)?.ghost) trip = null;
    if (trip && !trip.hold) trip.until = Math.min(trip.until, Date.now() + trip.duration);
  }

  // Use wall time here. The host rate limit continues through pauses.
  let lastAction = -Infinity;
  let actionTimer = 0;

  function cancelReaction() {
    clearTimeout(actionTimer);
    actionTimer = 0;
  }

  function react(action, final = false) {
    if (!prefs.desktop || !api?.pet?.react) return;
    cancelReaction();
    const owner = race;
    const fire = () => {
      actionTimer = 0;
      if (!prefs.desktop || document.hidden || owner !== race || owner?.paused || (owner?.done && !final)) return;
      lastAction = performance.now();
      desktopCall('pet', 'react', action, { durationMs: final ? 2400 : 1080 });
    };
    const delay = 1280 - (performance.now() - lastAction);
    if (delay > 0) actionTimer = setTimeout(fire, delay);
    else fire();
  }

  function rideDock(force = false) {
    if (!trip || !api?.dock?.set || !prefs.desktop) return;
    const left = remaining();
    const bucket = supportsTimer() ? floor(fraction() * 20) : Math.ceil(left / 1000);
    if (!force && lastSlot === bucket) return;
    lastSlot = bucket;
    const slot = {
      value: trip.hold ? tr('休息中', 'Paused') : clock(left),
      badge: trip.learn ? tr('代驾', 'Lap') : tr('兜风', 'Trip'),
      tooltip: tripName(trip), progress: fraction(), accent: 'amber'
    };
    if (!trip.hold && supportsTimer()) {
      slot.countdownTo = trip.until;
      slot.onFinishBubble = {
        title: tr('我回来啦！', 'Back in the garage!'), sub: nameOf(tracks[trip.track]),
        icon: '🏁', actionLabel: tr('看旅途', 'View trip'), ttlMs: 7500, accent: 'amber'
      };
      slot.onFinishNext = { value: tr('到家啦', 'Home'), unit: tr('看旅途', 'Trip'), accent: 'amber' };
      slot.quickAction = { id: 'cheer', label: tr('加油', 'Cheer'), reaction: 'cheer' };
    }
    desktopCall('dock', 'set', slot);
  }

  function say(message) {
    setText('ride-msg', message);
    clearTimeout(chatter);
    chatter = setTimeout(() => setText('ride-msg', ''), 2300);
  }

  function petDriver(fromDock = false) {
    if (!trip || journey.hidden || panel.open) return;
    delight = performance.now() + 1550;
    if (!fromDock) react('happy');
    say(trip.hold ? tr('歇一会儿再出发吧。', 'Pit stop!') :
      tr('收到，下一段交给我！', 'I’ve got the next turn!'));
    paintTrip();
  }

  function chooseTrip() {
    if (trip) openTrip();
    else if (!prefs.items) school();
    else guide();
  }

  function depart(i) {
    if (trip || race) return;
    const learn = i === -1;
    const sample = getLesson(prefs.track);
    const duration = learn ? Math.max(1000, sample.ms) : durations[i];
    passenger = selectedPet();
    trip = { track: prefs.track, car: prefs.car, cat: passenger ? petSlot : prefs.cat,
      mask: 0, until: Date.now() + duration, hold: 0, learn, duration };
    save();
    react('wave');
    openTrip();
  }

  function openTrip() {
    if (!trip || !remaining()) return settle();
    hidePanel();
    stopTimer();
    garage.hidden = true;
    journey.hidden = false;
    $('toast').hidden = true;
    passenger = trip.cat === petSlot ? passenger || pet : null;
    prepareArtwork(trip.track);
    lesson = trip.learn ? getLesson(trip.track) : null;
    replay = lesson ? { ...makeRace(), track: tracks[trip.track], rivals: [], ghost: null,
      carId: trip.car, car: cars[trip.car], catId: trip.cat, driver: passenger, countdown: 0,
      rank: 1, total: tracks[trip.track].length, lesson: true } : null;
    rideView = surface($('journey'), 1.65);
    setText('trip-title', tripName(trip));
    nextTap = delight = lastRide = 0;
    say(trip.learn ? tr('我来跑你教的路线！', 'Following your best line!') :
      tr('一起去兜风吧！点我打招呼', 'Let’s ride! Tap me to wave.'));
    $('tap').focus({ preventScroll: true });
    updateTrip(true);
    animateTrip();
  }

  function parkTrip() {
    stopTimer();
    journey.hidden = true;
    garage.hidden = false;
    rideView = lesson = replay = null;
    props.clear();
    panorama = null;
    syncGarage();
    drawGarage();
    $('cruise').focus({ preventScroll: true });
    if (trip) updateTrip(true);
  }

  function toggleTrip() {
    if (!trip || !remaining()) return settle();
    if (trip.hold) {
      trip.until = Date.now() + trip.hold;
      trip.hold = 0;
    } else trip.hold = remaining();
    save();
    updateTrip(true);
    animateTrip();
  }

  function returnEarly() {
    showPanel('return', tr('提前返程？', 'Return early?'));
    content.append(el('p', '', tr('这趟不计里程和默契。继续兜风可以保留进度。', 'An early return earns no distance or hearts.')));
    buttons(button(tr('继续兜风', 'Keep driving'), 'secondary', hidePanel),
      button(tr('提前返程', 'Return'), 'primary', () => {
        trip = passenger = null;
        hidePanel();
        clearDesktop();
        save();
        parkTrip();
      }));
  }

  // Consume the active ticket before queuing the save. A timer, visibility
  // event and a dock click can all arrive during the same frame.
  function settle() {
    if (!trip || remaining() > 0) return;
    const ended = trip;
    const visible = !journey.hidden && !document.hidden;
    trip = null;
    stopTimer();
    add('metres', mileage(ended));
    add('hearts', countHearts(ended.mask));
    add('outings', 1);
    club.trips.unshift(ended);
    club.trips.length = Math.min(club.trips.length, 10);
    save();
    if (prefs.desktop) desktopCall('dock', 'clear');
    if (!journey.hidden) {
      hidePanel();
      parkTrip();
    } else syncGarage();
    if (visible || (!panel.open && !document.hidden)) {
      react(ended.mask === 7 ? 'cheer' : 'happy');
      showArrival(ended, passenger);
    } else if (!document.hidden) toast(tr('兜风结束，车手证里可以看旅途。', 'Trip complete. See your pass.'));
    passenger = null;
  }

  function updateTrip(force = false) {
    clearTimeout(rideTimer);
    if (!trip) return;
    const left = remaining();
    if (!left) return settle();
    rideDock(force);
    if (!journey.hidden) {
      setText('remaining', trip.hold ? tr('休息中', 'Paused') : clock(left));
      $('miles').value = fraction();
      if (force) {
        $('hold').replaceChildren(icon(trip.hold ? 'play' : 'pause'));
        label($('hold'), trip.hold ? tr('继续兜风', 'Resume') : tr('暂停兜风', 'Pause'));
      }
      syncFishing();
      if (reduced.matches || force) paintTrip();
    } else syncGarage();
    if (!trip.hold) rideTimer = setTimeout(updateTrip, Math.min(500, left));
  }

  const section = () => Math.min(2, floor(fraction() * 3));
  function fishPosition() {
    if (reduced.matches) return .5;
    const seconds = (trip.duration - remaining()) / 1000;
    return .5 - .45 * cos(seconds * 2.1);
  }
  function syncFishing() {
    const caught = trip.mask & (1 << section());
    $('cheer').disabled = $('tap').disabled = Boolean(trip.hold || caught);
    setText('hits', '♥ ' + countHearts(trip.mask) + ' / 3');
    const wait = Math.ceil((trip.duration * (section()+1)/3 - trip.duration + remaining())/1000);
    setText('timing', trip.hold ? tr('暂停中', 'Paused') : caught
      ? section() === 2 ? tr('最后一段，一起冲线！', 'Home stretch!') : tr('下段还有 ', 'Next in ') + wait + ' s'
      : reduced.matches ? tr('点击加速，收集默契', 'Tap to boost')
      : tr('小鱼进金框时点加速或按空格', 'Boost or press Space on gold'));
    setText('tap', caught ? tr('默契达成！', 'In sync!') : tr('默契加速', 'Boost together'));
    label($('cheer'), tr('小鱼进金框时加速', 'Boost on gold'));
  }

  function catchFish() {
    if (!trip || journey.hidden || panel.open || trip.hold || performance.now() < nextTap) return;
    if (!remaining()) return settle();
    const flag = 1 << section();
    if (trip.mask & flag) return;
    nextTap = performance.now() + 600;
    if (abs(fishPosition() - .5) > .11) {
      say(tr('等小鱼游到金框里，再试试！', 'Wait for the gold zone!'));
      return;
    }
    trip.mask |= flag;
    // Skip only a small fraction, preserving a chance on every leg.
    trip.until -= Math.min(floor(trip.duration * .04), floor(remaining() / 3));
    delight = performance.now() + 1600;
    save();
    react('cheer');
    audio.effect('fish', countHearts(trip.mask));
    say([tr('踩准啦！出发！', 'Nice timing!'), tr('再来一次，配合得真好！', 'We’re a team!'),
      tr('最后一脚油门！', 'Last boost!')][Math.log2(flag)]);
    updateTrip(true);
  }

  function animateTrip() {
    cancelAnimationFrame(rideFrame);
    if (!trip || journey.hidden || document.hidden || panel.open || trip.hold || reduced.matches) return;
    function frameTrip(now) {
      if (!trip || journey.hidden || document.hidden || panel.open || trip.hold || reduced.matches) return;
      if (now - lastRide >= 33) {
        paintTrip();
        lastRide = now;
      }
      rideFrame = requestAnimationFrame(frameTrip);
    }
    rideFrame = requestAnimationFrame(frameTrip);
  }

  function paintTrip() {
    if (!trip || !rideView || journey.hidden || document.hidden) return;
    const { c,w,h } = rideView;
    const f = fraction();
    const t = reduced.matches ? 0 : (trip.duration - remaining()) / 1000;
    const happy = !trip.hold && performance.now() < delight;
    $('fish').style.left = fishPosition() * 100 + '%';
    const bottom = journey.querySelector('.bar').offsetTop;
    if (lesson && !reduced.matches) {
      // Use the original lap's time/position samples. Never run race physics,
      // collect pickups, touch lap records or infer the player's keystrokes.
      const p = ghostPosition(lesson, Math.min(lesson.ms - .001, f * lesson.ms));
      const dt = clamp(t - replay.elapsed, .001, .1);
      replay.steer = clamp((p.x - replay.x) / (dt * 9), -1, 1);
      replay.v = clamp((p.d - replay.d) / dt, 0, 65);
      replay.x = p.x;
      replay.d = p.d;
      replay.elapsed = t;
      replay.boost = happy ? 1 : 0;
      for (let i = 0; i < 8; i++) moveDriver(replay, dt / 8, 1, 0);
      paintRace(replay, { c,w,h: bottom + 12 });
      c.fillStyle = grad(c,bottom,h,'#505e7a','#172039');
      c.fillRect(0,bottom+10,w,h);
    } else {
      const sceneH = bottom + 10;
      straight(c,w,sceneH,tracks[trip.track],12 + t * 3.2, true);
      c.fillStyle = grad(c,sceneH-2,h,'#334467','#161c2b');
      c.fillRect(0,sceneH-2,w,h);
      const k = Math.min(w / 565,(sceneH - 80) / 365);
      const lean = sin(t * .91);
      const x = w/2 - 241*k + lean * w * .04;
      const y = sceneH - 350*k;
      at(c,x,y,k,() => showcase(c,trip.car,trip.cat,happy || (!passenger && wrap(t,4.9) > 4.76),passenger,
        { turn: lean * .17, spin:t * 9, lift:cos(t * 4), bounce:2 * sin(t*7), lean:lean*.3, tilt:lean*.04, flutter:sin(t*11)*.08 }));
      if (happy && !reduced.matches) {
        for (let i=0;i<12;i++) star(c,w/2 + cos(i*2.4)*k*257, y+k*(160+sin(i*2.4)*131), (8+sin(t*6+i)*5)*k, '#ffec94');
      }
    }
  }

  function bindClub() {
    $('passport').onclick = showPass;
    $('cruise').onclick = chooseTrip;
    $('hold').onclick = toggleTrip;
    $('travel-back').onclick = parkTrip;
    $('pat').onclick = () => petDriver();
    $('tap').onclick = $('cheer').onclick = catchFish;
    $('end-trip').onclick = returnEarly;
    $('snap').onclick = () => photo(trip, passenger);
    api?.on?.('dock-action', event => {
      if (event?.actionId === 'cheer' && trip && prefs.desktop) petDriver(true);
    });
    window.addEventListener('keydown', e => {
      if (journey.hidden || panel.open || e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return;
      if (e.code === 'Escape') parkTrip();
      if (e.code === 'Space' && (e.target === document.body || e.target === $('tap') || e.target === $('cheer'))) {
        e.preventDefault();
        if (!e.repeat) catchFish();
      }
    });
    if (trip) {
      if (trip.cat === petSlot && petState === 'loading') {
        // On a cold start, allow the new portrait to arrive before printing
        // an overdue trip. Never persist the previous pet's identity.
        return;
      }
      updateTrip(true);
    }
  }

  function titleOfClub() {
    if (club.hearts >= 12) return tr('金牌领航员','Golden navigator');
    if (club.wins >= 3) return tr('赛道之星','Circuit star');
    if (club.hearts >= 3) return tr('默契搭档','Perfect partners');
    if (club.metres >= 1000) return tr('追风车手','Wind chaser');
    return tr('新晋车手','Rookie');
  }

  // Print a pass or a specific race/trip in memory. No name or pixels are
  // written to the ledger. Only an explicit click sends a PNG to the host.
  function trackSticker(c,id,earned=true) {
    const rim = ['#7ae5ff','#ffb4da','#80c0ff','#ffdc6e'][id];
    const core = ['#156193','#b73f76','#2c226b','#b84426'][id];
    const path = 'M-46-14Q-52-57-43-59Q-37-61-17-44Q0-49 17-44Q37-61 43-59Q52-57 46-14C65 38 30 53 0 53C-30 53-65 38-46-14Z';
    shape(c,path,'#272941',ink,12);
    shape(c,path,earned ? grad(c,-45,48,core,rim) : '#333348',earned ? '#fff7df' : '#6a6b81',6);
    for (const side of [-1,1]) polygon(c,earned ? '#fff3c5' : '#76758b',side*38,-46,side*40,-29,side*26,-36);
    at(c,0,4,id===1 ? 1.36 : 1,()=>routeIcon(c,stickerKinds[id]),id===3 ? -.48 : 0);
    if (earned) {
      star(c,38,31,13,'#fff4b1');
      star(c,-40,-17,8,white);
    }
  }

  function stickerTile(id,earned=hasSticker(id)) {
    const image=bitmap(144,144,c=>at(c,72,76,1.06,()=>trackSticker(c,id,earned),-.085));
    image.className='sticker';
    image.setAttribute('aria-hidden','true');
    return image;
  }

  function stickerNews(r) {
    if (!r.wonSticker) return;
    const note=el('div','sticker-news');
    note.append(stickerTile(r.route),el('b','',stickerTitle(r.route)),
      el('span','',tr('新贴纸已贴上车手证','Added to your pass')));
    content.append(note);
  }

  function printCard(ticket, driver, kind) {
    const pass = kind === 'pass', result = kind === 'result';
    const track = ticket.track, car = ticket.car, cat = ticket.cat;
    const title = pass ? tr('俱乐部车手证','Driver pass') : result ? tr('完赛纪念','Race finish') : tr('兜风纪念','Road trip');
    const name = driverName(cat, driver);
    const sheet = bitmap(1080, 1350, c => {
      c.scale(1.5, 1.5);
      const gold = '#ffda8f', cream = '#fff4dc';
      const print = (txt,x,y,size,color=cream,align='left',weight=800,max=618) => {
        c.fillStyle=color;
        c.textAlign=align;
        c.textBaseline='middle';
        c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
        c.fillText(txt,x,y,max);
      };
      const stats = pass ? [[tr('总里程','Mileage'),km(club.metres)], [tr('默契','Hearts'),'♥ '+club.hearts],
        [tr('夺冠','Wins'), club.wins+' / '+club.starts]] :
        result ? [[tr('时间','Time'),shortTime(ticket.ms)],[tr('圈数','Laps'),ticket.laps],
          [tr('名次','Place'),ticket.trial ? '—' : '#'+ticket.rank]] :
        [[tr('旅途里程','Route'),km(mileage(ticket))],[tr('默契','Hearts'),'♥ '+countHearts(ticket.mask)],[tr('兜风次数','Trips'),club.outings]];
      c.fillStyle=grad(c,0,900,'#282a3d','#141622');
      c.fillRect(0,0,720,900);
      box(c,13,13,694,874,28,null,'#8d7851',2);
      at(c,62,63,1.65,()=>paw(c,0,0,1,gold));
      print(title,98,62,30,gold);
      checks(c,533,44,7,2,19,'#343648',gold);
      c.save();
      c.beginPath();
      c.roundRect(32,106,656,421,18);
      c.clip();
      at(c,32,106,1,()=>preview(c,track,656,421));
      c.fillStyle=grad(c,360,530,'#10162700','#0c142acc');
      c.fillRect(32,350,656,180);
      at(c,113,158,1.03,()=>showcase(c,car,cat,true,driver));
      c.restore();
      print(name,45,580,40,cream,'left',900,435);
      print('#'+cars[car].number,666,581,53,gold,'right',1000);
      print((pass ? titleOfClub() : nameOf(tracks[track]))+'   /   '+nameOf(cars[car]),46,632,25,'#d4ced0');
      c.setLineDash([7,9]);
      line(c,'#69616a',2,30,678,690,678);
      c.setLineDash([]);
      stats.forEach(([label,value],i)=>{
        const x=[154,375,577][i];
        print(label,x,721,22,'#c2bcc7','center');
        print(value,x,768,32,i===1 ? '#86e4cc' : cream,'center',900,209);
      });
      line(c,'#514b4a',1.5,45,809,676,809);
      print('Meow Racers',46,848,25,gold);
      print('KuroCat',674,848,24,'#d1c2ab','right');
      if (pass) {
        for (let i=0;i<tracks.length;i++) {
          const x=275+i*71;
          if (hasSticker(i)) at(c,x,849,.46,()=>trackSticker(c,i),i%2 ? .11 : -.11);
          else {
            oval(c,x,849,23,23,'#222537','#514d5b',2);
            paw(c,x,849,1,'#585668');
          }
        }
      }
      if (result && ticket.items && hasSticker(track)) {
        at(c,361,849,.5,()=>trackSticker(c,track),-.09);
      }
    });
    exportSheet(sheet,title+' · '+name+' · '+nameOf(cars[car]),kind);
  }

  function exportSheet(sheet,title,kind,extras=[]) {
    sheet.className='pass';
    sheet.setAttribute('role','img');
    label(sheet,title);
    content.append(sheet);
    const note = el('p','note');
    note.setAttribute('role','status');
    let pending = false;
    async function output(copy) {
      if (pending) return;
      pending = true;
      exports.forEach(node => { node.disabled=true; });
      const host = api?.image;
      try {
        const url = sheet.toDataURL('image/png');
        note.textContent = copy ? tr('正在复制…','Copying…') : tr('正在保存…','Saving…');
        if (copy) await host.copyPng(url);
        else if (host?.savePng) {
          const result = await host.savePng(url, 'Meow-Racers-'+kind+'.png');
          if (result?.path === '') {
            note.textContent = tr('已取消保存','Save cancelled');
            return;
          }
        } else {
          const a = el('a');
          a.href = url;
          a.download = 'Meow-Racers-'+kind+'.png';
          a.click();
          note.textContent = tr('已请求下载','Download requested');
          return;
        }
        note.textContent = copy ? tr('已复制图片','Copied') : tr('已保存图片','Saved');
      } catch { note.textContent = tr('操作未完成，可以重试。','Not completed. Try again.'); }
      finally {
        pending = false;
        exports.forEach(node => { node.disabled=false; });
      }
    }
    const exports = [...extras];
    if (api?.image?.copyPng) exports.push(button(tr('复制图片','Copy'), 'secondary',()=>output(true)));
    if (api?.image?.savePng || !api) exports.push(button(tr('保存图片','Save PNG'), 'primary',()=>output(false)));
    if (exports.length) buttons(...exports);
    content.append(note);
  }

  function photo(t,driver) {
    showPanel('photo', tr('旅途合照','Trip photo'));
    printCard(t,driver,'trip');
    if (!journey.hidden) {
      // The card reports route length, not partial mileage.
      content.append(el('p','center',tr('卡片显示本趟路线全长，完程后计入里程。','Route distance is credited on arrival.')));
    }
  }

  function showArrival(t,driver) {
    showPanel('arrival', t.mask === 7 ? tr('满分默契，击掌！','Perfect timing!') : tr('我回来啦！','Back home!'));
    content.append(el('p','center', tripName(t)+'　+'+km(mileage(t))+'　♥ +'+countHearts(t.mask)));
    printCard(t,driver,'trip');
    buttons(button(tr('回车库','Garage'),'secondary',hidePanel),button(tr('车手证','My pass'),'secondary',showPass));
    showSaveStatus();
  }

  function showPass() {
    showPanel('pass',tr('我的车手证','Driver pass'));
    const cardTab = button(tr('车手证','Pass'),'choice',()=>pick(false));
    const logTab = button(tr('旅途记录','Trip log'),'choice',()=>pick(true));
    const tabs = el('div','choice-row');
    tabs.append(cardTab,logTab);
    function pick(log) {
      content.replaceChildren(tabs);
      pressed(cardTab,!log);
      pressed(logTab,log);
      if (!log) {
        printCard({track:prefs.track, car:prefs.car, cat:selectedPet() ? petSlot : prefs.cat},selectedPet(),'pass');
        const info=el('div','pass-stats');
        info.append(button(tr('赛道贴纸 ','Stickers ')+stickerCount()+'/4 ›','link',()=>guide(1)),
          tr('全车库共享，计时赛不计胜率。','Garage totals. Time trials excluded from wins.'));
        content.append(info);
      } else {
        if (trip) content.append(button(tr('继续兜风','Back to trip'), 'primary wide',openTrip));
        if (!club.trips.length) content.append(el('p','center',tr('计时赛完赛后点「让猫咪试试」，就能记录代驾。','Choose Ride along after a time trial.')));
        for (const t of club.trips) {
          const entry = el('div','record journey-row');
          const tile = el('canvas','log-art');
          tile.width=210;
          tile.height=130;
          preview(tile.getContext('2d'),t.track,210,130);
          const details = el('span','',tripName(t));
          details.append(el('small','',new Date(t.until).toLocaleDateString(english?'en-US':'zh-CN')+' · '+nameOf(cars[t.car])));
          entry.append(tile,details,el('b','',km(mileage(t))+'  ♥ '+countHearts(t.mask)));
          content.append(entry);
        }
        content.append(el('p','center',tr('仅保留最近 10 趟。点击战绩里的清空按钮可重置车库统计。','Last 10 trips. Clear data in Records to reset totals.')));
      }
      showSaveStatus();
    }
    pick(false);
  }

  function restore(data) {
    if (!data || typeof data !== 'object') return;
    for (const key of Object.keys(defaults)) {
      const value = data.prefs?.[key];
      if (typeof defaults[key] === 'boolean' ? typeof value === 'boolean'
        : inRange(value, key === 'laps' ? 1 : 0, indexLimit[key])) prefs[key] = value;
    }
    // v1.0/1.1 only had a single effects switch. Never unmute a returning player.
    if (!prefs.effects) prefs.fxVolume = 0;
    prefs.effects = prefs.fxVolume > 0;
    if (prefs.trial) prefs.items = false;
    for (const [key, row] of Object.entries(data.records || {})) {
      const result = readResult(row, true);
      if (result && recordKey(result.track, result.laps, result.trial, result.items,result.road,result.bay) === key) records[key] = result;
    }
    if (Array.isArray(data.recent)) {
      for (const row of data.recent.slice(0, 12)) {
        const result = readResult(row, false);
        if (result) recent.push(result);
      }
    }
    restoreClub(data);
    tour=readTour(data.tour);
    stamps.forEach((_, i) => {
      if (inRange(data.stamps?.[i], 0, 15)) stamps[i] = data.stamps[i];
      if (inRange(data.goldRecords?.[i], 0, 999)) goldRecords[i] = data.goldRecords[i];
      if (inRange(data.tricks?.[i], 0, stickerGoals[i])) tricks[i] = data.tricks[i];
    });
    for (const row of [...recent, ...Object.values(records)]) {
      stamps[row.track] |= 1 | (!row.trial && row.rank === 1 ? 8 : 0);
    }
  }

  // A save is the complete ledger. While one request is in flight we only
  // need to remember that a newer ledger exists. Never race a late reply.
  async function save() {
    if (storageState !== 'ready' && storageState !== 'retrying') return;
    dirty = true;
    if (writing) return;
    writing = true;
    const warning = setTimeout(() => {
      slowWrite = true;
      showSaveStatus();
    }, 2400);
    try {
      while (dirty) {
        dirty = false;
        const snapshot = JSON.stringify({ prefs:{...prefs,...garageMode}, records, recent, stamps, goldRecords, tricks, club, trip, tour });
        if (new TextEncoder().encode(snapshot).length > 60 * 1024) {
          storageState = 'full';
          showSaveStatus();
          return;
        }
        await api.storage.set(storageKey, JSON.parse(snapshot));
      }
      if (slowWrite || storageState === 'retrying') {
        storageState = 'ready';
        slowWrite = false;
        showSaveStatus(true);
      }
    } catch {
      // Only a rejected write can be retried. On a failed read a previous
      // save might still be intact, so this window must remain read-only.
      storageState = 'unsaved';
      slowWrite = false;
      showSaveStatus();
    } finally {
      writing = false;
      clearTimeout(warning);
    }
  }

  // Optional desktop feedback is best-effort, including on 5.2.3.
  function desktopCall(group, method, ...args) {
    try {
      const reply = api?.[group]?.[method]?.(...args);
      reply?.catch?.(() => {});
    } catch { /* No desktop bridge in standalone previews. */ }
  }

  function clearDesktop() {
    cancelReaction();
    if (!prefs.desktop) return;
    desktopCall('dock', 'clear');
    desktopCall('bubble', 'dismiss');
  }

  function publishProgress(force = false) {
    if (!prefs.desktop || !api?.dock?.set || !race || race.training) return;
    const r = race, seconds = r.countdown > 0 ? -Math.ceil(r.countdown) : floor(r.elapsed);
    if (!force && seconds === r.lastDock) return;
    r.lastDock = seconds;
    const left = Math.ceil(Math.max(0, r.total - r.d)) + 'm';
    const stage = r.grand ? tr('第'+(r.route+1)+'站 ', 'S'+(r.route+1)+' ')
      : laps() > 1 ? r.lap+'/'+laps()+' ' : '';
    const value = r.paused ? tr('暂停','Paused') : seconds < 0 ? tr('起跑 ','Start ')+(-seconds)
      : shortTime(seconds * 1000).slice(0, -4);
    const mode = r.grand ? cupName(r.expert) : raceType(prefs.trial,laps(),r.items);
    const badge = prefs.trial ? tr('计时','Solo') : r.rank + (r.items ? '/4' : '/6');
    const slot = {
      value, badge, unit: stage + left,
      tooltip: [mode, nameOf(r.track), badge, stage+left, tr('点击回到赛道','Click to return')].join(' · '),
      accent: r.paused ? 'violet' : !prefs.trial && r.rank === 1 ? 'amber' : 'lime'
    };
    if (api.dock.supportsProgress) slot.progress = clamp(r.d / r.total, 0, 1);
    desktopCall('dock', 'set', slot);
  }

  // Only a driver slot is recorded. The host owns the cat catalogue, skin and
  // name. Snapshots live in this window, with one stable driver per race.
  const petSlot = 4; // Stable ID in championship-v1, following the four original drivers.
  // Rival portraits are artwork only. Never use these indices for a saved driver.
  const rivalSlot = role => petSlot+1+role;
  const hasCamera = typeof api?.pet?.captureSnapshot === 'function';
  let pet = null;
  let petState = hasCamera ? 'idle' : 'offline';
  let captureId = 0;
  let lastAvatar = null;
  let pendingPortrait = null;
  let refreshChooser;
  const selectedPet = () => prefs.usePet ? pet : null;
  const petTitle = () => tr('我的桌宠', 'My pet');
  const driverName = (id, driver) => driver?.name || (id === petSlot ? petTitle() : nameOf(cats[id]));
  const portraitLabel = driver => driver.avatar ? tr('头像', 'Avatar') : driver.mode;

  function withTimeout(task, ms) {
    let timer;
    return Promise.race([task, new Promise((_, reject) => {
      timer = setTimeout(reject, ms);
    })]).finally(() => clearTimeout(timer));
  }

  // Both renderers include the desk and tail in the PNG bounds. Measure the
  // longest opaque run in each upper scanline to centre the face independently
  // of mouse side, keyboard layout, whiskers and transparent margins.
  function framePet(image, headOnly = false) {
    const probe = document.createElement('canvas');
    const width = probe.width = 192;
    const height = probe.height = round(width * image.height / image.width);
    const ctx = probe.getContext('2d');
    ctx.drawImage(image, 0, 0, width, height);
    const scan = headOnly ? height : Math.ceil(height * .41);
    const data = ctx.getImageData(0, 0, width, scan).data;
    const rows = [];
    let top = -1, bottom = 0;
    for (let y = 0; y < scan; y++) {
      let span = 0, run = 0, center = 0;
      for (let x = 0; x < width; x++) {
        run = data[(y * width + x) * 4 + 3] >= 96 ? run + 1 : 0;
        if (run > span) {
          span = run;
          center = x + 1 - span / 2;
        }
      }
      if (span >= 3 && top === -1) top = y;
      if (span >= width * .12) {
        rows.push({ y, span, center });
        bottom = y + 1;
      }
    }
    // A flat backdrop would be measured as a full-width face, often putting
    // the eyes below the windscreen. Use the host avatar in that case.
    if (rows.length < 5 || (rows.length === scan && rows.every(row => row.span === width))) {
      throw new Error('Missing transparent pet silhouette');
    }
    rows.sort((a, b) => a.span - b.span);
    const face = rows[floor(rows.length * .78)].span;
    const wide = rows.filter(row => row.span >= face * .94).sort((a, b) => a.center - b.center);
    const center = wide[floor(wide.length / 2)].center;
    // Bake the outline once at 2x. Leave the bottom behind the kart body.
    const portrait = document.createElement('canvas');
    portrait.width = 504;
    portrait.height = 456;
    const c = portrait.getContext('2d');
    // Tall accessories push the eyes lower. Leave extra room above the scarf.
    const brow = Math.min(...rows.filter(row => row.span >= face * .8).map(row => row.y));
    const hat = Math.max(0, brow - top - face * .245);
    // A host avatar is already cropped. Keep the chin just inside the collar.
    const scale = headOnly ? Math.min(196 / face, 164 / (bottom - top))
      : Math.max(184 / (face + 1.65 * hat), 220 / (height * .60 - top));
    c.scale(2, 2);
    c.drawImage(image, 126 - center * scale, headOnly ? 172 - bottom * scale : 8 - top * scale,
      width * scale, height * scale);
    const rim = document.createElement('canvas');
    rim.width = portrait.width;
    rim.height = portrait.height;
    const r = rim.getContext('2d');
    r.drawImage(portrait, 0, 0);
    // Don't expand fine whiskers into thick stripes with the outline.
    r.globalCompositeOperation = 'destination-in';
    r.drawImage(portrait, 0, 3);
    r.drawImage(portrait, 0, -3);
    r.globalCompositeOperation = 'source-in';
    r.fillStyle = ink;
    r.fillRect(0, 0, rim.width, rim.height);
    c.globalCompositeOperation = 'destination-over';
    for (let i = 0; i < 12; i++) {
      c.drawImage(rim, 3.4 * cos(i * TAU / 12), 4.7 * sin(i * TAU / 12), 252, 228);
    }
    return portrait;
  }

  // The API has no back view. Estimate a stylized coat from the normalized
  // portrait, without a breed lookup or a copy of any user's skin definition.
  function readCoat(portrait) {
    const pixels = portrait.getContext('2d').getImageData(0, 0, 504, 300).data;
    const index = (x, y) => (round(y * 2) * 504 + round(252 + x * 2)) * 4;
    function sample(x, y, radius = 5) {
      const colors = [[], [], []];
      for (let j = -radius; j <= radius; j += 2) {
        for (let i = -radius; i <= radius; i += 2) {
          const p = index(x + i, y + j);
          if (pixels[p + 3] < 180) continue;
          for (let k = 0; k < 3; k++) colors[k].push(pixels[p + k]);
        }
      }
      return colors.map(channel => channel.sort((a, b) => a - b)[floor(channel.length / 2)] ?? 64);
    }
    function top(x) {
      for (let y = 0; y < 76; y++) {
        if (pixels[index(x, y) + 3] > 170) return y;
      }
      return 76;
    }
    const crown = top(0);
    const rgb = color => 'rgb(' + color.join(',') + ')';
    const difference = (a, b) => Math.max(...a.map((n, i) => abs(n - b[i])));
    const band = sample(0, crown + 11);
    const hat = [20, 32, 46, 54].some(y => {
      const [r, g, b] = sample(0, y);
      return r > 135 && r > g * 1.8 && r > b * 1.65;
    });
    const earcups = [-84, 84].every(x => {
      const [r, g, b] = sample(x, 102, 3);
      return pixels[index(x, 102) + 3] > 180 && b > r + 10 && g >= r && b < 164;
    });
    const phones = hat ? earcups : crown < 14 && band[2] > band[0] + 12 && band[0] < 140;
    const covered = hat || phones;
    const forehead = sample(0, covered ? 77 : crown + 17);
    const cheeks = [-68, 68].map(x => sample(x, 107));
    const whiteCheeks = cheeks.every(([r, g, b]) => Math.min(r, g, b) > 205);
    const base = whiteCheeks ? cheeks[0] : hat ? sample(0, 129) : forehead;
    const sides = [-1, 1].map(sign => {
      const columns = [];
      for (let x = 26; x < 88; x += 2) columns.push({ x, y: top(sign * x) });
      const peak = Math.min(...columns.map(p => p.y));
      const tips = columns.filter(p => p.y <= peak + 4);
      const x = tips[floor(tips.length / 2)].x;
      const ear = sample(sign * x, peak + 13);
      const patch = sample(sign * 58, covered ? 70 : 42);
      return {
        x: covered ? 55 : clamp(x, 42, 69),
        height: covered ? 51 : clamp(47 + (crown - peak) * .74, 54, 69),
        roundness: clamp(tips.length * 1.05, 6, 23),
        ear: rgb(covered ? patch : ear), patch: rgb(patch),
        marked: !covered && difference(patch, base) > 52 && difference(patch, ear) < 52
      };
    });
    // The brightest saturated pixels beside the pupil tint the strap buckle.
    let accent = [255, 204, 53], best = 60;
    for (let y = 64; y < 116; y += 2) {
      for (let x = 19; x <= 53; x += 2) {
        const p = index(x, y);
        const color = [pixels[p], pixels[p+1], pixels[p+2]];
        const score = Math.max(...color) - Math.min(...color) + color[1] * .24;
        if (score > best && pixels[p+3] > 200) {
          accent = color;
          best = score;
        }
      }
    }
    return {
      fur: rgb(base), sides, phones, hat,
      accent: rgb(accent.map(n => round(lerp(n, 255, .24)))),
      tabby: base[0] > base[2] + 56 && !sides.some(side => side.marked)
    };
  }

  async function readPortrait(src, headOnly = false) {
    if (typeof src !== 'string' || !src.startsWith('data:image/png;base64,') || src.length > 8 * 1024 * 1024) {
      throw new Error('Invalid pet image');
    }
    const image = new Image();
    image.src = src;
    await image.decode();
    if (image.width < 32 || image.height < 32 || image.width * image.height > 12000000 ||
        image.height > 4 * image.width || image.width > 4 * image.height) throw new Error('Invalid pet size');
    if (headOnly && (image.width !== image.height || image.width > 512)) throw new Error('Invalid avatar size');
    return framePet(image, headOnly);
  }

  async function capture(pose) {
    const shot = await api.pet.captureSnapshot({ pose, width: 960, height: 640 });
    return { portrait: await readPortrait(shot?.dataUrl), breed: shot.breed, mode: shot.mode };
  }

  function avatarSource(meta) {
    const src = meta?.avatarDataUrl;
    if (typeof src !== 'string' || !src.startsWith('data:image/png;base64,') || src.length > 512 * 1024 ||
        !meta.breed || !['2d', '3d'].includes(meta.renderMode)) return null;
    // On a switch the host can send the new breed before the new image.
    if (lastAvatar?.src === src && (lastAvatar.breed !== meta.breed || lastAvatar.mode !== meta.renderMode)) return null;
    lastAvatar = { src, breed: meta.breed, mode: meta.renderMode };
    return src;
  }

  function syncPet() {
    if (trip && trip.cat === petSlot && petState !== 'loading' && !passenger) {
      passenger = pet;
      if (replay) replay.driver = pet;
      updateTrip(true);
    }
    syncGarage();
    if (panelName === 'driver') refreshChooser?.();
    else if (!garage.hidden) {
      if (panelName === 'guide') refreshHand?.();
      showroom();
    }
  }

  async function loadPet(meta) {
    if (!hasCamera) return;
    const id = ++captureId;
    const initial = avatarSource(meta);
    pendingPortrait = initial ? { src: initial, name: meta.name, at: performance.now() } : null;
    pet = null;
    petState = 'loading';
    syncPet();
    try {
      const info = meta || withTimeout(Promise.resolve().then(() => api.pet.getMeta()), 1400).catch(() => null);
      const [shot, details] = await Promise.all([withTimeout(capture('current'), 4800).catch(() => null), info]);
      if (id !== captureId) return;
      const avatar = meta ? initial : avatarSource(details);
      if (!shot && !avatar) throw new Error('No pet image');
      const photo = shot || {
        portrait: await withTimeout(readPortrait(avatar, true), 1200),
        breed: details.breed, mode: details.renderMode
      };
      if (id !== captureId) return;
      const name = details?.breed === photo.breed && typeof details?.name === 'string'
        ? details.name.trim().slice(0, 32) : '';
      const driver = {
        portrait: photo.portrait, coat: readCoat(photo.portrait), mode: photo.mode === '3d' ? '3D' : '2D',
        name: name && name !== 'KuroCat' ? name : petTitle(), avatar: !shot
      };
      pet = driver;
      petState = 'ready';
      if (!garage.hidden && prefs.usePet) waveHello(170);
      syncPet();
      if (!shot) return;
      // Portraits are captured once per pet, never during the race loop.
      for (const pose of ['happy','exhausted']) {
        const shot = await withTimeout(capture(pose),4200).catch(()=>null);
        if (id !== captureId) return;
        if (shot?.breed===photo.breed && shot.mode===photo.mode) driver[pose]=shot.portrait;
      }
    } catch {
      if (id !== captureId) return;
      pet = null;
      petState = 'error';
      syncPet();
    }
  }

  function petChanged(meta) {
    // Collapse duplicate notifications while the same photo is being taken.
    // A later wardrobe change or an explicit refresh must still take a new shot.
    if (petState === 'loading' && pendingPortrait && performance.now() - pendingPortrait.at < 150 &&
        meta?.avatarDataUrl === pendingPortrait.src && meta.name === pendingPortrait.name &&
        meta.breed === lastAvatar.breed && meta.renderMode === lastAvatar.mode) return;
    garageLine='';
    if (prefs.usePet || panelName === 'driver' || trip?.cat === petSlot) loadPet(meta);
    else {
      captureId++;
      pet = null;
      petState = 'idle';
    }
  }

  // Canvas artwork uses small vector primitives at a fixed design scale.
  const ink = '#142544';
  const white = '#fff';
  const yellow = '#ffcf35';
  const pathCache = new Map();

  function paint(c, p, fill, stroke, width = 1) {
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.lineWidth = width;
      c.strokeStyle = stroke;
      c.stroke(p);
    }
  }

  function shape(c, d, fill, stroke, width) {
    if (!pathCache.has(d)) pathCache.set(d, new Path2D(d));
    paint(c, pathCache.get(d), fill, stroke, width);
  }

  function oval(c, x, y, rx, ry, fill, stroke, width = 1, tilt = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, tilt, 0, TAU);
    if (fill) { c.fillStyle = fill; c.fill(); }
    if (stroke) { c.lineWidth = width; c.strokeStyle = stroke; c.stroke(); }
  }

  function box(c, x, y, w, h, radius, fill, stroke, width) {
    const path = new Path2D();
    if (path.roundRect) path.roundRect(x, y, w, h, radius);
    else path.rect(x, y, w, h);
    paint(c, path, fill, stroke, width);
  }

  function polygon(c, fill, ...points) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fill();
  }

  function line(c, stroke, width, ...points) {
    c.lineWidth = width;
    c.strokeStyle = stroke;
    c.beginPath();
    c.moveTo(points[0], points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
    c.stroke();
  }

  function grad(c, y1, y2, ...colors) {
    const g = c.createLinearGradient(0, y1, 0, y2);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }

  function at(c, x, y, scale, draw, angle = 0) {
    c.save();
    c.translate(x, y);
    if (angle) c.rotate(angle);
    c.scale(scale, scale);
    draw();
    c.restore();
  }

  function badge(c, text, x, y, size, fill, outline, width = 2) {
    c.font = 'italic 1000 ' + size + 'px "Arial Black", "Segoe UI", "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    if (outline) { c.strokeStyle = outline; c.lineWidth = width; c.strokeText(text, x, y); }
    c.fillStyle = fill;
    c.fillText(text, x, y);
  }

  function star(c, x, y, r, color = white) {
    at(c, x, y, r / 10, () => shape(c, 'M0-13Q1-2 10 0Q1 1 0 13Q-2 2-10 0Q-2-1 0-13Z', color));
  }

  function paw(c, x, y, s, col) {
    at(c, x, y, s, () => {
      shape(c, 'M-10 4Q-6-4 0-3Q6-4 10 4Q15 14 0 10Q-15 14-10 4', col);
      for (const side of [-1, 1]) {
        oval(c, 12 * side, -4, 3.6, 4.8, col, null, 0, side * .44);
        oval(c, 4.5 * side, -10, 3.65, 5, col, null, 0, side * .1);
      }
    });
  }

  const racingCoats=[
    { fur:'#ffb33d',light:'#ffe092',shade:'#d6762e',mark:'#ce601f',bib:'#fff3ce',
      band:'#ffce38',lens:['#733f28','#d47825','#ffdb63'] },
    { fur:'#fffaf0',light:'#fffcf7',shade:'#e7babc',mark:'#f48a72',bib:'#fff9ec',
      band:'#ff659e',lens:['#65254d','#ee447c','#ffb8c6'] },
    { fur:'#344a7e',light:'#536fa7',shade:'#1c2f5d',mark:'#162e58',bib:'#d6f3ff',
      band:'#43e3ff',lens:['#151c54','#3274e6','#95f6ff'] }
  ];

  function rivalPin(c,role,back) {
    if (role===0) {
      // Bun's parcel patch.
      at(c,back ? 60 : -65,-55,.78,()=>{
        shape(c,'M-20-10L0-19L20-10V11L0 21L-20 11Z','#ee9a41',ink,4);
        shape(c,'M-20-10L0-19L20-10L0 0Z','#ffea9b',ink,3);
        line(c,ink,3,0,0,0,19);
        line(c,'#fff8ce',5,-8,-14,10,-5,10,3);
      },back ? .2 : -.2);
    } else if (role===1) {
      // Peach's bow is visible from either camera.
      at(c,back ? -61 : 60,-62,.84,()=>{
        for(const sign of [-1,1]) at(c,0,0,1,()=>{
          c.scale(sign,1);
          shape(c,'M0 1Q28-32 31-12Q36 10 28 19Q22 24 0 6Z','#ff578f',ink,4);
          shape(c,'M7 0L21-5L17 2L22 9Z','#bf2c6f');
          line(c,'#ffdddf',4,15,-8,23,-12);
        });
        oval(c,0,2,10,10,'#fff396',ink,4);
      },back ? -.33 : .33);
    } else if (role===2) {
      at(c,back ? 59 : -60,-59,.96,()=>{
        shape(c,'M2-24L-19 4H-4L-10 22L21-9H5L16-24Z','#63f6ff',ink,4);
        line(c,white,3,6,-20,-5,-7);
      });
    }
  }

  function catHead(c, index, blink = false, back = false) {
    const role=index-rivalSlot(0);
    const cat = cats[index] || racingCoats[role] || cats[1];
    const { fur, light, shade, mark, bib } = cat;
    const head = 'M-79-19Q-88-57-79-89Q-75-100-41-76L-30-68Q-6-75 28-68Q58-94 72-94Q83-93 80-25Q92-4 89 16C87 48 52 65 0 65Q-75 66-88 27Q-96 6-79-19Z';
    const fill = grad(c, -69, 52, light, fur, fur, shade);
    shape(c, head, fill, ink, 5);
    c.save();
    c.clip(pathCache.get(head));
    if (!back) {
      shape(c, 'M-72-41Q-76-75-71-82Q-57-78-40-59L-71-34ZM41-60Q56-77 70-81Q75-72 69-39Z', '#ff9890', mark, 3);
      shape(c, 'M-73-51L-62-44-68-60-56-50-52-41ZM52-51L62-59 61-47 70-54 68-39Z', bib);
    }
    if (role===1) {
      c.save();
      if (back) c.scale(-1,1);
      shape(c,'M-96-15Q-28-10-9-85L-98-103Z',mark);
      shape(c,'M33-89Q47-21 101-26L102-102Z','#b25855');
      c.restore();
    } else if (role===2) {
      shape(c,'M-94 10L-55 4L-68 13L-52 10L-91 27ZM95 10L56 4L68 13L52 10L91 27Z','#91c5ed');
      shape(c,'M-30-74L-7-28L-1-46L12-35L28-74Z','#21335d');
    } else if (index === 2) {
      shape(c, 'M0-83Q3-49-25-30Q-46-6-96-9L-94-96Z', mark);
      shape(c, 'M32-82Q31-22 94-15L102-92Z', '#425069');
    } else {
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        shape(c, 'M91-8Q56-2 65 4Q72 11 93 8ZM96 14Q55 14 68 24Q74 29 93 30Z', mark);
        shape(c, 'M19-74Q13-51 17-44Q24-44 33-77Z', mark);
        c.restore();
      }
      shape(c, 'M-7-74Q-4-27 1-35Q7-37 8-75Z', mark);
    }
    if (back) {
      shape(c, 'M-100-41Q0-20 99-41L99-10Q0 7-99-10Z', '#1c3457', ink, 5);
      shape(c, 'M-100-30Q0-12 99-30L100-23Q0-5-100-23Z', cat.band || '#67dfff');
      box(c, -20, -32, 40, 32, 7, cat.band || yellow, ink, 4);
      paw(c, 0, -14, .85, ink);
      shape(c, 'M-84 41Q-24 58 0 41Q24 59 84 41V78H-84Z', shade);
    } else {
      shape(c, 'M-89 34Q-53 6-24 13Q-6 1 12 12Q44 3 84 34L60 70H-65Z', bib);
    }
    c.restore();
    shape(c, head, null, ink, 5);
    if (back) {
      if (cat.band) rivalPin(c,role,true);
      return;
    }

    // Aviator goggles sit above the eyes, leaving the face visible.
    at(c, -4, -49, 1, () => {
      shape(c, 'M-83 11Q-25-8 77 5L81 20Q7 11-82 26Z', '#395271', ink, 4);
      box(c, -18, -1, 36, 14, 6, yellow, ink, 4);
      for (const side of [-1, 1]) {
        at(c, 39 * side, 4, 1, () => {
          oval(c, 0, 0, 32, 25, cat.band || '#ffe059', ink, 4);
          oval(c, 0, 0, 25, 19, grad(c, -18, 17, ...(cat.lens || ['#16366c', '#157ac2', '#6de8ff'])), ink, 3);
          shape(c, 'M-21-8Q-14-19 5-17L-7 3-15 2-4-14Z', cat.lens ? '#fff5dbaf' : '#96f7ff');
          line(c, white, 3.5, -16, -8, -11, -12, -6, -13);
          oval(c, 16, 5, 3.2, 2.5, '#fff9bd');
        }, side * .11);
      }
    }, -.055);
    if (cat.band) rivalPin(c,role,false);
    for (const side of [-1, 1]) {
      const x = side * 37 - 7;
      if (blink) {
        at(c, x, 7, 1, () => shape(c, 'M-12 4Q0-11 12 4', null, role===2 ? '#c2f8ff' : ink, 5));
      } else {
        oval(c, x, 4, 11.5, 15, '#151e39', role===2 ? '#64f3ff' : index === 1 ? '#ffd563' : null, 3);
        oval(c, x, 11, 7, 4.8, '#674448');
        oval(c, x - 3.5, -2, 4.8, 5.1, white);
        oval(c, x + 4.5, 7, 2.6, 2.6, '#ffe4bf');
      }
      oval(c, side * 54 - 6, 23, 12, 6, '#ff9390');
      line(c, '#ff686a', 2, side * 54 - 9, 21, side * 54 - 11, 25);
      line(c, '#ff686a', 2, side * 54 - 3, 21, side * 54 - 5, 25);
      for (let k = 0; k < 2; k++) {
        line(c, ink, 3.4, side * 68, 19 + k * 9, side * (99 - k * 5), 14 + k * 23);
      }
    }
    at(c, -8, 17, 1, () => {
      shape(c, 'M-6-2Q-8-7 0-7T6-2L1 2Q0 4-6-2Z', ink);
      shape(c, 'M-10 10Q1 32 10 10L0 4Z', '#ff7e85', ink, 3);
      shape(c, 'M-18 5Q-10 16 0 4Q10 16 18 5M0 4V1', null, ink, 3.8);
    });
  }

  // Front camera, in a 480 by 330 design space. The harness follows the
  // torso. Both gloves share the wheel's axis, independent of the head.
  function racingGlove(c, car) {
    const [, paint, mid] = car.paint;
    shape(c, 'M-19 10L-17 25Q0 33 16 24L17 9Z', mid, ink, 4);
    line(c, car.trim, 4, -15, 20, -3, 23, 13, 20);
    shape(c, 'M-17 12Q-27 3-18-10Q-7-24 12-14Q22-10 17 1Q29 2 23 11Q17 18 6 15Q-5 21-17 12Z',
      grad(c, -18, 17, '#ffffff', '#fff9e7', '#cfdeed'), ink, 4);
    shape(c, 'M-17-5Q-6-20 10-11L15-5Q0-8-17 2Z', paint);
    shape(c, 'M18 0Q9 1 9 9M-11 9L-10 14M-1 11L-1 16', null, '#5b678a', 2.6);
  }

  function steeringWheel(c, car, angle, grip = true) {
    at(c, 235, 183, 1, () => {
      // Foreshortened rim, spokes, column and centre marker.
      c.save();
      c.scale(1, .72);
      c.rotate(angle);
      oval(c, 0, 0, 57, 53, null, '#101b31', 20);
      oval(c, 0, 0, 57, 53, null, '#424f68', 9);
      shape(c, 'M-34-40Q-22-50-12-49', null, '#909eb7', 4);
      line(c, yellow, 12, -3, -53, 3, -53);
      for (let i = 0; i < 3; i++) {
        at(c, 0, 0, 1, () => {
          shape(c, 'M-15 0L-6 46H6L15 0Z', '#91a9c2', ink, 4);
          oval(c, 0, 28, 3, 4, ink);
        }, i * TAU / 3);
      }
      c.restore();
      oval(c, 0, 0, 19, 16, '#213253', ink, 3);
      paw(c, 0, 0, .72, yellow);
      if (!grip) return;
      for (const side of grip===-1 ? [-1] : [-1, 1]) {
        const x = side * 53 * cos(angle) + 14 * sin(angle);
        const y = .72 * (side * 53 * sin(angle) - 14 * cos(angle));
        at(c, x, y, .92, () => {
          c.scale(-side, 1);
          racingGlove(c, car);
        }, side * -.22 + angle * .68);
      }
    });
  }

  function victoryCup(c) {
    for(const s of [-1,1]) {
      at(c,0,0,1,()=>{
        c.scale(s,1);
        shape(c,'M20-24H43Q43 2 18 5',null,ink,11);
        shape(c,'M20-24H43Q43 2 18 5',null,'#ffca42',6);
      });
    }
    box(c,-6,4,12,22,3,'#ffc12c',ink,3);
    shape(c,'M-29-29H29Q29 13 0 13Q-29 13-29-29Z',grad(c,-28,13,'#fff398','#ffc029','#e87b27'),ink,3.7);
    box(c,-32,-34,64,9,4,'#ffe88d',ink,3.5);
    paw(c,0,-9,.88,'#993815');
    box(c,-17,20,34,7,3,'#ffcc55',ink,3);
    box(c,-23,26,46,11,3,'#362543',ink,3);
    box(c,-13,29,26,5,1,'#ffe169');
    star(c,-26,-30,8,white);
  }

  function raceHelmet(c,back=false) {
    shape(c,'M-92 9Q-100-79-16-79H15Q99-79 92 9L77 13Q77-26 39-29H-39Q-76-26-77 13Z',
      grad(c,-80,8,'#fff2bc','#ffbf2d','#ec702c'),ink,5);
    shape(c,'M-15-78H11L16-30H-11Z','#fff9d0');
    box(c,-78,-39,156,14,7,'#193751',ink,3);
    line(c,'#7ef7e6',4,-65,-34,62,-34);
    for (const s of [-1,1]) {
      oval(c,s*85,1,15,23,ink,'#f5982e',5);
      star(c,s*85,1,10,'#ffde79');
    }
    if (back) paw(c,0,-54,.9,ink);
    else star(c,1,-56,12,'#f58a30');
  }

  const perkNames=()=>tr(['薄荷围巾','极光涂装','星芒头盔'],['Mint scarf','Aurora paint','Star helmet']);
  const slotName=id=>id ? nameOf(team[id-1]) : tr('你','You');
  const medals=['#ffcb55','#c1daf3','#e59c75','#a2a5c9'];

  function drawPodium(c,rounds,driver,age) {
    const table=standings(rounds);
    const final=rounds.at(-1);
    const still=age==null;
    const time=still ? 1.5 : age;
    const lift=still ? 1 : 1-(1-clamp((time-.25)/.69,0,1))**3;
    c.lineCap=c.lineJoin='round';
    c.fillStyle=grad(c,0,320,'#161d43','#533276','#db7772');
    c.fillRect(0,0,720,320);
    for(const x of [70,275,445,650]) {
      polygon(c,'#fff1a510',x,0,x+24,0,540+(x-360)*.48,320,180+(x-360)*.48,320);
    }
    for (let i=0;i<51;i++) {
      const x=wrap(33+i*107+sin(time*4+i)*12,720);
      const y=wrap(i*73+time*62,293);
      if (i%7===0) star(c,x,y,5+i%6,'#fff3c4');
      else line(c,['#ffdc73','#65f1e6','#fc83b8'][i%3],4,x,y,x+5*cos(i+time*3),y+6*sin(i+time*3));
    }
    const tints=['#69f2dd','#ffcb55','#ffa0c9','#70d3ff'];
    for(const rank of [2,1,0]) {
      const {id,points}=table[rank];
      const x=[360,136,584][rank], top=[209,242,254][rank];
      const joy=rank===0 || (!still && sin(time*4+rank)>.7);
      const bob=still ? 0 : sin(time*6+rank*1.7)*4;
      const cat=id ? rivalSlot(id-1) : final.cat;
      const coat=medals[rank];
      const glove=id ? opponentCars[id+2] : tuned(cars[final.car]);
      at(c,x,top-59+bob,rank===0 ? .91 : .82,()=>{
        // Curve the sleeves behind the head. The paws stay on the cup handles.
        const handY=40-140*lift;
        if (!rank) for(const s of [-1,1]) {
          at(c,0,0,1,()=>{
            c.scale(s,1);
            c.beginPath();
            c.moveTo(42,60);
            c.quadraticCurveTo(135,44-86*lift,54,handY);
            c.strokeStyle=ink; c.lineWidth=39; c.stroke();
            c.strokeStyle=glove.paint[1]; c.lineWidth=30; c.stroke();
            c.strokeStyle=glove.paint[0]; c.lineWidth=7; c.stroke();
          });
        }
        box(c,-62,12,124,99,36,glove.paint[1],ink,5);
        if (!id && cat===petSlot && driver) {
          const photo=joy && driver.happy ? driver.happy : driver.portrait;
          c.drawImage(photo,0,0,504,348,-104,-81,208,144);
        } else at(c,0,0,.86,()=>catHead(c,cat===petSlot ? 1 : cat,joy));
        if (!id && (tour.wear&4)) raceHelmet(c);
        shape(c,'M-57 41Q-5 67 59 41L56 60Q4 81-55 60Z',!id && (tour.wear&1) ? '#2ddcbf' : '#ff4d57',ink,4);
        for(const side of [-1,1]) {
          const height=rank===0 ? handY : 30+side*13*sin(time*7+rank);
          const reach=rank===0 ? 54 : 76;
          at(c,side*reach,height,1.03,()=>racingGlove(c,glove),side*.25);
        }
        if(!rank) at(c,0,handY+5,1.22,()=>victoryCup(c));
      });
      const width=rank===0 ? 238 : 208;
      box(c,x-width/2,top,width,134,14,grad(c,top,top+90,'#383558','#171931'),coat,4);
      box(c,x-width/2+3,top+3,width-6,7,3,coat);
      badge(c,'#'+(rank+1),x-68,top+38,27,coat);
      badge(c,slotName(id),x+18,top+37,26,tints[id]);
      if(!rank) badge(c,points+tr(' 分',' pts'),x,top+77,28,white);
    }
  }

  function podium(rounds,driver,animate) {
    const art=el('canvas','podium');
    art.width=1440;
    art.height=640;
    art.setAttribute('role','img');
    label(art,standings(rounds).slice(0,3).map(a=>slotName(a.id)+' '+a.points).join(' · '));
    content.append(art);
    const c=art.getContext('2d');
    c.scale(2,2);
    const start=performance.now();
    function draw(now) {
      if (!art.isConnected || !panel.open) return;
      const age=(now-start)/1000;
      const play=animate && !reduced.matches && !document.hidden && age<2.2;
      drawPodium(c,rounds,driver,play ? age : null);
      if (play) requestAnimationFrame(draw);
    }
    draw(start);
  }

  // These lenses move in the same local coordinates as the head and helmet.
  function driverShades(c,driver,{neon,drop}) {
    const eye=driver?.mode==='2D' ? -2 : driver ? 14 : 13;
    at(c,driver ? 0 : -6,eye-drop,1,()=>{
      const rim=neon ? '#68fbff' : '#0e1730';
      line(c,rim,7,-82,-10,82,-10);
      for (const x of [-32,32]) {
        at(c,x,0,1,()=>{
          shape(c,'M-31-19Q0-24 31-19L26 7Q22 24 2 22Q-25 25-27 9Z',
            grad(c,-21,22,...(neon ? ['#321855','#322066','#bb28cf'] : ['#131933','#222a4a','#125783'])),rim,4);
          if (neon) line(c,'#ff90ee',6,-11,6,0,-5,11,6);
          else {
            line(c,'#76f1ff',5,-16,3,-6,-9,0,-9);
            line(c,white,4,-1,6,10,-7);
          }
        });
      }
    });
  }

  function cockpit(c, car, catId, driver, pose) {
    const mint=tour.wear&1;
    const { lean = 0, turn = 0, lift = 0, tilt = 0, joy = false, flutter = 0 } = pose;
    const [shine, main, mid, dark] = car.paint;
    // Padded bucket seat and side bolsters.
    shape(c, 'M126 210L144 116Q149 94 176 94H320Q346 94 353 118L368 205Z',
      grad(c, 97, 204, '#56678b', '#15223d', '#0b1434'), ink, 6);
    for (const side of [-1, 1]) {
      at(c, 250, 0, 1, () => {
        c.scale(side, 1);
        shape(c, 'M99 203L82 139L85 111Q102 108 106 142L118 203Z', '#486085', ink, 4);
        line(c, '#889cbb', 4, 94, 121, 104, 166);
      });
    }
    at(c, 303, 130, 1, () => {
      shape(c, 'M-12 8Q34-22 60-5T139-7L115 11L126 20Q78 32 44 13Q21 5 4 23Z', mint ? '#18aeaa' : '#ff4340', ink, 4);
      shape(c, 'M38-4Q46-9 71 2T113 5Q91 16 66 8Z', mint ? '#a2ffda' : '#ffbd52');
    }, flutter);
    at(c, 249 + lean * 9, 145, 1, () => {
      shape(c, 'M-93 40Q-84-19-47-26H45Q84-18 91 44L62 72H-68Z', grad(c, -25, 65, shine, main, mid, dark), ink, 5);
      for (const side of [-1, 1]) {
        c.save();
        c.scale(side, 1);
        shape(c, 'M44-16L65-6L28 58H8Z', '#1b2b49', ink, 3);
        line(c, '#92a6bd', 3, 52, 0, 32, 32);
        shape(c, 'M65 2L84 25Q84 49 60 53L38 39Z', mid, ink, 4);
        line(c, car.trim, 6, 67, 13, 74, 26);
        c.restore();
      }
      box(c, -12, 7, 22, 29, 5, '#dce1f5', ink, 4);
    }, tilt * .32);
    // The transparent portrait ends inside the collar, behind the harness.
    at(c, 251 + lean * 13, 76 + lift, 1, () => {
      if (driver) {
        const photo = joy && driver.happy ? driver.happy : driver.portrait;
        c.drawImage(photo, 0, 0, 504, 348, -111, -76, 222, 153.3);
      } else {
        at(c, 0, 10, .85, () => catHead(c, catId, joy));
      }
      if (tour.wear&4) raceHelmet(c);
      if (pose.shades) driverShades(c,driver,pose.shades);
      // A 2D skin can supply the same portrait for all three host poses.
      // Keep its eyes intact and signal the expression with light and blush.
      else if ((driver?.mode==='2D' || driver?.avatar) && joy) {
        for (const side of [-1,1]) {
          oval(c,side*51,20,13,6,'#ff799a78');
          line(c,'#ff597e',2.1,side*51-3,22,side*51,17);
          line(c,'#ff597e',2.1,side*51+2,22,side*51+5,17);
          star(c,side*31-5,-6,6,'#fffbd3');
        }
      }
    }, tilt);
    at(c, 249 + lean * 10, 138 + lift * .35, 1, () => {
      shape(c, 'M-73-12Q-3 12 73-15L69 4Q-6 27-69 5Z', mint ? '#19cfb6' : '#eb3040', ink, 4);
      shape(c, 'M41 4L69-4L58 25Z', mint ? '#75ffdc' : '#fa4f34', ink, 3);
      oval(c, 54, 5, 9, 8, yellow, ink, 3);
      paw(c, 54, 6, .37, ink);
    }, tilt * .42);
    if (pose.hello!=null) {
      steeringWheel(c,car,turn,-1);
      const phase=pose.hello;
      const up=sin(Math.PI*phase)**.72;
      const wag=sin(phase*5*Math.PI);
      const gripX=235+53*cos(turn)+14*sin(turn);
      const gripY=183+.72*(53*sin(turn)-14*cos(turn));
      const x=lerp(gripX,361+wag*13,up), y=lerp(gripY,67-7*wag,up);
      const arm=[307,152,lerp(307,345,up),lerp(163,143,up),x,y];
      line(c,ink,31,...arm);
      line(c,main,22,...arm);
      at(c,x,y,.92+.28*up,()=>{
        c.scale(-1,1);
        racingGlove(c,car);
      },lerp(-.22+turn*.68,.12+wag*.48,up));
      if (up>.72) star(c,x+31,y-25,(up-.72)*41,yellow);
    } else if (pose.salute!=null) {
      steeringWheel(c,car,turn,pose.single ? -1 : false);
      for(const side of pose.single ? [1] : [-1,1]) {
        const phase=sin(pose.salute*13+side);
        const cup=pose.trophy!=null && side===1;
        const x=247+side*(108+phase*12)+(cup ? 28 : 0);
        const y=110+phase*19-(cup ? 42*pose.trophy : 0);
        const arm=[247+side*72,146,247+side*101,139,x,y];
        line(c,ink,34,...arm);
        line(c,car.paint[1],24,...arm);
        line(c,car.paint[0],5,arm[2]+side*6,arm[3]-2,x+side*7,y+4);
        if (cup) {
          at(c,x+3,y-42,1.34,()=>victoryCup(c),phase*.15);
        }
        at(c,x,y,1.3,()=>racingGlove(c,car),side*(.46+phase*.38));
      }
    } else steeringWheel(c,car,turn,pose.free ? false : pose.reach ? -1 : true);
  }

  // Exposed tyres use a broad tread and a narrow alloy rim on the camera side.
  function frontTyre(c, car, spin, near) {
    const w = near ? 41 : 36;
    box(c, -w, -52, 2 * w, 105, 22, grad(c, -50, 50, '#576783', '#263550', '#10182e', '#1c2539'), ink, 5);
    c.save();
    const tyre = new Path2D();
    tyre.rect(-w + 3, -42, w * 2 - 6, 83);
    c.clip(tyre);
    for (let y = -60 + wrap(spin * 65, 21); y <= 51; y += 21) {
      line(c, '#0a172c', 5, -w, y, -8, y + 9);
      line(c, '#0a172c', 5, 8, y + 9, w, y);
      line(c, '#43516b', 2, -w, y + 3, -8, y + 12);
    }
    c.restore();
    line(c, '#111e35', 5, 0, -50, 0, 49);
    if (near) {
      oval(c, 31, -1, 25, 51, '#152138', ink, 4);
      oval(c, 34, -1, 17, 39, '#192844', '#9eaec3', 5);
      at(c, 34, -1, 1, () => {
        c.scale(.44, 1);
        c.rotate(-spin);
        for (let i = 0; i < 5; i++) {
          c.rotate(TAU / 5);
          shape(c, 'M-9 2L-5-34H6L10 2Z', '#d1e8ff');
        }
        oval(c, 0, 0, 15, 15, car.paint[1], ink, 4);
        oval(c, 0, 0, 6, 6, yellow);
      });
    }
  }

  const finishes = [
    null,
    ['#fffefa','#fff1ce','#ebb47d','#a66154'],
    ['#ffb9e6','#ff70ac','#df3270','#963960'],
    ['#87ecff','#209cff','#2854cb','#162260'],
    ['#fffab9','#ffca37','#ef8521','#994019']
  ];
  const unlockAt = [0, 0, 1000, 5000, 20000];
  function tuned(car) {
    if (tour.wear&2) return {...car,paint:['#dafcff','#58f9d6','#7d5ae6','#342675'],trim:'#ffe99b'};
    const paint = finishes[prefs.paint];
    return paint && club.metres >= unlockAt[prefs.paint] ? { ...car, paint } : car;
  }

  function nose(c, carIndex) {
    const car = tuned(cars[carIndex]);
    const [shine, main, mid, dark] = car.paint;
    const trim = car.trim;
    // Low smoked windscreen. Rim ends at the mirrors, below the driver's face.
    shape(c, 'M118 212L132 169Q136 155 156 163Q239 180 322 162Q340 157 349 170L367 214Z',
      grad(c, 159, 214, '#c4fbff35', '#71d6ff3a', '#299deb95'), ink, 4);
    shape(c, 'M142 163Q128 162 127 193L144 204L169 166ZM302 167L267 207H282L318 164Z', '#e4fbff75');
    shape(c, 'M135 169Q140 158 161 165Q233 179 310 166', null, '#edffff', 2.8);
    const shell = 'M73 241Q80 209 117 204L161 201Q211 208 296 202L346 194Q376 186 396 218L384 268Q352 290 232 292Q120 296 77 271Z';
    shape(c, shell, grad(c, 196, 290, shine, main, main, mid, dark), ink, 6);
    c.save();
    c.clip(pathCache.get(shell));
    shape(c, 'M53 258Q235 282 387 244L409 296H58Z', mid);
    shape(c, 'M384 184L290 290H321L405 207Z', dark);
    shape(c, 'M201 201H225L203 296H173ZM234 201H246L227 296H214Z', trim);
    if (carIndex === 2) {
      shape(c, 'M88 211L152 247L136 215L191 255L110 234ZM318 208L265 242L278 222L246 245L267 215Z', '#7ffbff');
    } else if (carIndex === 1) {
      for (const x of [155, 282]) {
        for (let j = 0; j < 3; j++) oval(c, x, 223 + j * 13, 4, 4, trim);
      }
    }
    shape(c, 'M91 220Q121 195 191 211Q125 209 91 220ZM270 207Q354 181 376 207Q341 197 270 207Z', '#ffffffa6');
    c.restore();
    // Separate lamp shapes give each chassis its own front profile.
    for (const side of [-1, 1]) {
      at(c, side === 1 ? 325 : 110, side === 1 ? 230 : 236, side === 1 ? 1 : .92, () => {
        c.scale(side, 1);
        if (carIndex === 2) {
          shape(c, 'M-30 8L22-20L32-12L21 12L-15 20Z', '#91cdff', ink, 4);
          shape(c, 'M-22 10L23-14L13 5Z', '#fff');
          line(c, trim, 4, -4, 12, 19, 6);
        } else {
          oval(c, 0, 0, 26, 24, '#799aba', ink, 4);
          oval(c, -2, -1, 21, 19, grad(c, -20, 16, '#fbffff', '#fffbdc', '#ffc448'), '#585471', 2.8);
          oval(c, -6, -7, 10, 6, white, null, 0, -.32);
          if (carIndex === 1) oval(c, 30, 11, 9, 8, '#fffadd', ink, 3);
        }
        line(c, '#ffba30', 6, -21, 28, -4, 29);
      });
    }
    shape(c, 'M62 264Q206 287 364 257L389 258L377 287Q202 314 57 289Z',
      grad(c, 258, 288, '#98b3cc', '#384965', '#18253f'), ink, 5);
    shape(c, 'M66 284Q192 302 378 279', null, trim, 5);
    shape(c, 'M129 271Q202 281 280 270L263 290Q204 297 145 289Z', '#0e1d34', ink, 4);
    for (const x of [151,166,244,259]) line(c, '#4f6684', 3, x, 280, x + 3, 286);
    at(c, 216, 244, 1, () => {
      oval(c, 0, 0, 40, 31, '#ffefb5', ink, 4.5);
      oval(c, 0, -2, 36, 26, '#fffdf0');
      badge(c, car.number, -1, 3, 35, ink);
    }, -.045);
    paw(c, 207, 286, .58, yellow);
  }

  function showcase(c, carIndex, catId, joy = false, driver = selectedPet(), pose = {}) {
    const car = tuned(cars[carIndex]);
    const [shine, main, mid, dark] = car.paint;
    const { spin = 0, bounce = 0, turn = 0 } = pose;
    oval(c, 241, 301, 218, 21, '#09173042', null, 0, -.032);
    oval(c, 235, 300, 194, 15, '#0b193e91', null, 0, -.031);
    box(c, 77, 216, 310, 68, 21, ink);
    for (const side of [-1, 1]) {
      at(c, side === 1 ? 407 : 92, 216, .81, () => frontTyre(c, car, spin, side === 1));
    }
    at(c, 0, bounce, 1, () => {
      line(c, ink, 14, 102, 129, 132, 211);
      line(c, ink, 14, 402, 122, 378, 210);
      shape(c, 'M65 122L439 107L439 135L64 152Z', mid, ink, 5);
      shape(c, 'M57 106L102 117L93 163L55 148ZM420 115L460 95L451 139L423 145Z', main, ink, 5);
      line(c, shine, 5, 67, 115, 91, 121);
      line(c, shine, 5, 431, 118, 452, 108);
      shape(c, 'M93 189Q119 162 158 167L333 161Q388 145 423 204L363 265L92 262Z',
        grad(c, 147, 259, shine, main, mid, dark), ink, 5);
      cockpit(c, car, catId, driver, { ...pose, joy });
      for (const side of [-1, 1]) {
        at(c, side < 0 ? 112 : 361, side < 0 ? 183 : 174, 1, () => {
          c.scale(side, 1);
          line(c, ink, 9, -5, 21, 19, -4);
          shape(c, 'M2-13Q4-25 39-21Q58-16 43-1L14 6Q0 4 2-13Z', main, ink, 4);
          line(c, shine, 4, 12, -15, 32, -17);
          line(c, car.trim, 4, 19, -3, 38, -7);
        });
      }
    });
    for (const side of [-1, 1]) {
      at(c, (side < 0 ? 65 : 383) + turn * 7, side < 0 ? 257 : 253, side < 0 ? .95 : 1.05,
        () => frontTyre(c, car, spin, side > 0), turn * .055);
    }
    at(c, 0, bounce, 1, () => {
      shape(c, 'M24 240Q29 181 98 193L150 216L114 246Q82 201 24 240Z',
        grad(c, 192, 231, shine, main, mid), ink, 5);
      shape(c, 'M292 214Q359 158 413 196L439 229Q389 205 363 256Z',
        grad(c, 180, 237, shine, main, mid), ink, 5);
      shape(c, 'M39 212Q69 183 103 202Q64 199 39 212ZM322 200Q381 172 407 200Q379 187 322 200Z', '#ffffffbf');
      nose(c, carIndex);
    });
  }

  function cloud(c, x, y, size, rim, base) {
    at(c, x, y, size, () => {
      shape(c, 'M-116 2Q-106-11-82-9Q-79-32-49-30C-35-66 7-76 33-43Q53-47 66-25Q89-26 95-9Q124-8 127 2Z', rim);
      shape(c, 'M-96 2Q-81-4-56-5Q-50-17-28-14Q-9-51 28-30Q56-32 63-13Q84-13 101 2Z', base);
    });
  }

  function tower(c, x, y, size) {
    at(c, x, y, size, () => {
      shape(c, 'M-34 0L-19-140H17L37 0Z', '#fff7da', '#365683', 3);
      shape(c, 'M-24-99H23L28-65H-27ZM-32-32H33L37 0H-34Z', '#ff564e');
      shape(c, 'M0-139H18L36 0H8Z', '#25497941');
      box(c, -6, -57, 11, 17, 5, '#355e87');
      box(c, -6, -119, 11, 13, 5, '#355e87');
      box(c, -19, -171, 38, 36, 4, '#ffed8b', '#2b4d76', 4);
      line(c, '#365883', 3, -8, -170, -8, -140);
      line(c, '#365883', 3, 8, -170, 8, -140);
      shape(c, 'M-25-171L0-193L25-171Z', '#ff534b', '#365583', 3);
      line(c, '#355785', 4, 0, -193, 0, -212);
      polygon(c, '#f64b51', 1, -210, 36, -203, 1, -196);
      box(c, -32, -142, 64, 10, 4, '#42628c');
      line(c, '#375e87', 2, -29, -142, -29, -154, 29, -154, 29, -142);
      star(c, -10, -158, 10);
    });
  }

  function sail(c, x, y, size, color) {
    at(c, x, y, size, () => {
      polygon(c, '#fdfef9', -28, -6, 3, -70, 3, -7);
      polygon(c, color, 9, -54, 30, -8, 9, -8);
      polygon(c, '#2b5e96', -36, -3, 36, -3, 25, 4, -25, 4);
      line(c, '#fffae7', 3, -31, 7, 32, 7);
    });
  }

  function palm(c, x, y, size) {
    at(c, x, y, size, () => {
      shape(c, 'M-12 0Q-8-114 42-175Q8-76 12 0Z', '#975b49', '#633b48', 3);
      shape(c, 'M-5-5Q1-115 42-175Q3-85 9-5Z', '#d59261');
      for (let i = 0; i < 6; i++) {
        const a = i / 6;
        line(c, '#81434b', 3.5, -9 + a * a * 34, -14 - 142 * a, 8 + a * a * 20, -11 - 142 * a);
      }
      const leaf = 'M0 0Q36-63 115-7L91-8L94-1L66-7L69 1L50-5L51 4Q24-5 0 0Z';
      at(c, 39, -167, 1, () => {
        for (const side of [1, -1]) {
          c.save();
          c.scale(side, 1);
          for (const angle of [-.68, .17, .88]) {
            at(c, 0, 0, angle > .8 ? .85 : 1, () => {
              shape(c, leaf, '#008269', '#186173', 2);
              shape(c, 'M1-1Q36-62 112-8Q42-33 1-1Z', angle > .8 ? '#3ac677' : '#9fe452');
            }, angle);
          }
          c.restore();
        }
        oval(c, 0, 5, 8, 9, '#714451');
        oval(c, 12, 6, 8, 9, '#a2634e');
      });
    });
  }

  function sakura(c, x, y, s) {
    at(c, x, y, s, () => {
      shape(c, 'M-11 2Q0-76-20-108L-62-134L-28-128L-43-167L-6-122L11-158L8-108L54-162L33-112L10-89L12 3Z', '#623758', '#422d54', 3);
      shape(c, 'M-5 0Q9-79-10-100Q14-79 5 0Z', '#b96470');
      for (const [cx, cy, r] of [[0,-166,51],[-60,-141,42],[56,-147,45],[19,-131,36],[-21,-126,32]]) {
        oval(c, cx, cy, r * 1.08, r, '#cf5187');
        oval(c, cx - 3, cy - 7, r, r * .94, '#ff8cb6');
        oval(c, cx - 9, cy - 14, r * .82, r * .68, '#ffc2d1');
        oval(c, cx - 14, cy - 21, r * .5, r * .39, '#ffe0e0');
        for (let k = 0; k < 7; k++) {
          oval(c, cx + sin(k * 35) * r * .7, cy + cos(k * 38) * r * .6, 4, 3, '#fff2e5');
        }
      }
    });
  }

  function pagoda(c, x, y, s) {
    at(c, x, y, s, () => {
      line(c, '#573963', 5, 0, -148, 0, -216);
      for (let k = 0; k < 4; k++) {
        at(c, 0, -k * 38, 1 - k * .1, () => {
          box(c, -39, -44, 78, 44, 2, '#bc405f', '#763454', 3);
          for (let w = -25; w < 32; w += 17) box(c, w - 5, -34, 10, 20, 1, '#ffca83');
          shape(c, 'M-68-51Q-39-41 0-81Q39-41 68-51L48-37H-47Z', '#553b70', '#43325d', 2);
          line(c, '#ffa169', 4, -53, -37, 53, -37);
        });
      }
    });
  }

  function building(c, x, y, w, h, seed, far) {
    const color = seed % 3 === 0 ? '#18dffa' : seed % 3 === 1 ? '#fe5eb6' : '#d5a8ff';
    const wall = far ? '#6649bf' : '#242362';
    c.fillStyle = wall;
    c.fillRect(x, y - h, w, h + 2);
    c.fillStyle = far ? '#8a63d9' : '#393284';
    c.fillRect(x, y - h, w * .27, h + 1);
    if (!far && seed % 3 === 1) {
      box(c, x + w * .25, y - h - 12, w * .5, 13, 2, wall);
      line(c, wall, 3, x + w / 2, y - h - 38, x + w / 2, y - h);
      oval(c, x + w / 2, y - h - 38, 2.6, 2.6, '#ff6e9c');
    }
    c.fillStyle = color;
    c.fillRect(x, y - h + 3, w, far ? 2 : 4);
    if (seed % 3 === 0) c.fillRect(x + w * .24, y - h + 3, 2, h - 4);
    for (let a = 5; a < w - 5; a += 9) {
      for (let b = 10; b < h - 3; b += 11) {
        if (cos(a * b + seed * 14) > -.15) c.fillRect(x + a, y - h + b, 4.4, 4.5);
      }
    }
  }

  // A panorama tile spans x=0..1000. The road renderer scrolls two copies
  // according to the actual bearing of the course.
  // The desktop is a toy circuit drawn from scratch, with no desktop capture.
  function deskMug(c,x,y,s) {
    at(c,x,y,s,()=>{
      oval(c,0,-8,111,20,'#754a5340');
      oval(c,77,-83,44,46,null,'#46315a',27);
      oval(c,77,-83,44,46,null,'#ffdb95',17);
      shape(c,'M-84-165L-72-34C-67 5 67 5 72-34L84-165Z',grad(c,-152,-14,'#ffdf95','#ffaf62','#ec604e'),'#46315a',7);
      oval(c,0,-165,84,23,'#fff0c9','#46315a',7);
      oval(c,0,-161,71,15,'#8d4734');
      at(c,0,-160,1,()=>{c.scale(1,.27);paw(c,0,0,2.82,'#ffdab6');});
      line(c,'#fff1ba',8,-64,-129,-59,-72);
      paw(c,0,-79,2.74,'#fff6d2');
      for(let i=0;i<2;i++) at(c,-25+i*49,-186,1,()=>shape(c,'M0 0C-35-30 31-39 0-72',null,'#ffffffbb',9));
    });
  }

  function stationery(c,x,y,s) {
    at(c,x,y,s,()=>{
      for (const side of [-1,0,1]) {
        at(c,side*35,-75,1,()=>{
          box(c,-16,-209,32,205,5,['#ff6770','#fec34f','#81e6d6'][side+1],'#473655',5);
          line(c,'#fff6d8',5,-7,-197,-7,-60);
          shape(c,'M-16-208L0-250L16-208Z','#ffdfa5','#473655',4);
          polygon(c,'#473655',-8,-228,0,-250,8,-228);
        },side*.26);
      }
      shape(c,'M-91-141L-74-18Q0 4 74-18L91-141Z','#6861b6','#403059',7);
      box(c,-97,-160,194,28,11,'#a19ae5','#403059',6);
      paw(c,0,-77,2.7,'#fff3ca');
    });
  }

  function desktopArt(c) {
    c.fillStyle=grad(c,0,345,'#f99d88','#ffe9ad','#f4ba7b');
    c.fillRect(0,0,1000,375);
    box(c,122,-36,523,256,16,'#fce3c0','#bb6e67',9);
    box(c,140,-32,488,236,5,grad(c,0,176,'#7ea4eb','#ffc9ba','#fff3cf'));
    oval(c,489,93,48,48,'#ffed9b');
    cloud(c,326,89,1.1,'#ffe4c1','#fff5d8');
    cloud(c,582,135,.65,'#ffe4c1','#fff5d8');
    line(c,'#fff2d2',15,379,-7,379,201);
    line(c,'#fff2d2',13,140,58,629,58);
    for(let i=0;i<6;i++){
      const height=147+67*sin(1.9*i);
      const x=688+i*49;
      box(c,x,225-height,47,height,6,['#e07b78','#5d80a5','#8275bc'][i%3],'#654267',5);
      line(c,'#f9ddac',5,x+8,247-height,x+39,247-height);
      line(c,'#f9ddac',5,x+8,203,x+39,203);
    }
    box(c,0,215,1000,160,0,'#f6bf86');
    line(c,'#a65a52',6,0,215,1000,215);
    for(let i=0;i<8;i++) line(c,'#df946f',2,i*168-160,352,i*141,215);
    // Oversized keyboard, a mug, pencils and piled sketchbooks.
    for(let i=0;i<3;i++) {
      const x=48-i*14;
      box(c,x,201-43*i,199,47,9,['#ff8679','#9cd7cd','#a487c9'][i],'#51395a',5);
      box(c,x+19,211-43*i,175,25,4,'#fff2cf');
    }
    for(let i=0;i<6;i++){
      const x=252+i*74;
      box(c,x,217,70,60,9,'#8574a0','#473457',4);
      box(c,x+3,207,64,47,9,i===3?'#ffd27f':'#fff1d9','#473457',4);
      if(i===3) paw(c,x+34,231,.99,'#a04156');
      else badge(c,'KCATGO'[i],x+35,232,23,'#6c567a');
    }
    deskMug(c,726,274,.93);
    stationery(c,921,263,.8);
  }

  function landscape(c, id, hero = false) {
    if (id === 3) return desktopArt(c);
    const track = tracks[id];
    c.fillStyle = grad(c, 0, 246, ...track.sky);
    c.fillRect(0, 0, 1000, 375);
    const night = id === 2;
    const sunX = hero ? 465 : 689;
    const sunY = id === 1 ? 126 : 90;
    const glow = c.createRadialGradient(sunX, sunY, 20, sunX, sunY, 190);
    glow.addColorStop(0, night ? '#ffabe289' : '#fffbcc99');
    glow.addColorStop(1, '#fff8cc00');
    c.fillStyle = glow;
    c.fillRect(sunX - 195, 0, 390, 280);
    if (night) {
      for (let i = 0; i < 107; i++) {
        const x = wrap(i * 307.29, 1000);
        const y = wrap(i * 35.67, 185);
        if (i % 17) oval(c, x, y, 1.2, 1.2, '#ffe2fe');
        else star(c, x, y, 5);
      }
      oval(c, sunX, 107, 65, 65, grad(c, 38, 170, '#fff1b9', '#ff9ca6', '#ff41ab'));
      for (let i = 0; i < 7; i++) {
        const y = 103 + 9 * i;
        c.fillStyle = '#ad51b8';
        c.fillRect(sunX - 66, y, 132, 2 + i * .7);
      }
      for (let i = 0; i < 32; i++) {
        building(c, i * 32, 261, 33, 100 + 62 * sin(1.4 * i) ** 2, i, true);
      }
      for (let i = 0; i < 20; i++) {
        const dx = abs(i * 50 + 25 - sunX);
        building(c, i * 50, 266, 51, 87 + Math.min(1, dx / 168) * (36 + 101 * cos(i * 2.5) ** 2), i, false);
      }
      for (const x of [158, 837]) {
        line(c, '#151945', 18, x, 245, x, 90);
        line(c, '#fa6fc3', 6, x, 234, x, 90, x + 18, 90);
        const curve = new Path2D();
        curve.moveTo(x - 270, 242);
        curve.quadraticCurveTo(x - 60, 230, x, 97);
        curve.quadraticCurveTo(x + 70, 230, x + 290, 242);
        paint(c, curve, null, '#27dff4', 3);
      }
    } else {
      if (id === 1) oval(c, sunX - 48, sunY + 16, 60, 60, '#fff1b5');
      const rim = id === 0 ? '#ffffff' : '#ffeddc';
      const base = id === 0 ? '#ccf3fe' : '#ffcdd7';
      cloud(c, 43, 120, 1.74, rim, base);
      cloud(c, 246, 94, .62, rim, base);
      cloud(c, 613, 101, 1.12, rim, base);
      cloud(c, 905, 135, 2.03, rim, base);
      for (let i = 0; i < 10; i++) cloud(c, 101 * i, 192 + 23 * cos(i * 7), .97, rim, base);
      if (id === 1) {
        at(c, hero ? 683 : 415, 233, 1.03, () => {
          shape(c, 'M-352 4Q-181-32-43-161L1-170L26-171Q194-23 357 4Z', '#827ac0');
          shape(c, 'M-235 0L0-166L41-100L106-65L133 0Z', '#6360a6');
          shape(c, 'M-136-86L-43-161L1-170L26-171L142-81L36-120L38-96L-14-137L-89-87L-73-117Z', '#fff4ea');
        });
      }
      for (let k = 0; k < 3; k++) {
        const color = id === 1 ? ['#ae80bd', '#986eaa', '#694f84'][k] : ['#85ccdf', '#5aadc5', '#329f9a'][k];
        for (let i = -1; i < 9; i++) {
          const x = 144 * i + k * 34;
          const h = (14 + 37 * sin(2.1 * i + k * 4) ** 2) * (1 - .22 * k);
          oval(c, x, 236 + 5 * k, 123, h, color);
        }
      }
      if (id === 0) {
        for (const [x, y, s] of [[380,71,.83],[414,52,.55],[298,152,.78],[797,77,.9],[841,90,.6]]) {
          at(c, x, y, s, () => shape(c, 'M-14-5Q-6-6 0 2Q5-6 14-7', null, '#2e6f9c', 3));
        }
      }
    }
    const water = night ? ['#8232ad','#3051b4','#182b63'] : id === 1
      ? ['#fa9ab8','#c088c7','#7371b9'] : ['#00b1e3','#27e5e0','#0286c6'];
    c.fillStyle = grad(c, 240, 365, ...water);
    c.fillRect(0, 240, 1000, 138);
    for (let i = 0; i < 193; i++) {
      const x = wrap(39.77 * i, 1000);
      const y = wrap(33.1 * i, 123);
      c.fillStyle = i % 3 ? '#ffffff67' : night ? '#ff5ad0' : '#fff7dd';
      c.fillRect(x, y + 241, 6 + sin(i) ** 2 * 32, 1.5 + y * .021);
    }
    if (!night) {
      const islandX = hero === 'tall' ? 765 : hero ? 508 : 719;
      if(id===0&&!prefs.items) {
        const base=hero?644:403;
        for(const j of [-1,1]) {
          const x=base+j*115;
          for(let k=-4;k<=4;k++)line(c,'#fff6df',2,x,114+8*abs(k),x+k*30,214);
          box(c,x-9,78,18,178,1,'#b84152');box(c,x-8,78,11,178,1,'#ff533f');
          box(c,x-9,88,18,12,0,'#fff9da');
        }
        line(c,'#b84152',11,base-270,218,base+264,218);
        line(c,'#fff7d1',4,base-270,211,base+264,211);
      }
      at(c, islandX, 265, 1, () => {
        shape(c, 'M-130 0L-103-13L-74-27L-44-30L-5-45L39-39L52-26L104-15L124 1Z', '#376582');
        shape(c, 'M-104-13L-74-27L-44-30L-5-45L39-39L52-26L104-15L58-12L26-14L-30-7Z', '#258575');
        for (let i = 0; i < 11; i++) {
          oval(c, i * 16 - 80, -20 - 12 * sin(i / 10 * Math.PI), 20, 12 + sin(i) * 5,
            id === 1 ? '#df668a' : i % 2 ? '#5bcf60' : '#9ed957');
        }
        if (id === 0) tower(c, -4, -31, .92);
        else pagoda(c, -3, -26, .94);
        if (id === 1) sakura(c, 53, -15, .43);
        line(c, '#fff5e1', 4, -121, 1, 139, 1);
      });
      sail(c, 282, 274, .9, '#ff5145');
      sail(c, 859, 282, 1.12, '#ffaf31');
      sail(c, 335, 252, .48, '#fff5cb');
      star(c, 354, 286, 7);
      star(c, 189, 255, 6);
    }
  }

  function preview(c, id, w, h) {
    const track = tracks[id];
    c.save();
    const span = clamp(w / h * 434, 668, 1000);
    c.scale(w / span, h / 434);
    c.translate((span - 1000) * .55, 0);
    landscape(c, id);
    if (id === 0) {
      palm(c, 0, 346, 1.63);
      palm(c, 182, 308, .9);
    } else if (id === 1) {
      sakura(c, 50, 339, 1.82);
      sakura(c, 924, 291, 1.08);
    } else if (id === 2) {
      building(c, 38, 313, 117, 259, 4, false);
      building(c, 880, 313, 75, 272, 5, false);
      box(c, 108, 104, 99, 90, 17, '#671d96', '#ff80bf', 7);
      paw(c, 157, 153, 2.2, '#fffbaa');
    }
    const barrier = id === 2 ? '#4bebff' : '#fff7ce';
    shape(c, 'M-20 439V307Q102 239 478 289T1020 209V440Z', track.road[0]);
    shape(c, 'M-21 307Q102 239 478 289T1020 209', null, barrier, 14);
    shape(c, 'M1100 290Q791 277 671 302Q515 334 871 441H1080Z', track.grass[0]);
    shape(c, 'M1100 290Q791 277 671 302Q515 334 871 441', null, track.kerb, 26);
    c.setLineDash([53, 59]);
    shape(c, 'M1100 290Q791 277 671 302Q515 334 871 441', null, '#fff8e5', 26);
    shape(c, 'M-10 405Q138 301 520 302', null, '#fffcdd', 12);
    c.restore();
  }

  function checks(c, x, y, cols, rows, step, dark, light) {
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        c.fillStyle = (i + j) % 2 ? light : dark;
        c.fillRect(x + j * step, y + i * step, step + .3, step + .3);
      }
    }
  }

  function surface(canvas, sizeCap = 2) {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, sizeCap);
    canvas.width = Math.max(1, round(w * ratio));
    canvas.height = Math.max(1, round(h * ratio));
    const c = canvas.getContext('2d');
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    c.lineCap = c.lineJoin = 'round';
    return { c, w, h };
  }

  // Animate only the small foreground canvas. The landscape, logo and track
  // tiles stay cached while the kart idles. Stop when covered or out of view.
  const displayKart = $('show-kart');
  let showroomView;
  let showroomFrame = 0;
  let rollIn = -2000;
  let lastPaint = 0;
  let helloAt=-Infinity;
  let garageLine='';

  function waveHello(delay=0) {
    if (!reduced.matches && !document.hidden) helloAt=performance.now()+delay;
  }

  // A greeting is tied to a selection or a completed race, never a repeating
  // task. Keep no photo or identifying information in the last-race line.
  function raceLine(r) {
    if (r.pilot?.doubles) return tr('我们双喷了 '+r.pilot.doubles+' 次！','Double jets × '+r.pilot.doubles+'!');
    if (r.pilot && r.jets) return tr('下次反打一下，试试双喷。','Countersteer for two jets!');
    if (r.pilot && !r.jets) return tr('进弯按漂移，出弯点 W。','Drift, then tap W.');
    if (r.wonSticker) return tr(stickerTitle(r.route)+'贴上车手证啦！',stickerTitle(r.route)+' on our pass!');
    if (r.versus && r.checkpoints[3] < r.versus[3]) {
      const gain=((r.versus[3]-r.checkpoints[3])/1000).toFixed(3);
      return tr('又快了 '+gain+' 秒，击爪！',gain+'s faster! High paw!');
    }
    if (r.totalRank===1 && r.rounds?.length===4) return tr('冠军奖杯带回家啦！','We brought the cup home!');
    if (r.goldMax>=3) return tr('连金 '+r.goldMax+' 次，击个爪！',r.goldMax+' golds in a row! High paw!');
    if (r.items && r.rank===1 && r.margin?.metres>=.1) {
      const lead=r.margin.metres.toFixed(1);
      return tr('领先 '+lead+' 米，击个爪！','Won by '+lead+' m. High paw!');
    }
    if (r.items && !r.launched) return tr('下回看到「踩！」按空格。','Try Space on NOW! next time.');
    if (r.items && !r.spent) return tr('捡到道具就点右下角。','Tap the card to use an item.');
    if (!r.jets) return tr('试试按住漂移键横拖。','Try dragging the Drift button.');
    if (r.items && r.margin?.seconds>=.01 && r.margin.seconds<1) {
      const gap=r.margin.seconds.toFixed(2);
      return tr('差 '+gap+' 秒就能再超一辆！',gap+' s off the next kart!');
    }
    return r.result.best && r.result.previous ? tr('刷新纪录啦，喵！','New best! Meow!') : tr('再一起跑一圈？','One more lap together?');
  }

  function placeGreeting() {
    if (garage.hidden) return;
    const msg=$('pit-voice'),plate=$('plate'),tag=$('driver-tag');
    const area=$('scene').getBoundingClientRect();
    const top=plate.getBoundingClientRect().bottom-area.top;
    const bottom=(tag.hidden ? $('car').parentElement : tag).getBoundingClientRect().top-area.top;
    const left=plate.getBoundingClientRect().left-area.left;
    const width=Math.min(area.width*.355,$('driver').getBoundingClientRect().left-area.left-left-20);
    msg.hidden=true;
    if (bottom-top<44 || width<136 || trip || prefs.usePet && petState==='loading') return;
    const lines=[
      tr('油门交给我，你来换道！','I’ll drive. Swipe to steer!'),
      tr('樱花要两朵一起接喔。','Catch both blossoms!'),
      tr('左右换道，光门别漏啦。','Zigzag for all four gates!'),
      tr('冲过铅笔，我就飞起来！','Boost over the pencil!')
    ];
    msg.textContent=prefs.usePet && petState==='error'
      ? tr('我先代驾，点名字重试。','Tap Retry to bring your pet.')
      : garageLine || (prefs.trial ? tr('试试和影车比一圈！','Race your best lap!')
      : !prefs.items ? tr('顺弯漂移，出弯按 W！','Drift, then tap W!')
      : hasSticker(prefs.track) && goldRecords[prefs.track]<3 ? tr('连喷三次金色，看看车尾！','Three golds leave pawprints!')
      : lines[prefs.track]);
    msg.style.left=left+'px';
    msg.style.maxWidth=width+'px';
    msg.style.top=(top+bottom)*.5+'px';
    msg.hidden=false;
    // The speech tail intentionally extends 8 px beyond the text box.
    if (msg.offsetHeight>bottom-top-10 || msg.scrollWidth>msg.clientWidth+8) msg.hidden=true;
  }

  function idleKart(now, force = false) {
    if (!showroomView || garage.hidden) return;
    const age = Math.max(0, (now - rollIn) / 1000);
    const still = reduced.matches || document.hidden || panel.open;
    const hello=(now-helloAt)/1060;
    const waving=!still && hello>0 && hello<1;
    const idle=age>.68 && !waving;
    if (!force && idle && now - lastPaint < 62) return;
    lastPaint = now;
    const { c, scale, w, h } = showroomView;
    const t = now * .001;
    const progress = still ? 1 : clamp(age / .56, 0, 1);
    const travel = (1 - progress) ** 3;
    const settle = sin(progress * Math.PI * 3) * (1 - progress);
    const look = still ? 0 : sin(t * 1.15) * .14 + sin(t * 2.1) * .08;
    const pose = still ? {} : {
      bounce: 7 * settle + .37 * sin(t * 3.6),
      spin: travel * 8.2,
      turn: settle * .26 + .048 * sin(t * 1.42),
      tilt: look * .16 - .07 * settle, lean: look,
      lift: 1.65 * sin(t * 2.58) - 5 * settle, flutter: .046 * sin(t * 4.7) - travel * .17
    };
    if (waving) {
      pose.hello=hello;
      pose.tilt-=sin(hello*Math.PI)*.105;
      pose.lift-=sin(hello*Math.PI)*4;
    }
    const joy = !still && (waving && hello>.2 && hello<.72 ||
      (selectedPet() ? age > .58 && age < 1.02 : wrap(t, 5.4) < .13));
    displayKart.style.transform = travel ? 'translateX(' + 95 * travel + '%)' : '';
    c.clearRect(0, 0, w, h);
    at(c, 0, 6 * scale, scale, () => showcase(c, prefs.car, prefs.cat, joy, selectedPet(), pose));
  }

  function wakeShowroom() {
    cancelAnimationFrame(showroomFrame);
    if (garage.hidden || document.hidden || panel.open) return;
    placeGreeting();
    idleKart(performance.now(), true);
    if (reduced.matches) return;
    function animate(now) {
      if (garage.hidden || document.hidden || panel.open || reduced.matches) return;
      idleKart(now);
      showroomFrame = requestAnimationFrame(animate);
    }
    showroomFrame = requestAnimationFrame(animate);
  }

  // Repaint the pit building only when the track, car or window changes.
  function pitLane(c, id, w, h, top, x, base, scale) {
    c.save();
    const edge = x - scale * 290;
    const y = top + (h - top) * .67;
    c.fillStyle = grad(c, top, h, '#232639', '#111522', '#2c2e38');
    c.fillRect(0, 0, w, h);
    c.save();
    c.beginPath();
    c.rect(Math.max(0, edge), top, w, y - top);
    c.clip();
    c.translate(edge, top);
    c.scale((w - edge + 80) / 1000, (y - top) / 283);
    landscape(c, id);
    if (id === 0) palm(c, 811, 290, .88);
    if (id === 1) sakura(c, 813, 286, 1.36);
    c.restore();
    const wall = c.createLinearGradient(0, 0, w, 0);
    wall.addColorStop(0, '#161722');
    wall.addColorStop(.44, '#161722ef');
    wall.addColorStop(.66, '#16172232');
    wall.addColorStop(1, '#14152114');
    c.fillStyle = wall;
    c.fillRect(0, top, w, h - top);
    polygon(c, grad(c, y, h, '#4b4c5a', '#282b3d', '#171927'), 0,y, w,y, w,h, 0,h);
    for (let j = -6; j < 6; j++) line(c, '#15172888', 1.3, x+j*82, y, x+j*160, h);
    for (const v of [.16, .46, .95]) line(c, '#11152266', 1, 0,y+v*(h-y), w,y+v*(h-y));
    polygon(c, '#1a1c28', 0,top, edge+55,top, edge-6,y+10, 0,h);
    for (let i = -1; i < edge / 45; i++) line(c, '#272a38', 2, 45*i,top+2, 45*i-54,y);
    polygon(c, '#343848', edge+57,top,edge+82,top,edge+20,y,edge-4,y);
    line(c, '#fdc46e', 3, edge+60,top,edge,y);
    for (let j=0;j<5;j++) {
      const s = y - 13*j;
      const p = edge + 63 * (y-s) / (y-top);
      polygon(c, '#0d111f', p,s,p+18,s,p+20,s-6,p+2,s-6);
    }
    c.fillStyle = '#10121cf9';
    c.fillRect(0,0,w,top);
    line(c, '#61513b',1.5,0,top,w,top);
    polygon(c, '#222637',edge-8,top,w,top,w,top+11,edge+48,top+11);
    for (let j=0;j<3;j++) {
      const start = edge + (w-edge) * (.12 + j*.3);
      line(c,'#ffedc6',4,start,top+5,start+.225*(w-edge),top+5);
    }
    const radius = 257 * scale;
    oval(c,x,base-2*scale,radius,38*scale,'#090e18');
    oval(c,x,base-9*scale,radius,38*scale,'#272f3c','#bd8955',2);
    oval(c,x,base-15*scale,radius,37*scale,grad(c,base-53*scale,base+27*scale,'#747e8d','#40495c','#1c2436'),'#0f1728',3);
    oval(c,x,base-15*scale,232*scale,31*scale,null,'#ffdba482',1.6);
    c.restore();
  }

  function showroom() {
    const { c, w, h } = surface($('scene'));
    const tall = matchMedia('(max-aspect-ratio: 4/5) and (min-height:640px)').matches;
    const top = $('help').parentElement.offsetHeight;
    const bottom = tall ? $('car').parentElement.offsetTop - 8 : h - 7;
    const scale = Math.min(w * (tall ? .91 : .525) / 480,
      (bottom - top - (tall ? 45 : 16)) / 352);
    const x = tall ? w / 2 : w * .714;
    const base = bottom - 20 * scale;
    pitLane(c, prefs.track, w, h, top, x, base, scale);
    Object.assign($('driver').style, {
      left: (x - 232 * scale) + 'px', top: (base - 322 * scale) + 'px',
      width: (453 * scale) + 'px', height: (319 * scale) + 'px'
    });
    Object.assign(displayKart.style, {
      left: (x - 244 * scale) + 'px', top: (base - 336 * scale) + 'px',
      width: (480 * scale) + 'px', height: (340 * scale) + 'px'
    });
    showroomView = { ...surface(displayKart), scale };
    if (panel.open) idleKart(performance.now(), true);
    else wakeShowroom();
  }

  const trackButtons = [...document.querySelectorAll('.track')];
  function drawGarage() {
    if (garage.hidden) return;
    showroom();
    trackButtons.forEach((button, id) => {
      const { c, w, h } = surface(button.querySelector('canvas'));
      preview(c, id, w, h);
    });
  }

  // Closed Catmull-Rom splines. Resample each course at one-metre intervals
  // so drawing, steering, ghost checkpoints and the map use the same distance.
  function plotCourse(track) {
    const nodes = track.path;
    const arc = [];
    let total = 0;
    function cubic(a, b, c, d, t) {
      return b + .5 * t * (c - a + t * (2*a - 5*b + 4*c - d + t * (3*b - a - 3*c + d)));
    }
    for (let i = 0; i < nodes.length; i++) {
      const [a, b, c, d] = [-1, 0, 1, 2].map(k => nodes[wrap(i + k, nodes.length)]);
      for (let k = 0; k <= 100; k++) {
        if (i && k === 0) continue;
        const x = cubic(a[0], b[0], c[0], d[0], k / 100);
        const y = cubic(a[1], b[1], c[1], d[1], k / 100);
        const prev = arc.at(-1);
        if (prev) total += Math.hypot(x - prev.x, y - prev.y);
        arc.push({ x, y, total });
      }
    }
    const points = [];
    const scale = track.length / total;
    let next = 1;
    for (let d = 0; d < track.length; d++) {
      const target = d / scale;
      while (arc[next].total < target) next++;
      const a = arc[next - 1];
      const b = arc[next];
      const t = (target - a.total) / (b.total - a.total);
      points.push({ x: lerp(a.x, b.x, t) * scale, y: lerp(a.y, b.y, t) * scale });
    }
    const point = d => points[wrap(d, track.length)];
    points.forEach((p, d) => {
      const a = point(d - 6);
      const b = point(d + 6);
      p.angle = Math.atan2(b.y - a.y, b.x - a.x);
    });
    points.forEach((p, d) => {
      const turn = angleDiff(point(d + 16).angle, point(d - 12).angle);
      p.bend = clamp(turn * 1.32, -1.18, 1.18);
    });
    const xs = points.map(p => p.x);
    const ys = points.map(p => p.y);
    const minX = Math.min(...xs);
    const minY = Math.min(...ys);
    const width = Math.max(...xs) - minX;
    const height = Math.max(...ys) - minY;
    const mapScale = Math.min(296 / width, 178 / height);
    points.forEach(p => {
      p.mx = 180 + (p.x - minX - width / 2) * mapScale;
      p.my = 120 + (p.y - minY - height / 2) * mapScale;
    });
    const items = [];
    for (const [fraction, x] of track.pads) {
      const ramp=fraction===track.pads[0][0];
      items.push({ d:round(fraction*track.length),x,pad:true,ramp });
    }
    for (let d = 56; d < track.length - 32; d += 82) {
      if (items.some(item => item.pad && abs(item.d - d) < 30)) continue;
      const inside = point(d + 7).bend;
      const x = abs(inside) > .26 ? inside * 2.4 : sin(d) * 2.9;
      for (const offset of [0, 10, 20]) items.push({ d: d + offset, x, pad: false });
    }
    track.points = points;
    track.items = items.sort((a, b) => a.d - b.d);
  }

  const angleDiff = (a, b) => wrap(a - b + Math.PI, TAU) - Math.PI;
  tracks.forEach(plotCourse);

  function position(track, distance) {
    const d = floor(distance);
    const a = track.points[wrap(d, track.length)];
    const b = track.points[wrap(d + 1, track.length)];
    const f = distance - d;
    return {
      x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f),
      angle: a.angle + angleDiff(b.angle, a.angle) * f,
      bend: lerp(a.bend, b.bend, f)
    };
  }

  // The two legs of the harbour figure eight cross at different heights.
  // Keep the original circuit intact for items, saved rides and the Cup.
  const skyBay={...tracks[0],
    path:[[-146,-70],[-50,-70],[1,-22],[50,33],[111,53],[156,23],
      [142,-39],[87,-57],[42,-30],[-13,31],[-75,75],[-140,70],
      [-167,46],[-142,13],[-97,0],[-108,-25],[-170,-28],[-186,-53]],
    pads:[[168/1080,0],[.37,-2.65],[.514,1.95],[.605,-1.8],[.804,2.35]]
  };
  plotCourse(skyBay);

  function terrain(track,d) {
    const u=wrap(d,track.length)/track.length;
    if (track===skyBay) {
      const t=u*1080;
      for(let i=1;i<bayGrades.length;i++) {
        const [a,y]=bayGrades[i-1], [b,z]=bayGrades[i];
        if(t<=b) return lerp(y,z,.5-.5*cos(Math.PI*(t-a)/(b-a)));
      }
    }
    const t=TAU*u;
    return 9+(track===tracks[1]?11:6)*sin(t*2)+4*sin(t*4+.65);
  }

  const bayGrades=[[0,5],[56,5],[196,24],[232,24],[339,5],[388,5],
    [471,-5],[518,-5],[585,3],[647,3],[766,19],[827,16],[938,6],[1004,4],[1080,5]];
  for(const t of [skyBay,...tracks.slice(1)]) {
    t.points.forEach((p,d)=>{
      p.height=terrain(t,d);
      const avg=offset=>t.points[wrap(d+offset,t.length)].bend;
      p.bank=clamp(-.066*avg(-14)-.098*p.bend-.066*avg(14),-.20,.20);
      if(t===skyBay && d>145 && d<224) p.bank=0;
    });
  }
  function roadPoint(track,d) {
    const i=floor(d),u=d-i;
    const a=track.points[wrap(i,track.length)],b=track.points[wrap(i+1,track.length)];
    const p=position(track,d);
    p.height=lerp(a.height,b.height,u);
    p.bank=lerp(a.bank,b.bank,u);
    return p;
  }

  function relativeDistance(d, origin, size) {
    return wrap(d - origin + size / 2, size) - size / 2;
  }

  function ghostPosition(result, ms) {
    const samples = result?.ghost;
    if (!samples || ms < 0 || ms >= result.ms) return null;
    let lo = 0, hi = samples.length - 1;
    while (hi > lo + 1) {
      const i = (lo + hi) >> 1;
      if (samples[i][0] <= ms) lo = i;
      else hi = i;
    }
    const a = samples[lo], b = samples[hi];
    const t = (ms - a[0]) / (b[0] - a[0]);
    return { d: 6 * (lo + t), x: lerp(a[1], b[1], t) / 100, car: result.car, cat: result.cat };
  }

  // Fixed step simulation, in seconds and metres. Progress along the spline
  // and lateral position within its local road frame are independent.
  const STEP = 1 / 120;
  const GO_TIME = .7;
  const launchArm = 1.4, launchWindow = .39;
  function launchPhase(r) {
    if (!(r.countdown > 0)) return '';
    if (r.launched) return 'go';
    if (r.launchAttempt) return 'early';
    return r.countdown <= launchWindow ? 'now' : 'ready';
  }
  const ROAD_HALF = 6.6;
  const ROUGH = 5.72;
  const LIMIT = 7.15;
  const inputs = { left: false, right: false, gas: false, brake: false, drift:false };
  const approach = (a, b, amount) => a + clamp(b - a, -amount, amount);

  // The suspension, rider and loose parts respond at different rates. These
  // springs run at the same fixed 120 Hz as the race, never in the paint loop.
  function driverMotion() {
    const spring = () => ({ x: 0, v: 0 });
    return {
      roll: spring(), body: spring(), head: spring(), pitch: spring(),
      ear: spring(), cloth: spring(), shock: spring(),
      fishAt: -2, passAt: -2, bumpAt: -2, speed: 0
    };
  }

  function follow(part, goal, frequency, damping, dt) {
    const force = (goal - part.x) * frequency * frequency;
    part.v += (force - part.v * 2 * damping * frequency) * dt;
    part.x += part.v * dt;
  }

  function moveDriver(r, dt, lastRank, lastFish) {
    const m = r.motion;
    const speed = Math.min(1, r.v / 40);
    const corner = r.steer * speed * (r.slide > .08 ? 1.23 : 1);
    const acceleration = clamp((r.v - m.speed) / (dt * 30), -1, 1);
    const rough = abs(r.x) > ROUGH;
    if (r.fish > lastFish) m.fishAt = r.elapsed;
    if (r.rank < lastRank && r.elapsed > .8 && r.elapsed - m.passAt > 1.4) m.passAt = r.elapsed;
    if (r.bump >= .72 && r.elapsed - m.bumpAt > .5) {
      m.bumpAt = r.elapsed;
      m.shock.v -= 225;
      m.pitch.v -= 16;
    }
    if (r.v > m.speed + 3 && r.boost > 0) m.pitch.v += 14;
    m.speed = r.v;
    follow(m.roll, corner, 37, .81, dt);
    follow(m.body, m.roll.x, 27, .83, dt);
    follow(m.head, m.body.x, 22, .71, dt);
    follow(m.ear, m.head.x, 18, .54, dt);
    follow(m.cloth, m.body.x, 12, .52, dt);
    follow(m.pitch, acceleration * .86 + (r.boost > 0 ? .63 : 0), 21, .66, dt);
    follow(m.shock, speed * (rough ? 4.8 : .72) * sin(r.d * .52), 37, .55, dt);
  }

  function gestureProgress(mood, elapsed) {
    const u = clamp((elapsed - mood.start) / (mood.end - mood.start), 0, 1);
    // Catch the card and drop the visor early, then settle into the pose.
    // The yarn throw keeps its flight timing.
    if (mood.key === 'pick' || mood.key === 'neon' || (mood.key === 'use' && mood.id !== 1)) {
      return u + .9 * u * (1 - u) ** 2;
    }
    return u;
  }

  function driverPose(r) {
    if (reduced.matches) return {};
    const m = r.motion;
    const grip = Math.min(1, r.v / 34);
    const lean = m.head.x;
    const bump = m.shock.x;
    const pass = r.elapsed - m.passAt;
    const pose={
      lean, body: m.body.x, roll: m.roll.x,
      turn: -.51 * r.steer, tilt: -.104 * lean + bump * .011,
      lift: 3.2 * m.pitch.x + bump * .52 - 3 * Math.max(0, 1 - pass * 2.5),
      bounce: bump, ear: (m.ear.x - lean) * .34 + bump * .024,
      flutter: -.19 * m.cloth.x + grip * (.066 * sin(r.elapsed * 22) + .04 * sin(r.elapsed * 35)),
      joy: (pass>.04 && pass<.39 && r.bump<=0 && r.boost<=0) || Boolean(r.pilot && r.flash===2 && r.flashEnd>r.elapsed)
    };
    if (r.pilot) {
      const h=r.pilot, age=r.elapsed-h.cheerAt;
      if (age>=0 && age<.5 && !h.side && !r.bump && r.boost) {
        // A single raised paw on the second tap, away from the road ahead.
        const up=sin(age*TAU);
        pose.glove={id:-1,up,side:1};
        pose.lift-=8*up;
        pose.ear+=.18*up;
        pose.tilt+=.1*up;
      } else if(h.airborne) {
        const up=sin(Math.PI*(r.elapsed-h.takeoff)/h.airtime);
        pose.ear+=.24*up;
        pose.lift-=6*up;
        pose.flutter+=.35*up;
      }
    }
    const mood=r.mood;
    if (!mood || mood.end<=r.elapsed) return pose;
    const {key,id}=mood;
    const u=gestureProgress(mood,r.elapsed);
    const arc=sin(Math.PI*u);
    const flick=sin(u*TAU*2)*arc;
    if (key==='pick') {
      const up=Math.min(1,u*8,(1-u)*6);
      pose.tilt+=arc*.13+flick*.05;
      pose.lift-=8*arc;
      pose.ear+=flick*.12;
      pose.glove={id,up,side:r.shield ? -1 : 1};
    } else if (key==='use') {
      pose.lift+=arc*[9,-11,23,-6][id];
      pose.tilt+=id===1 ? -.24*arc : id===3 ? flick*.14 : 0;
      pose.ear+=id===3 ? .18*flick : -.08*arc;
      if (id===1) pose.glove={id:-1,up:arc,side:1};
    } else if (key==='hit' || key==='block' || key==='jet') {
      pose.lift-=14*arc;
      pose.ear+=flick*.14;
      if (key!=='jet') pose.glove={id:-1,up:arc,side:1};
    } else if (key==='dodge' || key==='wet' || key==='bonk') {
      pose.lift+=16*arc;
      pose.tilt+=key==='dodge' ? -.21*arc : flick*.18;
    }
    return pose;
  }

  // One pocket, three lanes. Every row offers two visible choices.
  const loot = [
    { zh:'汽水罐', en:'Soda', color:'#ff9851', pick:['有气泡！','Fizzy!'], play:['抱紧啦！','Hold tight!'], tip:['喷射加速 2 秒，直接冲过水洼。','Boost for 2s, even through puddles.'], pickup:'curious', use:'cheer' },
    { zh:'毛线球', en:'Yarn', color:'#ff82ab', pick:['先让我玩一下！','Can I keep it?'], play:['缠住你啦！','Tangled!'], tip:['缠住前车或身后的追兵。被瞄准时优先反击，抢先命中就能打断。','Tangle a rival. Hit an attacker first to interrupt.'], pickup:'knead', use:'wave' },
    { zh:'纸箱盾', en:'Box', color:'#ffd36b', pick:['这个箱子归我！','Mine!'], play:['躲好啦！','Safe in here!'], tip:['护住 4 秒，挡下水洼、碰撞或毛线后反冲。','Guard for 4s. Block a hit to counterboost.'], pickup:'happy', use:'slow_blink' },
    { zh:'鱼磁铁', en:'Magnet', color:'#72e3ed', pick:['闻到鱼味了！','Smells fishy!'], play:['鱼鱼都过来！','Come to me!'], tip:['4 秒吸取全车道的小鱼，每条都能加速。','Pull in fish for 4s. Each catch speeds you up.'], pickup:'curious', use:'happy' }
  ];
  // Deal all lanes in groups of three. Each lane gets two choices and
  // one gap per group. Keep only the layout when replaying a round.
  function dealRound(length) {
    const rows = [];
    const first = floor(Math.random()*4);
    const empty = [-1,0,1];
    for (let j=0,d=74; d<length-56; j++,d+=139) {
      if (j%3===0) {
        for (let i=2;i>0;i--) {
          const k = floor(Math.random()*(i+1));
          [empty[k],empty[i]] = [empty[i],empty[k]];
        }
        if (!j && empty[0]===0) [empty[0],empty[1]] = [empty[1],empty[0]];
      }
      const gap = empty[j%3];
      const lane = !j ? 0 : gap===0 ? (Math.random()<.5 ? -1 : 1) : Math.random()<.5 ? 0 : -gap;
      const other = -gap-lane;
      const a = (first+j)%4;
      const b = (a+1+floor(Math.random()*3))%4;
      rows.push({d,x:lane*4,id:a},{d,x:other*4,id:b});
      if (d+77<length-22) rows.push({d:d+77,x:4*(Math.random()<.5 ? lane : other),id:4});
    }
    return rows;
  }

  // Keep the same three liveries and driving styles from one race to the next.
  const team = [
    { zh:'团团', en:'Bun', aim:[1,0,5,2], tip:['黄车偏爱纸箱，带盾时敢冲水洼。','Yellow chases boxes and takes puddles with a shield.'] },
    { zh:'桃桃', en:'Peach', aim:[1,5,0,2], tip:['粉车专抢毛线。你掉队时，它会转攻前车。','Pink hunts yarn. Fall well behind and it attacks a rival instead.'] },
    { zh:'阿蓝', en:'Bolt', aim:[4,0,1,3], tip:['蓝车爱汽水，喜欢抢加速带和赛道奖励。','Blue chases soda, boost pads and track bonuses.'] }
  ];
  const routes = [
    { zh:'海浪来袭', en:'High tide', tip:['对准浪头，冲刺或开纸箱盾破浪两次。','Aim into two waves with a boost or box shield.'] },
    { zh:'双樱加速', en:'Petal pairs', tip:['每组沿同一车道接住两朵樱花，集齐三组。','Stay in lane for the second blossom. Collect all three pairs.'] },
    { zh:'霓虹连击', en:'Neon chain', tip:['左右换道，连穿四道光门。漏一门就会断连。','Alternate sides and catch all four gates in a row.'] },
    { zh:'文具横穿', en:'Desk hazards', tip:['用冲刺或纸箱盾穿过两件文具，绕开不计。','Boost or shield through two rolling obstacles. Dodging does not count.'] }
  ];

  // Replace alternate puddles with one set piece. Use only the original deal
  // for direction, so replaying never rerolls a hazard or moves a checkpoint.
  function setupRoute(r) {
    r.route=tracks.indexOf(r.track);
    r.gates=[];
    const side = r.rows[0].id%2 ? 4 : -4;
    const slots = new Set();
    for (let i=0, d=429; d<r.total-70; i++,d+=278) {
      const x = (r.route===3 ? i>0 : i%2) ? -side : side;
      slots.add(d);
      if (r.route===1) {
        r.gates.push({kind:'bloom',d:d-20,x,first:true},{kind:'bloom',d:d+20,x});
      } else if (r.route===2) {
        r.gates.push({kind:'neon',d,x});
      } else {
        const kind = r.route===0 ? 'wave' : i%2 ? 'eraser' : 'pencil';
        r.gates.push({kind,d,x:kind==='eraser' ? 0 : x,from:x,hazard:true});
      }
    }
    r.rows=r.rows.filter(row=>row.id!==4 || !slots.has(row.d));
    r.routeScore=0;
    r.maxChain=0;
    for (const kart of [r,...r.rivals]) {
      kart.gate=0;
      kart.chain=0;
    }
  }

  function routeCue(r) {
    const gate=r.gates[r.gate];
    if (!gate || gate.d-r.d>86) return '';
    const lane=gate.x===0 ? tr('中路','Center') : gate.x<0 ? tr('左路','Left') : tr('右路','Right');
    if (gate.hazard) {
      const noun=gate.kind==='wave' ? tr('海浪','Wave') : gate.kind==='pencil' ? tr('铅笔','Pencil') : tr('橡皮','Eraser');
      if (Math.max(r.boost,r.shield)*r.v>gate.d-r.d+3) {
        if (abs(gate.x-r.x)>2) {
          return lane+(gate.kind==='wave' ? tr(' · 可破浪',' · Surf') : tr(' · 可越障',' · Jump'));
        }
        if (r.boost*r.v>gate.d-r.d+3) return gate.kind==='wave' ? tr('冲刺破浪！','Surf through!') : tr('冲刺飞跃！','Boost through!');
        return tr('纸箱护体！','Box ready!');
      }
      return tr(noun+' · 避开'+lane,noun+' · Avoid '+lane);
    }
    return lane+(gate.kind==='neon' ? tr(' · 穿光门',' · Gate') : !gate.first && r.chain ? tr(' · 再接一朵',' · One more!') : tr(' · 接樱花',' · Blossom'));
  }

  function crossGate(r,kart) {
    const gate = r.gates[kart.gate];
    if (!gate || kart.d<gate.d) return;
    kart.gate++;
    const player=kart===r;
    if (player) r.nextShot=Math.max(r.nextShot,r.elapsed+.91);
    const inside=abs(gate.x-kart.x)<=2;
    if (gate.hazard) {
      if (!inside) return;
      if (!player) {
        if (!kart.turbo) {
          if (kart.guard) { kart.guard=0; kart.turbo=1.32; }
          else { kart.v*=.68; kart.slide=0; }
        }
        return;
      }
      const boostThrough=r.boost>0;
      if (!boostThrough && !defend(r)) {
        r.v*=.68;
        r.bump=.6;
        r.slipBlockedUntil=r.elapsed+.32;
        r.struck++;
        audio.effect('bump');
        if (gate.kind==='wave') emote(r,'wet',tr('呜，毛都湿了！','Soaked!'),'groom');
        else emote(r,'bonk',tr('谁的文具呀！','Whose desk?!'),'stretch');
        return;
      }
      r.routeScore++;
      r.trickUntil=r.elapsed+1.15;
      if (boostThrough) {
        r.jump={at:r.elapsed,water:gate.kind==='wave'};
        emote(r,gate.kind==='wave' ? 'surf' : 'jump',gate.kind==='wave' ? tr('冲浪去喽！','Surf’s up!') : tr('飞过去啦！','Made it!'),'cheer',-1,.88);
      }
      return;
    }
    if (gate.first) kart.chain=0;
    kart.chain = inside ? kart.chain+1 : 0;
    if (!inside) return;
    const petals = gate.kind==='bloom';
    const bonus = petals ? (kart.chain===2 ? 1.42 : 0) : Math.min(1.68,.8+.3*(kart.chain-1));
    if (!player) {
      if (bonus) {
        kart.turbo=Math.max(kart.turbo,bonus);
        kart.v=Math.max(kart.v,54);
      }
      return;
    }
    if (!bonus) {
      audio.effect('fish',1);
      return;
    }
    r.routeScore++;
    r.trickUntil=r.elapsed+1.15;
    r.maxChain=Math.max(r.maxChain,r.chain);
    r.turbo=Math.max(r.turbo,bonus);
    r.v=Math.max(r.v,r.car.top*1.19);
    audio.effect('perfect');
    const title = petals ? tr('双樱加速！','Petal boost!') : tr('霓虹连击 × ','Neon × ')+r.chain;
    r.reward={ text:title, end:r.elapsed+.85 };
    emote(r,gate.kind,petals ? tr('花花送给你！','For you!') : tr('跟上我的节奏！','Feel the beat!'),'happy',-1,1);
  }

  function rivalLine(ai,r,target) {
    const row=r.rows[ai.cursor];
    if (row && row.d-ai.d<(r.expert ? 62 : 55)) {
      if (row.id===4) {
        if (!ai.guard && !ai.turbo && abs(row.x-ai.x)<2.4) target=row.x===0 ? (ai.x<0?-4:4) : 0;
        else if (ai.guard && ai.role===0 && !ai.turbo) target=row.x;
      } else {
        const other=r.rows[ai.cursor+1];
        const aim=team[ai.role].aim;
        const gain=o=>aim[o.id]-abs(o.x-ai.x)*.49;
        target=gain(row)>=gain(other) ? row.x : other.x;
      }
    }
    const gate=r.gates[ai.gate];
    if (gate && gate.d-ai.d<(ai.role===2 ? 58 : r.expert ? 49 : 32)) {
      if (gate.hazard) {
        if (!ai.guard && !ai.turbo && abs(ai.x-gate.x)<2.5) target=gate.x===0 ? (ai.x<0?-4:4) : 0;
      } else target=gate.x;
    }
    return target;
  }

  // All item karts share a top speed under full boost. Outside boosts the
  // engine, corner grip and acceleration of the chosen kart still matter.
  const sprintTop=64;
  function setupSprint(r, layout) {
    r.items = true;
    r.checkpoints = [];
    r.rivals.length = 3;
    r.rivals.forEach((ai,i) => {
      ai.x = ai.lane = [-4,4,0][i];
      ai.role=i;
      ai.car=i+3;
      ai.cat=rivalSlot(i);
      ai.pace = r.expert ? [47,47.6,47.3][i] : [45,46,44][i]+[-1,0,1.4,0][prefs.track];
      Object.assign(ai,{ stuck:0, guard:0, magnet:0, yarn:false, cursor:0,
        slide:0, ready:1.75+i*.31, lean:0 });
    });
    Object.assign(r,{ x:0, lane:0, previousLane:0, rank:4, pocket:-1, spent:0, shield:0, magnet:0, tosses:[],
      snare:0, warning:null, nextShot:4.6, rows:layout || dealRound(r.total), mood:null, gestures:[],
      contact:0, caught:0, blocks:0, dodges:0, perfect:0, hits:0, counters:0, pulls:0, struck:0 });
    setupRoute(r);
    // The deal determines who gets a good start, so a replay has the same grid.
    const starter=(r.rows[0].id+r.rows[1].id+r.route)%3;
    for (const ai of r.rivals) {
      ai.launch=r.expert ? 1.18 : ai.role===starter ? (r.route===0 ? .55 : 1) : 0;
    }
  }

  function rivalDrift(ai,r,target,dt) {
    if (ai.stuck || ai.bump>.5 || ai.v<18) {
      ai.slide=0;
      return;
    }
    if (!ai.slide) {
      const move=target-ai.x;
      if (ai.turbo>.4 || ai.v<22 || ai.bump || r.elapsed<ai.ready ||
          abs(move)<(r.expert ? 2 : 2.6)) return;
      ai.lean=Math.sign(move);
      ai.slide=.8;
    }
    ai.slide=Math.max(0,ai.slide-dt);
    if (ai.slide) return;
    ai.turbo=Math.max(ai.turbo,r.expert ? 1.06 : .96);
    ai.v=Math.max(ai.v,ai.pace*(r.expert ? 1.27 : 1.17));
    ai.ready=r.elapsed+(r.expert ? .8 : 3)+ai.role*.09;
  }

  const windup = 1.65;
  const flight = .45;
  const guarded = r => r.shield > r.warning.at-r.elapsed;
  const danger = r => r.warning && abs(r.x-r.warning.x) <= 2;
  // A committed switch can take the kart into or through the marked lane.
  // Signals anticipate that movement. Impact still tests the physical hitbox.
  const approachingYarn = r => r.warning && (danger(r) ||
    (r.lane*4-r.warning.x)*(r.x-r.warning.x)<=0);

  // Each rival crosses the very same pickups and puddles. They cannot
  // remove a pickup from the player's lane or shoot without collecting yarn.
  function rivalItems(ai, r, oldD, dt) {
    const tick = n => Math.max(0,n-dt);
    ai.guard = tick(ai.guard);
    ai.magnet = tick(ai.magnet);
    while (ai.cursor<r.rows.length && r.rows[ai.cursor].d<=ai.d) {
      const row = r.rows[ai.cursor++];
      if (abs(ai.x-row.x)>1.91) continue;
      if (row.id===0) {
        ai.turbo=2;
        ai.v=Math.max(ai.v,58);
        ai.stuck=0;
      }
      if (row.id===1) ai.yarn = true;
      if (row.id===2) ai.guard = 4;
      if (row.id===3) ai.magnet = 4;
      if (row.id===4 && !ai.turbo) {
        if (ai.guard) { ai.guard=0; ai.turbo=1.3; }
        else { ai.v*=.67; ai.slide=0; }
      }
    }
    crossGate(r,ai);
    if (ai.magnet) {
      for (const fish of r.track.items) {
        if (fish.d>ai.d) break;
        if (fish.d>oldD && !fish.pad) {
          ai.turbo=Math.max(ai.turbo,.85);
          ai.v=Math.min(sprintTop,ai.v+6);
        }
      }
    }
  }

  // The card and the throw use the same live target. Once thrown, a ball
  // follows that cat even if the two karts pass each other mid-flight.
  function yarnTarget(r) {
    if (r.warning && !r.warning.shooter.finished) return r.warning.shooter;
    let front=null, rear=null;
    for (const ai of r.rivals) {
      if (ai.finished) continue;
      if (ai.d>r.d) {
        if (!front || ai.d<front.d) front=ai;
      } else if (!rear || ai.d>rear.d) rear=ai;
    }
    return front || rear;
  }

  function yarnHint(r) {
    const target=yarnTarget(r);
    if (!target) return tr('冲线加速','Push!');
    const name=nameOf(team[target.role]);
    if (target.guard>flight) return tr(name+'有盾','Shielded');
    if (r.warning?.shooter===target && r.warning.at-r.elapsed>flight) return tr('反击'+name,'Hit '+name);
    return target.d>r.d ? tr('前掷'+name,'↑ '+name) : tr('后掷'+name,'↓ '+name);
  }

  function tossYarn(r) {
    const target=yarnTarget(r);
    if (!target) {
      r.turbo = Math.max(r.turbo,1);
      return tr('借力冲线！','Final push!');
    }
    r.tosses.push({target,start:r.elapsed});
    if (r.warning?.shooter===target) return tr('接我一球！','Return serve!');
    return target.d<=r.d ? tr('追兵接球！','Catch this!') : tr('看我的弧线球！','Curveball!');
  }

  function resolveToss(r,ai) {
    if (ai.finished) return;
    if (ai.guard) {
      ai.guard=0;
      return emote(r,'miss',tr('它有纸箱！','They blocked!'),null,2,.85);
    }
    const interrupt = r.warning?.shooter===ai;
    if (interrupt) {
      r.warning=null;
      r.counters++;
      r.reward={ text:tr('打断成功！','Interrupted!'), end:r.elapsed+.86 };
    }
    ai.stuck=1.8;
    ai.slide=0;
    ai.turbo=0;
    ai.v*=.51;
    r.hits++;
    r.turbo=Math.max(r.turbo,.72);
    audio.effect('hit');
    emote(r,'hit',interrupt ? tr('反击成功！','Counter!') : tr('缠住啦！','Gotcha!'),'happy',1,.92);
  }

  function incoming(r) {
    if (r.duel && r.elapsed>=r.duel.start+flight) {
      const {target}=r.duel;
      if (!target.finished) {
        if (target.guard) target.guard=0;
        else { target.stuck=1.4; target.slide=0; target.turbo=0; target.v*=.62; }
      }
      r.duel=null;
    }
    if (r.warning && r.elapsed>=r.warning.at) {
      if (!danger(r)) {
        r.dodges++;
        const close = r.elapsed-(r.warning.escaped ?? r.elapsed)<=.45;
        if (close) {
          r.perfect++;
          r.reward={ text:tr('极限闪避 · 加速！','Perfect dodge!'), end:r.elapsed+.93 };
          r.turbo=Math.max(1.05,r.turbo);
          r.v=Math.max(r.car.top*1.21,r.v);
        }
        audio.effect(close ? 'perfect' : 'dodge');
        emote(r,'dodge',close ? tr('擦边！加速！','Close call!') : tr('嘿嘿，没打中！','Missed me!'),'happy',-1,1.02);
      } else if (!defend(r)) {
        r.struck++;
        r.snare=1.2;
        r.v*=.55;
        r.turbo=r.mini=0;
        emote(r,'wet',tr('尾巴被缠住了！','My tail!'),'stretch',1);
        audio.effect('bump');
      }
      r.warning=null;
    }
    if (r.warning) {
      if (danger(r)) r.warning.escaped=null;
      else if (r.warning.escaped==null) r.warning.escaped=r.elapsed;
    } else if (r.elapsed>=r.nextShot && r.total-r.d>105) {
      const gate=r.gates[r.gate];
      // Do not lock the player onto a lane while a route sign needs attention.
      if (gate && gate.d-r.d<86+windup*sprintTop) return;
      const ready=ai=>ai.yarn && !ai.finished && !ai.stuck;
      const shooter = ready(r.rivals[1]) ? r.rivals[1] : r.rivals.find(ready);
      if (!shooter) return;
      shooter.yarn=false;
      if (shooter.role===1) {
        const leader=r.rivals.filter(a=>a!==shooter && !a.finished).sort((a,b)=>b.d-a.d)[0];
        if (leader && leader.d>r.d+55 && leader.d>shooter.d) {
          r.duel={start:r.elapsed,shooter,target:leader};
          r.nextShot=r.elapsed+3;
          return;
        }
      }
      r.warning={x:clamp(round(r.x/4),-1,1)*4,at:r.elapsed+windup,escaped:null,shooter};
      r.nextShot=r.elapsed+7;
      audio.effect('lock');
    }
  }

  // Give each caught or played card time to reach the driver's paws.
  // Only the pose waits. Items, impacts, warnings and audio use race time.
  function gestureUntil(mood) {
    if (!mood || mood.key === 'pass' || mood.key === 'graze' || mood.key === 'jet') return 0;
    if (mood.key === 'pick') return mood.start + .175;
    if (mood.key === 'use') return mood.start + (mood.id === 1 ? .165 : .19);
    return mood.start + .155;
  }

  function emote(r, key, text, action, id=-1, duration=1.25) {
    if (r.mood && r.mood.end > r.elapsed && key === 'pass') return;
    const next = { key, id, text, start:r.elapsed, end:r.elapsed+duration };
    const queue = r.gestures;
    // Keep a catch, throw and counter in order. Passing, light contact and
    // jets already have separate cues, so they can yield to a newer event.
    if (queue.length && !gestureUntil(queue[queue.length-1])) queue.pop();
    const free = gestureUntil(queue[queue.length-1] || r.mood);
    if (free > r.elapsed) {
      next.start = free;
      next.end = Math.max(next.end, free + .22);
      queue.push(next);
    } else r.mood = next;
    if (action && (key==='block' || key==='hit' || key==='dodge' || key==='surf' || key==='jump' ||
          key==='jet' && r.goldChain===3) && r.elapsed-(r.lastCheers??-10)>6 && r.total-r.d>135) {
      r.lastCheers=r.elapsed;
      react(action);
    }
  }

  function useItem(r) {
    if (!r.items || r.paused || r.done || r.countdown || r.pocket < 0) return;
    const i = r.pocket;
    const item = loot[i];
    r.pocket = -1;
    r.spent++;
    let shout = tr(...item.play);
    if (i === 0) {
      r.snare = 0;
      r.turbo = 2;
      r.v = Math.max(r.v,r.car.top*1.3);
    } else if (i === 1) {
      shout = tossYarn(r);
    } else if (i === 2) r.shield = 4;
    else r.magnet = 4;
    emote(r,'use',shout,item.use,i,i===1 ? flight : 1.48);
    audio.effect('use',i);
  }

  function defend(r) {
    if (r.shield <= 0) return false;
    r.blocks++;
    r.reward={ text:tr('纸箱反冲！','Counterboost!'), end:r.elapsed+.84 };
    r.shield = 0;
    r.snare = 0;
    r.turbo = Math.max(r.turbo,1.5);
    r.v = r.car.top*1.32;
    emote(r,'block',tr('弹回去！','Boing!'),'cheer',2);
    audio.effect('boost');
    return true;
  }

  function stepItems(r,dt,oldD) {
    for (const key of ['shield','magnet','snare']) r[key]=Math.max(0,r[key]-dt);
    if (r.gestures.length && r.elapsed >= r.gestures[0].start) r.mood = r.gestures.shift();
    while (r.tosses.length && r.elapsed-r.tosses[0].start>=flight) {
      resolveToss(r,r.tosses.shift().target);
    }
    for (const obj of r.rows) {
      if (obj.d <= oldD || obj.d > r.d || abs(obj.x-r.x)>1.91) continue;
      if (obj.id === 4) {
        if (!r.boost && !defend(r)) {
          r.struck++;
          r.v *= .67;
          r.bump = .6;
          r.slipBlockedUntil=r.elapsed+.32;
          audio.effect('bump');
          emote(r,'wet',tr('呜，爪爪湿了…','Wet paws…'),'groom');
        }
      } else if (r.pocket === -1) {
        r.caught++;
        r.pocket = obj.id;
        const item = loot[obj.id];
        emote(r,'pick',tr(...item.pick),item.pickup,obj.id,1.45);
        audio.effect('pick',obj.id);
      }
    }
    crossGate(r,r);
    incoming(r);
  }

  let closeDrill,refreshHand;
  function guide(initialPage=0) {
    showPanel('guide',tr('道具赛 · 一圈决胜','One-lap item race'));
    const tabs=el('div','choice-row');
    const pages=[tr('道具','Items'),tr('赛道','Tracks'),tr('对手','Rivals'),tr('练漂移','Drift')];
    const list=el('div','guide-list');
    const intro=el('p','');
    function display(page) {
      closeDrill?.();
      list.replaceChildren();
      [...tabs.children].forEach((tab,i)=>pressed(tab,i===page));
      intro.hidden=page===0 || page===3;
      if (intro.hidden) {
        if (page===0) tryCards(list);
        else practiceDrift(list);
        panel.scrollTop=0;
        return;
      }
      intro.textContent=page===1
        ? tr('车手证贴纸 ','Pass stickers ')+stickerCount()+'/4 · '+
          tr('单圈达标并冲线即可收集。下方显示单圈最佳。','Pick a track and finish one lap on target. Counts show your best lap.')
        : tr('认准车色和车号。三位对手也要捡道具，经过同一排补给时不会抢走你的那一份。','Look for the colors and numbers. Rivals collect items without taking your share.');
      const entries=page===1 ? routes : team;
      entries.forEach((item,i)=>{
        const topic=page===1;
        const row=topic ? button('','loot-rule track-task',()=>{
          prefs.track=i;
          changed(true);
          [...list.children].forEach((other,id)=>pressed(other,id===i));
        }) : el('div','loot-rule');
        const image=topic ? stickerTile(i) : bitmap(144,144,c=>at(c,72,78,.67,()=>catHead(c,rivalSlot(i))));
        const body=el('span','rule-body');
        const title=topic ? nameOf(tracks[i]) : '#'+opponentCars[i+3].number+'  '+nameOf(item);
        const head=el('b','',title);
        if (topic) {
          pressed(row,prefs.track===i);
          row.title=stickerTitle(i);
          head.append(el('span',hasSticker(i) ? 'collected' : '',(hasSticker(i)?'✓ ':'')+progressText(i)));
        }
        body.append(head,el('span','rule-copy',tr(...item.tip)));
        row.append(image,body);
        list.append(row);
      });
    }
    pages.forEach((name,i)=>tabs.append(button(name,'choice',()=>display(i))));
    content.append(tabs,intro,list);
    display(initialPage);
    buttons(button(tr('回车库','Garage'),'secondary',hidePanel),button(tr('道具开跑','Go!'),'primary',()=>{
      prefs.trial=false;
      prefs.items=true;
      changed();
      hidePanel();
      start();
    }));
  }

  // A short, unscored corner. Use the selected kart, driver and real drift model.
  // The item guide uses the same camera as a race, with no simulation,
  // storage writes, or desktop reactions. A motion ends on a readable pose.
  function tryCards(parent) {
    const stage=el('div','try-cards');
    const box=el('div','card-demo');
    const portrait=bitmap(440,336,()=>{});
    const words=el('div','try-copy');
    const name=el('span','sample-driver');
    const shout=el('strong','',tr('挑张卡给我！','Pick a card!'));
    const tip=el('p','',tr('点卡片接住，再点同一张出招。','Tap a card to catch it. Tap it again to use it.'));
    const deck=el('div','practice-deck');
    const help=el('p','sample-rule',tr('比赛时左右换道捡卡，口袋能装一张。按空格或点卡出招。被瞄准时可以反击、开盾或换道，最后 0.45 秒闪开还能加速。',
      'Switch lanes to collect one item. Press Space or tap to use it. Counter, shield or dodge a yarn attack. Dodge in the last 0.45s to boost.'));
    shout.setAttribute('aria-live','polite');
    words.append(name,shout,tip);
    box.append(portrait,words);
    stage.append(box,deck,help);
    parent.append(stage);
    let chosen=-1,using=false,frame=0,start=0;
    const demo={car:cars[prefs.car],steer:0,skid:0,elapsed:0};
    const cards=[];
    function draw(now) {
      frame=0;
      if (chosen>=0) {
        const toss=chosen===1 && using;
        const peak=toss ? .41 : using ? .59 : .56;
        const age=Math.min(peak,Math.max(0,(now-start)/1280));
        demo.elapsed=age*1.48;
        if (!reduced.matches && age<peak) frame=requestAnimationFrame(draw);
      }
      drawBuddy(demo,portrait);
    }
    function choose(i) {
      const item=loot[i];
      using=chosen===i && !using;
      chosen=i;
      for (const [id,card] of cards.entries()) {
        const selected=i===id;
        pressed(card,selected);
        const next=!selected ? tr('接住','Catch') : using ? tr('再来','Again') : tr('出招','Use');
        card.lastChild.textContent=next;
        label(card,next+' · '+nameOf(loot[id]));
      }
      stage.style.setProperty('--card-ink',item.color);
      const key=using ? 'use':'pick';
      demo.mood={key,id:i,start:0,end:1.48};
      shout.textContent=tr(...(using ? item.play : item.pick));
      tip.textContent=tr(...item.tip);
      cancelAnimationFrame(frame);
      start=performance.now();
      audio.stop();
      audio.effect(key,i);
      draw(start);
    }
    for (const [i,item] of loot.entries()) {
      const card=button('','sample-card',()=>choose(i));
      const image=bitmap(132,132,c=>at(c,66,66,2,()=>drawLoot(c,i)));
      card.style.setProperty('--loot',item.color);
      card.append(image,el('b','',nameOf(item)),el('span','',tr('接住','Catch')));
      label(card,tr('接住 · ','Catch · ')+nameOf(item));
      pressed(card,false);
      cards.push(card);
      deck.append(card);
    }
    refreshHand=()=>{
      demo.driver=selectedPet();
      demo.catId=demo.driver ? petSlot : prefs.cat;
      name.textContent=driverName(demo.catId,demo.driver);
      name.title=name.textContent;
      drawBuddy(demo,portrait);
    };
    closeDrill=()=>{
      cancelAnimationFrame(frame);
      refreshHand=closeDrill=null;
      audio.stop();
    };
    refreshHand();
  }

  function drawDrill(canvas,r) {
    const c=canvas.getContext('2d');
    const time=reduced.matches ? 0 : r.elapsed;
    const slide=reduced.matches ? 0 : r.yaw;
    const lane=reduced.matches ? 4*r.lane : r.x;
    const jet=r.flashEnd>r.elapsed;
    const color=(r.locked || r.skid>=slipWarn) ? '#ff7254'
      : (jet ? r.flash===2 : goldReady(r)) ? '#ffce66' : '#65eaff';
    c.setTransform(2,0,0,2,0,0);
    c.fillStyle=grad(c,0,124,'#383954','#202739');
    c.fillRect(0,0,432,124);
    const phase=reduced.matches ? 0 : r.stripe;
    for (const side of [-1,1]) {
      const edge=216+side*181;
      const stripe=216+side*60;
      c.fillStyle='#141a2e';
      c.fillRect(edge,0,side*35,124);
      for(let y=phase-48;y<124;y+=48) {
        line(c,'#c8def977',3,stripe,y,stripe,y+20);
        c.fillStyle=r.track.kerb;
        c.fillRect(edge,y,side*11,24);
        c.fillStyle=r.track.edge;
        c.fillRect(edge,y+24,side*11,24);
      }
      line(c,white,2,edge,0,edge,124);
      for(let i=0;i<3;i++) {
        const x=edge+side*23, y=19+42*i;
        line(c,jet || r.skid>=slipBlue ? color : '#58607c',4,x-6,y+5,x,y-4,x+6,y+5);
      }
    }
    laneKart(c,r,216+lane*30,104,.355,0,{lean:-slide*.64,tilt:slide*.09,flutter:sin(time*24)*.11});
    if (jet) for(const x of [63,130,302,369]) {
      const y=23+8*sin(time*11+x);
      if (r.goldChain>=3) paw(c,x,y,.55,'#ffd670');
      else star(c,x,y,6,color);
    }
  }

  function practiceDrift(parent) {
    const r=Object.assign(makeRace(),{
      practice:true,items:true,x:0,lane:0,previousLane:0,v:40,countdown:0,stripe:0
    });
    const root=el('div','drill');
    const preview=bitmap(864,248,()=>{});
    const coach=el('div','coach');
    const cue=el('b'),clock=el('span');
    cue.setAttribute('role','status');
    coach.append(cue,clock);
    const gauge=el('div','timing');
    const needle=el('i');
    markDriftZones(gauge);
    gauge.append(needle);
    const key=el('div','zones');
    key.append(el('span','',tr('起漂','Hold')),el('b','',tr('0.36 小喷','0.36 Boost')),
      el('b','',tr('0.76 强喷','0.76 Super')),el('span','',tr('1.26 秒','1.26s')));
    const bar=el('div','drill-bar');
    const left=button('←','secondary',()=>turn(-1));
    const hold=el('button','practice-hold',tr('按住漂移  Shift','Hold to drift · Shift'));
    const right=button('→','secondary',()=>turn(1));
    label(left,tr('向左换道','Change left'));
    label(right,tr('向右换道','Change right'));
    hold.setAttribute('aria-keyshortcuts','Shift');
    bar.append(left,hold,right);
    const tip=el('p','',tr('按住 Shift 换道，或按住中间按钮横拖。金色时松手，连续 3 次强喷会亮起金爪。跟弯不换道只能小喷。练习不计战绩。',
      'Hold Shift and change lanes, or drag the middle button sideways. Release on gold 3 times in a row for golden paws. Practice is unranked.'));
    root.append(preview,coach,gauge,key,bar,tip);
    parent.append(root);

    const held=new Set();
    const scope=new AbortController();
    const listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:scope.signal});
    let last=performance.now(),extra=0,frame=0,pointer=null,origin=0;
    let score=0,grade='',sample=0;
    function advance() {
      const now=performance.now();
      extra+=Math.min(1.5,(now-last)/1000);
      last=now;
      while (extra>=STEP) {
        r.elapsed+=STEP;
        r.stripe=wrap(r.stripe+STEP*(r.elapsed<r.flashEnd ? 520 : 196),48);
        driftStep(r,STEP,.25,0,false,held.size>0);
        steerLane(r,STEP,r.x,.25);
        extra-=STEP;
      }
    }
    function draw() {
      drawDrill(preview,r);
      const time=r.locked ? slipLimit : held.size ? r.skid : sample;
      const active=held.size>0;
      const state=r.locked || (active && time>=slipWarn) ? 'late'
        : (active ? goldReady(r) : score===2) ? 'gold'
        : time>=slipBlue ? 'blue' : 'hold';
      root.dataset.state=state;
      needle.style.left=100*clamp(time/slipLimit,0,1)+'%';
      clock.textContent=(time===slipLimit ? '>' : '')+(floor(time*100+1e-6)/100).toFixed(2)+' s';
      const instruction=r.locked ? tr('打滑啦，松手再来！','Let go and retry')
        : !active ? grade || tr('按住 Shift 换道，或横拖漂移键','Hold Shift + steer, or drag Drift')
        : time>=slipWarn ? tr('快松爪！','Let go!')
        : goldReady(r) ? tr('金色！松手强喷','Gold! Release now')
        : !r.steered ? tr('左右换道，冲金！','Change lanes for gold')
        : time>=slipBlue ? tr('已经变蓝，再等一下…','Blue! Wait for gold')
        : tr('稳住，继续蓄力…','Keep holding…');
      if (cue.textContent!==instruction) cue.textContent=instruction;
      const settling=abs(r.yaw)>.001 && !r.skid || abs(r.x-clamp(r.lane*4-r.yaw*.41,-4,4))>.01;
      if (!frame && (active && !r.locked || r.elapsed<r.flashEnd || settling)) {
        frame=requestAnimationFrame(()=>{ frame=0; advance(); draw(); });
      }
    }
    function turn(dir) {
      advance();
      r.lane=clamp(r.lane+dir,-1,1);
      draw();
    }
    function begin(source) {
      advance();
      if (!held.size) {
        r.v=40;
        r.recover=r.flashEnd=r.turbo=r.mini=0;
        r.locked=r.steered=false;
        grade='';
        score=sample=0;
      }
      held.add(source);
      draw();
    }
    function end(source) {
      if (!held.has(source)) return;
      advance();
      held.delete(source);
      if (held.size) return;
      finishSteering(r);
      sample=r.locked ? slipLimit : r.skid;
      score=r.locked || r.skid<slipBlue ? 0 : goldReady(r) ? 2 : 1;
      stopSlip(r,true);
      grade=r.locked ? tr('过头啦，红边出现就松手','Late! Release at the red edge')
        : score===2 ? tr('出弯强喷！连金 × ','Super! Gold streak × ')+r.goldChain
        : score===1 && !r.steered ? tr('跟弯小喷，换道才能变金','Blue! Change lanes for gold')
        : score===1 ? tr('小喷！下一次再多按一会','Boost! Hold a little longer')
        : tr('松早啦，先按到蓝色','Too soon! Wait for blue');
      r.switched=-1;
      r.locked=false;
      draw();
    }
    function cancel() {
      cancelAnimationFrame(frame);
      frame=0;
      pointer=null;
      if (held.size) {
        held.clear();
        stopSlip(r,false);
        r.locked=false;
        score=sample=0;
        grade=tr('练习暂停，按住再试','Paused. Hold to retry');
      }
      r.flashEnd=r.yaw=r.lateral=0;
      r.switched=-1;
      r.x=4*r.lane;
      draw();
    }
    listen(hold,'pointerdown',e=>{
      if(e.button!==0 || pointer!==null) return;
      e.preventDefault();
      pointer=e.pointerId;
      origin=e.clientX;
      hold.setPointerCapture(pointer);
      begin(pointer);
    });
    function dragPractice(e) {
      if (e.pointerId!==pointer || abs(e.clientX-origin)<23) return;
      turn(Math.sign(e.clientX-origin));
      origin=e.clientX;
    }
    listen(hold,'pointermove',dragPractice);
    listen(hold,'pointerup',e=>{
      if (e.pointerId!==pointer) return;
      dragPractice(e);
      pointer=null;
      end(e.pointerId);
    });
    for(const type of ['pointercancel','lostpointercapture']) listen(hold,type,e=>{
      if (pointer===e.pointerId) cancel();
    });
    listen(hold,'contextmenu',e=>e.preventDefault());
    listen(window,'keydown',e=>{
      if (e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.repeat) return;
      const a=bindings.get(e.code);
      if (e.code==='Tab') { if (held.size) cancel(); return; }
      if (a==='drift' || e.target===hold && (e.code==='Space' || e.code==='Enter')) begin(e.code);
      else if (a==='left' || a==='right') turn(a==='left' ? -1 : 1);
      else return;
      e.preventDefault();
    });
    listen(window,'keyup',e=>end(e.code));
    listen(window,'blur',cancel);
    listen(document,'visibilitychange',()=>{ if (document.hidden) cancel(); });
    closeDrill=()=>{
      scope.abort();
      cancelAnimationFrame(frame);
      closeDrill=null;
      audio.stop();
    };
    draw();
  }

  function drawLoot(c,i) {
    if (i===4) {
      oval(c,0,0,34,13,'#1595df','#d1fcff',3);
      oval(c,3,0,23,6,'#6fe5ff');
      line(c,white,3,-19,-3,-6,-5);
      return;
    }
    const tint=loot[i].color;
    if (i===0) {
      at(c,0,0,1,()=>{
        box(c,-17,-25,34,50,8,'#ff563b',ink,4);
        for(const y of [-25,23]) box(c,-17,y-2,34,6,3,white,ink,3);
        shape(c,'M2-18L-12 3L-2 2L-6 18L13-5H3L10-18Z','#fff7ac',ink,2);
      },.31);
      star(c,-20,-19,7,white);
    } else if(i===1) {
      oval(c,0,-1,23,23,'#e83c85',ink,4);
      for(let j=-1;j<=1;j++) {
        at(c,0,j*6,.91,()=>shape(c,'M-22 0Q-5-17 20 2',null,'#ff9cce',3),-.6);
      }
      shape(c,'M-18 8Q-1 4 13 17T30 11',null,ink,7);
      shape(c,'M-18 8Q-1 4 13 17T30 11',null,tint,4);
    } else if (i===2) {
      shape(c,'M-23-14L0-24L24-14V13L1 24L-23 12Z','#ed9c40',ink,4);
      shape(c,'M0-24L24-14L1-4L-23-14Z','#ffda83',ink,3);
      shape(c,'M-14-18L10-8V2L16-1V-11L-7-21Z','#fff3c9');
      line(c,ink,3,1,-3,1,22);
      paw(c,-10,4,.5,ink);
    } else {
      at(c,0,0,.95,()=>{
        shape(c,'M-22-20V3A22 22 0 0 0 22 3V-20H7V3A7 7 0 0 1-7 3V-20Z','#ff5460',ink,4);
        for(const x of [-23,6]) box(c,x,-23,17,12,2,'#d3ffff',ink,3);
        star(c,0,-15,9,'#fff683');
      },.49);
    }
  }

  function doorPrize(c,i) {
    if (i===4) return drawLoot(c,i);
    box(c,-33,-33,66,66,16,'#ffffee',ink,3);
    box(c,-29,-29,58,58,12,grad(c,-29,29,'#fff6da',loot[i].color),ink,2);
    at(c,0,0,.92,()=>drawLoot(c,i));
    star(c,28,-27,10,white);
  }

  function speech(r) {
    const mood=r.mood;
    if (r.countdown>0) {
      if (r.launched) return [tr('出发喵！','Here we go!'),tr('弹射就绪','Boost ready')];
      if (r.launchAttempt) return [tr('心急了喵…','Too early…'),tr('这次正常起步','Normal start')];
      return [launchPhase(r)==='now' ? tr('踩！','NOW!') : tr('等我喊「踩！」','Wait for NOW!'), tr('空格或点右侧弹射','Space or tap Launch')];
    }
    if (r.skid>=slipWarn) return [tr('快松爪！','Let go!'),tr('再按就打滑啦','Almost too late')];
    if (r.shield && approachingYarn(r) && !guarded(r)) {
      return [tr('纸箱要散啦！','Shield fading!'),r.pocket===2 ? tr('换道或补个盾','Dodge or shield')
        : tr('快换道躲毛线','Dodge the yarn')];
    }
    if (r.skid && (!mood || mood.end<=r.elapsed)) {
      if (!r.steered) return [tr('一起压弯！','Steer with me!'),tr('换道能蓄出强喷','Switch lanes for gold')];
      return [tr('压住弯心！','Hold the line!'),tr('松开漂移键喷射','Release for a boost')];
    }
    if (r.trickUntil>r.elapsed && !hasSticker(r.route) && (mood?.key!=='pick' || mood.end<=r.elapsed)) {
      const score=r.route===2 ? r.chain : r.routeScore;
      const goal=stickerGoals[r.route];
      const tip=score>=goal ? tr('冲线领贴纸！','Finish to collect!') : trickLabel(r.route)+' '+score+'/'+goal;
      return [mood && mood.end>r.elapsed ? mood.text : stickerTitle(r.route),tip];
    }
    if (mood && mood.end>r.elapsed) return [mood.text, mood.key==='pick' ? nameOf(loot[mood.id])+tr('到手',' acquired') : driverName(r.catId,r.driver)];
    if (r.shield) return [tr('纸箱护体','Box shield'),tr('挡下一次攻击','Blocks one hit')];
    if (r.magnet) return [tr('吸鱼中','Fish magnet'),tr('每条鱼都能加速','Boost per catch')];
    if (r.pocket!==-1) return [tr('准备好啦！','Ready!'),tr(['冲过水洼','缠住对手','挡下攻击','吸鱼提速'][r.pocket],['Speed boost','Tangle rival','Block a hit','Attract fish'][r.pocket])];
    return [driverName(r.catId,r.driver),tr('左右换道捡道具','Steer to collect')];
  }

  function love(c,x,y,size,angle=0) {
    at(c,x,y,size,()=>{
      shape(c,'M0 13C-25-4-9-18 0-7C9-18 25-4 0 13Z','#ff7195','#fff2db',2);
      oval(c,-6,-5,3,2,white);
    },angle);
  }

  function pairOfPaws(c,car,x,y,gap,angle) {
    for (const side of [-1,1]) {
      at(c,x+side*gap,y,.94,()=>{
        c.scale(-side,1);
        racingGlove(c,car);
      },side*angle);
    }
  }

  // A catch ends at the start of the throw. The ball leaves the paws before
  // the rival is hit, even if the item was used on the very first frame.
  function cuddleYarn(c,car,age,toss,t) {
    const still=reduced.matches;
    const spring=still ? 0 : sin(t*11)*sin(age*Math.PI);
    const up=still ? 1 : Math.min(1,age*8,(1-age)*9);
    if (!toss) {
      const x=109+7*spring;
      const y=143-up*28-4*spring;
      at(c,x,y,1.27,()=>drawLoot(c,1),spring*.65);
      pairOfPaws(c,car,x,y+14,29,.26+.18*spring);
      love(c,29,44-9*spring,1,-.32);
      love(c,178,24+6*spring,.72,.35);
      return;
    }
    const pull=still ? 0 : sin(Math.min(1,age*3.5)*Math.PI);
    const send=still ? .38 : clamp((age-.2)/.74,0,1);
    const x=109-11*pull+send*116, y=115+12*pull-130*send;
    const sweep=still ? 1 : sin(Math.PI*send);
    if (send>0) {
      for (let j=-1;j<=1;j++) {
        line(c,'#ff98c9',4,x-17+j*12,y+23,x-27+j*12,y+39);
      }
    }
    if (send<1) at(c,x,y,1.27-send*.53,()=>drawLoot(c,1),send*5);
    pairOfPaws(c,car,105+22*sweep,128+12*pull-sweep*35+15*send,29+40*sweep,.28+.44*sweep);
  }

  function catchPrize(c,car,id,age,t) {
    const still=reduced.matches;
    const lift=still ? 1 : Math.min(1,age*9,(1-age)*7);
    const shake=still ? 0 : sin(t*13)*sin(age*Math.PI);
    if (id===1) return cuddleYarn(c,car,age,false,t);
    if (id===2) {
      const y=165-lift*32+shake*3;
      at(c,111,y,1,()=>{
        box(c,-68,-13,136,60,5,'#e5974f',ink,4);
        shape(c,'M-68-10L-90-31H60L68-10Z','#ffcf80',ink,4);
        box(c,-12,-11,24,48,1,'#f8c887');
        paw(c,0,9,.67,'#964e22');
      },shake*.035);
      pairOfPaws(c,car,111,y-8,54,-.15);
      love(c,183,31+7*shake,.8,.26);
      return;
    }
    const x=163+lift*22+5*shake;
    const y=116-lift*(id===0 ? 53 : 31)+shake*4;
    at(c,x,y,1.02,()=>drawLoot(c,id),id===0 ? -.48+shake*.36 : -.89+shake*.25);
    at(c,x-10,y+32,.96,()=>racingGlove(c,car),.43+shake*.24);
    if (!id) {
      for(let j=0;j<6;j++) {
        const u=wrap(j/6+t*1.8,1);
        const radius=2+2.1*sin(j*7+1.3)**2;
        oval(c,x-5+sin(j*2.5+u*4)*15,y-25-u*28,radius,radius,'#ffd27c',white,1.8);
      }
    } else {
      for (let j=0;j<3;j++) {
        const u=wrap(j/3+t*1.22,1);
        at(c,53+u*(x-69),24-12*sin(u*3.14)+u*24,.28+.08*u,()=>fishToken(c),u*1.2);
      }
      line(c,'#70fcff',3,x-14,y-16,x-23,y-27,x-15,y-27,x-20,y-37);
    }
  }

  // Driver close-up. Isolated reaction clocks stop on pause, just like the physics.
  function drawBuddy(r,canvas=$('buddy')) {
    const c=canvas.getContext('2d');
    c.setTransform(2,0,0,2,0,0);
    c.clearRect(0,0,220,168);
    c.lineCap=c.lineJoin='round';
    const m=r.mood && r.mood.end>r.elapsed ? r.mood : null;
    const id=m?.id, pick=m?.key==='pick', play=m?.key==='use';
    const damp=m?.key==='wet', dazed=m?.key==='bonk';
    const bloom=m?.key==='bloom', surf=m?.key==='surf', neon=m?.key==='neon', jump=m?.key==='jump';
    const toss=play && id===1;
    const fist=m?.key==='hit';
    const block=m?.key==='block';
    const dodge=m?.key==='dodge';
    const graze=m?.key==='graze' || m?.key==='miss';
    const free=toss || pick && (id===1 || id===2);
    const signal=launchPhase(r);
    const reach=pick || fist;
    const age=m ? (reduced.matches ? .5 : gestureProgress(m,r.elapsed)) : 0;
    const arc=reduced.matches ? 0 : sin(Math.PI*age);
    const wave=sin(arc*5+age*11)*arc;
    const clock=reduced.matches ? 0 : r.elapsed;
    const car=tuned(r.car);
    const lean=r.skid && !pick && !play ? -r.yaw*.94 : dazed || graze ? wave : bloom || neon || surf || damp ? wave*.63 : pick ? [-.48,.4,-.54,.68][id]*arc : toss ? -.92*wave
      : dodge ? -arc*1.24 : fist ? arc*.58 : play && id===3 ? arc*.77 : -r.steer*.48;
    const crouch=play && id===2;
    const lift=signal==='now' ? 10 : signal==='go' ? -8 : block ? 32*clamp(1-age*4,0,1)-arc*9 : arc*(damp || dodge ? 19 : pick ? [-5,-7,-4,-14][id] : crouch ? 23 : play && id===0 ? 10 : -8);
    const joy=signal==='go' || m && !damp && (m.key==='jet' || bloom || surf || neon || jump || id===3 || ['pass','block','dodge','hit'].includes(m.key) || (pick && id!==0 && age>.18) || toss);
    const driver=(damp || dazed) && r.driver?.exhausted ? {...r.driver,portrait:r.driver.exhausted} : r.driver;
    const tint=loot[id]?.color || (damp?'#89d6ff':'#ffdf9d');
    oval(c,106,106,94,91,tint+'27',tint+'7a',3);
    if (play && id===0) {
      for(let j=0;j<10;j++){
        const y=wrap(j*21-clock*190,167);
        line(c,'#fcf2bf',3,8+j*22,y,13+j*22,y+18);
      }
    }
    at(c,110,16,.79,()=>{
      c.translate(-250,0);
      const shades=(neon || play && !id) ? {neon,drop:reduced.matches ? 0 : 154*Math.max(0,1-age*5)**2} : null;
      cockpit(c,car,r.catId,driver,{
        lean,reach,free,shades,tilt:lean*.26,turn:lean*.55,lift:lift+1.2*sin(clock*5),
        joy:joy||(!driver && damp),flutter:sin(clock*12)*.1
      });
    });
    if (pick) catchPrize(c,car,id,age,clock);
    else if (toss) cuddleYarn(c,car,age,true,clock);
    else if (fist) {
      const pump = reduced.matches ? .8 : sin(Math.PI*Math.sqrt(age));
      at(c,141+pump*40,153-pump*86,.76+.42*pump,()=>racingGlove(c,car),.5*pump);
      if (pump>.6) {
        line(c,yellow,5,172,27,166,16);
        line(c,yellow,5,192,31,205,20);
      }
    }
    if (bloom) {
      at(c,158+lean*5,39+lean*8,.86,()=>flower(c),lean*.28);
      for(let i=0;i<6;i++) oval(c,19+34*i,wrap(25+i*43+clock*91,159),7,3,'#ffbadd',null,1,clock*4+i);
    } else if (signal==='go' || signal==='now') {
      const flash=signal==='go' ? '#7dffe1' : yellow;
      for (const x of [25,190]) star(c,x,48,signal==='go' ? 16 : 10,flash);
    } else if (signal==='early' || graze || (!m && r.skid>=slipWarn)) {
      at(c,182,42+6*wave,.9,()=>shape(c,'M0-18Q-18 3 0 12Q18 4 0-18Z','#81e2ff',ink,3),.29);
      line(c,'#ffbb4e',4,36,46,24,37,36,33,31,24);
    } else if (surf) {
      for (const x of [32,189]) at(c,x,148-arc*16,.87,()=>routeIcon(c,'wave',clock));
    } else if (jump) {
      for (const x of [30,184]) {
        line(c,'#a9f6ff',6,x,114-arc*64,x,147-arc*45);
        star(c,x,104-arc*64,10,yellow);
      }
    } else if (dazed) {
      for(let j=0;j<4;j++) star(c,111+80*cos(j*1.57+clock*8),39+20*sin(j*1.57+clock*8),12,yellow);
    } else if (damp && id===1) {
      for(let j=0;j<3;j++) oval(c,111,113+j*10,89,23,null,'#ff82ab',4,.23-j*.2);
      at(c,183,92+12*wave,.8,()=>drawLoot(c,1));
    } else if (damp) {
      for(const x of [31,186]) at(c,x,72+20*arc,1,()=>shape(c,'M0-17Q-18 4 0 10Q18 4 0-17Z','#74dcff',ink,3));
    } else if (crouch || block) {
      if (block) {
        for(let j=0;j<6;j++) star(c,21+j*35,130-arc*(63+33*(j%2)),8+3*sin(clock*12+j),yellow);
      }
      at(c,109,151+(block ? Math.min(40,age*87) : arc*4),1,()=>{
        box(c,-84,-23,168,70,6,'#cc8744',ink,4);
        box(c,-89,-31,178,18,4,'#ffd480',ink,4);
        paw(c,0,2,.88,'#784627');
      });
    } else if (dodge) {
      at(c,180-38*age,42-arc*23,.69,()=>drawLoot(c,1),clock*9);
      for(let j=0;j<3;j++) line(c,'#85ffe3',4,173-21*age,58+j*13,207-21*age-j*6,58+j*13);
    } else if(play && id===3) {
      for(let j=0;j<3;j++) at(c,108+88*cos(j*2.1+clock*6),75+60*sin(j*2.1+clock*6),.39,()=>fishToken(c));
    } else if (m?.key==='jet' && r.goldChain>=3) {
      for (const side of [-1,1]) {
        const x=110+side*(79+9*arc),y=47-22*arc;
        at(c,x,y,.87,()=>{
          paw(c,0,1,1.14,'#a15422');
          paw(c,0,0,1,'#ffdd66');
        },side*.37);
        star(c,x-17*side,y-16,6,'#fffada');
      }
    } else if (m && !pick && !toss && !fist){
      for(const x of [26,63,153,197]) star(c,x,27+11*sin(clock*9+x),7+4*arc,tint);
    }
  }

  // Only the most urgent timer goes in the narrow driver card. The shield,
  // magnet and boost still have their own simultaneous effects on the kart.
  function itemPace(r) {
    const strip=$('pace');
    if (strip.hidden!==!!r.countdown) strip.hidden=!!r.countdown;
    if (r.countdown) return;
    const status=r.snare ? 'snare' : r.shield ? 'shield' : r.magnet ? 'magnet' : r.boost ? 'speed' : 'fish';
    const tenths=status==='fish' ? r.fish : Math.ceil((status==='speed' ? r.boost : r[status])*10);
    const bin=floor(r.elapsed*12);
    if (r.paceBin===bin && strip.dataset.status===status && r.paceTime===tenths) return;
    r.paceBin=bin;
    r.paceTime=tenths;
    if (strip.dataset.status!==status) strip.dataset.status=status;
    setText('pace-value',round(r.v*3.6));
    const title=status==='snare' ? tr('缠住','Yarn') : status==='shield' ? tr('纸箱','Box')
      : status==='magnet' ? tr('磁铁','Magnet') : tr('喷射','Boost');
    setText('pace-effect',status==='fish' ? tr('小鱼 × ','Fish × ')+r.fish : title+' '+(tenths/10).toFixed(1)+'s');
  }

  function gapText(ms) {
    if (!ms) return tr('持平','Even');
    return (ms < 0 ? tr('快','−') : tr('慢','+')) + (abs(ms)/1000).toFixed(3) + 's';
  }

  function rematchHud(r) {
    const index = r.checkpoints.length - 1;
    if (r.lastMark === index) return;
    r.lastMark = index;
    if (index < 0) {
      setText('lap',tr('同局再战','Rematch'));
      return;
    }
    const ms = r.checkpoints[index] - r.versus[index];
    const lap = $('lap');
    lap.dataset.gap = Math.sign(ms);
    const at = (index+1)*25+'%';
    setText('lap',at+' '+gapText(ms));
    label(lap,tr('与上次同局相比 ','vs last run ')+at+' · '+gapText(ms));
  }

  function itemHud(r) {
    rearView(r);
    drawBuddy(r);
    const [big,small]=speech(r);
    setText('quip',big);
    setText('buddy-hint',small);
    itemPace(r);
    const slot=$('slot');
    const launch = launchPhase(r);
    const changed=slot.dataset.item!==String(r.pocket) || slot.dataset.launch!==launch;
    if (changed) {
      slot.dataset.launch=launch;
      slot.dataset.item=r.pocket;
      const item=loot[r.pocket];
      const glyph=$('slot-art').getContext('2d');
      glyph.setTransform(2,0,0,2,66,66);
      glyph.clearRect(-33,-33,66,66);
      glyph.lineCap=glyph.lineJoin='round';
      if (launch) shape(glyph,'M4-24L-18 4H-6L-11 24L19-6H5L12-24Z',launch==='now' ? ink : '#ffda72');
      else if(item) drawLoot(glyph,r.pocket);
      else badge(glyph,'?',0,1,46,'#8997b8');
      const caption = launch==='go' ? tr('弹射就绪','Boost!') : launch==='early' ? tr('抢早啦','Early!')
        : launch==='now' ? tr('踩！','NOW!') : launch ? tr('弹射起跑','Launch') : item ? nameOf(item) : tr('空口袋','Empty');
      setText('slot-name',caption);
      slot.style.setProperty('--loot',item?.color || '#27334c');
    }
    const action=launch || r.pocket<0 ? '' : r.pocket===1 ? yarnHint(r)
      : r.pocket===0 && r.snare ? tr('解缠冲刺','Break free')
      : r.pocket===2 && approachingYarn(r) && !guarded(r) ? tr('开盾反冲','Block!')
      : tr('空格使用','Space');
    if (changed || $('slot-action').textContent!==action) {
      setText('slot-action',action);
      label(slot,launch ? $('slot-name').textContent+(launch==='now' ? tr(' · 空格',' · Space') : '')
        : r.pocket<0 ? tr('换道拾取道具','Pick up an item')
        : [nameOf(loot[r.pocket]),action,tr(...loot[r.pocket].tip)].join(' · '));
    }
    $('meter').value=r.d/r.total;
    setText('remaining-m',Math.ceil(r.total-r.d)+' m');
    setText('field','/4');
    if (r.versus) rematchHud(r);
    else setText('lap',r.grand ? (r.expert ? tr('高手 ','Pro ') : tr('杯赛 ','GP '))+(prefs.track+1)+'/4' : tr('道具赛','Items'));
    setText('hint', r.countdown>0 ? tr('← → 换道　Shift 或横拖漂移','Steer · Shift or drag to drift') : '');
    const sign=$('callout');
    const warn=r.warning;
    if (!warn) {
      const rewarded=r.reward && r.reward.end>r.elapsed;
      const cue=routeCue(r);
      const style=cue ? r.gates[r.gate].kind : rewarded ? 'reward' : '';
      if (style && sign.dataset.state!==style) sign.dataset.state=style;
      setText('callout',cue || (rewarded ? r.reward.text : ''));
      return;
    }
    const left=warn.at-r.elapsed;
    const state=!approachingYarn(r) ? 'safe' : guarded(r) ? 'guard' : left<=.45 ? 'late' : 'aim';
    if (sign.dataset.state!==state) sign.dataset.state=state;
    sign.style.setProperty('--time',Math.max(0,left/windup).toFixed(3));
    const reply = r.pocket===1 && left>flight && !warn.shooter.finished && !warn.shooter.guard;
    const who=nameOf(team[warn.shooter.role]);
    setText('callout',state==='safe' ? tr('安全了，保持车道','Safe · Stay here')
      : state==='guard' ? tr('纸箱能挡住！','Shield ready!')
      : !danger(r) ? (r.lane*4===warn.x ? tr('那条道有毛线！','Lane targeted!') : tr('小心穿过锁定区','Crossing the target'))
      : state==='late' ? tr('快闪！','Dodge now!')
      : reply ? tr(who+'扔球 · 换道或反击',who+' · Dodge or counter')
      : r.pocket===2 ? tr(who+'扔球 · 换道或开盾',who+' · Dodge or shield')
      : tr(who+'扔球 · 快换道',who+' · Change lanes!'));
  }

  function kartEffects(c,r) {
    if (r.shield) {
      oval(c,0,-112,159,157,'#76eeff39','#d9ffff',6);
      shape(c,'M-124-164Q-90-240-22-242',null,'#fff9c5',9);
      at(c,127,-211,1.45,()=>drawLoot(c,2));
    }
    if (r.snare) {
      for(let j=0;j<4;j++) oval(c,0,-108+j*18,137,36,null,'#ff70ac',8,(j-2)*.18);
    }
    if (r.magnet) {
      for(let j=0;j<5;j++) {
        const a=j*TAU/5+(reduced.matches ? 0 : r.elapsed*5);
        at(c,145*cos(a),-65+48*sin(a),.52,()=>fishToken(c));
      }
    }
  }

  function makeRace() {
    const track = !prefs.items && prefs.track===0 ? skyBay : tracks[prefs.track];
    const car = cars[prefs.car];
    const rivals = [];
    if (!prefs.trial) {
      for (let i = 0; i < 5; i++) {
        rivals.push({
          d: 7 * floor((i + 1) / 2), x: i % 2 ? -2.35 : 2.35,
          v: 0, lane: [3.8, -3.5, .2, -2.2, 2.2][i],
          pace: [37.2, 42.7, 40.1, 45.5, 47.2][i] + (prefs.track === 3 ? 1 : prefs.track) * 2.35,
          turbo: 0, lastPad: -1,
          car: (i + prefs.car + 1) % opponentCars.length, cat: (prefs.cat + 2 * i + floor(i / 2) + 1) % cats.length,
          phase: i * 1.67, bump: 0, finished: false
        });
      }
    }
    const x = prefs.trial ? 0 : -2.35;
    const driver = selectedPet();
    return {
      track, car, rivals, carId: prefs.car, catId: driver ? petSlot : prefs.cat, driver,
      x, d: 0, vx: 0, v: 0, steer: 0, energy: 50, bump: 0, slide: 0,
      // A shorter full-power effect can expire while a blue jet is still active.
      turbo:0, mini:0, miniTop:1,
      get boost() { return Math.max(this.turbo,this.mini,this.pilot?.nitro||0); },
      lateral:0, switched:-1, slipBlockedUntil:0, skid:0, slipSide:0, steered:false, yaw:0, recover:0, jets:0, flashEnd:0,
      goldChain:0, goldMax:0,
      elapsed: 0, lap: 1, lapTimes: [], rank: 1 + rivals.length, countdown: 3,
      total: track.length * laps(), collected: new Set(), fish: 0,
      launchAttempt: false, launched: false, draft: 0, newStamps: 0,
      paused: false, done: false, lastDock: null, message: '', messageUntil: 0,
      motion: driverMotion(), samples: [[0, round(x * 100)]],
      ghost: prefs.trial && prefs.ghost ? records[currentKey()] : null
    };
  }

  function announce(message, duration = 1.1) {
    race.message = message;
    race.messageUntil = Math.max(GO_TIME, race.elapsed) + duration;
  }

  function boost() {
    if (race?.items && !race.countdown) return useItem(race);
    if (!race || race.done || race.paused) return;
    if (race.pilot && !race.countdown) return fireBottle(race);
    if (race.countdown > 0) {
      if (!race.launchAttempt && race.countdown <= launchArm) {
        race.launchAttempt = true;
        race.launched = race.countdown <= launchWindow;
        if (race.launched) audio.effect('launch');
      }
      return;
    }

  }

  function driveRivals(r, dt) {
    // Lane changes begin before slower cars. Rivals see one another and the
    // player, but never gain speed from the player's rank.
    for (const ai of r.rivals) {
      if (ai.finished) continue;
      if (ai.launch) {
        ai.v=12;
        ai.turbo=ai.launch;
        ai.launch=0;
      }
      const ahead = r.track.points[wrap(floor(ai.d + 10), r.track.length)];
      const lane = ai.lane + 1.12 * sin(r.elapsed * .69 + ai.phase) + ahead.bend * 1.35;
      let target = lane;
      if (r.items) target=rivalLine(ai,r,target);
      else {
        // Approach the outside, clip the apex and straighten for the exit.
        const later=position(r.track,ai.d+44).bend;
        const near=position(r.track,ai.d+3).bend;
        target=clamp(ai.lane*.34+near*4.8-later*2.4+sin(r.elapsed*.92+ai.phase)*.5,-4.2,4.2);
        ai.slide=abs(near)>.37&&ai.v>26?.65:0;
        ai.lean=ai.slide?Math.sign(near):0;
        if(ai.lastBend && !ai.slide && !ai.bump && ai.v>23) ai.turbo=Math.max(ai.turbo,.48);
        ai.lastBend=ai.slide;
      }
      for (const [fraction, x] of r.track.pads) {
        const pad = floor(ai.d / r.track.length) * r.track.length + round(fraction * r.track.length);
        const gap = pad - ai.d;
        if ((r.items ? ai.role===2 : ai.pace>43) && gap>0 && gap<38) target=x;
        if (pad !== ai.lastPad && gap >= 0 && gap < .7 && abs(ai.x - x) < 2.03) {
          ai.turbo = Math.max(ai.turbo,1.16);
          if (r.items) ai.v=Math.min(sprintTop,ai.v+9);
          ai.lastPad = pad;
        }
      }
      if (r.items) rivalDrift(ai,r,target,dt);
      else if (!ai.started) {
        ai.started=true;
        if (ai.car===4) ai.turbo=.85;
      }
      ai.turbo = Math.max(0, ai.turbo - dt);
      const corner=abs(ahead.bend);
      let speed = ai.pace * (1 - (r.expert ? .09 : .15)*corner) + 1.8 * sin(r.elapsed * .97 + ai.phase);
      if (!r.items) {
        const hero=ai.car===4;
        if(hero) speed+=3.1;
        if(!ai.bottled && ai.d>r.total*.64 && corner<.38) {
          ai.turbo=hero?2.12:1.28;
          ai.bottled=true;
        }
        if(ai.turbo) speed=Math.min(64,speed*1.34);
      } else if (ai.turbo) speed=sprintTop-(r.expert?0:8*corner);
      if (ai.stuck > 0) {
        ai.stuck = Math.max(0,ai.stuck-dt);
        speed *= .43;
      }
      for (const other of [...r.rivals, r]) {
        if (ai === other || other.finished) continue;
        const gap = relativeDistance(other.d, ai.d, r.track.length);
        const dx = ai.x - other.x;
        if (gap > 0 && gap < 13 && abs(dx) < 2.65) {
          const side = abs(other.x) > 2.2 ? -Math.sign(other.x) : dx < 0 ? -1 : 1;
          target = other.x + 3 * side;
          if (gap < 3.6 && abs(dx) < 1.95) speed = Math.min(speed, other.v * .93);
        }
      }
      ai.bump = Math.max(0, ai.bump - dt);
      const steering=r.items?(r.expert?12:11):6.9;
      const beforeX=ai.x;
      ai.x=approach(ai.x,clamp(target,-4.8,4.8),dt*(ai.bump?1:steering));
      const accel = (r.expert ? 17 : 14)+sin(ai.phase)*2;
      ai.v = approach(ai.v, speed, dt * (ai.turbo ? (r.items ? 29 : 28) : ai.v < speed ? accel : 21));
      const oldD=ai.d;
      const aim=clamp(1-ahead.bend*ai.x/36.96,.865,1.16);
      const lateral=(ai.x-beforeX)/dt;
      const forward=Math.sqrt(Math.max(0,ai.v*ai.v-Math.min(lateral*lateral,ai.v*ai.v*.5)));
      ai.d+=(r.items?ai.v:forward/aim)*dt;
      if (r.items) rivalItems(ai,r,oldD,dt);
      if (ai.d >= r.total) {
        ai.finished = true;
        ai.finishMs = (r.elapsed - (ai.d - r.total) / ai.v) * 1000;
        continue;
      }
      if (abs(relativeDistance(ai.d, r.d, r.track.length)) < 2.54 && abs(ai.x - r.x) < 2.1 && !r.bump && !r.contact && !ai.bump) {
        const side = r.x < ai.x ? -1 : 1;
        r.vx += side * 7;
        ai.x = clamp(ai.x - side * .65, -5.2, 5.2);
        if (!r.boost && !(r.items && defend(r))) {
          r.v *= r.items ? .9 : .82;
          if (r.items && (!r.mood || r.elapsed>r.mood.end)) emote(r,'graze',tr('哎呀，蹭到了！','Oops!'),null,-1,.67);
        }
        if (!r.items || !ai.turbo) ai.v *= r.boost ? .67 : .9;
        if (r.items) r.contact=.72;
        else if (r.pilot) r.pilot.travel=clamp(r.pilot.travel+side*.09,-.4,.4);
        if (!r.items || !r.boost) {
          r.bump=.72;
          audio.effect('bump');
        }
        ai.bump=1.05;
      }
    }
    r.rank = 1 + r.rivals.filter(ai => ai.finished || ai.d > r.d).length;
  }

  // Fixed-step slip, independent of key repeat and frame rate.
  const slipBlue=.36, slipGold=.76, slipWarn=1.05, slipLimit=1.26;
  function markDriftZones(gauge) {
    gauge.style.setProperty('--blue',100*slipBlue/slipLimit+'%');
    gauge.style.setProperty('--gold-start',100*slipGold/slipLimit+'%');
    gauge.style.setProperty('--late',100*slipWarn/slipLimit+'%');
  }
  const goldReady=r=>r.steered && r.skid>=slipGold;
  // The last turn and release may both arrive between two physics steps.
  // Only a net change before the release counts. Keep the same charge time.
  function finishSteering(r) {
    if (r.items && r.skid && r.lane!==r.previousLane) r.steered=true;
  }
  function stopSlip(r,release) {
    const held=r.skid;
    const gold=goldReady(r);
    r.skid=0;
    if (!held) return;
    r.switched=-1;
    r.nextTurn=0;
    r.slide=0;
    r.recover=r.recoverSpan=.32;
    if (r.locked || (release && !gold)) r.goldChain=0;
    if (!release || held<slipBlue) return;
    r.jets++;
    if (gold) {
      r.goldChain++;
      r.goldMax=Math.max(r.goldMax,r.goldChain);
    }
    r.flash=gold ? 2 : 1;
    r.flashEnd=r.elapsed+.62;
    r.recover=r.recoverSpan=.68;
    // A bend can assist a first slide. Only deliberate steering earns full thrust.
    if (gold) r.turbo=Math.max(r.turbo,1.06);
    else {
      r.mini=r.steered ? .55 : .32;
      r.miniTop=r.steered ? 1.2 : 1.08;
    }
    r.v=Math.max(r.v,r.car.top*(gold ? 1.31 : r.steered ? 1.12 : 1.04));
    const paws=r.goldChain>=3;
    audio.effect(gold ? 'jet' : 'mini',r.goldChain);
    if (r.items && !r.practice && (!r.mood || r.mood.end<=r.elapsed || r.mood.key==='pass')) {
      const shout=paws ? tr('金爪连起来啦！','Golden paws!') : gold ? tr('贴弯飞出去！','Perfect exit!') : tr('滑得好顺！','Smooth!');
      emote(r,'jet',shout,paws ? 'cheer' : 'happy',-1,.69);
    }
  }

  function driftStep(r,dt,bend,dir,rough,held=inputs.drift) {
    r.recover=Math.max(0,r.recover-dt);
    // Count an actual change of lane, never a key repeat against the edge.
    if (r.items && r.lane!==r.previousLane) {
      r.lastDir=Math.sign(r.lane-r.previousLane);
      r.switched=r.elapsed;
      r.previousLane=r.lane;
    }
    // A kart rubbing a fender should not cancel a deliberate slide.
    const blocked=rough || r.v<17 || r.snare || r.elapsed<r.slipBlockedUntil;
    if (rough || r.snare || r.elapsed<r.slipBlockedUntil) r.goldChain=0;
    const change=r.items && r.elapsed-r.switched<.36 ? r.lastDir : 0;
    if (!held || blocked) {
      r.nextTurn=0;
      stopSlip(r,!blocked);
      if (!held) r.locked=false;
    } else if (!r.locked && r.recover>0 && change) {
      // Keep a genuine new change of lane while the previous jet settles.
      // Lifting the control or getting hit cancels this intent.
      r.nextTurn=change;
    } else if (!r.locked && r.recover<=0) {
      const turn=r.items ? change || r.nextTurn : dir;
      r.nextTurn=0;
      if (!r.skid) {
        const curve=abs(bend)>.15 ? bend : position(r.track,r.d+14).bend;
        const aim=turn || (abs(curve)>.15 ? curve : 0);
        if (!aim) return;
        r.steered=false;
        r.slipSide=Math.sign(aim);
        audio.effect('slide');
      }
      const wasGold=goldReady(r);
      if (turn) {
        r.steered=true;
        r.slipSide=Math.sign(turn);
      }
      const last=r.skid;
      r.skid+=dt;
      if (last<slipBlue && r.skid>=slipBlue) audio.effect('blue');
      if (!wasGold && goldReady(r) && r.skid<=slipLimit) audio.effect('gold');
      if (last<slipWarn && r.skid>=slipWarn && r.skid<=slipLimit) audio.effect('late');
      if (r.skid>slipLimit) {
        r.locked=true;
        r.v*=.84;
        stopSlip(r,false);
        audio.effect('bump');
        return;
      }
      if (!r.boost) r.v=Math.max(0,r.v-3.8*dt);
      r.slide=r.skid;
    }
    r.yaw=approach(r.yaw,r.skid ? r.slipSide : 0,dt*(r.skid ? 5.7 : 8));
  }

  function steerLane(r,dt,oldX,bend) {
    const centre=clamp(4*r.lane-r.yaw*.41,-4,4);
    const gap=centre-oldX;
    const grip=r.car.grip;
    const accel=(r.snare ? 67 : r.skid ? 168 : 218)*grip;
    const maxSpeed=(r.snare ? 6.6 : r.skid ? 21 : 18.5)*Math.sqrt(grip);
    const target=Math.sign(gap)*Math.min(maxSpeed,Math.sqrt(2*accel*abs(gap)));
    // Brake into the lane centre. Reverse inputs cut the previous slide early.
    r.lateral=approach(r.lateral,target,dt*accel*(target*r.lateral<0 ? 1.65 : 1));
    if (abs(gap)<.004 || (gap*r.lateral>0 && abs(gap)<=abs(r.lateral*dt))) {
      r.x=centre;
      r.lateral=0;
    } else r.x=clamp(oldX+r.lateral*dt,-4,4);
    r.vx=(r.x-oldX)/dt;
    r.steer=approach(r.steer,clamp(r.vx*.052+bend*.52+r.yaw*.41,-1,1),dt*12);
    if (r.snare) r.v=Math.min(r.v,r.car.top*.56);
  }

  // V2 road handling. Heading and direction of travel are separate angles
  // in the local track frame. All timing below advances on the physics clock.
  function roadHandling() {
    return {
      heading:0, travel:0, tracks:[], camera:0, zoom:0, paidSide:0, paidAt:-200,
      yawRate:0, roll:0, chase:0, kick:0, drop:0, squash:0, gate:0, rings:0, ringAt:-3,
      nextWave:0, waves:0, runs:0, waveAt:-4, bite:0,
      side:0, arc:0, held:0, peak:0, counter:0, blocked:false, clean:true,
      line:0, recovered:0, resetAt:-10, penalty:0, edge:false, braking:0,
      pulse:0, tapAt:0, buffer:0, second:false, award:'', until:0,
      cheerAt:-2, nitro:0, doubles:0, exits:0, links:0, airJets:0, bestArc:0, mistakes:0,
      topD:0, takeoff:-10, airborne:false, airtime:0, airUsed:false,
      landing:0, lastCue:-10, apex:false, windowEnd:0, guideAt:-10, guide:null
    };
  }

  function headline(r,zh,en,duration=.75) {
    const h=r.pilot;
    h.award=tr(zh,en);
    h.until=r.elapsed+duration;
  }

  function racingMoment(r,action) {
    const h=r.pilot;
    if (r.training || r.elapsed-h.lastCue<6 || r.total-r.d<120) return;
    h.lastCue=r.elapsed;
    react(action);
  }

  function clearSlide(r, cancelPulses=false) {
    const h=r.pilot;
    h.side=h.arc=h.held=h.counter=h.line=h.peak=0;
    h.apex=false;
    h.clean=true;
    r.skid=r.slide=0;
    r.steered=false;
    if (cancelPulses) {
      h.pulse=h.buffer=h.landing=0;
      h.second=false;
    }
  }

  function canStraighten(h) {
    return h.side*h.travel<.148 && abs(h.travel)<.235;
  }

  // A drift pays for net change in the road tangent, never for weaving.
  function exitSlide(r,dir) {
    const h=r.pilot;
    const aligned=canStraighten(h);
    const fresh=h.paidSide!==h.side || r.d-h.paidAt>=145;
    const ok=fresh && h.clean && h.held>=.29 && h.arc>=.065 && h.line>=.12 && h.held<1.75;
    const double=ok && h.held>=.38 && h.arc>=.21 && (h.apex || h.arc>.49 && h.line>.21) &&
      (h.counter>=.042 || dir===-h.side) && aligned;
    if (ok) {
      const gain=Math.min(26,5+h.arc*17+(h.apex?4:0)+(double?6:0));
      r.energy=Math.min(100,r.energy+gain);
      h.pulse=double?2:1;
      h.second=false;
      h.tapAt=r.elapsed;
      h.windowEnd=r.elapsed+1.05;
      h.exits++;
      h.bestArc=Math.max(h.bestArc,h.arc);
      h.paidAt=r.d; h.paidSide=h.side;
      audio.effect(double?'gold':'blue');
      headline(r,double?'双喷就绪':'小喷就绪',double?'Double ready':'Jet ready',1.05);
    } else if(h.held>.16) {
      h.mistakes++;
      if(!fresh) headline(r,'留给下一个弯','Next corner');
      else if(h.arc<.065) headline(r,'顺着弯道起漂','Drift with the bend');
      else headline(r,'早点回正','Straighten earlier');
    }
    clearSlide(r);
    h.recovered=.15;
  }

  function roadJet(r,fromBuffer=false) {
    const h=r.pilot;
    if (!h || r.countdown || r.paused || r.done || r.v<6 || abs(r.x)>ROUGH) return;
    const air=h.airborne&&!h.airUsed;
    const land=h.landing>0;
    const tire=h.pulse>0 && r.elapsed<=h.windowEnd && r.elapsed>=h.tapAt;
    if (!(air||land||tire)) {
      if (!fromBuffer && (h.side || h.pulse || h.airborne)) h.buffer=.145;
      return;
    }
    h.buffer=0;
    h.kick=h.second?1:.73;
    const double=tire && !air && !land && h.second;
    if (air) { h.airUsed=true; h.airJets++; }
    else if (land) { h.landing=0; h.airJets++; }
    else {
      h.pulse--;
      h.second=h.pulse===1;
      if (h.second) {
        h.tapAt=r.elapsed+.14;
        h.windowEnd=r.elapsed+.74;
      }
    }
    const link=h.nitro>0;
    const power=double || link;
    if(double) {
      h.doubles++;
      h.cheerAt=r.elapsed;
      r.goldChain++;
      r.goldMax=Math.max(r.goldMax,r.goldChain);
      if(h.doubles===1 || r.goldChain===3) racingMoment(r,'cheer');
    } else if (!h.second&&!air&&!land) r.goldChain=0;
    r.jets++;
    if (link) {
      h.links++;
      h.nitro=Math.min(2.6,h.nitro+.19);
    }
    r.mini=Math.min(1, r.mini+(double ? .56:.42));
    r.miniTop=double?1.43:1.3;
    r.v=Math.min(r.car.top*1.62,r.v+(double?11:8));
    r.flash=power?2:1;
    r.flashEnd=r.elapsed+.62;
    audio.effect(power?'jet':'mini',r.goldChain);
    if (air) headline(r,'空中喷！','Air jet!');
    else if (land) headline(r,'落地喷！','Landing jet!');
    else if (double && link) headline(r,'氮气双喷！','Nitro double!');
    else if (double) headline(r,'双喷！','Double jet!');
    else if (h.second) headline(r,'再按一次 W','Tap W again',.74);
    else if (link) headline(r,'氮气延续！','Nitro link!');
    else headline(r,'出弯小喷！','Exit jet!');
  }

  function fireBottle(r) {
    const h=r.pilot;
    if (h.nitro>.38 || h.penalty>0 || r.v<2) return;
    if (r.energy<50) {
      headline(r,'过弯攒氮气','Drift to charge');
      return;
    }
    r.energy-=50;
    h.nitro+=r.car.boost;
    h.kick=1;
    r.v=Math.min(r.car.top*1.59,r.v+12);
    r.flash=2;
    r.flashEnd=r.elapsed+.62;
    audio.effect('boost');
    headline(r,'氮气加速','Nitro!');
  }

  function resetKart(r) {
    const h=r.pilot;
    if(!h || r.countdown || r.elapsed-h.resetAt<1.6) return;
    clearSlide(r,true);
    h.resetAt=r.elapsed;
    h.penalty=.4;
    h.heading=h.travel=h.camera=h.nitro=h.braking=0;
    h.tracks.length=0;
    h.yawRate=h.roll=h.chase=h.kick=h.drop=h.squash=h.gate=h.bite=0;
    r.x=r.vx=r.steer=r.yaw=r.v=r.turbo=r.mini=r.goldChain=0;
    h.airborne=false;
    h.takeoff=h.cheerAt=-10;
    h.blocked=inputs.drift;
    h.mistakes++;
    headline(r,'重回赛道','Back on track');
  }

  function steerRoad(r,dt,bend,dir,brake) {
    const h=r.pilot, car=r.car;
    const v=abs(r.v);
    const rough=abs(r.x)>ROUGH;
    const locked=h.airborne || rough || h.penalty>0 || r.v<13;
    h.recovered=Math.max(0,h.recovered-dt);
    if(!inputs.drift) h.blocked=false;
    if (locked) {
      if (h.side || rough) clearSlide(r,true);
      if(rough) r.goldChain=0;
    } else if (!h.side && !h.recovered && !h.blocked && inputs.drift && dir) {
      h.side=Math.sign(dir);
      h.clean=true;
      h.pulse=0;
      h.second=false;
      h.held=h.arc=h.line=h.peak=h.counter=h.landing=0;
      h.until=0;
      audio.effect('slide');
    }
    if(h.side) {
      if(!inputs.drift) exitSlide(r,Math.sign(dir));
      else {
        h.held+=dt;
        const signed=bend*h.side;
        h.arc=Math.max(0,h.arc+signed*v*dt/(28*1.32));
        if (dir*h.side>0 && signed>.09) h.line+=dt;
        if (dir*h.side<0) h.counter+=dt;
        else if(dir*h.side>0) h.counter=0;
        if (h.side*r.x>1.15 && h.side*r.x<5.25 && signed>.21) h.apex=true;
        if(h.held>=1.75) {
          clearSlide(r,true);
          h.blocked=true;
          r.v*=.82;
          r.goldChain=0;
          h.mistakes++;
          audio.effect('bump');
          headline(r,'漂过头啦','Oversteer');
        } else {
          const charged=(h.paidSide!==h.side || r.d-h.paidAt>=145) && h.arc>=.065 && h.line>=.12 && h.held>=.29;
          const gold=charged && h.held>=.38 && h.arc>=.21 && (h.apex||h.arc>.49 && h.line>.21);
          if (charged && h.peak===0) { audio.effect('blue'); h.peak=1; }
          if (gold && h.peak<2) { audio.effect('gold'); h.peak=2; }
          r.steered=gold;
          r.skid=gold ? .82:charged ? .46:.2;
          r.slide=h.held;
        }
      }
    }

    // The nose turns first. Tyre grip pulls the velocity vector into line
    // more slowly while sliding. A countersteer catches the tail earlier.
    const counter=h.side*dir<0;
    const grip=car.grip;
    const speed=Math.min(1,v/14), ratio=clamp(v/45,0,1.6);
    const reversing=r.v<0?-1:1;
    r.steer=approach(r.steer,dir,dt*(dir?9:13));
    const angle=car.steer/(31+.31*v);
    // A brake tap sharpens turn-in. Countersteering releases the extra bite.
    if(!h.side || counter)h.bite=0;
    else if(brake && h.held<1.25)h.bite=.22;
    else h.bite=Math.max(0,h.bite-dt);
    const bite=h.bite/.22;
    const lock=angle*r.steer*(brake?1.12:1)+bite*h.side*.075;
    const slip=h.side*(counter ? .065:.29+Math.min(.13,h.held*.36))*speed;
    const heading=lock+slip+bite*h.side*.065;
    h.heading+=(heading-h.heading)*Math.min(1,dt*(counter?22:h.side?13:17));
    const bank=r.track.points[wrap(floor(r.d),r.track.length)].bank;
    const outward=(bend*(.116+.05*ratio)+bank*.11)*ratio/grip;
    const response=h.airborne?3.2:h.side?(counter?12:4.35):13;
    const desired=clamp(h.heading-slip*.86-outward*(h.side ? .70:1),-.42,.42);
    h.travel+=(desired-h.travel)*Math.min(1,dt*response*grip);
    const motion=sin(h.travel)*Math.min(54,v)*speed*reversing;
    const pull=rough?Math.sign(r.x)*Math.min(7,2+5*(abs(r.x)-ROUGH)):0;
    r.vx=approach(r.vx,motion-pull,dt*132);
    const nx=r.x+r.vx*dt;
    r.x=clamp(nx,-LIMIT,LIMIT);
    if(abs(nx)>=LIMIT) {
      if(!h.edge && v>10) {
        r.v*=.67;
        r.bump=.74;
        h.nitro=r.turbo=r.mini=0;
        h.mistakes++;
        clearSlide(r,true);
        h.blocked=inputs.drift;
        audio.effect('bump');
        headline(r,'蹭墙了，回正！','Turn away!');
      }
      h.edge=true;
      r.vx=-Math.sign(nx)*2.4;
      h.travel=0;
    } else if(!rough) h.edge=false;
    // The tyres carry the line, the chassis keeps rotating after turn-in.
    // Unwinding the wheel alone keeps some slip. A tap in the other
    // direction catches the tail until the driver steers into the bend again.
    const caught=h.counter>0;
    const into=clamp(h.side*r.steer,0,1);
    const curve=clamp(h.side*bend,0,1);
    const hold=.81+.29*curve+.15*into+.14*bite;
    const yaw=h.side
      ? (caught ? h.travel*.44+h.side*.04 : h.travel*.54+h.side*hold)
      : clamp(h.travel*.56+h.heading*.64,-.32,.32);
    const torque=h.side&&!caught ? 312+70*bite:235;
    const damping=h.side&&!caught ? 23:abs(r.yaw)>.32?21:25;
    h.yawRate+=dt*((yaw-r.yaw)*torque-h.yawRate*damping);
    r.yaw=clamp(r.yaw+dt*h.yawRate,-1.31,1.31);
    const trail=h.tracks;
    while(trail.length && (r.d-trail[0].d>7 || r.elapsed-trail[0].time>.31))trail.shift();
    if(h.side && (!trail.length || r.d-trail[trail.length-1].d>.42)){
      trail.push({d:r.d,x:r.x,yaw:r.yaw,time:r.elapsed,peak:h.peak});
    }
    h.camera+=dt*(r.x-h.camera)*8;
    h.roll+=dt*(clamp(bend*.068+h.travel*.15,-.095,.095)-h.roll)*6;
    const roadAim=angleDiff(position(r.track,r.d+23).angle,position(r.track,r.d).angle);
    h.chase+=dt*(clamp(.21*roadAim+.12*h.travel,-.23,.23)-h.chase)*7.4;
    const stretch=clamp((v-34)/44,0,1)*.55+(r.boost>0?.45:0);
    h.zoom+=dt*(stretch-h.zoom)*6;
    h.kick=Math.max(0,h.kick-dt*2.6);
    h.drop+=dt*(-h.squash*348-h.drop*19);
    h.squash+=dt*h.drop;
  }

  function advanceRoad(r,dt,oldD) {
    const h=r.pilot;
    // On a circular arc, the radius of the driven line is R minus its
    // offset towards the inside. A diagonal wastes forward speed.
    const curvature=angleDiff(position(r.track,oldD+3).angle,position(r.track,oldD-3).angle)/6;
    const factor=clamp(1-curvature*r.x,.865,1.16);
    const u=Math.min(.72,abs(r.vx)/Math.max(7,abs(r.v)));
    const forward=r.v*Math.sqrt(1-u*u)/factor;
    r.d=Math.max((r.lap-1)*r.track.length,h.topD-14,r.d+forward*dt);
    h.topD=Math.max(h.topD,r.d);
    h.landing=Math.max(0,h.landing-dt);
    if(h.airborne && r.elapsed-h.takeoff>=h.airtime) {
      h.airborne=false;
      h.landing=.68;
      h.drop=7.7;
      audio.effect('land');
      h.gate=0;
      audio.effect('blue');
    }
    if (r.track===skyBay) {
      // Index by the whole race. Reversing through a gate cannot pay twice.
      const step=h.nextWave%3;
      const line=floor(h.nextWave/3)*r.track.length+450+27*step;
      if(oldD<line && r.d>=line) {
        if(!step)h.waves=0;
        h.nextWave++;
        if(abs(r.x-3.49)<1.66) {
          h.waves++;
          h.waveAt=r.elapsed;
          r.energy=Math.min(100,r.energy+6);
          if(h.waves===3) {
            h.kick=1;
            h.runs++;
            h.nitro=Math.min(2.6,h.nitro+1.58);
            r.v=Math.min(1.55*r.car.top,r.v+10);
            audio.effect('boost');
            racingMoment(r,'wave');
          } else audio.effect('fish',h.waves);
        }
      }
    }
    if (h.gate && oldD<h.gate && r.d>=h.gate) {
      if (h.airborne && abs(r.x)<2.18) {
        h.rings++;
        h.ringAt=r.elapsed;
        h.kick=1;
        r.energy=Math.min(100,r.energy+25);
        r.turbo=Math.max(r.turbo,1.32);
        audio.effect('gold');
        racingMoment(r,'happy');
      }
      h.gate=0;
    }
    if(h.pulse && r.elapsed>h.windowEnd) { h.pulse=0; h.second=false; }
    if(h.buffer>0) {
      h.buffer=Math.max(0,h.buffer-dt);
      roadJet(r,true);
    }
  }

  function runRoad(r,dt,bend,dir,brake) {
    const h=r.pilot,car=r.car;
    const rough=abs(r.x)>ROUGH;
    const following=r.v>16&&!r.boost&&!rough&&r.rivals.some(ai=>{
      const d=ai.d-r.d;
      return !ai.finished && d>3 && d<16 && abs(ai.x-r.x)<1.65;
    });
    r.draft=approach(r.draft,following?1:0,dt*3);
    r.energy=Math.min(100,r.energy+dt*(r.boost?0:.62+10*r.draft));
    h.nitro=Math.max(0,h.nitro-dt);
    h.penalty=Math.max(0,h.penalty-dt);
    r.turbo=Math.max(0,r.turbo-dt);
    r.mini=Math.max(0,r.mini-dt);
    r.bump=Math.max(0,r.bump-dt);
    if (h.penalty>0) return;
    const grade=(terrain(r.track,r.d+2)-terrain(r.track,r.d-2))*.25;
    if(r.v>2&&!h.airborne) r.v-=dt*grade*16;
    const ratio=Math.min(1.6,abs(r.v)/45);
    const corner=abs(bend)*ratio;
    const throttle=prefs.auto||inputs.gas;
    const limit=h.nitro>0?(r.mini>0?1.62:1.5):r.turbo>0?1.4:r.mini>0?r.miniTop:1;
    const target=car.top*(rough ? .56:limit)-grade*11;
    h.braking=brake && r.v<=.05 ? h.braking+dt:0;
    if(brake) r.v=approach(r.v,h.braking>.36 && r.d>0?-7:0,dt*36);
    else if(throttle||r.boost) {
      r.v=approach(r.v,target,dt*(r.v>target?(rough?31:14):r.boost?31:car.accel));
    } else r.v=approach(r.v,0,dt*8);
    steerRoad(r,dt,bend,dir,brake);
    if(r.v>0&&!h.airborne&&!rough) {
      const slideDrag=h.side ? (h.side*bend>.12?4.4:17) : 0;
      const scrub=(abs(h.travel)*23+slideDrag+corner*(h.side?1.4:5.8))*ratio;
      r.v=Math.max(0,r.v-dt*scrub);
    }
  }

  function drive(r, dt) {
    const car = r.car;
    const oldD = r.d, oldX = r.x;
    const lastRank = r.rank, lastFish = r.fish;
    const bend = position(r.track, r.d).bend;
    const rough = abs(r.x) > ROUGH;
    const brake = !r.items && inputs.brake;
    const dir = Number(inputs.right) - Number(inputs.left);
    if (r.pilot) {
      runRoad(r,dt,bend,dir,brake);
      r.elapsed+=dt;
      advanceRoad(r,dt,oldD);
    } else {
      driftStep(r,dt,bend,dir,rough);
      const turbo = r.boost > 0;
      const boostSpeed=r.turbo>0 ? sprintTop : car.top*r.miniTop;
      r.elapsed+=dt;
      r.turbo=Math.max(0,r.turbo-dt);
      r.mini=Math.max(0,r.mini-dt);
      r.bump=Math.max(0,r.bump-dt);
      r.contact=Math.max(0,r.contact-dt);
      const target=turbo?boostSpeed:car.top;
      r.v=approach(r.v,target,dt*(r.v>target?13:turbo?29:car.accel));
      steerLane(r,dt,oldX,bend);
      r.d+=r.v*dt;
    }
    if (r.rivals.length) driveRivals(r, dt);
    if (oldD<r.total/2 && r.d>=r.total/2) r.midRank=r.rank;
    if (r.items) {
      stepItems(r,dt,oldD);
      if (lastRank>r.rank && r.elapsed>3) emote(r,'pass',tr('借过一下！','Coming through!'),null,-1,.68);
    }

    for (const item of r.track.items) {
      const d = item.d + (r.lap - 1) * r.track.length;
      if (r.collected.has(item) || d <= oldD || d > r.d || abs(r.x - item.x) > (item.pad ? 2.03 : r.magnet ? 12 : r.items ? 2.1 : 1.55)) continue;
      r.collected.add(item);
      if (item.pad) {
        r.turbo = Math.max(r.turbo, 1.16);
        r.v = Math.min(r.items?sprintTop:r.car.top*1.62, r.v+9);
        if (r.pilot && item.ramp && r.v>=17) {
          const h=r.pilot;
          h.airborne=true; h.takeoff=r.elapsed; h.airUsed=false;
          h.airtime=r.track===skyBay?.86:.66;
          h.gate=r.track===skyBay?d+23:0;
          h.kick=.9;
          clearSlide(r,true);
          headline(r,'腾空 · 按 W','Air · Tap W',.58);
        } else announce(tr('加速带！', 'Turbo strip!'), .72);
        audio.effect('boost');
      } else {
        r.fish++;
        if (r.magnet) {
          r.pulls++;
          r.turbo=Math.max(r.turbo,.85);
          r.v=Math.min(r.v+6,sprintTop);
        }
        r.energy=Math.min(100,r.energy+(r.items?(r.carId===1?13:10):(r.carId===1?6:4)));
        audio.effect('fish', r.fish);
      }
    }

    moveDriver(r, dt, lastRank, lastFish);

    // Interpolate crossings within the step, including the final ghost point.
    const crossing = d => (r.elapsed - dt + dt * (d - oldD) / (r.d - oldD)) * 1000;
    if (r.items && !r.grand) {
      // Compare equal distances without keeping a path or the previous race.
      const marker = r.total * (r.checkpoints.length + 1) / 4;
      if (r.d >= marker && r.d > oldD) r.checkpoints.push(round(crossing(marker)));
    }
    if (prefs.trial) {
      const sampleD = r.samples.length * 6;
      if (sampleD <= r.d && sampleD <= r.total) {
        const x = lerp(oldX, r.x, (sampleD - oldD) / (r.d - oldD));
        r.samples.push([round(crossing(sampleD)), round(x * 100)]);
      }
    }
    if (r.d >= r.lap * r.track.length) {
      const finishMs = crossing(r.lap * r.track.length);
      const ms = round(finishMs);
      r.lapTimes.push(ms - r.lapTimes.reduce((a, b) => a + b, 0));
      if (r.lap === laps()) {
        const tailSeconds=(r.d-r.total)/(r.d-oldD)*dt;
        r.done = true;
        r.d = r.total;
        r.elapsed = ms / 1000;
        r.rank = 1 + r.rivals.filter(ai => ai.finishMs < (r.items ? finishMs : ms)).length;
        if (r.items) {
          // Rank by the interpolated crossing. Only finished karts have a time.
          const previous = r.rivals.filter(a=>a.finishMs<finishMs).sort((a,b)=>b.finishMs-a.finishMs)[0];
          if (previous) {
            r.margin={role:previous.role,seconds:(finishMs-previous.finishMs)/1000};
          } else {
            const distance = ai=>Math.max(0,r.total-ai.d+ai.v*tailSeconds);
            const next=r.rivals.slice().sort((a,b)=>distance(a)-distance(b))[0];
            r.margin={role:next.role,metres:distance(next)};
          }
        }
        return;
      }
      r.lap++;
      r.collected.clear();
      announce(tr('第 ' + r.lap + ' 圈', 'Lap ' + r.lap) + '  ·  ' + shortTime(r.lapTimes.at(-1)), 2);
      audio.effect('lap');
    }
  }

  // Race artwork. Bake repeatable scenery into local transparent canvases.
  const opponentCars = cars.concat([
    { paint: ['#fff185','#ffb51e','#ed680e','#a23d23'], trim: '#fff8de', number: '12' },
    { paint: ['#ffc1dc','#ff6aa8','#cf3571','#801950'], trim: '#fff2c2', number: '56' },
    { paint: ['#81e1ff','#2597ff','#1051ab','#1b3270'], trim: '#caffff', number: '31' }
  ]);
  const props = new Map();
  let panorama;
  let roadView;

  function bitmap(w, h, draw) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.lineJoin = c.lineCap = 'round';
    draw(c, w, h);
    return canvas;
  }

  function backOfHead(c, coat, car, flex) {
    const { sides, fur, tabby, accent, phones, hat } = coat;
    // Front-left maps to rear-right. Only the outer silhouette and broad
    // markings are knowable. No facial pixels are projected onto the back.
    if (!hat) {
      for (const sign of [-1, 1]) {
        const ear = sides[sign < 0 ? 1 : 0];
        at(c, sign * ear.x, -29, 1, () => {
          c.scale(sign, 1);
          const h = ear.height, radius = ear.roundness;
          const p = new Path2D();
          p.moveTo(-38, -7);
          p.quadraticCurveTo(-radius, -h, 8, -h);
          p.quadraticCurveTo(28, -h, 26, 21);
          p.lineTo(-38, 12);
          p.closePath();
          paint(c, p, ear.ear, ink, 5);
          c.clip(p);
          oval(c, 18, -h + 1, 24, 12, '#ffffff29');
          shape(c, 'M5 10Q21-2 18-25L31 17Z', '#111c4038');
        }, flex + sign * .046);
      }
    }
    const head = 'M-82-26Q-77-59-25-59Q19-64 55-52Q84-46 88-6Q104 57 37 63Q-40 72-74 46Q-99 29-82-26Z';
    shape(c, head, fur, ink, 5);
    c.save();
    c.clip(pathCache.get(head));
    for (const sign of [-1, 1]) {
      const ear = sides[sign < 0 ? 1 : 0];
      c.save();
      c.scale(sign, 1);
      if (ear.marked) {
        shape(c, 'M24-69Q8-32 36-7T87 12L98-65Z', ear.patch);
      }
      if (tabby) {
        shape(c, 'M5-66Q7-29 16-24L29-63ZM55-70Q37-41 40-26L76-53ZM96 1L57 18L94 14ZM94 23L61 32L83 35Z', '#81391885');
      }
      c.restore();
    }
    shape(c, head, grad(c, -61, 66, '#ffffff38', '#ffffff00', '#10193608', '#10193866'));
    shape(c, 'M-45-49Q-19-58 6-54Q-30-49-45-43Z', '#ffffff4d');
    c.restore();
    // A paw clasp in the pet's colours, above the kart's own number plate.
    shape(c, 'M-89-17Q-2 2 88-16L90 7Q0 26-92 8Z', '#263655', ink, 4);
    shape(c, 'M-88-12Q0 7 88-11L89-4Q0 16-89-5Z', car.paint[1]);
    box(c, -22, -13, 44, 34, 10, accent, ink, 4);
    paw(c, 0, 5, .94, ink);
    if (hat) {
      shape(c, 'M-78-41Q-18-131 33-89L83-62Q26-76 59-36Z', '#ed3b4b', ink, 4);
      shape(c, 'M-87-50Q-20-72 74-50L80-26Q-5-44-83-25Z', '#fff9ec', ink, 4);
      oval(c, 81, -57, 16, 16, white, ink, 4);
    }
    if (phones) {
      shape(c, 'M-89-7C-100-108 97-108 91-6', null, ink, 16);
      shape(c, 'M-89-7C-100-108 97-108 91-6', null, '#6e84a4', 6);
      for (const sign of [-1, 1]) {
        box(c, sign * 88 - 15, -27, 30, 55, 13, '#344363', ink, 4);
        line(c, accent, 5, sign * 94, -12, sign * 94, 12);
      }
    }
  }

  function rearDriver(c, car, catId, driver, pose) {
    const { lean = 0, body = 0, lift = 0, ear = 0, flutter = 0, tilt = 0 } = pose;
    const ours=driver!==undefined;
    const mint=ours && (tour.wear&1);
    // Seat surround, suit and shoulder belts in front of the rear wheels.
    shape(c, 'M-91-78L-73-128Q-72-141-54-141H54Q72-141 73-128L91-78Z', '#34486a', ink, 5);
    at(c, body * 8, -106, 1, () => {
      shape(c, 'M-65 17Q-76-41 0-41Q76-41 65 17Z', car.paint[2], ink, 4);
      for (const sign of [-1, 1]) {
        line(c, car.trim, 9, 49 * sign, -22, 32 * sign, 11);
      }
    }, body * .06);
    at(c, lean * 13, -163 + lift, .83, () => {
      if (driver) backOfHead(c, driver.coat, car, ear);
      else catHead(c, catId === petSlot ? 1 : catId, false, true);
      // The edge of the goggles and the near cheek come into view.
      if(pose.profile)at(c,0,0,1,()=>{
        const t=abs(pose.profile);
        c.scale(Math.sign(pose.profile),1);
        c.globalAlpha*=t;
        oval(c,72,25,18+8*t,12,'#fff1cd',ink,3);
        oval(c,89,18,6,4,'#f39694',ink,3);
        oval(c,75-9*t,-4,9+15*t,26,car.trim,ink,4);
        oval(c,77-9*t,-4,7+12*t,22,'#183052');
        oval(c,78-9*t,-12,4+4*t,9,'#abf4ff',null,1,.56);
        line(c,ink,3,71,31,43,37);
      });
      if (ours && (tour.wear&4)) raceHelmet(c,true);
    }, -tilt);
    at(c, body * 9, -113 + lift * .26, 1, () => {
      // The cloth trails outside a left turn. Pass behind the neck
      // while swapping sides so its tip never sweeps across the face.
      const turn=pose.profile||0;
      const scale=1-2*clamp(-turn*1.52,0,1);
      c.save();
      shape(c, 'M-56-15Q0 4 56-15L54 3Q0 18-55 3Z', mint ? '#22c6b2' : '#ed3042', ink, 4);
      shape(c, 'M-45-9Q-5 1 38-6Q-4 5-45-5Z', mint ? '#a1ffec' : '#ff9d4b');
      c.scale(scale,1);
      at(c, -46, 0, 1, () => {
        shape(c, 'M10 6Q-16 17-38 6T-100 3L-81-10L-99-19Q-66-29-34-11Q-14-2 7-9Z', mint ? '#27cfb1' : '#ff4941', ink, 4);
        shape(c, 'M-90-17Q-60-23-30-6Q-62-15-90-17Z', mint ? '#a2ffdc' : '#ffb048');
      }, flutter);
      oval(c, -48, -2, 10, 9, '#ff663e', ink, 3);
      c.restore();
    }, body * .06);
    if (pose.glove) {
      const {id,up,side}=pose.glove;
      const x=side*(76+28*up), y=-102-64*up;
      line(c,ink,29,side*66,-99,x,y);
      line(c,car.paint[1],20,side*66,-99,x,y);
      if (id>=0) at(c,x,y-44,1.15,()=>drawLoot(c,id),-side*.24);
      at(c,x,y,1.29,()=>racingGlove(c,car),side*.4);
    }
  }

  function rearKart(c, carId, catId, brake, driver, pose = {}) {
    const car = driver === undefined ? opponentCars[carId] : tuned(opponentCars[carId]);
    const [shine, main, mid, dark] = car.paint;
    oval(c,0,-7,139,16,'#0c12396e');
    box(c, -95, -44, 190, 34, 10, '#131b33');
    for (const side of [-1, 1]) {
      at(c, side * 102, -38, 1, () => {
        box(c, -30, -46, 60, 83, 13, grad(c, -46, 38, '#394965', '#13223e', '#0b162e'), '#0a162c', 4);
        for (let k = 0; k < 4; k++) shapeTread(k);
        function shapeTread(k) {
          line(c, '#48526a', 3, -25, -31 + k * 16, -11, -24 + k * 16);
          line(c, '#48526a', 3, 25, -31 + k * 16, 11, -24 + k * 16);
        }
        line(c,'#090f27',4,0,-43,0,29);
      });
    }
    shape(c, 'M-109-70L-76-115Q0-146 76-115L109-70Z', mid, ink, 5);
    rearDriver(c,car,catId,driver,pose);

    const shell = 'M-110-66Q-91-95-48-99H48Q91-95 110-66L95-20Q0-4-95-20Z';
    shape(c, shell, grad(c, -94, -19, shine, main, mid, dark), ink, 5);
    shape(c, 'M-25-98H-6V-20H-32ZM25-98H6V-20H32Z', car.trim);
    for (const side of [-1, 1]) {
      c.save();
      c.scale(side, 1);
      shape(c, 'M80-63Q93-111 135-81L135-64Q116-80 80-63Z', main, ink, 4);
      shape(c, 'M88-69Q106-93 132-76Q113-88 88-69Z', shine);
      line(c, ink, 10, 66, -87, 60, -66);
      if (brake) oval(c, 68, -55, 39, 20, '#ff610a9c');
      box(c, 34, -66, 61, 21, 9, '#681738', ink, 4);
      box(c, 39, -63, 51, 13, 6, brake ? '#fffab1' : '#ff493d');
      line(c, brake ? white : '#ffac69', 4, 43, -59, 86, -59);
      oval(c, 62, -24, 19, 12, '#647394', ink, 4);
      oval(c, 62, -23, 13, 8, '#101b33');
      c.restore();
    }
    box(c, -29, -57, 58, 36, 7, '#fff4dd', ink, 4);
    badge(c, car.number, 0, -36, 26, ink);
    if (carId === 1) {
      shape(c, 'M-103-92Q0-111 103-92L98-77Q0-88-98-77Z', main, ink, 5);
    } else {
      box(c, -109, -98, 218, 21, 5, main, ink, 5);
      line(c, shine, 3, -103, -94, 103, -94);
      for (const side of [-1, 1]) {
        box(c, side * 104 - 7, -105, 14, 35, 5, mid, ink, 4);
      }
    }

    paw(c, 0, -86, .66, car.trim);
  }

  function exhaust(c, t, scale) {
    for (const side of [-1, 1]) {
      at(c, 62 * side, -23, scale, () => {
        polygon(c, '#1ed2ffad', -17, 0, 16, 0, 23, 34, 11, 28, 0, 58 + sin(t * 30) * 14, -18, 22);
        polygon(c, '#ecffff', -9, -2, 10, -2, 10, 18, 0, 34 + cos(t * 36) * 7, -11, 12);
      }, -side * .19);
    }
  }

  function fishToken(c) {
    oval(c, 0, 0, 44, 44, '#ffa925', '#753e29', 5);
    oval(c, 0, -2, 40, 39, grad(c, -37, 36, '#fff694', '#ffce2a', '#ff9813'), '#fff9be', 4);
    shape(c, 'M-14 0Q4-24 27 0Q4 24-14 0L-27 12V-13Z', '#fffbc9', '#984b17', 3.6);
    oval(c, 13, -2, 3, 3, '#743c27');
    star(c, -20, -27, 10);
  }

  function arch(c, id) {
    const accent = id === 2 ? '#66eeff' : yellow;
    for (const x of [-360, 360]) {
      box(c, x - 18, -324, 36, 330, 6, white, ink, 8);
      box(c, x - 31, -60, 62, 68, 6, '#f04c44', ink, 7);
      checks(c, x - 17, -255, 2, 8, 17, ink, white);
    }
    box(c, -406, -379, 812, 118, 15, ink, '#0a1c3d', 6);
    checks(c, -385, -356, 6, 4, 18, '#1a3453', white);
    checks(c, 277, -356, 6, 4, 18, '#1a3453', white);
    box(c, -250, -367, 500, 91, 14, accent, ink, 5);
    badge(c, 'MEOW RACERS', 0, -316, 52, ink, ink, 1.5);
    for (let i = -2; i <= 2; i++) oval(c, i * 42, -260, 14, 14, '#58efac', ink, 6);
  }

  function prepareArtwork(id) {
    props.clear();
    panorama = bitmap(2000, 700, c => {
      c.scale(2, 2);
      landscape(c, id);
    });
    function prop(key, w, h, draw) {
      props.set(key, bitmap(w * 2, h * 2, c => {
        c.scale(2, 2);
        c.translate(w / 2, h - 3);
        draw(c);
      }));
    }
    if(id===0&&race?.pilot)portArt(prop);
    if (race?.items) for (let i=0;i<5;i++) prop('loot'+i,86,86,c=>at(c,0,-42,1,()=>doorPrize(c,i)));
    prop('tree', 300, 282, c => {
      if (id === 3) deskMug(c, 0, 0, 1);
      if (id === 0) palm(c, -30, 0, 1.01);
      if (id === 1) sakura(c, 0, 0, 1.24);
      if (id === 2) {
        line(c, '#23204c', 13, 0, 0, 0, -235, -75, -270);
        line(c, '#79f9ff', 6, 0, 0, 0, -235, -75, -270);
        box(c, -47, -206, 94, 92, 18, '#372470', '#ff599f', 6);
        paw(c, 0, -155, 2.2, '#ffffa0');
      }
    });
    if (id === 3) prop('books', 300, 282, c => {
      for (let i = 0; i < 3; i++) {
        const x = -106 + 14 * sin(3*i+1), y = -48*(i+1);
        box(c,x,y,220,46,10,['#e46468','#62bdb6','#9884ec'][i],'#4f355c',5);
        box(c,x+22,y+8,190,30,5,'#fff1c8');
        line(c,'#ca906c',2,x+28,y+22,x+198,y+22);
      }
      box(c,-48,-223,93,76,15,'#463b65','#3b3253',5);
      box(c,-47,-235,91,68,17,'#ffca71','#3b3253',5);
      paw(c,0,-199,1.8,'#62395a');
    });
    prop('landmark', 332, 393, c => {
      if (id === 3) stationery(c, 0, 0, 1.12);
      if (id === 1) pagoda(c, 0, 0, 1.72);
      if (id === 2) {
        building(c, -105, 0, 210, 345, 7, false);
        box(c, -74, -279, 148, 96, 18, '#681d91', '#56ffff', 6);
        badge(c, 'GO!', 0, -223, 55, '#ffdc4e');
      }
    });
    prop('flag', 142, 252, c => {
      line(c, ink, 8, -31, 0, -31, -245);
      shape(c, 'M-28-238H59L40-82H-28Z', id === 2 ? '#cc46e8' : '#fc5040', ink, 4);
      paw(c, 6, -185, 1.85, white);
      checks(c, -28, -137, 5, 3, 14, ink, white);
    });
    prop('turn', 160, 141, c => {
      line(c, ink, 11, 0, 0, 0, -62);
      box(c, -73, -131, 146, 88, 8, id === 2 ? '#81f2ff' : yellow, ink, 6);
      for (let i = -1; i <= 1; i++) line(c, ink, 13, 37 * i - 10, -111, 37 * i + 11, -87, 37 * i - 10, -63);
    });
    prop('arch', 830, 402, c => arch(c, id));
    prop('coin', 106, 108, c => at(c, 0, -50, 1, () => fishToken(c)));
    const drivers = race ? [...race.rivals, race.ghost].filter(Boolean) : [];
    for (const ai of drivers) {
      prop('kart' + ai.car + ai.cat, 302, 257, c => {
        at(c, 0, -12, 1, () => rearKart(c, ai.car, ai.cat, false));
      });
    }
  }

  function makeProjection(r, w, h) {
    const origin = position(r.track, r.d);
    const rightX = -sin(origin.angle);
    const rightY = cos(origin.angle);
    const horizon=h*.354;
    const focal=Math.min(Math.max(w*.72,Math.min(w*.91,h*.98)),h*1.12);
    const depth=r.items?15:10;
    const eye=(.784*h-horizon)*depth;
    const cameraX=r.x*(r.items?.2:.85);
    // Longitudinal distance is the depth axis. This keeps the downhill
    // sightline continuous even around tight hairpins on the city course.
    function project(delta) {
      const p = position(r.track, r.d + delta);
      const side = (p.x - origin.x) * rightX + (p.y - origin.y) * rightY;
      const zoom = focal / (depth + delta);
      return {
        x:w/2+(side*(r.items ? .55:.94)-cameraX)*zoom,
        y: horizon + eye / (depth + delta),
        z: zoom
      };
    }
    return {project,horizon,heading:origin.angle};
  }

  function strip(c, near, far, left, right, color) {
    polygon(c, color,
      near.x + near.z * left, near.y + .6,
      near.x + near.z * right, near.y + .6,
      far.x + far.z * right, far.y - .35,
      far.x + far.z * left, far.y - .35);
  }

  // A small second camera looks down the same spline in reverse. Use the
  // live kart coordinates, including lane changes, shields and yarn hits.
  const mirrorRoom=matchMedia('(min-width:520px) and (min-height:370px)');
  function chaseKart(role) {
    const key='front'+role;
    if (!props.has(key)) {
      const car=opponentCars[role+3];
      const [shine,main,mid]=car.paint;
      props.set(key,bitmap(296,228,c=>{
        c.translate(148,99);
        oval(c,0,107,138,17,'#11193180');
        box(c,-125,20,250,35,10,main,ink,6);
        for (const side of [-1,1]) {
          box(c,side*103-28,52,56,65,14,'#34405c',ink,7);
          line(c,'#71829d',6,side*118,65,side*118,98);
        }
        catHead(c,rivalSlot(role));
        box(c,-96,45,192,61,26,mid,ink,6);
        for(const side of [-1,1]) at(c,side*60,48,1,()=>racingGlove(c,car));
        box(c,-103,72,206,36,13,main,ink,5);
        box(c,-35,70,70,43,8,'#fff6d9',ink,5);
        badge(c,car.number,0,92,31,ink);
        for (const side of [-1,1]) oval(c,side*74,87,20,10,white,shine,4);
      }));
    }
    return props.get(key);
  }

  function rearView(r) {
    const mirror=$('mirror'), tail=$('pursuer');
    const on=prefs.mirror && !r.countdown;
    const show=on && mirrorRoom.matches && !reduced.matches;
    if (mirror.hidden===show) mirror.hidden=!show;
    if (!on) {
      if (!tail.hidden) tail.hidden=true;
      r.rearTick=-1;
      return;
    }
    const behind=r.rivals.filter(o=>!o.finished && o.d<=r.d).sort((a,b)=>a.d-b.d);
    const nearest=behind.at(-1);
    // Refresh instantly at a pass even when it falls between camera frames.
    const tick=floor(r.elapsed*24);
    if (r.rearTick===tick && r.rearWide===show && r.rearRole===nearest?.role) return;
    r.rearTick=tick;
    r.rearWide=show;
    r.rearRole=nearest?.role;
    if (tail.hidden===Boolean(nearest)) tail.hidden=!nearest;
    if (nearest) {
      const gap=r.d-nearest.d<1 ? '<1' : round(r.d-nearest.d);
      const name=nameOf(team[nearest.role]);
      if (tail.dataset.role!==String(nearest.role)) tail.dataset.role=nearest.role;
      setText('pursuer',tr('后方 '+name+' · '+gap+' m',name+' · '+gap+' m back'));
    }
    if (!show) return;
    const c=mirror.getContext('2d'), track=r.track;
    const origin=position(track,r.d);
    const rightX=-sin(origin.angle), rightY=cos(origin.angle);
    function project(gap) {
      const p=position(track,r.d-gap);
      const side=(p.x-origin.x)*rightX+(p.y-origin.y)*rightY;
      const zoom=24/(24+gap);
      return {x:192+(side*.32-r.x*.35)*26*zoom,y:29+83*zoom,z:26*zoom};
    }
    c.drawImage(panorama,0,-62,384,112);
    c.fillStyle=track.grass[0];
    c.fillRect(0,41,384,79);
    let far=project(125);
    for(let i=24;i>=-1;i--) {
      const near=project(i*5);
      const alt=floor((r.d-i*5)/6)&1;
      strip(c,near,far,-6.2,6.2,track.road[alt]);
      for (const side of [-1,1]) {
        strip(c,near,far,side*6.2,side*7,alt ? track.kerb : white);
        if(alt) strip(c,near,far,side*1.9,side*2.04,'#ffffffaa');
      }
      far=near;
    }
    for(const ai of behind) {
      const gap=r.d-ai.d;
      if (gap>120) continue;
      const p=project(gap), x=p.x+p.z*ai.x;
      const w=4.55*p.z, h=w*228/296;
      c.drawImage(chaseKart(ai.role),x-w*.5,p.y-h,w,h);
      if (ai.guard) oval(c,x,p.y-h*.5,w*.55,h*.57,'#ffaf180f','#ffe779',3);
      if (ai.stuck) for (const s of [-1,1]) oval(c,x,p.y-h*.43,w*.43,h*.16,null,'#ff93c2',3,s*.35);
      for(const toss of r.tosses) {
        if (toss.target!==ai) continue;
        const u=clamp((r.elapsed-toss.start)/flight,0,1);
        at(c,lerp(192,x,u),lerp(120,p.y-h*.4,u)-sin(u*Math.PI)*80,1-.6*u,()=>drawLoot(c,1),u*10);
      }
    }
    line(c,'#ffffff6b',4,12,4,372,4);
  }

  function rail(c, a, b, side, id, n) {
    const x = a.x + a.z * 8.4 * side;
    const x2 = b.x + b.z * 8.4 * side;
    if (id === 3) {
      polygon(c,'#ffcd62',x,a.y,x2,b.y,x2,b.y-b.z,x,a.y-a.z);
      line(c,'#714536',Math.max(1,.064*a.z),x,a.y-a.z,x2,b.y-b.z);
      line(c,'#814d45',Math.max(1,.05*a.z),x,a.y-a.z,x,a.y-a.z*(n%4 ? .67 : .24));
      return;
    }
    const color = id === 2 ? '#44327b' : '#5a6e91';
    line(c, color, Math.max(1, .12 * a.z), x, a.y, x, a.y - .82 * a.z);
    polygon(c, color, x, a.y - .26 * a.z, x2, b.y - .26 * b.z,
      x2, b.y - .78 * b.z, x, a.y - .78 * a.z);
    const stripe = id === 2 ? (n % 4 ? '#74ebff' : '#ff5eb7') : (n % 5 ? '#faf7ed' : '#ff604d');
    polygon(c, stripe, x, a.y - .54 * a.z, x2, b.y - .54 * b.z,
      x2, b.y - .8 * b.z, x, a.y - .8 * a.z);
  }

  function roadSurface(c, r, project, w, h, horizon, objects) {
    const t = r.track;
    const id = tracks.indexOf(t);
    c.fillStyle = t.grass[1];
    c.fillRect(0, horizon, w, h - horizon);
    const from = floor(r.d / 3);
    const bands = [];
    let far = project((from + 62) * 3 - r.d);
    for (let i = 61; i >= -2; i--) {
      const d = (from + i) * 3;
      const delta = d - r.d;
      const p = project(delta);
      const n = wrap(from + i, t.length / 3);
      const phase = floor(n / 2) % 2;
      if (far.y > h + 2) break;
      c.fillStyle = t.grass[phase];
      c.fillRect(0, far.y - .5, w, p.y - far.y + 1.1);
      bands.push({ p, far, phase, n, d, delta });
      far = p;
    }
    for (const { p, far, phase, n, d, delta } of bands) {
      strip(c, p, far, -7.46, 7.46, id === 2 ? '#6e5da3' : '#d5b58e');
      strip(c,p,far,-ROAD_HALF,ROAD_HALF,t.road[phase]);
      if (id === 3 && n % 33 < 7) {
        // Cross a keyboard. The space bar in the middle runs over the boost pad.
        for (let j=-1; j<=1; j++) {
          const x = j * 4.15;
          strip(c,p,far,x-2.04,x+2.04,'#40314e');
          strip(c,p,far,x-1.98,x+1.98,n%2 ? '#bdafd0' : '#998eb4');
          strip(c,p,far,x-1.68,x-1.59,'#e5d7e8');
        }
      }
      for (const sign of [-1, 1]) {
        strip(c, p, far, 6.42 * sign, 7.19 * sign, n % 2 ? t.kerb : white);
        strip(c, p, far, 6.20 * sign, 6.42 * sign, t.edge);
        strip(c, p, far, 5.71 * sign, 6.13 * sign, '#18284928');
        if(r.items && n%4<2) strip(c,p,far,2.08*sign,2.22*sign,'#f7fbffcc');
        if (delta < 63) {
          strip(c, p, far, 3.33 * sign, 3.93 * sign, '#14214412');
          strip(c, p, far, .71 * sign, 1.24 * sign, '#1421440d');
        }
        rail(c, p, far, sign, id, n);
      }
      if (n%4===0 && delta> -3 && delta<146) {
        const turn = t.points[wrap(d + 9, t.length)].bend;
        const outside = -Math.sign(turn);
        for (const side of [-1, 1]) {
          const k = n / 4 + side;
          if (abs(turn) > .42 && side === outside) {
            objects.push({ delta, key: 'turn', x: side * 8.26, width: 3.06, flip: turn < 0 });
          } else if (k % 3 === 0) {
            objects.push({ delta, key: 'flag', x: side * 8.8, width: 2.8 });
          }
          if (k % 2 === 0 && (id !== 0 || k % 6 !== 0) || n === 4) {
            const key = id === 3 ? ['tree','landmark','books'][wrap(floor(k/2) + side,3)] : 'tree';
            objects.push({ delta, key, x: side * (11.9 + 2 * sin(n * side)), width: 10.5, flip: side > 0 });
          }
        }
      }
      if (id > 0 && n % 70 === 29) {
        objects.push({ delta, key: 'landmark', x: sin(n) < 0 ? 19 : -19, width: 18 });
      }
    }
    const stripeD = relativeDistance(0, r.d, t.length);
    if (stripeD > -3 && stripeD < 130) {
      for (let row = 0; row < 3; row++) {
        const a = project(stripeD + row * .76);
        const b = project(stripeD + (row + 1) * .76);
        for (let col = 0; col < 16; col++) {
          strip(c, a, b, (col - 8) * .78, (col - 7) * .78, (row + col) % 2 ? ink : white);
        }
      }
    }
    if (r.d < 19 && !r.lesson && !prefs.trial) {
      for (const d of [0, 7, 14]) {
        if (d - r.d < -4) continue;
        for (const x of [-2.35, 2.35]) {
          const near = project(d - r.d + .3);
          const far = project(d - r.d + 2);
          strip(c, near, far, x - 1.63, x - 1.51, white);
          strip(c, near, far, x + 1.51, x + 1.63, white);
          strip(c, project(d - r.d + 1.7), far, x - 1.63, x + 1.63, white);
        }
      }
    }
    if (r.d < 27) objects.push({ delta: 21 - r.d, key: 'arch', x: 0, width: 17.2 });
    if (stripeD > -5 && stripeD < 138 && r.d > 140) {
      objects.push({ delta: stripeD, key: 'arch', x: 0, width: 17.2 });
    }
    if (r.lesson) return;
    if (r.items) for (const prize of r.rows) {
      const delta = prize.d - r.d;
      if (delta < 0 || delta > 100) continue;
      const wet = prize.id===4;
      objects.push({delta,key:'loot'+prize.id,x:prize.x,width:wet ? 4.3 : 3.77+Math.min(1.05,delta*.045),
        lift:wet ? -.96 : .39+(reduced.matches ? 0 : sin(r.elapsed*4)*.14)});
    }
    for (const item of t.items) {
      const delta = relativeDistance(item.d, r.d, t.length);
      if (delta > 124 || delta < -4 || delta + r.d > r.total) continue;
      if (item.pad) drawPad(c,project,item.x,delta);
      else if (delta > 0 || !r.collected.has(item)) {
        objects.push({ delta, key: 'coin', x: item.x, width: 1.22, lift: .69 + .13 * sin(r.elapsed * 5 + item.d) });
      }
    }
  }

  function drawPad(c,project,x,d) {
    const a=project(d-1.9), b=project(d+4.4);
    strip(c,a,b,x-1.9,x+1.9,'#0954cd');
    strip(c,a,b,x-1.68,x+1.68,'#15cafa');
    for (let i = 0; i < 3; i++) {
      const near = project(d - 1.66 + i * 1.93);
      const mid = project(d - .95 + i * 1.93);
      const tip = project(d + i * 1.93);
      const cut = project(d - .6 + i * 1.93);
      polygon(c, '#efffff', near.x + (x - 1.56) * near.z, near.y,
        mid.x + (x - 1.56) * mid.z, mid.y, tip.x + x * tip.z, tip.y,
        mid.x + (x + 1.56) * mid.z, mid.y, near.x + (x + 1.56) * near.z, near.y,
        cut.x + x * cut.z, cut.y);
    }
  }

  function flower(c) {
    for (let i=0;i<5;i++) at(c,0,0,1,()=>{
      shape(c,'M0 4Q-24-6-14-23Q-9-31 0-23Q9-31 14-23Q23-7 0 4Z','#ff9ccd','#8c305e',2.8);
      shape(c,'M0 0Q-16-12-8-20L0-16L8-20Q15-10 0 0Z','#ffe0ed');
    },i*TAU/5);
    oval(c,0,0,8,8,'#ffdc53','#a43766',2.8);
  }

  // All signs and scenery share these silhouettes with the field guide.
  function routeIcon(c,kind,t=0) {
    if (kind==='wave') {
      shape(c,'M-41 18Q-33-28-11-22Q10-37 29-15Q44-6 33 7Q22 17 16 1Q14-5 6 2Q5 19 39 17L40 23H-40Z',
        grad(c,-21,21,'#a1f8ff','#17c8ee','#1466da'),ink,3);
      shape(c,'M-37 6Q-27-25-10-22Q9-37 29-15Q40-11 35 2Q27-5 22 0Q18-16 4-14Q1-11-6-14Q-19-9-21-13Z',white);
      line(c,'#afffff',3,-25,13,-16,-2,-10,-5);
      for(let i=0;i<4;i++) oval(c,-29+i*16,16+3*sin(5*t+i),8,4,'#c6faff');
      oval(c,25,-24-3*sin(5*t),4,3,white);
      oval(c,-28,-25+3*cos(7*t),3,4,white);
    } else if (kind==='bloom') {
      flower(c);
    } else if (kind==='neon') {
      for (const side of [-1,1]) {
        const x=side*34;
        line(c,'#111333',12,x,29,x,-6,x*.57,-24);
        line(c,'#27f4ff',6,x,29,x,-6,x*.57,-24);
        line(c,white,2,x,22,x,-6,x*.57,-24);
      }
      const y=3*sin(t*6);
      for (const h of [-14,3]) {
        line(c,'#501757',13,-17,h+10+y,0,h+y,17,h+10+y);
        line(c,'#ff5adb',8,-17,h+10+y,0,h+y,17,h+10+y);
        line(c,'#fff5fb',3,-17,h+10+y,0,h+y,17,h+10+y);
      }
    } else if (kind==='pencil') {
      at(c,0,0,1,()=>{
        box(c,-41,-10,70,20,5,'#ffbd25',ink,3);
        box(c,-40,-9,16,18,4,'#fc6681',ink,2);
        box(c,-30,-10,9,20,2,'#9ec7e1',ink,2);
        line(c,'#ffed8c',4,-17,-3+3*sin(t*15),24,-3+3*sin(t*15));
        shape(c,'M25-10L30-10L42 0L30 10L25 10L29 0Z','#ffe1aa',ink,2);
        polygon(c,ink,36,-6,43,0,36,6);
      },-.13+.07*sin(t*7));
    } else {
      at(c,0,0,1,()=>{
        box(c,-33,-16,66,32,6,'#ff7799',ink,3);
        box(c,-19,-16,35,32,2,'#34bee3',ink,3);
        line(c,'#ffe6f0',3,-27,-10,-24,-10,0,-10,26,-10);
        paw(c,-1,2,.85,white);
      },-.18);
    }
  }

  function routeArt(c,r,project,objects) {
    const t=reduced.matches ? 0 : r.elapsed;
    for (const gate of r.gates) {
      const d=gate.d-r.d;
      if (d<0 || d>108) continue;
      const {kind,x}=gate;
      const bloom=kind==='bloom', neon=kind==='neon';
      const hue=neon ? '#63ffff' : bloom ? '#ffb9df' : '#ffb062';
      const length=bloom && gate.first ? 40 : 7;
      const a=project(d-2), b=project(d+length);
      strip(c,a,b,x-1.88,x+1.88,gate.hazard ? '#ec46335c' : neon ? '#40eaff60' : '#fd6aaa73');
      for(const s of [-1,1]) {
        strip(c,a,b,x+s*1.85,x+s*1.66,hue);
      }
      for (let i=0;i<(bloom && gate.first ? 9 : 3);i++) {
        const p=project(d-1+i*(bloom ? 4.6 : 2.42));
        if (gate.hazard) {
          for (let j=-1;j<=1;j++) {
            const v=p.x+(x+1.09*j)*p.z;
            line(c,'#ffda8a',Math.max(1,.1*p.z),v-.43*p.z,p.y,v+.15*p.z,p.y+.22*p.z);
          }
        } else if (bloom) {
          oval(c,p.x+(x+sin(i*5+t))*p.z,p.y,p.z*.28,p.z*.14,'#fff0fa',null,1,sin(i));
        } else {
          line(c,'#efffff',Math.max(1,.12*p.z),p.x+(x-1.28)*p.z,p.y,p.x+x*p.z,p.y-.37*p.z,p.x+(x+1.28)*p.z,p.y);
        }
      }
      const slide=clamp((d-31)/48,0,1);
      const start=gate.from>0 ? 7.2 : -7.2;
      const moving=(kind==='pencil'||kind==='eraser') && !reduced.matches;
      objects.push({route:gate,delta:d,x:moving ? lerp(x,start,slide*slide) : x});
    }
  }

  function routeObject(c,obj,p,r) {
    const {kind}=obj.route;
    const t=reduced.matches ? 0 : r.elapsed;
    const x=p.x+obj.x*p.z;
    const scale=p.z*(kind==='bloom' ? .046 : .05);
    const h=kind==='neon' ? 27 : kind==='wave' ? 16 : kind==='pencil' ? 10 : kind==='eraser' ? 16 : 33+3*sin(t*7);
    oval(c,x,p.y,1.69*p.z,.28*p.z,'#15183960');
    at(c,x,p.y-h*scale,scale,()=>{
      if(kind==='wave' && obj.x>0) c.scale(-1,1);
      routeIcon(c,kind,t);
      if(kind==='bloom') {
        star(c,28,5,6,white);
        star(c,-21,-21,5,white);
      }
    },kind==='bloom' ? .2*sin(t*4) : 0);
  }

  function drawObject(c, obj, project, w, h, race) {
    const p = project(obj.delta);
    if (obj.route) return routeObject(c,obj,p,race);
    const img = props.get(obj.key);
    const width = obj.width * p.z;
    const height = width * img.height / img.width;
    const x = p.x + obj.x * p.z;
    const y = p.y - (obj.lift || 0) * p.z;
    if (x < -width * .55 || x > w + width * .55 || y - height > h || width < 1) return;
    c.save();
    c.globalAlpha = (obj.ghost ? .4 : 1) * clamp((151 - obj.delta) / 60, 0, 1);
    if (obj.kart) c.globalAlpha *= clamp(1 + obj.delta / 1.5, 0, 1);
    c.translate(x, y);
    if (obj.flip) c.scale(-1, 1);
    if (obj.key === 'coin') {
      oval(c, 0, p.y - y, width * .41, width * .096, '#19265055');
      if (!reduced.matches) c.scale(.8 + .2 * sin(race.elapsed * 6 + obj.delta * .04), 1);
    }
    if (obj.slide && width>19 && !reduced.matches) {
      const u=1-obj.slide/.8;
      const swing=sin(Math.PI*u)*obj.lean;
      c.save();
      c.transform(1,0,-.15*swing,1,0,0);
      c.drawImage(img,-width/2,-height,width,height);
      c.restore();
      const color=u>.83 ? '#ffcf4f' : u>.45 ? '#74fcff' : '#f2faff96';
      for (const side of [-1,1]) {
        const tx=side*width*.29;
        const reach=width*(.16+.05*sin(race.elapsed*42+side));
        line(c,color,Math.max(1,width*.028),tx,0,tx-reach*swing,reach);
        if(u>.45) star(c,tx,1,width*.08,color);
      }
    } else c.drawImage(img, -width / 2, -height, width, height);
    if (obj.guard) {
      oval(c,0,-height*.46,width*.55,height*.59,'#ffce4518','#ffdd71',Math.max(1,width*.032));
    }
    if (obj.yarn && width>21) {
      at(c,width*.38,-height*.78,width/163,()=>drawLoot(c,1));
    }
    if (obj.role!=null && width>=33 && obj.delta>-1 && !obj.yarn) {
      const colors=['#ffd56e','#ff9cca','#80ddff'];
      at(c,0,-height-9,clamp(width/60,.77,1),()=>{
        box(c,-21,-9,42,17,7,colors[obj.role],ink,1.6);
        badge(c,nameOf(team[obj.role]),0,0,11,ink);
      });
    }
    if (obj.stuck) {
      for (let i=0;i<4;i++) oval(c,0,-height*(.29+.11*i),width*.56,height*.19,null,'#fc6da8',Math.max(2,width*.053),.3*i-.4);
    }
    if (obj.key === 'arch' && race.countdown > 0) {
      at(c, 0, -3 * width / 830, width / 830, () => {
        const lamp = race.launched ? '#62ffd3' : launchPhase(race)==='now' ? yellow : '#ff5048';
        for (let i = -2; i <= 2; i++) oval(c, i * 42, -260, 14, 14, lamp, ink, 6);
      });
    }
    if (obj.turbo) at(c, 0, -width * .05, width / 302, () => exhaust(c, race.elapsed, .9));
    c.restore();
  }

  function drawMap(r, ghost) {
    const c = $('map').getContext('2d');
    c.clearRect(0, 0, 360, 240);
    c.lineJoin = c.lineCap = 'round';
    // Only the pins move. Keep one vector outline for this race.
    if (!r.mapRoute) {
      r.mapRoute = new Path2D();
      for (let i = 0; i < r.track.length; i += 4) {
        const p = r.track.points[i];
        r.mapRoute.lineTo(p.mx, p.my);
      }
      r.mapRoute.closePath();
    }
    paint(c, r.mapRoute, '#11214242', '#0d1f48db', 23);
    paint(c, r.mapRoute, null, '#e6f2ff', 11);
    const start = r.track.points[0];
    checks(c, start.mx - 10, start.my - 14, 3, 4, 7, ink, white);
    function pin(d, radius, color) {
      const p = r.track.points[wrap(floor(d), r.track.length)];
      oval(c, p.mx, p.my, radius, radius, color, ink, 4);
    }
    for (const ai of r.rivals) {
      if (!ai.finished) pin(ai.d, 9, opponentCars[ai.car].paint[1]);
    }
    if (ghost) pin(ghost.d, 11, '#53f6ff');
    pin(r.d, 16, yellow);
    const p = r.track.points[wrap(floor(r.d), r.track.length)];
    at(c, p.mx, p.my, 1, () => polygon(c, ink, 11, 0, -7, -9, -4, 0, -7, 9), p.angle);
  }

  function speedLines(c, w, h, r) {
    for (let k = 0; k < 28; k++) {
      const angle = k * TAU / 28;
      const t = wrap(k * .423 + r.elapsed * 1.9, 1);
      const x = cos(angle) * w, y = sin(angle) * h;
      const start = .31 + t * .34;
      line(c, '#fff8bd70', 2 + t * 2, w / 2 + x * start, h * .44 + y * start,
        w / 2 + x * (start + .16), h * .44 + y * (start + .16));
    }
  }

  // A separate, switchable on-board shot keeps the actual pet's face visible.
  // It uses the two cached poses, never a stream of host captures.
  const cam = $('cam');
  const lens = new Path2D('M31 7H293Q322 7 316 36L298 137Q294 155 270 155H54Q30 155 26 137L8 36Q2 7 31 7Z');
  function paintCamera(r, pose) {
    const visible = prefs.camera && !r.done && !r.countdown && r.elapsed >= GO_TIME;
    if (cam.hidden === visible) cam.hidden = !visible;
    if (!visible) return;
    const c = cam.getContext('2d');
    const { lean = 0, lift = 0 } = pose;
    const m = r.motion, t = r.elapsed;
    const flash = r.bump > .45 ? '#ff7145' : r.boost > 0 ? '#42eaff' : r.car.paint[1];
    c.setTransform(2, 0, 0, 2, 0, 0);
    c.clearRect(0, 0, 324, 162);
    c.lineJoin = c.lineCap = 'round';
    c.save();
    c.clip(lens);
    c.fillStyle = grad(c, 0, 155, r.track.sky[0], r.track.sky[1], r.track.sky[2]);
    c.fillRect(0, 0, 324, 162);
    const speed = reduced.matches ? 0 : r.d;
    for (let i = 0; i < 9; i++) {
      const x = wrap(i * 53 - speed * 1.6, 394) - 32;
      const y = 47 + (i * 23) % 53;
      line(c, '#ffffff93', 4, x + 5, y, x + 34, y);
    }
    polygon(c, '#243855', 0, 101, 324, 101, 324, 160, 0, 160);
    for (const sign of [-1, 1]) {
      const x = 162 + 121 * sign;
      line(c, ink, 21, x + sign * 12, 0, x - sign * 28, 151);
      line(c, flash, 9, x + sign * 12, 0, x - sign * 28, 151);
    }
    // The cab camera faces the driver, so left/right motion reverses.
    at(c, 162, 13, .755, () => {
      c.translate(-250, 0);
      cockpit(c, r.car, r.catId, r.driver, { ...pose, lean: -lean, lift: lift * 1.7 });
    });
    if (r.boost > 0 && !reduced.matches) {
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 4; j++) {
          const x = sign * (82 + wrap(j * 31 + t * 123, 77));
          const y = 19 + j * 31;
          line(c, '#efffffaf', 3, 162 + x, y, 162 + x * 1.36, y * 1.24 - 17);
        }
      }
    }
    if (!reduced.matches) {
      const pop = (t - m.fishAt) / .64;
      if (pop < 1) {
        const k = Math.min(1, 2 * (1 - pop));
        at(c, 67, 122 - 61 * pop, .52 * k, () => fishToken(c));
        star(c, 42, 69, 12 * k);
      }
      if (pose.joy || t - m.bumpAt < .28) {
        star(c, 254, 55 + 6 * sin(t * 17), 19, yellow);
        star(c, 271, 24, 9);
      }
    }
    c.restore();
    paint(c, lens, null, ink, 12);
    paint(c, lens, null, white, 3);
    shape(c, 'M246 118H304L299 140Q294 159 273 159H228Z', yellow, ink, 5);
    badge(c, r.car.number, 268, 141, 32, ink);
  }

  // The grid and victory cameras look back along the straight. They share
  // the actual course artwork and kart geometry with the race and garage.
  function straight(c, w, h, track, movement, cruising = false) {
    const horizon = h * .43;
    const span = Math.max(w, h * 1.37);
    c.drawImage(panorama, (w - span) / 2, 0, span, horizon * 350 / 282);
    c.fillStyle = grad(c, horizon, h, ...track.road, '#293859');
    c.fillRect(0, horizon, w, h - horizon);
    for (const side of [-1, 1]) {
      c.save();
      c.translate(w / 2, horizon);
      c.scale(side, 1);
      const end = h - horizon;
      const shoulder = .12 * w;
      const edge = .94 * w;
      polygon(c, track.grass[0], shoulder, 0, w, 0, w, end, edge, end);
      polygon(c, white, shoulder - 3, 0, shoulder + 3, 0, edge, end, edge - .04 * w, end);
      for (let i = 0; i < 18; i++) {
        const start = wrap(i - movement, 18);
        const a = (start / 18) ** 2.5, b = ((start + 1.02) / 18) ** 2.5;
        const ax = lerp(shoulder, edge, a), bx = lerp(shoulder, edge, b);
        polygon(c, i % 2 ? white : track.kerb, ax, end * a, bx, end * b,
          bx + 3 + w * b * .094, end * b, ax + 3 + w * a * .094, end * a);
        if (i % 3 === 1) {
          polygon(c, '#ffffffb0', .54 * ax, end * a, .54 * bx, end * b,
            .54 * bx + 1 + 14 * b, end * b, .54 * ax + 1 + 14 * a, end * a);
        }
      }
      // Passing scenery recedes towards the vanishing point as the car rolls.
      for (let j = 0; j < 7; j++) {
        const tree = props.get(track === tracks[3] ? ['tree','landmark','books'][wrap(j+side,3)] : 'tree');
        const q = .08 + ((j + wrap(1 - movement * .12, 1)) / 7) ** 2;
        const height = q * h * .78;
        const width = height * tree.width / tree.height;
        c.drawImage(tree, w * (.145 + q * .54) - width / 2, .15 * h * q - height, width, height);
      }
      polygon(c, ink, .14 * w, -2, .58 * w, -h * .038, .58 * w, h * .124, .14 * w, 4);
      for (let i = 0; i < 12; i++) {
        const x = .14 * w + i * w * .035;
        polygon(c, i % 2 ? track.kerb : white, x, 1, x + .036 * w, 1, x + w * .036,
          (i + 1) * h * .008 + 2, x, i * h * .008 + 2);
      }
      c.restore();
    }
    if (cruising) return;
    const marker = h * (.75 - .3 * Math.min(1, movement / 8));
    const size = (marker - horizon) * .16;
    const depth = (marker - horizon) / (h - horizon);
    const spanAt = i => w * (.12 + .78 * depth * (1 + i * .16));
    const cols = Math.max(10, 2 * round(spanAt(0) / size));
    for (let row = 0; row < 2; row++) {
      const far = spanAt(row), near = spanAt(row + 1);
      const y = marker + size * row;
      for (let j = 0; j < cols; j++) {
        const a = 2 * j / cols - 1, b = a + 2 / cols;
        polygon(c, (j + row) % 2 ? '#172c49' : '#f0f7ff',
          w / 2 + a * far, y, w / 2 + b * far + .6, y,
          w / 2 + b * near + .6, y + size + .6, w / 2 + a * near, y + size + .6);
      }
    }
  }

  function confetti(c, w, h, t) {
    const colors = ['#ffda2e', '#ff5877', '#fffdfa', '#5ef9eb', '#ae77ff'];
    for (let i = 0; i < 78; i++) {
      const x = w * wrap(i * .618 + .06 * sin(t * 3 + i * 13), 1);
      const y = h * (-.46 + wrap(.387 * i, 1) + (.48 + .14 * sin(i)) * t);
      if (y > h || y < -12) continue;
      if (abs(x - w * .5) < w * .19 && y < h * .6) continue;
      const color = colors[i % colors.length];
      if (i % 6 === 1) star(c, x, y, 6 + 4 * sin(i + t * 7), color);
      else at(c, x, y, Math.min(w / 580, 1), () => {
        c.fillStyle = color;
        c.fillRect(-3, -6, 6, 13 * cos(i + t * 8));
      }, i + t * 3);
    }
  }

  function closeUp(r, age, finish) {
    const { c, w, h } = roadView;
    // A fourth-place last leg can still be a championship win and vice versa.
    const rank=finishRank(r);
    const winner=rank===1 && !prefs.trial;
    const rally=finish && r.items && rank===4;
    const ease = 1 - (1 - clamp(age / 1.35, 0, 1)) ** 3;
    const motion = finish ? ease * 8 : 0;
    straight(c, w, h, r.track, motion);
    const angle = sin(age * 3.2);
    const pose = finish ? {
      spin: motion * 1.65, turn: -.22 * (1 - ease),
      bounce: 8 * sin(age * 16) * (1 - ease), tilt: -.075 * sin(age * 4.7),
      lift: -6 * sin(ease * Math.PI) + angle * 2, flutter: .09 * sin(age * 18)
    } : {
      bounce: 1.6 * sin(age * 32), turn: .15 * sin(age * 4.5),
      lift: 2 * angle + 3.3 * ease, tilt: .033 * angle,
      flutter: .068 * sin(age * 12), lean: .25 * angle
    };
    const base = Math.min(w / 508, h / 565);
    const k = base * (finish ? .67 + ease * .28 : 1.085 - .13 * ease);
    const x = w * (.5 + (finish ? .09 : .035) * (1 - ease));
    const y = h * (finish ? .802 : .799);
    at(c, x - 240 * k, y - 315 * k, k, () => {
      if (finish) {
        const jump=abs(sin(age*7));
        pose.lift -= (winner ? 13 : 6)*jump;
        pose.tilt += .115*sin(age*10);
        if (winner) {
          pose.salute=age;
          if (r.rounds?.length===4) pose.trophy=1-(1-clamp((age-.15)/.57,0,1))**3;
          if (r.sweep) {
            pose.lift-=abs(sin(age*6))*12;
            pose.lean=sin(age*8)*1.4;
          } else if (r.photoFinish) {
            pose.single=true;
            pose.tilt-=.12;
          } else if (r.highlight) {
            pose.lift+=20*cos(clamp(age*1.6,0,1)*Math.PI);
            pose.turn=sin(age*8)*.4;
          }
        }
        else if (prefs.trial ? r.result.best : rank<=3) { pose.salute=age; pose.single=true; }
        else if (rally) {
          pose.lift+=15*sin(Math.min(1,age)*Math.PI);
          pose.tilt*=.4;
          if (age>=.91) { pose.salute=age; pose.single=true; }
        }
      }
      const winded=rally && age<.86;
      const driver=winded && r.driver?.exhausted ? {...r.driver,portrait:r.driver.exhausted} : r.driver;
      showcase(c, r.carId, r.catId, finish && !winded && age > .22, driver, pose);
      if (finish && winner) {
        at(c,254,28+pose.lift,.83,()=>{
          shape(c,'M-42-26L-19-9L0-38L19-9L42-26L34 0H-34Z',yellow,ink,4);
          star(c,0,-10,7,white);
        },.1*sin(age*9));
        if (r.sweep) {
          for(let i=0;i<4;i++) star(c,250+(i-1.5)*92,15+sin(age*6+i)*14,19,'#ffdf6b');
        } else if (r.photoFinish) {
          const flash=clamp(1-abs(age-.7)*7,0,1);
          if (flash>0) star(c,118,54,36*flash,white);
        }
      } else if (rally) {
        if (winded) at(c,348,38+27*age,1.3,()=>shape(c,'M0-18Q-18 4 0 12Q18 4 0-18Z','#83edff',ink,3),.22);
        else love(c,123,63-40*clamp(age-.9,0,1),1.55+.15*sin(age*12),-.23);
      } else if (finish && age>.34) {
        for (const side of [-1,1]) star(c,245+side*130,55+12*sin(age*11),16,yellow);
      }
    });
    if (finish) {
      const text = r.highlight || (winner ? tr('冠军！', 'WINNER!') : r.items ? (rank<=3 ? tr('上台啦！','PODIUM!') : tr('再跑一圈！','ONE MORE!')) : r.result.best ? tr('个人最佳', 'BEST TIME') : tr('冲线！', 'FINISH!'));
      const scale = Math.min(w / 540, h / 620) * (.84 + .16 * ease);
      at(c, w / 2, h * .139, scale, () => {
        checks(c, -232, -11, 4, 2, 17, ink, white);
        checks(c, 164, -11, 4, 2, 17, ink, white);
        badge(c, text, 0, 10, 53, ink, ink, 13);
        badge(c, text, 0, 4, 53, yellow, ink, 10);
      }, -.04);
      confetti(c, w, h, age);
    } else {
      const k = Math.min(w / 490, h / 610);
      for (const side of [-1, 1]) {
        at(c, w / 2, h * .154, k, () => {
          c.scale(side, 1);
          box(c, 53, -24, 126, 48, 18, '#19263e', '#edf9ff', 3);
          for (let i = 0; i < 3; i++) {
            const x = 78 + 38 * i, lit = i <= floor(age);
            oval(c, x, 0, 15, 15, lit ? '#ff3846' : '#4d4256', '#09162b', 3);
            oval(c, x - 3, -5, 6, 4, lit ? '#ffc99f' : '#786377');
          }
        });
      }
    }
  }

  // Mark the destination before the kart crosses the lane line. These low
  // brackets stay under objects, and disappear as soon as the kart settles.
  function laneGuide(c,r,project) {
    const x=r.lane*4;
    const distance=abs(x-r.x);
    if (!Number.isFinite(distance) || distance<.64 || r.countdown || r.d>=r.total) return;
    const dangerAhead=r.warning && r.warning.x===x && !guarded(r);
    const tint=dangerAhead ? '#ff7580' : r.shield ? '#ffdc82' : '#98ffe4';
    const a=project(1.2), b=project(4.8), d=project(9);
    const point=(p,s,w)=>[p.x+p.z*(x+s*w),p.y];
    c.save();
    c.globalAlpha*=clamp((distance-.64)/1.7,0,1);
    polygon(c,tint+'26',...point(a,-1,1.31),...point(a,1,1.31),...point(d,1,1.31),...point(d,-1,1.31));
    const weight=clamp(b.z*.103,1.3,4);
    for (const s of [-1,1]) {
      const linePath=[...point(a,s,.85),...point(a,s,1.31),...point(b,s,1.31),...point(d,s,1.31),...point(d,s,.85)];
      line(c,'#0b1d458e',weight+2,...linePath);
      line(c,tint,weight,...linePath);
    }
    c.restore();
  }

  function paintRace(r = race, view = roadView) {
    const { c, w, h } = view;
    if (r.sceneTime != null) {
      closeUp(r, r.sceneTime, true);
      return;
    }
    const front = prefs.scenes && !reduced.matches ? clamp((r.countdown - 1) / .36, 0, 1) : 0;
    if (!r.playback) game.classList.toggle('grid-shot', front > .45);
    if (front === 1) {
      cam.hidden = true;
      closeUp(r, 3 - r.countdown, false);
      return;
    }
    if (r.pilot) paintCircuit(c,r,w,h);
    else paintClassic(c,r,w,h);
    if (front > 0) {
      const x = (1 - front) * (w + .34 * h) - .08 * h;
      c.save();
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(w, 0);
      c.lineTo(w, h);
      c.lineTo(x - .18 * h, h);
      c.clip();
      closeUp(r, 3 - r.countdown, false);
      c.restore();
      line(c, ink, 24, x, 0, x - .18 * h, h);
      line(c, yellow, 13, x, 0, x - .18 * h, h);
    }
  }

  // Lane races and the practice card use the same 3D kart. Project it
  // around their existing on-screen lane anchor, including during replays.
  function laneKart(c,r,px,py,k,rise,pose) {
    const scale=k*88,arm=11,eye=3.45;
    const jet=r.flashEnd>r.elapsed;
    const a={side:r.skid?Math.sign(r.yaw):0,peak:r.skid>=slipBlue?(goldReady(r)?2:1):0,
      roll:(pose.roll||0)*.06,squash:0,landing:0,ringAt:-2,nitro:0};
    const kart={car:cars[r.carId],pilot:a,x:0,d:r.practice?r.elapsed*25:r.d,
      catId:r.catId,driver:r.driver,elapsed:r.elapsed,steer:r.steer,bump:r.bump,vx:r.vx,
      yaw:r.yaw*1.09,boost:r.boost||jet};
    const root={z:arm,at:()=>({x:px,y:py,z:arm,k:scale})};
    const view={classic:true,w:px*2,here:root,aim:0,eye,p:{height:0,bank:0},
      kick:jet?clamp((r.flashEnd-r.elapsed)/.62,0,1):0,leap:rise/scale,pitch:0,lively:!reduced.matches,
      project(x,y,z){
        const k=scale*arm/z;
        return {x:px+x*k,y:py-eye*scale+y*k,k,z};
      }};
    kartBody(c,kart,view,pose);
  }

  function paintClassic(c,r,w,h) {
    const { project, horizon, heading } = makeProjection(r, w, h);
    const panW = Math.max(w * 1.16, horizon * 3.32);
    const panH = horizon * 350 / 291;
    const offset = -wrap(heading * 4 / TAU, 2) * panW;
    for (let tile = 0; tile < 3; tile++) {
      const x = offset + tile * panW;
      if (x > w || x + panW < 0) continue;
      c.save();
      c.translate(x, 0);
      if (tile % 2) { c.translate(panW, 0); c.scale(-1, 1); }
      c.drawImage(panorama, -.5, 0, panW + 1, panH);
      c.restore();
    }
    const objects = [];
    roadSurface(c, r, project, w, h, horizon, objects);
    if (r.items) laneGuide(c,r,project);
    if (r.items) routeArt(c,r,project,objects);
    const haze = c.createLinearGradient(0, horizon, 0, horizon + h * .085);
    haze.addColorStop(0, r.track.fog);
    haze.addColorStop(1, r.track.fog + '00');
    c.fillStyle = haze;
    c.fillRect(0, horizon, w, h * .09);
    const ghost = ghostPosition(r.ghost, r.elapsed * 1000);
    for (const ai of ghost ? [...r.rivals, ghost] : r.rivals) {
      if (ai.finished) continue;
      const delta = relativeDistance(ai.d, r.d, r.track.length);
      if (delta < -1.5 || delta > 125) continue;
      objects.push({
        delta, key: 'kart' + ai.car + ai.cat, x: ai.x, width: 2.95, kart: true, role:ai.role,
        slide:ai.slide, lean:ai.lean, stuck:ai.stuck, guard:ai.guard, yarn:ai.yarn, ghost: ai === ghost, turbo: ai.turbo
      });
    }
    const origin = project(0);
    const px = origin.x + r.x * origin.z;
    const py = origin.y;
    const k = origin.z * (r.items ? .0112 : .0098);
    const pose=r.playback ? (reduced.matches ? {} : {...r.pose}) : driverPose(r);
    objects.sort((a, b) => b.delta - a.delta);
    objects.push({ player: true });
    for (const obj of objects) {
      if (!obj.player) {
        drawObject(c, obj, project, w, h, r);
        continue;
      }

      let rise=0;
      if (r.jump && !reduced.matches) {
        const u=(r.elapsed-r.jump.at)/.52;
        if (u>=0 && u<1) {
          rise=4*u*(1-u)*k*98;
          oval(c,px,py,115*k,17*k,'#0b173e55');
          if (r.jump.water) {
            for (let i=0;i<14;i++) {
              const sign=i%2 ? -1 : 1;
              const splash=(86+110*u+i*3)*k;
              const y=py+u*36*k-rise*(.5+.5*cos(i*3));
              oval(c,px+sign*splash,y,k*(9-5*u),k*(14-6*u),i%3 ? '#92f3ff' : white,null,1,.6*sign);
            }
          }
        }
      }
      laneKart(c,r,px,py,k,rise,pose);
      if(r.items)at(c,px,py-rise,k,()=>kartEffects(c,r));

      // The third consecutive gold jet leaves copper-edged paw prints.
      // Their age is derived from the captured jet time, including in replay.
      if (r.goldChain>=3 && r.flash===2 && r.boost && !reduced.matches) {
        const age=.62+r.elapsed-r.flashEnd;
        for (let i=0;i<7;i++) {
          const t=(age-.098*i)/.46;
          if (t<0 || t>=1) continue;
          const side=i%2 ? 1 : -1;
          const x=px+k*(side*(88+t*62)-r.steer*t*76);
          at(c,x,py+k*(8+201*t),k*(1.04+.84*t),()=>{
            c.globalAlpha*=Math.min(1,t*12,(1-t)*2.8);
            c.scale(1,.8);
            paw(c,0,1,1.19,'#a64b21');
            paw(c,0,0,1.06,'#fff9ca');
            paw(c,0,0,.9,'#ffbc27');
          },side*.26);
        }
      }
      if (r.slide > .08 && !reduced.matches) {
        for (let i = 0; i < 12; i++) {
          const t = wrap(r.elapsed * 2.1 + .177 * i, 1);
          const x = px + k * ((i % 2 ? 85 : -85) - r.steer * t * 105);
          const y = py - 7 + k * t * 52;
          oval(c, x, y, k * (9 + t * 21), k * (7 + t * 14), '#ffffff77');
          if (r.skid>=slipBlue && i%4<2) {
            const glow=goldReady(r) ? '#ffcc39' : '#67fbff';
            star(c,x,y,12*k,glow);
            line(c,glow,3*k,x,y,x-k*r.yaw*23,y+17*k);
          }
        }
      }
      if (abs(r.x) > ROUGH && r.v > 6 && !reduced.matches) {
        for (let i = 0; i < 12; i++) {
          const t = wrap(r.elapsed * 2 + .218 * i, 1);
          oval(c, px + (i % 2 ? 1 : -1) * (96 + t * 58) * k,
            py + t * 49 * k, (7 + t * 14) * k, (6 + t * 9) * k, '#ffda9485');
        }
      }
      if (r.bump > .47 && !reduced.matches) {
        for (let i = 0; i < 5; i++) {
          star(c, px + 150 * k * cos(i * 1.25), py - 90 * k + 90 * k * sin(i * 1.25), 13 * k, yellow);
        }
      }
    }
    if (r.warning) {
      // Anchor the target to the threatened lane even after a dodge.
      const x = origin.x+r.warning.x*origin.z;
      const s = origin.z;
      const t = clamp((r.warning.at-r.elapsed)/windup,0,1);
      const tone = !approachingYarn(r) ? '#60efc6' : guarded(r) ? '#ffdf84' : '#ff5366';
      const y = py-s*(3.55+(reduced.matches ? 0 : .94*t));
      oval(c,x,py,1.85*s,.54*s,null,ink,6);
      oval(c,x,py,1.85*s,.54*s,null,tone,3.5);
      at(c,x,y,clamp(s*.025,.56,1.05),()=>{
        oval(c,0,0,30,30,'#14213cea',ink,4);
        c.beginPath();
        c.arc(0,0,29,-TAU*.25,TAU*(t-.25));
        c.strokeStyle=tone;
        c.lineWidth=5;
        c.stroke();
        at(c,0,0,.7,()=>drawLoot(c,1));
      });
    }
    if (r.duel && !reduced.matches) {
      const {start,shooter,target}=r.duel;
      const u=clamp((r.elapsed-start)/flight,0,1);
      const d=lerp(shooter.d,target.d,u)-r.d;
      if(d>=0 && d<=98) {
        const p=project(d);
        at(c,p.x+lerp(shooter.x,target.x,u)*p.z,p.y-(1.6+sin(u*Math.PI)*4)*p.z,
          p.z*.025,()=>drawLoot(c,1),u*10);
      }
    }
    if (r.items && !reduced.matches) for (const toss of r.tosses) {
      const u=clamp((r.elapsed-toss.start)/flight,0,1);
      if (u<1) {
        const target=toss.target, gap=target.d-r.d;
        const p=project(clamp(gap,0,85));
        const end=p.x+target.x*p.z;
        const y=lerp(p.y-1.2*p.z,h+35,clamp(-gap/3,0,1));
        const ball=t=>[lerp(px,end,t),lerp(py-1.6*origin.z,y,t)-sin(t*Math.PI)*.32*h];
        for(let i=0;i<9;i++) {
          const t=Math.max(0,u-i*.016);
          line(c,'#ffa5ca',4-i*.33,...ball(t),...ball(Math.max(0,t-.016)));
        }
        at(c,...ball(u),1-u*.46,()=>drawLoot(c,1),u*11);
      }
    }
    if (!reduced.matches && r.boost > 0) speedLines(c, w, h, r);
    if (r.lesson || r.playback) return;
    if (r.items) cam.hidden=true;
    else {
      drawMap(r,ghost);
      paintCamera(r,pose);
    }
  }

  // Local camera space is measured in metres: right, up and depth.
  // Project both edges independently, so a bank or crest hides the road beyond.
  function chaseView(r,w,h) {
    const a=r.pilot,d=r.d,t=r.track, p=roadPoint(t,d);
    const lively=!reduced.matches;
    const u=a.airborne?clamp((r.elapsed-a.takeoff)/a.airtime,0,1):0;
    const launch=t.items.find(item=>item.ramp);
    const gap=launch?launch.d-wrap(d,t.length):99;
    const rampHeight=launch && gap>=0&&gap<7.3&&abs(r.x-launch.x)<2.03&&r.v>=17?
      .67*(1-gap/7.3):0;
    const leap=rampHeight+(a.airborne?.67*(1-u):0)+4*u*(1-u)*(t===skyBay?3.38:2.05);
    const kick=lively?sin(a.kick*Math.PI*.86):0;
    const pull=lively?a.zoom:0;
    const arm=10.25+pull*.72+kick*.38;
    const f=clamp(w*.744,h*.78,h*1.19)*(1-pull*.097-kick*.055);
    const look=angleDiff(position(t,d+18).angle,p.angle);
    const aim=lively?a.chase:clamp(look*.22,-.16,.16);
    const heading=p.angle+aim, cs=cos(heading),sn=sin(heading);
    const shift=lively?(a.camera-r.x)*.46:0;
    const follow=(r.x*.905+shift);
    const cx=p.x-sin(p.angle)*follow,cy=p.y+cos(p.angle)*follow;
    const slope=(terrain(t,d+21)-terrain(t,d-8))/29;
    const pitch=slope*(lively?.84:.56);
    const lift=lively?leap*.49-a.squash*.42:leap*.72;
    const anchor=h*(.762-.019*pull);
    const horizon=h*.393+pitch*f;
    const eye=p.height+p.bank*r.x+lift+(anchor-horizon)*arm/f;
    const roll=lively?clamp(p.bank*.39+a.roll*.44,-.088,.088):0;
    function local(x,y,z) {
      const dx=x-cx,dy=y-cy;
      return {x:dy*cs-dx*sn,y:eye-z,z:arm+dx*cs+dy*sn};
    }
    function project(x,y,z) {
      const k=f/Math.max(.56,z);
      return {x:w/2+x*k,y:horizon+y*k,k,z};
    }
    function section(p) {
      const o=local(p.x,p.y,p.height);
      const angle=p.angle-heading, c=cos(angle),s=sin(angle);
      return {p,x:o.x,y:o.y,z:o.z,at:(x=0,y=0)=>project(o.x+c*x,o.y-y-p.bank*x,o.z-s*x)};
    }
    return {w,h,f,arm,p,leap,u,horizon,eye,heading,lively,roll,pitch,project,section,local,
      here:section(p),at:d=>section(roadPoint(t,d)),pull,kick,aim};
  }

  function face(c,color,a,b,d,e,edge=0) {
    if(Math.max(a.z,b.z,d.z,e.z)<.57) return;
    c.beginPath();
    c.moveTo(a.x,a.y); c.lineTo(b.x,b.y);
    c.lineTo(d.x,d.y); c.lineTo(e.x,e.y); c.closePath();
    c.fillStyle=color; c.fill();
    if(edge) { c.strokeStyle=edge===1?color:edge;c.lineWidth=edge===1?.85:1.25;c.stroke(); }
  }

  function beam(c,a,b,size,color) {
    if(a.z<.8||b.z<.8)return;
    line(c,color,Math.max(.45,(a.k+b.k)*size*.5),a.x,a.y,b.x,b.y);
  }

  function paintCircuit(c,r,w,h) {
    const v=chaseView(r,w,h);
    const t=r.track,id=t===skyBay?0:tracks.indexOf(t);
    const pose=driverPose(r),clock=r.elapsed;
    const ghost=ghostPosition(r.ghost,clock*1000);
    c.save();
    c.translate(w*.5,h*.55);c.rotate(v.roll);c.translate(-w*.5,-h*.55);
    seascape(c,r,v,id);
    const queue=[];
    function add(z,draw) {
      if(z>.76 && z<310)queue.push({z,draw});
    }
    function sprite(key,p,size,flip=false,brightness=1) {
      const img=props.get(key);
      if(!img||p.z<1.4)return;
      const width=size*p.k, height=width*img.height/img.width;
      if(p.x+width<0||p.x-width>w||p.y<-.18*h||p.y-height>h*1.18)return;
      add(p.z-.12,()=>{
        c.save();
        c.globalAlpha*=brightness;
        c.translate(p.x,p.y);
        if(flip)c.scale(-1,1);
        c.drawImage(img,-width*.5,-height,width,height);
        c.restore();
      });
    }
    function visible(s,margin) {
      return s.z>-5&&s.z<310&&abs(s.x)<margin+Math.max(0,s.z)*w*.61/v.f;
    }
    const sections=[];
    // A second branch is drawn at its real position, including the overpass.
    for(let n=0;n<t.length/3;n++) {
      const d=n*3;
      const s=v.section(t.points[d]);
      if(!visible(s,40)) continue;
      sections[n]=s;
    }
    function get(n) {
      const i=wrap(n,t.length/3);
      return sections[i]||(sections[i]=v.section(t.points[i*3]));
    }
    for(let n=0;n<sections.length;n++) {
      const s=sections[n];
      if(!s||!visible(s,34))continue;
      const d=n*3, delta=relativeDistance(d,r.d,t.length);
      if(delta < -14 && delta > -29)continue;
      const b=get(n+1),z=(s.z+b.z)*.5;
      const remote=abs(delta)>148;
      const water=id===0&&n>=144&&n<180;
      if(visible(s,12)) add(z,()=>deck(c,v,s,b,n,id,water,remote));
      if(z<.1 || z>224 || remote && id!==0)continue;
      if(id===0) harbour(c,v,s,b,n,add,sprite,r,delta);
      if(water || remote) continue;
      if(n%4===0 && delta>-10 && delta<123) {
        const turn=t.points[wrap(d+9,t.length)].bend;
        const sign=-Math.sign(turn);
        if(abs(turn)>.48) sprite('turn',s.at(8.52*sign,.45),2.97,turn<0);
        else if(n%12===0 && (id||d<100||d>942)) sprite('flag',s.at(8.4*(n%24?1:-1)),2.48);
      }
      if (id && n%7===2) {
        const sign=n%2?1:-1;
        sprite(id===3&&n%3?'books':'tree',s.at(sign*11.8,-.41),10.5,sign>0);
        if(n%5===0)sprite('landmark',s.at(-sign*17,-.6),19);
      }
    }
    for(const ai of ghost?[...r.rivals,ghost]:r.rivals) {
      if(ai.finished)continue;
      const d=relativeDistance(ai.d,r.d,t.length);
      if(d< -2.25 || d>140)continue;
      const s=v.at(ai.d),p=s.at(ai.x);
      if(!visible(s,8))continue;
      add(p.z-.75,()=>{
        c.save();
        c.globalAlpha*=clamp((d+2.25)/1.65,0,1)*(ai===ghost?.41:1);
        const roll=-Math.atan(s.p.bank);
        at(c,p.x,p.y,p.k*.0102,()=>{
          if(v.lively && ai.slide)c.transform(.98,.04*ai.lean,-.12*ai.lean,1,0,0);
          const img=props.get('kart'+ai.car+ai.cat);
          c.drawImage(img,-148,-224,296,228);
          if(ai.turbo)exhaust(c,clock,.96);
        },roll);
        c.restore();
      });
    }
    for(const item of t.items) {
      const gap=relativeDistance(item.d,r.d,t.length);
      if(gap< -10||gap>142||r.d+gap>r.total||r.collected.has(item)&&gap+r.d<r.lap*t.length)continue;
      const s=v.at(item.d),x=item.x;
      if(item.pad) {
        const b=v.at(item.d-7.3);
        add(b.z-.12,()=>jumpPad(c,v,s,b,x,item.ramp));
      } else {
        const p=s.at(x,.48+.08*sin(clock*5+gap*.19));
        sprite('coin',p,1.17);
      }
    }
    const start=relativeDistance(0,r.d,t.length);
    if(r.d<26)sprite('arch',v.at(21).at(0),17.2);
    if(r.d>145 && start>-6&&start<160)sprite('arch',v.at(0).at(0),17.35);
    queue.sort((a,b)=>b.z-a.z);
    for(const o of queue) {
      c.globalAlpha=clamp((310-o.z)*.012,0,1);
      o.draw();
    }
    c.globalAlpha=1;
    paintSpeed(c,r,v);
    kartBody(c,r,v,pose);
    c.restore();
    drawMap(r,ghost);
    paintCamera(r,pose);
  }


  // Large silhouettes are cached. Only their depth, parallax and light change.
  function portArt(prop) {
    prop('rock',310,223,c=>{
      polygon(c,'#41668a',-154,0,-127,-114,-60,-158,34,-172,107,-140,153,0);
      polygon(c,'#7495a8',-154,0,-126,-114,-51,-145,-81,-107,-89,-41);
      polygon(c,'#aec1ba',-92,-2,-70,-94,3,-117,-31,-49);
      polygon(c,'#264e75',33,-170,116,-122,153,0,91,-17);
      for(let i=-2;i<=2;i++) {
        oval(c,i*45,-132-18*cos(i),48,39,'#167775');
        oval(c,i*45-4,-146-18*cos(i),43,36,'#4eca72');
        oval(c,i*45-12,-162-18*cos(i),26,18,'#b1ef6c');
      }
    });
    prop('beacon',320,521,c=>{
      polygon(c,'#395574',-157,0,-93,-89,7,-110,106,-84,155,0);
      polygon(c,'#708bad',-157,0,-94,-87,-37,-102,-98,0);
      oval(c,0,-87,112,25,'#49c884');
      for(let i=0;i<5;i++) {
        const y=-87-i*59,w=75-i*7;
        polygon(c,i%2?'#fff4d2':'#ff433e',-w,y,w,y,w-7,y-60,7-w,y-60);
        polygon(c,'#162d6349',w*.52,y,w,y,w-7,y-60,w*.54,y-60);
        if(i%2)box(c,-8,y-47,20,27,8,'#214167');
      }
      box(c,-69,-399,138,20,4,ink);
      box(c,-44,-457,88,58,5,'#ffda55',ink,7);
      for(let i=-1;i<=1;i++)line(c,ink,5,i*25,-457,i*25,-399);
      polygon(c,'#f74139',-65,-454,0,-508,65,-454);
      star(c,-9,-424,31,white);
    });
    prop('villa',386,335,c=>{
      for(let i=0;i<3;i++) {
        const x=i*116-174,y=i===1?-238:i?-165:-194;
        const main=['#fff7ed','#ffe1ae','#fff9ef'][i],shade=['#e6c3b5','#dc9477','#e2b99e'][i];
        box(c,x,y,118,-y,3,main);
        c.fillStyle=shade;c.fillRect(x+83,y,35,-y);
        polygon(c,'#ff7145',x-9,y+3,x+43,y-62,x+96,y+3);
        polygon(c,'#c93f43',x+43,y-62,x+100,y-54,x+129,y+3,x+93,y+3);
        for(let k=0;k<3;k++)for(let j=0;j<2;j++){
          box(c,x+j*35+12,y+18+52*k,22,33,8,'#467997');
          line(c,'#b5fcff',4,x+j*35+18,y+26+52*k,x+j*35+18,y+36+52*k);
        }
      }
      box(c,-185,-23,372,23,3,'#6e83a0');
    });
    prop('yacht',260,198,c=>{
      polygon(c,'#1c4270',-117,-38,121,-43,82,-4,-90,-4);
      polygon(c,white,-113,-43,123,-51,110,-30,-109,-25);
      line(c,ink,4,4,-155,4,-38);
      polygon(c,'#ff634f',8,-170,109,-59,8,-54);
      polygon(c,'#fff7cb',8,-133,29,-111,29,-55,8,-54);
      polygon(c,'#fffef1',-3,-142,-88,-56,-3,-56);
      line(c,'#cdfdfd',7,-125,-4,121,-3);
    });
    prop('balloon',220,279,c=>{
      for (const s of [-1,1]){
        line(c,ink,3,19*s,-28,44*s,-87);
        polygon(c,'#ff673b',s*96,-182,s*78,-269,s*14,-214);
        polygon(c,'#ffb370',s*82,-185,s*74,-251,s*31,-213);
      }
      box(c,-23,-34,46,31,7,'#b66235',ink,3);
      box(c,-26,-39,52,11,5,'#ffc247',ink,3);
      oval(c,0,-143,95,95,'#f85837');
      oval(c,-4,-154,92,87,'#ff9d42');
      oval(c,-7,-173,78,64,'#ffcd54');
      oval(c,0,-142,65,50,'#fff5d9');
      for(const s of [-1,1]) {
        oval(c,s*28,-154,9,14,ink);oval(c,28*s-2,-159,3.8,4,white);
        oval(c,43*s,-130,10,6,'#ff9675');
      }
      shape(c,'M-15-132Q-9-120 0-132Q8-120 15-132',null,ink,4);
      polygon(c,ink,-7,-140,7,-140,0,-134);
      oval(c,-44,-211,19,7,white,null,1,-.4);
    });
  }

  function seascape(c,r,v,id) {
    const {w,h,horizon:y,heading}=v;
    if(id) {
      const panW=Math.max(w*1.26,h*2.28);
      const panH=panW*.35;
      c.fillStyle=r.track.sky[0];c.fillRect(-w,-h,w*3,h*3);
      const shift=wrap(heading*4/TAU,2);
      for(let i=-1;i<4;i++) {
        const x=(i-shift)*panW;
        if(x>w*1.25||x+panW<-.2*w)continue;
        c.save();c.translate(x,y-panH*.822);
        if(i%2){c.translate(panW,0);c.scale(-1,1)}
        c.drawImage(panorama,-.5,0,panW+1,panH);
        c.restore();
      }
      c.fillStyle=r.track.grass[0];c.fillRect(-w,y+h*.09,w*3,h*2);
      return;
    }
    c.fillStyle=grad(c,y-h*.49,y,'#1966f2','#239cfd','#6ee0fb','#fff9d4');
    c.fillRect(-w,-h,w*3,h*3);
    const drift=v.lively?r.elapsed:0;
    for(let i=0;i<13;i++) {
      const x=w/2+v.f*angleDiff(i*TAU/13+.035*sin(i)-drift*.0017,heading);
      if(x<-h||x>w+h)continue;
      const k=h*(.00066+.0003*cos(i*4));
      at(c,x,y-h*(.19+.094*sin(i*7)),k,()=>{
        shape(c,'M-260 6Q-210-9-160-10Q-123-76-69-50Q8-160 88-63Q134-69 167-24Q214-22 276 2Q80 23-260 6Z','#eefaff');
        shape(c,'M-220 8L-103-9Q-46-64 4-29Q80-62 132-10L255 6Z','#d2f4ff');
      });
    }
    c.fillStyle=grad(c,y,y+h*.66,'#119bce','#1fcedd','#37ebce','#69ffe4');
    c.fillRect(-w,y-2,w*3,h*2);
    for(let i=0;i<21;i++) {
      const x=w/2+v.f*angleDiff(i*TAU/21,heading);
      if(x<-w*.6||x>w*1.6)continue;
      const height=.038+.054*(1+sin(i*1.31));
      at(c,x,y+h*.01,h*height/100,()=>{
        polygon(c,i%3?'#50b8bb':'#62c8c7',-296,1,-187,-32,-101,-53,-60,-91,12,-102,68,-66,144,-56,263,1);
        polygon(c,'#89dac5',-211,-26,-99,-53,-59,-91,12,-102,-23,-69,-75,-49);
        polygon(c,'#2399b7',-199,0,-70,-28,47,-46,168,-20,192,0);
      });
    }
    for(let i=0;i<96;i++) {
      const t=wrap(.173*i+r.d*.00069,1);
      const x=wrap((i*.618-heading*2/TAU)*w*1.65,w*1.65)-w*.3;
      const top=y+h*(.02+.72*t*t);
      line(c,i%4?'#ebffff92':'#007da744',1+t*1.9,x,top,x+h*(.016+t*t*.18),top);
    }
  }

  function deck(c,v,a,b,n,id,water,remote) {
    const phase=floor(n/2)%2;
    const far=Math.min(a.z,b.z)>105||remote;
    function band(l,r,color,y=0,seam=0) {
      face(c,color,a.at(l,y),a.at(r,y),b.at(r,y),b.at(l,y),seam);
    }
    function side(x,low,high,color) {
      face(c,color,a.at(x,low),a.at(x,high),b.at(x,high),b.at(x,low),1);
    }
    if(id!==0) {
      band(-29,29,tracks[id].grass[phase],-.28,1);
    } else {
      // Quays on the harbour side, stepped cliffs on the high stretch.
      let left=0,right=0;
      if(n<34||n>314){ left=27; right=12; }
      if(n>88&&n<144){right=22}
      if(n>224&&n<=314){left=23;right=20}
      if(left||right) {
        const depth=-(Math.max(3,a.p.height+1));
        const shore=(x,sg)=>{
          if(!x)return;
          const outer=x*sg,base=7.35*sg;
          face(c,'#416588',a.at(outer,depth),a.at(outer,-.48),b.at(outer,-.48),b.at(outer,depth),1);
          face(c,'#517996',a.at(outer,-2.5),a.at(outer,-.48),b.at(outer,-.48),b.at(outer,-2.5),1);
          band(base,outer,n<34||n>314?'#ffcf9d':phase?'#43b884':'#3cb17e',-.44,1);
          band(base,10*sg,'#e6daca',-.31,1);
        };
        shore(left,-1);shore(right,1);
      }
      side(-7.86,-1.1,0,'#345576');side(7.86,-1.1,0,'#345576');
      if(n%8===0 && !water && a.p.height>1.8 && !left && !right) {
        for(const x of [-5.4,5.4]) {
          const bot=-a.p.height-3;
          face(c,'#467291',a.at(x-1,bot),a.at(x+1,bot),a.at(x+1,-.84),a.at(x-1,-.84));
          face(c,'#b7d9df',a.at(x-1,bot),a.at(x-.36,bot),a.at(x-.36,-.84),a.at(x-1,-.84));
        }
      }
    }
    const dock=id===0&&(n>318||n<23||n>220&&n<241);
    const dark=water||id===2;
    const asphalt=water?phase?'#194469':'#1d496e':id?tracks[id].road[phase]:
      dock?phase?'#858a9f':'#818599':phase?'#647791':'#677b96';
    band(-7.86,7.86,asphalt,0,1);
    if (id===3&&n%33<7) {
      for(let i=-1;i<=1;i++) {
        band(i*4.16-2.02,i*4.16+2.02,'#9681a8');
        band(i*4.16-1.94,i*4.16+1.94,'#c7bdda');
      }
    }
    for (const s of [-1,1]) {
      const rail=7.54*s;
      const red=id?tracks[id].kerb:water?'#34e5f6':n>223&&n<280?'#ffb337':'#f54752';
      band(s*5.94,s*7.36,n%2?red:'#f9ffff',0,1);
      if(!far) {
        band(s*6.01,s*6.76,'#17264423');
        band(s*5.77,s*5.97,dark?'#91fdff':'#fffcdb');
        band(s*5.43,s*5.77,'#27355462');
        band(s*.72,s*1.18,'#101d3612');
        band(s*3.47,s*3.94,'#101d3612');
        if(n%5===1)band(s*2.47,s*2.60,'#fffcd874');
        if(a.p.bend*s>.30 && n%3!==2)band(s*5.01,s*5.31,a.p.bend*s>.76?'#ffd535':'#8cfff0');
      }
      side(rail,0,.89,water?'#0f254e':id===2?'#262258':'#294465');
      if(!far) {
        side(rail,.26,.52,dark?'#31d5fe':n%8<4?'#e65351':'#eaf7f8');
        if(n%2===0) {
          const p=a.at(rail,.93);
          beam(c,a.at(rail,0),p,.18,dark?'#77b1f5':'#9ebfce');
        }
      }
      band(s*7.3,s*7.88,dark?'#8cffff':'#fff9d7',.89,1);
    }
    if(!far && id===0) {
      if(n>=34&&n<=88 && n%4===3) {
        const m=v.at(n*3+.46),q=v.at(n*3+3.48);
        face(c,'#26375a35',a.at(-6.13),m.at(-6.13),q.at(6.13),b.at(6.13));
      }
      if(water) {
        band(-5.74,-5.17,'#44ddff3c');
        if(n%3===0)band(-6.2,6.2,'#07346430');
      }
    }
    if(water && n>=144 && n<168) {
      band(1.83,5.15,'#188cc7a0');
      band(1.83,1.93,'#71f9ff');
      band(5.05,5.15,'#71f9ff');
      const pulse=wrap(n-150,9);
      if(pulse===8||pulse===7) {
        band(1.83,5.15,'#14dce5');
        const m=v.at(n*3+1.72);
        for(const s of [-1,1]) {
          const x=3.49+s*1.4;
          face(c,white,a.at(x),m.at(3.49),b.at(3.49),m.at(x));
        }
      }
    }
    if(n===0) {
      for(let i=0;i<18;i++)for(let row=0;row<4;row++) {
        const x=(i-9)*.65;
        const p=v.at(row*.63),q=v.at((row+1)*.63);
        face(c,(i+row)%2?ink:white,p.at(x),p.at(x+.65),q.at(x+.65),q.at(x));
      }
    }
  }

  function jumpPad(c,v,top,base,x,ramp) {
    const high=ramp?.82:.035, tint=ramp?'#ff7a1c':'#00c3ff';
    const pt=(side,u)=>{
      const p=base.at(x+side,.035),q=top.at(x+side,high);
      return v.project(lerp((p.x-v.w/2)/p.k,(q.x-v.w/2)/q.k,u),
        lerp((p.y-v.horizon)/p.k,(q.y-v.horizon)/q.k,u),lerp(p.z,q.z,u));
    };
    const bar=(l,r,color)=>face(c,color,pt(l,0),pt(r,0),pt(r,1),pt(l,1));
    bar(-2.13,2.13,'#263150');bar(-1.99,1.99,tint);
    bar(-1.76,1.76,ramp?'#ffb02c':'#2ae8fa');
    for(let i=0;i<3;i++)for(const s of [-1,1]) {
      const u=.04+i*.293;
      face(c,white,pt(s*1.49,u),pt(0,u+.15),pt(0,u+.27),pt(s*1.49,u+.12));
    }
  }

  // Cable stays and the upper and lower decks share the same camera.
  function harbour(c,v,a,b,n,add,sprite,r,delta) {
    const time=v.lively?r.elapsed:0;
    if(n>=144&&n<180) {
      add((a.z+b.z)*.5-.09,()=>oceanTube(c,a,b,n,time));
      return;
    }
    if(n>=34 && n<=88) {
      const arch=n===42||n===74;
      if(arch) add(a.z-.38,()=>{
        for(const s of [-1,1]) {
          const tip=a.at(s*8.4,24),foot=a.at(s*8.4,-1);
          for(let k=-4;k<=4;k++) {
            if(!k)continue;
            const end=v.at(n*3+k*9).at(7.77*s,.88);
            beam(c,a.at(8.36*s,23-abs(k)*1.45),end,.135,'#fdf7df');
          }
          beam(c,tip,foot,1.64,'#953451');
          beam(c,a.at(s*8.08,24),a.at(s*8.08,-1),1.13,'#ff4349');
          beam(c,a.at(s*7.67,24),a.at(s*7.67,-1),.21,'#ffb56a');
          beam(c,a.at(s*8.3,20.1),a.at(s*8.3,22.2),1.57,'#fff4cd');
        }
        for(const y of [12,18]) {
          beam(c,a.at(-8.4,y),a.at(8.4,y),1.4,'#b93251');
          beam(c,a.at(-8.4,y+.35),a.at(8.4,y+.35),.83,'#ff5742');
        }
        const med=a.at(0,12);
        at(c,med.x,med.y,med.k*.063,()=>{oval(c,0,0,23,23,'#124889','#fff3af',3);paw(c,0,1,1.3,'#ffd365')});
      });
      if(n===64 && delta> -4 && delta<174) {
        const ring=v.at(191).at(0,4.5);
        add(ring.z,()=>{
          const s=ring.k;
          at(c,ring.x,ring.y,s/100,()=>{
            oval(c,0,0,309,309,null,'#f38e20',37);
            oval(c,0,0,306,306,null,'#ffdd40',24);
            oval(c,0,0,294,294,null,'#fffeb0',8);
            for(let i=0;i<10;i++) {
              const angle=i*TAU/10+time*.74;
              star(c,304*cos(angle),304*sin(angle),i%2?23:34,white);
            }
          });
        });
      }
      return;
    }
    if(n<34||n>=311) {
      if(n%7===0 && abs(a.p.bend)<.8) sprite('tree',a.at(n%2?11:-11,-.6),10.3,n%2===0);
      if(n%11===1)sprite('villa',a.at(n%2?-19:19,-4.48),20,n%2===1);
    }
    if(n>=89 && n<144) {
      if(n===110)sprite('beacon',a.at(-25,-5),24);
      if(n%12===0)sprite('rock',a.at(17,-7),19+3*sin(n),n%2===0);
      if(n%8===2)sprite('tree',a.at(11.6,-1),8.5);
    }
    if (n>224 && n<311) {
      if(n%9===4 && abs(a.p.bend)<.63)sprite('rock',a.at(15+2*sin(n),-6.2),18+3*sin(n),n%4===0);
      if(n%10===0 && a.p.bend>-.42)sprite('villa',a.at(-18,-4.25),17,n%3===0);
      if(n%8===0)sprite('tree',a.at(-10,-.6),10);
    }
    if([16,94,208,236,288].includes(n))sprite('balloon',a.at(n%3?-24:22,5+sin(time*1.2)*1.5),13.5);
    if([95,137,193,215].includes(n))sprite('yacht',a.at(n%3?24:-27,-a.p.height),19,n%2===0);
  }

  function oceanTube(c,a,b,n,time) {
    const rib=n%3===0;
    const blue=n%2===0?'#10629b':'#1073aa';
    for(const s of [-1,1]) {
      const rim=[[8.4,-.1],[8.4,4.8],[6.8,7.6],[4.3,9.06],[0,9.5]];
      for(let i=0;i<4;i++) {
        const [x,y]=rim[i],[x1,y1]=rim[i+1];
        const p=a.at(x*s,y),q=a.at(x1*s,y1);
        const color=i===0?blue:i===1?'#128cb9':i===2?'#169dc2':'#22b5ce';
        face(c,color,p,q,b.at(x1*s,y1),b.at(x*s,y),1);
        if(rib) {
          beam(c,p,q,.36,'#143666');
          beam(c,p,q,.13,'#78fcff');
        } else if(i<2) {
          const t=wrap(.1*n+time*.31,1);
          const mark=a.at((x*.84+x1*.16)*s,lerp(y,y1,t));
          if(mark.z>1.5)oval(c,mark.x,mark.y,.12*mark.k,.13*mark.k,null,'#84f8ff83',1);
        }
      }
      if(!rib&&n%3===1) {
        face(c,'#a6ffff1c',a.at(8.38*s,1),a.at(8.38*s,2.6),b.at(8.38*s,4.65),b.at(8.38*s,4));
      }
      for(const [x,y] of [[7.94,1],[8.28,4.54],[4.21,8.94]])beam(c,a.at(s*x,y),b.at(s*x,y),.16,'#72ffff');
      if(n%6===0&&a.z>4) {
        const p=a.at(4.35*s,7.77+.12*sin(time));
        if(p.z>3.1)at(c,p.x,p.y,p.k*.052,()=>{
          // A ray glides above the glass. The fin tips trail the leading edge.
          const wing=sin(time*3+n*.33)*9;
          c.scale(s,1);
          c.beginPath();
          c.moveTo(52,0);
          c.quadraticCurveTo(19,-13,-4,-40+wing);
          c.quadraticCurveTo(6,-6,-37,-3);
          c.lineTo(-77,6+wing*.5);
          c.lineTo(-37,3);
          c.quadraticCurveTo(-4,6,0,44-wing);
          c.quadraticCurveTo(16,9,52,0);
          c.fillStyle='#06659c';c.fill();
          oval(c,17,0,18,7,'#074e87');
          oval(c,29,0,4,2,'#5bdff1');
        },s*(.12*sin(time)-.26));
      }
      if(!rib&&n%4===0) {
        const p=a.at(s*8.25,2.9+.42*sin(time+n));
        if(p.z>1.2) at(c,p.x,p.y,p.k*.011,()=>{
          oval(c,0,0,43,20,'#04396e');
          polygon(c,'#04396e',-32,0,-65,-24,-66,24);
          oval(c,22,-4,4,4,'#6efeff');
        },.16*sin(time*2));
      }
    }
  }

  // Chassis coordinates are in metres. A wheel has its own steering
  // axis; the axle, seat, spoiler and exhaust all rotate with the body.
  // The front of the cockpit follows the line. The rear axle moves in
  // a wider arc around that point. Use the same mount for tyre imprints.
  const pivot=.43, rearAxle=-1.045, frontAxle=1.345;
  function kartBody(c,r,v,pose) {
    const a=r.pilot;
    const car=tuned(r.car);
    const [hi,main,mid,dark]=car.paint;
    const accent=car.trim;
    const yaw=v.lively?r.yaw:clamp(r.yaw,-.7,.7);
    const steer=r.steer||0;
    const angle=yaw-v.aim,cs=cos(angle),sn=sin(angle);
    const x=r.x,z=v.here.z-x*sin(-v.aim);
    const root=v.here.at(x);
    const cy=v.eye-v.p.height-x*v.p.bank;
    const ground=v.p.bank;
    // Briefly load the outside suspension as the tail breaks free.
    const roll=v.lively?clamp(-a.roll*.91-.035*yaw-.011*(a.yawRate||0),-.149,.149):0;
    const pitch=v.lively?(v.u?(.16-.32*v.u):.124*v.leap+.039*v.kick-.058*a.squash-(inputs.brake&&!v.classic?.046:0)):0;
    const spring=v.lively?-a.squash*.47+(pose.bounce||0)*.008:0;
    const world=(side,up,d)=>{
      const right=cos(yaw)*side+sin(yaw)*(d-pivot);
      const ahead=pivot+cos(yaw)*(d-pivot)-sin(yaw)*side;
      return v.project((root.x-v.w*.5)/root.k+cs*side+sn*(d-pivot)-pivot*sin(v.aim),
        cy-up-ground*right-v.pitch*ahead,z+cs*(d-pivot)-sn*side+pivot*cos(v.aim));
    };
    const body=(s,y,d)=>world(s,y+v.leap+roll*s+pitch*d+spring,d*(d>0?1.48:1.25));
    const center=body(0,0,0);
    const lineTo=(s,y,d,l,k,m,size,color)=>beam(c,body(s,y,d),body(l,k,m),size,color);
    function shell(x0,x1,y0,y1,z0,z1,top,back,outer,edge=ink) {
      const a=body(x0,y0,z0),b=body(x1,y0,z0),d=body(x1,y1,z0),e=body(x0,y1,z0);
      const f=body(x0,y1,z1),g=body(x1,y1,z1);
      if(sn>0)face(c,outer,b,body(x1,y0,z1),g,d,edge);
      else face(c,outer,a,body(x0,y0,z1),f,e,edge);
      face(c,top,e,d,g,f,edge);face(c,back,a,b,d,e,edge);
    }
    function wheel(s,front) {
      const spin=r.d/(front?.334:.394);
      // Front wheels point back towards the actual travel vector.
      const angle=front?clamp(.31*steer-.54*yaw,-.63,.63):0;
      const radius=front?.334:.394;
      const dx=s*(front?1.02:1.064),dz=front?frontAxle:rearAxle;
      const width=front?.37:.48;
      const rim=(n,u,m=1)=>{
        const offset=sin(n)*radius*m;
        const x=dx+u*cos(angle)+offset*sin(angle);
        const d=dz+offset*cos(angle)-u*sin(angle);
        return world(x,radius*(1+cos(n)*m)+v.leap+pitch*d,d);
      };
      const near=Math.sign(sin(yaw-v.aim+angle)+s*.094)||1;
      const far=-width*.5*near;
      const count=16;
      const circle=(offset,k,fill,stroke)=>{
        c.beginPath();
        for(let i=0;i<=count;i++) {
          const p=rim(i*TAU/count,offset,k);
          if(!i)c.moveTo(p.x,p.y);else c.lineTo(p.x,p.y);
        }
        c.closePath();c.fillStyle=fill;c.fill();
        if(stroke){c.strokeStyle=stroke;c.lineWidth=1.38;c.stroke()}
      };
      circle(far,1,ink);
      for(let i=-2;i<8;i++) {
        const u=-TAU*i/count;
        const q=u-TAU/count;
        face(c,i<2?'#3c5069':i<5?'#1f2e49':'#11192d',rim(u,far),rim(u,-far),rim(q,-far),rim(q,far),1);
      }
      for(let i=0;i<6;i++) {
        const k=-wrap(spin+i*Math.PI/6,Math.PI);
        beam(c,rim(k,far*.87),rim(k-.07,-far*.86),.024,'#0c132b');
      }
      circle(-far,1,'#161e36','#0b1124');
      circle(-far,.73,'#0a1222','#889bae');
      circle(-far,.53,mid,'#ffeeae');
      for(let i=0;i<5;i++) {
        const u=spin+i*TAU/5;
        beam(c,rim(0,-far,0),rim(u,-far,.62),.044,'#b7d8e9');
      }
      circle(-far,.21,'#f8e8cf');
    }
    const side=sn<0?-1:1;
    const light=(!v.classic&&inputs.brake)||a.side;
    for(const d of [frontAxle,0,rearAxle]){
      const shadow=world(0,0,d);
      oval(c,shadow.x,shadow.y-shadow.k*.05,shadow.k*(1.39-.24*abs(sn)),
        shadow.k*.34,v.leap>.3?'#0b183234':'#09102d70',null,1,-ground);
    }
    if(v.lively)tyreWake(c,r,v,world);
    shell(-1.02,1.02,.17,.44,-1.06,1.36,'#475676','#0d1a33','#2c3954');
    wheel(-side,true);
    shell(-1.22,1.22,.21,.41,1.11,1.43,hi,main,mid);
    shell(-.78,.78,.37,.75,.16,1.28,main,dark,mid);
    // The pointed nose and stepped fenders stay visible in profile.
    for (const s of [-1,1]) {
      face(c,hi,body(0,.84,.38),body(.8*s,.75,.28),body(.72*s,.53,1.47),body(0,.56,1.56),ink);
      face(c,main,body(.21*s,.83,.38),body(.67*s,.77,.36),body(.55*s,.555,1.44),body(.14*s,.59,1.5));
      face(c,mid,body(.8*s,.75,.28),body(.72*s,.53,1.47),body(.74*s,.33,1.47),body(.85*s,.3,.28),ink);
      lineTo(.8*s,.655,1.19,1.19*s,.5,1.33,.145,ink);
      lineTo(.8*s,.67,1.19,1.19*s,.53,1.33,.083,'#fcffc3');
    }
    wheel(side,true);
    for(const s of [-1,1]){
      shell(Math.min(.5*s,1.10*s),Math.max(.5*s,1.10*s),.28,.63,-.62,.56,main,mid,dark);
      lineTo(1.11*s,.59,-.63,1.11*s,.59,.54,.086,accent);
      lineTo(1.12*s,.36,-.61,1.12*s,.36,.47,.048,main);
      face(c,hi,body(s*.59,.66,-.42),body(s*1.09,.61,-.51),body(s*1.09,.64,.38),body(s*.64,.77,.67));
    }
    const seat=body(0,0,.025);
    const head={...pose};
    if(v.lively) {
      const lag=clamp((a.yawRate||0)*.088,-.56,.56);
      head.lean=(pose.lean||0)+sn*1.07-lag;
      head.body=(pose.body||0)+sn*.7;
      head.tilt=(pose.tilt||0)+sn*.13-lag*.22;
      head.lift=(pose.lift||0)+a.squash*16;
      if(v.u)head.joy=true;
    }
    at(c,seat.x,seat.y,seat.k*.0095,()=>{
      head.profile=clamp((abs(angle)-.42)*1.48,0,1)*side;
      c.scale(1-abs(sn)*.14,1);
      rearDriver(c,car,r.catId,r.driver,head);
    },-ground-roll);
    // On a broadside the driver grips the wheel on the visible side.
    if(abs(sn)>.22) {
      c.save();
      c.globalAlpha*=clamp((abs(sn)-.22)*3,0,1);
      const grip=body(.45*side,1.05+side*steer*.074,.428);
      lineTo(.31*side,.87,.485,.52*side,1.18,.39,.082,ink);
      lineTo(.46*side,1.105,-.16,.58*side,.955,.14,.232,ink);
      lineTo(.46*side,1.105,-.16,.58*side,.955,.14,.153,main);
      lineTo(.58*side,.955,.14,.45*side,1.05+side*steer*.074,.428,.155,ink);
      oval(c,grip.x,grip.y,grip.k*.124,grip.k*.115,'#fff4d2',ink,1.5);
      c.restore();
    }
    // Sidepod, chevrons and a paw badge between the wheel arches.
    const flank=(y,d)=>body(1.14*side,y,d);
    face(c,main,flank(.21,-.63),flank(.84,-.45),flank(.68,.42),flank(.21,.61),ink);
    face(c,hi,flank(.84,-.45),body(.79*side,.94,-.32),body(.82*side,.77,.42),flank(.68,.42),ink);
    face(c,dark,flank(.23,-.63),flank(.36,-.57),flank(.49,.57),flank(.21,.61));
    for(const d of [-.42,-.26]){
      face(c,accent,flank(.69,d),flank(.68,d+.087),flank(.34,d+.258),flank(.34,d+.18));
    }
    const badgePos=flank(.47,.21);
    if(abs(sn)>.27)at(c,badgePos.x,badgePos.y,badgePos.k,()=>{
      c.scale(abs(sn),1);
      oval(c,0,0,.2,.2,ink);
      paw(c,0,0,.009,white);
    },-ground-roll);
    wheel(-side,false);
    shell(-.97,.97,.38,.78,-1.04,-.36,hi,main,dark);
    wheel(side,false);
    shell(-.93,.93,.15,.33,-1.24,-.82,'#586581','#1b233c','#11182e');
    shell(-1,1,.32,.67,-1.23,-.92,main,mid,dark);
    for(const s of [-1,1]) {
      lineTo(s*.4,.51,-1.25,s*.84,.51,-1.25,.179,ink);
      lineTo(s*.4,.51,-1.27,s*.84,.51,-1.27,.112,light?'#fffd99':'#ff3931');
      lineTo(s*.42,.54,-1.28,s*.83,.54,-1.28,.033,light?white:'#ffb774');
      lineTo(s*.59,.62,-.88,s*.7,.958,-1.1,.091,ink);
      const pipe=body(s*.62,.226,-1.29);
      oval(c,pipe.x,pipe.y,pipe.k*.15,pipe.k*.118,'#0c1531','#a3b1c4',pipe.k*.036);
    }
    const plate=body(0,.473,-1.256);
    at(c,plate.x,plate.y,plate.k*.0101,()=>{
      c.scale(Math.max(.34,cs),1);box(c,-29,-16,58,32,5,'#fff6d9',ink,3);
      badge(c,car.number,0,1,25,'#132346');
    },-ground-roll+angle*.29);
    shell(-1.14,1.14,.882,1.004,-1.214,-.897,hi,main,dark);
    lineTo(-1.03,1.014,-1.22,1.03,1.014,-1.22,.026,accent);
    for(const s of [-1,1]) {
      const r0=1.12*s;
      shell(r0-.05,r0+.05,.806,1.11,-1.26,-.838,main,mid,dark);
    }
    const mark=body(0,.95,-1.24);
    paw(c,mark.x,mark.y,mark.k*.0067,accent);
    if(!v.lively)return;
    exhaustJet(c,r,v,body,world);
    if(r.bump>.44)for(let i=0;i<6;i++){
      const t=TAU*i/6+r.elapsed*3;
      star(c,center.x+center.k*1.43*cos(t),center.y-center.k*(1.84+.34*sin(t)),center.k*.146,yellow);
    }
  }

  function paintSpeed(c,r,v) {
    if(!v.lively)return;
    const k=v.pull+v.kick*.5;
    if(k<.18)return;
    const x=v.w/2+v.aim*v.f*.3,y=v.h*.46;
    for(let i=0;i<32;i++){
      const a=i*TAU/32, u=wrap(r.elapsed*1.98+i*.2817,1);
      const length=.03+.12*k;
      const size=.38+.38*u,dx=cos(a)*v.w,dy=sin(a)*v.h;
      c.globalAlpha=clamp(k*.48,0,1)*(1-u);
      line(c,i%4?'#ecffff':'#66eaff',1+k*u*2.5,x+dx*size,y+dy*size,
        x+dx*(size+length),y+dy*(size+length));
    }
    c.globalAlpha=1;
  }

  function tyreWake(c,r,v,world) {
    const a=r.pilot,land=clamp((a.landing-.42)/.26,0,1);
    const t=r.elapsed;
    const charging=a.peak===2?'#ffb31e':a.peak?'#41eeff':'#ffeda2';
    if(a.airborne)return;
    for(const s of [-1,1]) {
      const p=world(s*1.064,0,rearAxle);
      if(v.classic && a.side) {
        const end={...p,x:p.x-p.k*(r.vx||0)*.13,y:p.y+p.k*2};
        beam(c,p,end,.32,'#111d3978');
        beam(c,p,end,.078,charging);
      } else if(!v.classic && a.tracks.length) {
        // Deposit marks at the actual rear contact patches. A hard flick
        // describes an arc, then leaves the tracks behind as grip returns.
        let prev=a.side?p:null, last=r.d;
        for(let i=a.tracks.length-1;i>=0;i--){
          const mark=a.tracks[i],cs=cos(mark.yaw),sn=sin(mark.yaw);
          const d=mark.d+pivot+(rearAxle-pivot)*cs-s*1.064*sn;
          const x=mark.x+(rearAxle-pivot)*sn+s*1.064*cs;
          const end=v.at(d).at(x,.01);
          if(prev && last-mark.d<1.4) {
            c.globalAlpha=clamp(1-(r.d-mark.d)/7,0,1);
            beam(c,prev,end,.32,'#101932ac');
            beam(c,prev,end,.072,mark.peak===2?'#ffbb2c':mark.peak?'#59faff':'#ffeda2');
          }
          last=mark.d;
          prev=end;
        }
        c.globalAlpha=1;
      }
      if(!a.side&&!land&&abs(r.x)<=ROUGH)continue;
      for(let i=0;i<14;i++) {
        const u=wrap(t*2.46+i*.421,1),f=s*(.3+.16*sin(i*4));
        const x=p.x+p.k*u*(f*3-r.yaw*.92),y=p.y+p.k*u*(.28+sin(i*7)*.46+u*.71);
        c.globalAlpha=(1-u)*(land||.74);
        if(i%2)oval(c,x,y,p.k*(.1+.29*u),p.k*(.087+.19*u),abs(r.x)>ROUGH?'#ffdc93af':'#d4f2ffba');
        else {
          line(c,charging,p.k*.056,x,y,x+p.k*f*.52,y+p.k*.18);
          if(a.peak)star(c,x,y,p.k*.097,white);
        }
      }
      c.globalAlpha=1;
    }
  }

  function exhaustJet(c,r,v,body,world) {
    const a=r.pilot,t=r.elapsed;
    if(r.boost)for(const s of [-1,1]) {
      const p=body(s*.62,.226,-1.31);
      const hot=a.nitro>0;
      const size=.82+v.kick*.68+(hot?.44:0)+.1*sin(t*53+s);
      const len=p.k*size;
      const slope=-r.yaw*.79+s*.18;
      at(c,p.x,p.y,p.k,()=>{
        const g=c.createRadialGradient(0,0,0,0,0,.41);
        g.addColorStop(0,white);g.addColorStop(.44,hot?'#42efffcc':'#ffaa33ba');g.addColorStop(1,'#448bff00');
        oval(c,0,0,.41,.41,g);
      });
      for(let i=0;i<3;i++){
        const rad=p.k*[.177,.12,.063][i];
        const dy=len*[1,.76,.49][i];
        const dx=dy*slope;
        c.beginPath();
        c.moveTo(p.x-rad,p.y);
        c.quadraticCurveTo(p.x+dx*.32-1.5*rad,p.y+dy*.42,p.x+dx,p.y+dy);
        c.quadraticCurveTo(p.x+dx*.45+1.62*rad,p.y+dy*.46,p.x+rad,p.y);
        c.fillStyle=i===2?'#ffffed':hot?i?'#3bfaff':'#156affba':i?'#fff378':'#ff753dbd';
        c.fill();
      }
      for(let i=0;i<6;i++) {
        const u=wrap(t*3.1+i*.161,1),x=p.x+len*(slope*u+.29*sin(i*4));
        line(c,i%2?'#7fe9ff':'#fffbd2',1.45,x,p.y+u*len,x+slope*len*.16,p.y+(u+.16)*len);
      }
    }
    const age=t-a.ringAt;
    if(age>=0&&age<.78) {
      const p=world(0,1.46,0);
      for(let i=0;i<20;i++) {
        const k=i*TAU/20;
        star(c,p.x+p.k*(1+4*age)*sin(k),p.y+p.k*(1+3*age)*cos(k),p.k*.16*(1-age),i%2?white:yellow);
      }
    }
  }
  function setText(id, value) {
    const node = $(id);
    const text = String(value);
    if (node.textContent !== text) node.textContent = text;
  }

  function roadGuide(r) {
    const h=r.pilot;
    if (abs(r.d-h.guideAt)<3) return h.guide;
    h.guideAt=r.d;
    let guide=null;
    for (let m=0;m<=102 && r.d+m<r.total;m+=3) {
      const bend=position(r.track,r.d+m).bend;
      if(abs(bend)<.31 || (h.paidSide===Math.sign(bend) && r.d+m-h.paidAt<145)) continue;
      let peak=abs(bend);
      for (let i=3;i<36;i+=3) peak=Math.max(peak,Math.sign(bend)*position(r.track,r.d+m+i).bend);
      guide={side:Math.sign(bend),metres:m,sharp:peak>.83};
      break;
    }
    h.guide=guide;
    return guide;
  }

  function jetReady(h) {
    return h.airborne&&!h.airUsed || h.landing>0 || h.pulse>0;
  }

  function roadHud(r) {
    const h=r.pilot, drift=$('drift'), jet=$('tap-jet');
    const available=jetReady(h);
    const air=h.airborne&&!h.airUsed, land=h.landing>0;
    const amber=h.pulse===2 || h.second;
    const urgent=h.side && h.held>1.3;
    const caught=h.counter>=.042 && canStraighten(h);
    const cue=roadGuide(r);
    const name=air?tr('空中喷','Air'):land?tr('落地喷','Land'):h.second?tr('再喷','Again'):
      h.pulse===2?tr('双喷','Double'):tr('小喷','Jet');
    const bank=floor(r.energy/50);
    const burst=h.nitro>0;
    setText('jet-name',name);
    setText('bottles','N₂O ×'+bank);
    jet.classList.toggle('armed',available);
    jet.classList.toggle('double',amber);
    if(jet.getAttribute('aria-disabled')!==String(!available)) jet.setAttribute('aria-disabled',String(!available));
    if (available && !reduced.matches) {
      const left=air?1-(r.elapsed-h.takeoff)/h.airtime:land?h.landing/.68:
        (h.windowEnd-r.elapsed)/(h.second ? .74:1.05);
      jet.style.setProperty('--left',String(clamp(left,0,1)));
    }
    const boost=document.querySelector('[data-control="boost"]');
    boost.classList.toggle('charged',bank>0 && h.nitro<=.38);
    boost.classList.toggle('firing',burst);
    const phase=urgent?'miss':h.peak===2?'gold':h.peak===1?'blue':h.side?'charge':'idle';
    if (drift.dataset.phase!==phase) drift.dataset.phase=phase;
    drift.classList.toggle('urgent',Boolean(urgent));
    drift.style.setProperty('--slip',String(clamp(h.arc/.4,0,1)));
    if(drift.dataset.queued!=='false') drift.dataset.queued='false';
    drift.classList.remove('gold-paws');
    if(!drift.querySelector('kbd').textContent.includes('Shift')) drift.querySelector('kbd').textContent='Shift';
    setText('drift-title',urgent?tr('快松手','Release'):h.peak===2?
      caught?tr('松开','Release'):tr('反打','Counter'):
      h.peak?tr('可小喷','Ready'):h.side?tr('入弯','Sliding'):tr('漂移','Drift'));
    const nav=$('next-turn');
    nav.hidden=!!r.countdown || r.elapsed<GO_TIME || !cue;
    if (!nav.hidden) {
      const arrow=cue.side===1?'↱':'↰';
      setText('turn-arrow',arrow);
      setText('turn-dist',cue.metres>6?Math.ceil(cue.metres/5)*5+' m':cue.sharp?tr('急弯','Tight'):tr('入弯','Turn'));
      nav.classList.toggle('sharp',cue.sharp);
    }
    const hint=$('drive-prompt');
    let tip='',tone='';
    if (r.countdown>0 || r.elapsed<GO_TIME) tip='';
    else if (r.v<0) tip=tr('倒车 · 松开刹车前进','Reverse · release brake');
    else if (abs(r.x)>ROUGH) tip=r.x>0?tr('← 向左回赛道','← Back to road'):tr('向右回赛道 →','Back to road →');
    else if (available) {
      const next=air||land?name:h.pulse===2?tr('双喷 ×2','Double ×2'):h.second?tr('再喷一次','Again'):name;
      tip='W  '+next;
      tone=amber?'gold':'sky';
    } else if (h.side) {
      const reverse=h.side>0?'←':'→';
      if(urgent) { tip=tr('松开 Shift','Release Shift'); tone='warn'; }
      else if (h.peak===2) {
        tone='gold';
        tip=caught?tr('松开 Shift','Release Shift'):reverse+tr(' 轻反打',' Counter');
      } else if (h.peak===1) {tip=tr('松开小喷 · 按住蓄金','Jet now · Hold for gold');tone='sky';}
      else if(h.side*position(r.track,r.d).bend<-.15) {tip=tr('反向了','Wrong side');tone='warn';}
    } else if (r.elapsed<h.until) {
      tip=h.award;tone=r.flash===2?'gold':'';
    } else if (cue && cue.metres<Math.max(13,r.v*.38) && r.v>15 && (r.training||!h.exits)) {
      tip=(cue.side>0?'→':'←')+'  +  Shift';
    }
    if (r.track===skyBay && !r.countdown) {
      const distance=wrap(r.d,1080);
      if(r.elapsed-h.ringAt<.72) {
        tip=tr('穿环 +25','Ring +25')+(available?'  ·  W':'');
        tone='gold';
      } else if(r.elapsed-h.waveAt<.52 && !h.side && !available) {
        tip=h.waves===3?tr('满潮加速！','Tidal boost!'):tr('海流 ','Wave ')+h.waves+' / 3';
        tone='sky';
      } else if(!tip && !h.side && distance>395 && distance<445) {
        tip=tr('外侧海流 →','Tide lane →');
        tone='sky';
      } else if(!tip && !h.side && distance>116 && distance<165) {
        tip=tr('对准桥心跳台','Aim for the centre');
      }
    }
    hint.hidden=!tip;
    if (tip) {
      setText('drive-prompt',tip);
      hint.dataset.tone=tone;
    }
    setText('training-line',r.training&&!tip?
      h.side?(h.line>=.12?tr('保持 Shift，松方向','Keep Shift, ease off steering'):tr('向弯心转向','Steer into the bend')):h.doubles?tr('双喷 × ','Double × ')+h.doubles:h.exits?tr('反打后松开，点两次 W','Counter · release · W twice'):tr('顺着弯道按 Shift','Drift with the bend'):'');
  }

  function school() {
    showPanel('school',tr('驾驶训练','Driving school'));
    const lead=el('div','coach-bay');
    const art=bitmap(304,178,c=>preview(c,prefs.track,304,178));
    const words=el('div');
    words.append(el('b','',nameOf(tracks[prefs.track])),el('p','',tr('单人一圈，训练不写入战绩。','One solo lap. No records.')));
    lead.append(art,words);
    content.append(lead);
    if(!prefs.track)content.append(el('p','center',tr('桥心跳台穿环加 25 点氮气。海底弯道走内线更短，走外线连过三道蓝色箭头能加速。','Jump through the centre ring for 25 charge. Cut inside the tunnel, or hit all three outer arrows to boost.')));
    const moves=[
      [tr('顺弯起漂','Slide into the bend'),tr('顺弯转向并按住 Shift，车尾甩开后松方向键。继续按住 Shift 维持侧滑。','Steer into the bend with Shift. Ease off steering and keep Shift held to slide.')],
      [tr('反打回正','Catch the tail'),tr('看到金色箭头，轻点反方向再松开 Shift。','At the gold arrow, steer briefly against the slide and release Shift.')],
      [tr('出弯双喷','Double jet'),tr('提示亮起时点 W，看到「再喷」再点一次。半管氮气可按空格加速。','Tap W on cue, then W again. Press Space with half a tank for nitro.')]
    ];
    moves.forEach(([title,detail],i)=>{
      const card=el('div','coach-step'),text=el('div');
      text.append(el('b','',title),el('p','',detail));
      card.append(el('strong','','0'+(i+1)),text);
      content.append(card);
    });
    buttons(button(tr('道具图鉴','Item guide'),'secondary',()=>guide()),
      button(tr('开始练习','Practice'),'primary',()=>start(null,false,false,true)));
  }

  function completeDrill(r) {
    const h=r.pilot;
    r.result={valid:false};
    showPanel('result',tr('训练完成','Lap complete'));
    row(nameOf(r.track),shortTime(round(r.elapsed*1000)));
    row(tr('有效出弯','Clean exits'),String(h.exits));
    row(tr('双喷','Double jets'),String(h.doubles));
    row(tr('氮气延续','Nitro links'),String(h.links));
    row(tr('空中喷与落地喷','Air and landing'),String(h.airJets));
    if(r.track===skyBay)row(tr('穿环 / 满潮加速','Rings / Tidal boosts'),h.rings+' / '+h.runs);
    const tip=h.doubles?tr('双喷成功！试着在氮气加速时衔接出弯。','Double jet! Try linking one with nitro.'):
      h.exits?tr('试试在金色箭头时反打，松开 Shift 后连续点两次 W。','Countersteer at gold, release Shift and tap W twice.'):
      tr('进弯前靠外，向弯心转向并按住 Shift。','Start wide, steer into the bend and hold Shift.');
    content.append(el('p','center',tip));
    buttons(button(tr('回到车库','Garage'),'secondary',returnHome),
      button(tr('再练一圈','One more'),'primary',()=>start(null,false,false,true)));
    content.querySelector('.primary').focus({preventScroll:true});
  }

  function slipHud(r) {
    const meter=$('drift');
    const phase = r.locked ? 'miss' : goldReady(r) ? 'gold' : r.skid>=slipGold ? 'assist' : r.skid>=slipBlue ? 'blue' :
      r.skid ? 'charge' : r.flashEnd>r.elapsed ? (r.flash===2 ? 'jet' : 'mini') : r.recover>0 ? 'wait' :
      inputs.drift && !r.countdown ? 'turn' : 'idle';
    const urgent=r.skid>=slipWarn;
    const queued=String(Boolean(r.nextTurn && inputs.drift && r.recover>0));
    const combo=String(r.goldChain);
    if (meter.dataset.phase!==phase || meter.classList.contains('urgent')!==urgent ||
        meter.dataset.queued!==queued || meter.dataset.combo!==combo) {
      meter.dataset.phase=phase;
      meter.dataset.queued=queued;
      meter.dataset.combo=combo;
      meter.classList.toggle('gold-paws',r.goldChain>=3);
      const hint=meter.querySelector('kbd');
      if (r.goldChain) hint.replaceChildren(icon('paw'),'×'+combo);
      else hint.textContent='Shift';
      meter.classList.toggle('urgent',urgent);
      const states={
        idle:tr('漂移','Drift'),turn:r.items ? tr('换道起漂','Change lane') : tr('转向入弯','Steer'),charge:tr('蓄力','Hold'),
        blue:tr('松开小喷','Release'),gold:tr('松开强喷','Release!'),miss:tr('过头啦','Too late'),
        assist:r.items ? tr('换道变金','Switch lane') : tr('转向变金','Steer'),
        jet:r.goldChain>=2 ? tr('连金 × ','Gold × ')+combo : tr('强喷！','Super!'),
        mini:tr('小喷！','Boost!'), wait:tr('回正','Reset')
      };
      setText('drift-title',urgent ? tr('快松手！','Let go!') : queued==='true' ? tr('接漂就绪','Queued') : states[phase]);
    }
    const fill=r.recover && r.recoverSpan && !r.locked ? 1-r.recover/r.recoverSpan : r.skid/slipLimit;
    meter.style.setProperty('--slip',clamp(fill,0,1).toFixed(3));
  }

  function updateHud() {
    const r = race;
    if(r.pilot) roadHud(r);
    else slipHud(r);
    const duringStart = r.countdown > 0;
    const firstMoment = !duringStart && r.elapsed < GO_TIME;
    const waitingForGas = !r.items && !prefs.auto && r.elapsed > 1 && r.v === 0;
    game.classList.toggle('show-hint', duringStart || waitingForGas);
    const phase = launchPhase(r);
    const launched = r.launched && (duringStart || firstMoment);
    game.classList.toggle('starting', duringStart || firstMoment);
    $('count').classList.toggle('launch', phase === 'now' || launched);
    setText('count', launched ? tr('弹射！', 'BOOST!') : phase === 'now' ? tr('踩！', 'NOW!')
      : duringStart ? Math.ceil(r.countdown) : firstMoment ? 'GO!' : '');
    const lights = $('lights');
    const showLights = duringStart && r.countdown <= launchArm;
    if (lights.hidden === showLights) lights.hidden = !showLights;
    if (showLights) {
      if (phase !== lights.dataset.phase) {
        lights.dataset.phase = phase;
        lights.style.setProperty('--target', (1-launchWindow/launchArm)*100+'%');
      }
      if (phase === 'ready' || phase === 'now') {
        lights.style.setProperty('--progress', (1-r.countdown/launchArm)*100+'%');
      }
    }
    if (!prefs.trial) setText('place', r.rank);
    setText('timer', shortTime(r.elapsed * 1000));
    if (r.items) {
      itemHud(r);
      return;
    }
    setText('hint',duringStart ? (prefs.auto
      ? tr('← → 转向　Shift 漂移　W 小喷','Steer ← →  ·  Drift Shift  ·  Jet W')
      : tr('↑ 油门　← → 转向　Shift 漂移','↑ gas · ← → steer · Shift drift'))
      : waitingForGas ? tr('按住 ↑ 或油门起步','Hold ↑ or gas to start') : '');
    if (duringStart && r.countdown <= 1.65) {
      setText('hint', r.launched ? tr('弹射就绪', 'Launch ready') : r.launchAttempt
        ? tr('早了一点，正常起步', 'Too early · normal start')
        : tr('看到「踩！」按空格或点闪电', 'Press Space or tap ⚡ on NOW!'));
    }
    setText('callout',firstMoment || r.pilot?.side ? '' : r.messageUntil>r.elapsed ? r.message
      : r.draft>.8 && !r.boost && r.energy<100 ? tr('跟车充能','Slipstream') : '');
    setText('field', prefs.trial ? '' : '/6');
    setText('lap', r.training ? tr('驾驶训练','Practice') : prefs.trial ? tr('计时赛', 'Time trial') : tr('圈数 ', 'Lap ') + r.lap + ' / ' + laps());
    setText('speed',round(abs(r.v)*3.6));
    setText('fish-count', r.fish);
    const samples = r.ghost?.ghost;
    $('delta').hidden = !samples;
    if (samples) {
      const i = Math.min(floor(r.d / 6), samples.length - 2);
      const reference = lerp(samples[i][0], samples[i+1][0], r.d / 6 - i);
      const gap = round((r.elapsed - reference / 1000) * 100) / 100;
      setText('delta', (gap > 0 ? '+' : '') + gap.toFixed(2) + ' s');
      $('delta').classList.toggle('ahead', gap <= 0);
    }
    $('energy-bar').style.width = r.energy + '%';
    $('energy-bar').classList.toggle('ready', r.energy >= 50);
    if (!r.pilot) document.querySelector('[data-control="boost"]').classList.toggle('charged',r.energy>=50 && !r.boost);
  }

  // Original, locally synthesized arrangements. Pitches are MIDI note
  // numbers. Zero means rest. No audio files, microphones or remote assets.
  const music = [
    {
      zh: '海盐汽水', en: 'Sea Soda', bpm: 126, wave: 'triangle',
      roots: [48, 43, 45, 41, 48, 43, 41, 43],
      lead: [
        76,0,79,81,0,79,76,72, 74,0,71,74,0,79,78,0,
        76,0,72,76,81,0,84,81, 79,77,0,72,0,69,72,74,
        76,79,84,0,0,83,81,79, 74,0,79,0,71,74,76,0,
        77,0,76,72,69,72,77,81, 79,0,74,0,71,74,79,0
      ]
    },
    {
      zh: '花见小调', en: 'Petal Waltz', bpm: 109, wave: 'sine', meter: 6,
      roots: [50, 45, 47, 43, 42, 47, 40, 45, 50, 45, 47, 43, 40, 45, 50, 45],
      lead: [
        78,81,0,78,76,74, 73,0,69,0,76,78, 71,0,74,78,0,81, 79,0,78,76,74,0,
        69,73,78,0,81,0, 83,0,78,0,74,71, 76,0,79,78,76,71, 73,0,69,0,0,0,
        78,81,86,0,81,78, 76,0,73,0,76,78, 83,0,81,78,74,0, 79,83,0,81,79,78,
        76,79,83,0,86,0, 85,0,81,0,76,73, 74,0,78,81,0,0, 76,0,0,69,73,76
      ]
    },
    {
      zh: '午夜电台', en: 'Night FM', bpm: 142, wave: 'square',
      roots: [40, 40, 36, 38, 40, 43, 45, 38],
      lead: [
        64,0,71,76,0,67,0,71, 0,76,0,79,78,0,71,0,
        72,0,67,0,76,0,67,72, 74,69,0,74,0,78,0,69,
        64,0,71,0,79,78,0,76, 67,0,74,0,79,0,83,81,
        81,76,72,0,69,0,76,0, 74,0,69,74,78,0,66,0
      ]
    },
    // Keep the original four storage indices, including silence at index 3.
    { zh: '关闭配乐', en: 'Music off' },
    {
      zh: '铅笔舞步', en: 'Pencil Pop', bpm: 134, wave: 'sine', mallet: true,
      roots: [46, 41, 43, 39, 46, 43, 39, 41, 43, 39, 41, 46],
      lead: [
        70,74,0,77,0,74,77,0, 72,0,69,0,72,77,0,72,
        74,0,79,0,0,74,70,67, 70,75,0,70,0,67,0,0,
        82,0,77,74,0,77,0,74, 79,0,74,70,0,74,79,0,
        75,77,0,79,82,0,79,75, 77,0,72,0,0,69,72,0,
        67,0,70,74,0,79,77,74, 75,0,0,70,75,79,0,75,
        72,77,0,81,0,77,75,72, 74,0,70,0,0,0,65,69
      ]
    },
    { zh: '跟随赛道', en: 'Track mix' }
  ];
  const songIndex = index => index === 5 ? [0, 1, 2, 4][prefs.track] : index;

  const audio = (() => {
    let ctx, output, scoreBus, effectBus, noise, engine, engineGain, beatTimer;
    let roadNoise,airFilter,airGain;
    let step = 0, next = 0;
    const hz = n => 440 * 2 ** ((n - 69) / 12);
    function open() {
      if (prefs.mute) return false;
      try {
        if (!ctx) {
          ctx = new AudioContext();
          noise = ctx.createBuffer(1, floor(ctx.sampleRate * .3), ctx.sampleRate);
          const values = noise.getChannelData(0);
          // Noise for tyres and percussion is independent of the supply layout.
          let seed = 114;
          for (let i = 0; i < values.length; i++) {
            seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
            values[i] = seed / 2147483648 - 1;
          }
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        if (!output) {
          output = ctx.createGain();
          output.gain.value = .66;
          output.connect(ctx.destination);
          scoreBus = ctx.createGain();
          effectBus = ctx.createGain();
          scoreBus.gain.value = prefs.musicVolume / 100;
          effectBus.gain.value = prefs.fxVolume / 100;
          scoreBus.connect(output);
          effectBus.connect(output);
        }
        return true;
      } catch { return false; }
    }

    function mix() {
      if (!output) return;
      scoreBus.gain.setTargetAtTime(prefs.musicVolume / 100, ctx.currentTime, .018);
      effectBus.gain.setTargetAtTime(prefs.fxVolume / 100, ctx.currentTime, .018);
    }

    function note(frequency, duration, volume, type = 'sine', time = ctx.currentTime, end, bus = effectBus) {
      const voice = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
      if (type === 'noise') voice.buffer = noise;
      else {
        voice.type = type;
        voice.frequency.setValueAtTime(frequency, time);
        if (end) voice.frequency.exponentialRampToValueAtTime(end, time + duration);
      }
      const amp = ctx.createGain();
      amp.gain.setValueAtTime(0, time);
      amp.gain.linearRampToValueAtTime(volume, time + .008);
      amp.gain.exponentialRampToValueAtTime(.0001, time + duration);
      voice.connect(amp).connect(bus);
      voice.start(time);
      voice.stop(time + duration + .02);
    }

    function schedule(song) {
      if (!scoreBus) return;
      const beat = 30 / song.bpm, bar = song.meter || 8;
      const sound = (f, d, volume, wave, time, end) => note(f, d, volume, wave, time, end, scoreBus);
      // Skip past beats after a slow frame. Never play a whole bar at once.
      if (next < ctx.currentTime - beat) {
        const skipped = floor((ctx.currentTime - next) / beat);
        step += skipped;
        next += beat * skipped;
      }
      next = Math.max(next, ctx.currentTime);
      while (next < ctx.currentTime + .12) {
        const i = step % song.lead.length, slot = i % bar;
        const n = song.lead[i], root = song.roots[floor(i / bar)];
        const t = next + (song.mallet && slot % 2 ? beat * .16 : 0);
        if (n) {
          if (song.mallet) {
            sound(hz(n), beat * 1.35, .145, 'sine', t);
            sound(hz(n) * 2.7, .067, .043, 'sine', t);
          } else {
            sound(hz(n), beat * (bar === 6 ? 2.3 : 1.65), song.wave === 'square' ? .042 : .12, song.wave, t);
            sound(hz(n), beat * .96, .025, 'sine', t + beat * .75);
          }
        }
        if (bar === 6) {
          if (slot === 0) {
            sound(hz(root), beat * 3, .17, 'triangle', t);
            sound(110, .15, .08, 'sine', t, 46);
          } else if (slot % 2 === 0) {
            sound(hz(root + 12), beat * 1.7, .064, 'triangle', t);
            sound(hz(root + 19), beat * 1.6, .06, 'sine', t);
            sound(0, .13, .026, 'noise', t);
          }
        } else if (song.mallet) {
          if (slot === 0 || slot === 3 || slot === 4 || slot === 7) {
            sound(hz(root + (slot === 4 ? 7 : 0)), beat * 1.88, .17, 'triangle', t);
          }
          if (slot % 4 === 0) sound(128, .15, .17, 'sine', t, 52);
          if (slot % 4 === 2) sound(504, .082, .072, 'triangle', t, 293);
          if (slot % 2) sound(0, .05, .035, 'noise', t);
        } else if (slot % 2 === 0) {
          sound(hz(root + (slot === 6 ? 7 : 0)), beat * 1.75, .145, 'triangle', t);
          sound(148, .128, .18, 'sine', t, 43);
          if (slot % 4 === 2) sound(0, .098, .067, 'noise', t);
        } else {
          sound(hz(root + 19), beat * .77, .045, 'triangle', t);
          sound(0, .035, .032, 'noise', t);
        }
        next += beat;
        step++;
      }
    }

    function stop() {
      clearInterval(beatTimer);
      if (roadNoise) {
        roadNoise.stop(ctx.currentTime+.06);
        roadNoise=airFilter=airGain=null;
      }
      if (engine) { engine.stop(ctx.currentTime + .06); engine = null; engineGain = null; }
      if (output) {
        output.gain.setTargetAtTime(0, ctx.currentTime, .012);
        output = scoreBus = effectBus = null;
      }
    }

    function play(index, racing = false, elapsed = 0) {
      stop();
      if (!open()) return false;
      const song = music[songIndex(index)];
      if (song.lead && prefs.musicVolume) {
        const beat = 30 / song.bpm;
        step = Math.ceil(elapsed / beat);
        next = ctx.currentTime + .025 + step * beat - elapsed;
        schedule(song);
        beatTimer = setInterval(() => schedule(song), 70);
      }
      if (racing && prefs.effects && prefs.engine) {
        engine = ctx.createOscillator();
        engine.type = 'triangle';
        engineGain = ctx.createGain();
        engineGain.gain.value = .012;
        engine.frequency.value = 40;
        engine.connect(engineGain).connect(effectBus);
        engine.start();
        if(race?.pilot) {
          roadNoise=ctx.createBufferSource();
          roadNoise.buffer=noise;
          roadNoise.loop=true;
          airFilter=ctx.createBiquadFilter();
          airFilter.type='bandpass';
          airFilter.Q.value=.86;
          airGain=ctx.createGain();
          airGain.gain.value=0;
          roadNoise.connect(airFilter).connect(airGain).connect(effectBus);
          roadNoise.start();
        }
      }
      return true;
    }

    function rev(speed) {
      if (!engine) return;
      const h=race?.pilot;
      const pace=abs(speed);
      const pitch=46+pace*1.05+(pace%15)*2.8+(h?.airborne?26:0);
      if(h && roadNoise) {
        const slide=Math.min(.94,abs(race.yaw-h.travel));
        const tunnel=race.track===skyBay && wrap(race.d,1080)>432 && wrap(race.d,1080)<540;
        const wind=clamp((pace-21)/48,0,1);
        const boost=h.kick*.044;
        airFilter.frequency.setTargetAtTime(290+470*wind+1110*slide+boost*11500,ctx.currentTime,.043);
        airFilter.Q.setTargetAtTime(h.side?2.2:.86,ctx.currentTime,.06);
        airGain.gain.setTargetAtTime((wind*.035+slide*.12+boost)*(tunnel?1.32:1),ctx.currentTime,.048);
      }
      engine.frequency.setTargetAtTime(pitch, ctx.currentTime, .046);
      engineGain.gain.setTargetAtTime(speed > 1 ? .048 : .01, ctx.currentTime, .07);
    }

    function effect(kind, n) {
      if (!prefs.effects || !open()) return;
      const now = ctx.currentTime;
      if (kind === 'pick') {
        const pitch = [74, 77, 70, 81][n];
        if (!pitch) return;
        note(hz(pitch), .115, .105, 'triangle', now);
        note(hz(pitch + 7), .19, .105, 'sine', now + .055);
      }
      if (kind === 'use') {
        // Fizz and pops, a thrown ball, a cardboard clack, or a magnetic trill.
        if (n === 0) {
          note(0, .28, .06, 'noise');
          note(188, .51, .13, 'triangle', now, 1160);
          [410, 552, 830].forEach((f, i) => note(f, .102, .088, 'sine', now + .089 * i, f * 1.68));
        } else if (n === 1) {
          note(260, .19, .12, 'triangle', now, 902);
          note(891, .33, .105, 'sine', now + .14, 461);
        } else if (n === 2) {
          [0, .096].forEach((d, i) => {
            note(265 + i * 80, .17, .21, 'triangle', now + d, 94);
            note(0, .056, .05, 'noise', now + d);
          });
          note(698, .32, .075, 'sine', now + .15);
        } else if (n === 3) {
          [74, 81, 86, 89].forEach((p, i) => note(hz(p), .25, .106, 'sine', now + .067 * i));
        }
      }
      if (kind === 'blue') note(659, .19, .13, 'sine', now, 740);
      if (kind === 'gold') {
        note(988, .13, .108, 'sine', now);
        note(1319, .245, .134, 'sine', now + .055);
      }
      if (kind === 'late') note(481, .134, .108, 'triangle', now, 281);
      if (kind === 'mini' || kind === 'jet') {
        const strong = kind === 'jet';
        note(0, strong ? .26 : .18, .052, 'noise');
        if (strong && n === 3) {
          [81,86,90].forEach((p,i) => note(hz(p), .23, .105, 'sine', now + .11 + i * .075));
        }
        note(151, strong ? .52 : .32, .163, 'triangle', now, strong ? 1140 : 681);
        if (strong) note(332, .375, .098, 'sine', now + .078, 1370);
      }
      if(kind==='land') {
        note(115,.18,.173,'sine',now,36);
        note(0,.078,.061,'noise',now);
      }
      if (kind==='slide') {
        note(0,.23,.038,'noise');
        note(610,.24,.035,'triangle',ctx.currentTime,290);
      }
      if (kind === 'tick') note(493, .19, .17, 'triangle');
      if (kind === 'ready') note(662, .12, .13, 'triangle', ctx.currentTime, 886);
      if (kind === 'launch') {
        note(886, .1, .11, 'sine');
        note(1328, .17, .105, 'sine', ctx.currentTime + .063);
      }
      if (kind === 'lock') {
        note(515,.15,.13,'triangle',ctx.currentTime,350);
        note(515,.16,.11,'triangle',ctx.currentTime+.19,350);
      }
      if (kind === 'dodge' || kind === 'perfect') {
        note(710,.18,.10,'sine',ctx.currentTime,1210);
        if (kind === 'perfect') note(1140,.28,.12,'sine',ctx.currentTime+.11,1760);
      }
      if (kind === 'hit') note(790,.19,.13,'triangle',ctx.currentTime,220);
      if (kind === 'go') note(987, .36, .23, 'triangle');
      if (kind === 'fish') note(hz([84, 88, 91][(n - 1) % 3]), .17, .14, 'sine');
      if (kind === 'boost') note(190, .43, .115, 'triangle', ctx.currentTime, 1290);
      if (kind === 'bump') {
        note(165, .19, .19, 'triangle', ctx.currentTime, 53);
        note(0, .08, .095, 'noise');
      }
      if (kind === 'finish' || kind === 'lap') {
        const notes = kind === 'lap' ? [76, 79, 84] : [72, 76, 79, 84, 88, 91, 96];
        notes.forEach((pitch, i) => note(hz(pitch), .45, .15, 'triangle', ctx.currentTime + .081 * i));
      }
    }
    return { open, stop, play, effect, rev, mix };
  })();

  // Garage and dialogs. Dynamic text is always inserted as text nodes.
  let panelName = '';
  let resultsShownAt = -Infinity;
  let previewing = -1;
  let toastTimer;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#i-' + name);
    svg.setAttribute('aria-hidden', 'true');
    svg.append(use);
    return svg;
  }
  function label(node, text) {
    node.setAttribute('aria-label', text);
    node.title = text;
  }
  function button(text, className, onClick) {
    const b = el('button', className, text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }
  function row(key, value) {
    const line = el('div', 'row');
    line.append(el('span', '', key), el('strong', '', value));
    content.append(line);
  }
  function buttons(...list) {
    const group = el('div', 'buttons');
    group.append(...list);
    content.append(group);
  }
  function pressed(node, on) { node.setAttribute('aria-pressed', String(on)); }
  function options(key, list, onChange, render = value => value) {
    const group = el('div', 'choice-row');
    for (const value of list) {
      const b = button(render(value), 'choice', () => {
        prefs[key] = value;
        for (const other of group.children) pressed(other, other === b);
        onChange?.(value);
        changed();
      });
      pressed(b, prefs[key] === value);
      group.append(b);
    }
    content.append(group);
    return group;
  }
  function toggle(key, text, onChange) {
    const wrapper = el('label', 'toggle', text);
    const input = el('input');
    input.type = 'checkbox';
    input.checked = prefs[key];
    input.addEventListener('change', () => {
      onChange?.(input.checked);
      prefs[key] = input.checked;
      changed();
    });
    wrapper.append(input);
    content.append(wrapper);
  }
  function toast(message) {
    clearTimeout(toastTimer);
    $('toast').hidden = false;
    $('toast').textContent = message;
    toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3200);
  }
  function showSaveStatus(saved = false) {
    const retry = storageState === 'unsaved';
    const waiting = storageState === 'retrying' || slowWrite;
    const msg = saved ? tr('最新进度已保存。', 'Progress saved.')
      : retry ? tr('进度未保存，请在关窗前重试。', 'Unsaved progress. Retry before closing.')
      : storageState === 'failed' ? tr('未能读取存档，本次成绩只保留到关闭窗口。', 'Could not read your save. Results last until you close this window.')
      : storageState === 'full' ? tr('存档空间不足，最新进度未保存。', 'Storage full. New progress has not been saved.')
      : waiting ? tr('正在保存，请先别关窗。', 'Saving… Please keep this window open.')
      : storageState === 'memory' ? tr('当前为独立预览，关闭窗口后成绩会消失。', 'Standalone preview. Results last until you close the window.') : '';
    if (!msg) return;
    const records = $('records');
    records.classList.toggle('unsaved', retry || waiting);
    label(records, retry || waiting ? tr('我的战绩 · ','Records · ')+msg : tr('我的战绩','Records'));
    if (!panel.open) {
      toast(retry ? tr('未能保存，请在关窗前点「战绩」重试。', 'Save failed. Open Records to retry before closing.') : msg);
      return;
    }
    let note = $('save-note');
    if (!note) {
      note = el('div', 'center');
      note.id = 'save-note';
      note.setAttribute('role','status');
      if (panelName === 'records' && (waiting || retry)) content.prepend(note);
      else if (panelName === 'result' && (waiting || retry)) content.insertBefore(note, content.querySelector(':scope > .buttons'));
      else content.append(note);
    }
    note.textContent = msg;
    note.classList.toggle('saved',saved);
    if (retry) {
      note.append(button(tr('重试保存','Retry save'), 'link', () => {
        if (storageState !== 'unsaved' || writing) return;
        storageState = 'retrying';
        showSaveStatus();
        save();
      }));
    }
  }

  function showPanel(kind, title) {
    closeDrill?.();
    closeReplay?.();
    panelName = kind;
    if (kind === 'result') resultsShownAt = performance.now();
    content.replaceChildren();
    $('panel-title').textContent = title;
    $('close').hidden = kind === 'result';
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  function hidePanel() {
    closeDrill?.();
    closeReplay?.();
    if (panelName === 'driver') {
      if (prefs.car !== initialCar) rollIn = performance.now();
      garageLine='';
      waveHello(prefs.car !== initialCar ? 520 : 60);
    }
    if (panelName === 'music') {
      audio.stop();
      previewing = -1;
    }
    panelName = '';
    refreshChooser = null;
    panel.close();
    if (!garage.hidden) wakeShowroom();
    if (!journey.hidden) animateTrip();
  }
  function dismiss() {
    if (panelName === 'replay' && $('shot-back')) return $('shot-back').click();
    if (panelName === 'print-result' || panelName === 'replay') { hidePanel(); showResults(); }
    else if (panelName==='album') grandHub(true);
    else if (panelName === 'pause') resume();
    else if (panelName === 'result') returnHome();
    else if (panelName === 'erase') showRecords();
    else hidePanel();
  }

  function raceType(solo, n, items=false) {
    if(items) return tr('道具赛','Items');
    return solo ? tr('计时赛', 'Time trial')
      : tr('竞速赛 · ' + n + ' 圈', 'Race · ' + n + (n === 1 ? ' lap' : ' laps'));
  }

  function syncGarage() {
    $('car-name').textContent = nameOf(cars[prefs.car]);
    $('car-type').textContent = tr(...cars[prefs.car].type);
    label($('car'), tr('选择赛车与车手', 'Choose kart and cat') + ' · ' + nameOf(cars[prefs.car]));
    const driver = selectedPet();
    const waiting = prefs.usePet && petState === 'loading';
    const title = driverName(prefs.cat, driver);
    const status = waiting ? tr('桌宠上车中…', 'Loading pet…')
      : prefs.usePet && petState === 'error' ? tr('重试桌宠实拍', 'Retry pet photo')
      : driver ? title + ' · ' + portraitLabel(driver) : title;
    label($('driver'), tr('更换车手', 'Choose driver') + ' · ' + title);
    $('driver-name').textContent = status;
    $('driver-tag').hidden = !hasCamera;
    label($('driver-tag'), tr('选择车手', 'Choose driver') + ' · ' + status);
    $('start').disabled = waiting;
    $('cruise').disabled = waiting && (!trip || trip.cat === petSlot);
    $('passport').disabled = waiting;
    setText('cup-tag',tour.rounds.length ? tr('续赛 ','GP ')+(tour.rounds.length+1)+'/4' : tr('大奖赛','Cup'));
    setText('plate-code', cars[prefs.car].number);
    setText('plate-model', titleOfClub());
    const distance=club.metres>=1e7 ? round(club.metres/1000)+' km' : km(club.metres);
    const hearts=club.hearts>9999 ? Math.floor(club.hearts/1000)+'k' : club.hearts;
    setText('odometer', distance + '  ·  ♥ ' + hearts);
    $('odometer').title=km(club.metres)+' · ♥ '+club.hearts;
    setText('cruise-text', trip ? trip.hold ? tr('继续兜风','Resume') : clock(remaining())
      :prefs.items?tr('比赛图鉴','Guide'):tr('驾驶训练','Training'));
    $('mode-name').textContent = raceType(prefs.trial, laps(),prefs.items);
    const challenge=$('route-title');
    challenge.hidden=!prefs.items;
    if (prefs.items) {
      setText('route-title',progressText(prefs.track)+' ›');
      label(challenge,tr('车手证贴纸 · ','Pass stickers · ')+stickerTitle(prefs.track)+' · '+progressText(prefs.track));
      challenge.classList.toggle('collected',hasSticker(prefs.track));
    }
    setText('start-title',prefs.items?tr('道具开跑','Play!'):prefs.trial?tr('挑战计时','Time trial'):tr('竞速开跑','Race!'));
    $('song-name').textContent = nameOf(music[prefs.song]);
    $('best').textContent = shortTime(records[currentKey()]?.ms);
    $('mute').replaceChildren(icon(prefs.mute ? 'muted' : 'sound'));
    label($('mute'), prefs.mute ? tr('打开声音', 'Unmute') : tr('静音', 'Mute'));
    pressed($('mute'), prefs.mute);
    trackButtons.forEach((b, i) => {
      pressed(b, i === prefs.track);
      const sticker=b.querySelector('.sticker');
      if (sticker) sticker.hidden=!hasSticker(i);
    });
  }

  function changed(redraw = false) {
    if (redraw || panelName==='mode') garageLine='';
    syncGarage();
    if (redraw && !garage.hidden) showroom();
    save();
  }

  function initGarage() {
    markDriftZones($('drift'));
    document.documentElement.lang = english ? 'en' : 'zh-CN';
    for (const node of document.querySelectorAll('[data-label]')) label(node, tr(...node.dataset.label.split('|')));
    if (english) {
      for (const node of document.querySelectorAll('[data-en]')) node.textContent = node.dataset.en;
    }
    trackButtons.forEach((b, id) => {
      const track = tracks[id];
      const difficulty = tr(['入门', '进阶', '挑战', '进阶'][id], ['Easy', 'Medium', 'Hard', 'Medium'][id]);
      label(b, nameOf(track) + ' · ' + track.length + ' m · ' + difficulty);
      const check = el('span', 'check');
      check.append(icon('check'));
      const title = el('span', 'track-title', nameOf(track));
      const rating = el('span', 'rating');
      for (let n = 0; n < 3; n++) rating.append(el('i', n > (id === 3 ? 1 : id) ? 'empty' : ''));
      title.append(rating);
      b.append(check, title, stickerTile(id,true));
      b.onclick = () => {
        prefs.track = id;
        waveHello();
        changed(true);
      };
    });
    for (const [id, dir] of [['prev', -1], ['next', 1]]) {
      $(id).onclick = () => {
        rollIn = performance.now();
        waveHello(510);
        prefs.car = wrap(prefs.car + dir, cars.length);
        changed(true);
      };
    }
    $('mute').onclick = () => {
      prefs.mute = !prefs.mute;
      if (prefs.mute) audio.stop();
      else audio.effect('tick');
      changed();
    };
    $('car').onclick = $('driver').onclick = chooseDriver;
    $('driver-tag').onclick = () => {
      if (prefs.usePet && petState === 'error') loadPet();
      else chooseDriver();
    };
    $('music').onclick = chooseMusic;
    $('mode').onclick = configure;
    $('route-title').onclick = () => guide(1);
    $('records').onclick = showRecords;
    $('grand').onclick = () => grandHub();
    $('help').onclick = instructions;
    $('start').onclick = start;
    $('pause').onclick = pause;
    $('slot').onclick = () => { if (advanceToControl()) boost(); };
    $('skip-scene').onclick = showResults;
    $('close').onclick = dismiss;
    panel.addEventListener('cancel', e => {
      e.preventDefault();
      dismiss();
    });
    syncGarage();
    drawGarage();
  }

  let initialCar = 0;
  function chooseDriver() {
    initialCar = prefs.car;
    showPanel('driver', tr('赛车与车手', 'Karts and drivers'));
    const details = el('p', 'center');
    function updateDetails() {
      const car = cars[prefs.car];
      const type = tr(...car.type);
      const extra = [
        tr('起步、过弯和极速均衡', 'Balanced handling'),
        prefs.items?tr('起步快，换道灵活','Quick launch and lane changes'):tr('转向更快，小鱼多充 2%','Quick turns, +2% per fish'),
        prefs.items?tr('巡航快，换道稍慢','Fast cruise, slower steering'):tr('直道最快，入弯记得减速','Fast on straights, brake early')
      ];
      details.textContent = type + ' · ' + round(car.top * 3.6) + ' km/h · ' + extra[prefs.car];
    }
    function refresh() {
      for (const [i, b] of [...carOptions.children].entries()) {
        const { c, w, h } = surface(b.querySelector('canvas'));
        const k = Math.min(w / 485, h / 333);
        at(c, w / 2 - 242 * k, (h - k * 330) / 2, k, () => showcase(c, i, prefs.cat, false));
      }
      for (const [i, b] of [...catOptions.children].entries()) {
        pressed(b, !selectedPet() && i === prefs.cat);
        const { c, w, h } = surface(b.querySelector('canvas'));
        const k = Math.min(w / 210, h / 170);
        at(c, w / 2, h * .59, k, () => catHead(c, i));
      }
      const waiting = petState === 'loading';
      pressed(petButton, !!selectedPet());
      petButton.disabled = !pet;
      refreshButton.disabled = waiting;
      petName.textContent = pet?.name || petTitle();
      petStatus.textContent = pet ? portraitLabel(pet) + (selectedPet() ? tr(' · 已上车', ' · Driving') : tr(' · 点此上车', ' · Pick driver'))
        : waiting ? tr('正在实拍…', 'Taking photo…') : hasCamera ? tr('暂时无法实拍', 'Photo unavailable') : tr('需要 KuroCat 客户端', 'Requires KuroCat');
      thumbnail.hidden = !pet;
      placeholder.toggleAttribute('hidden', !!pet);
      if (pet) {
        const { c, w, h } = surface(thumbnail);
        const k = Math.min(w / 242, h / 184);
        c.drawImage(pet.portrait, 0, 0, 504, 360, w / 2 - 126 * k, 0, 252 * k, 180 * k);
      }
      updateDetails();
      showroom();
    }
    const carOptions = options('car', [0, 1, 2], refresh, i => nameOf(cars[i]));
    content.append(details, el('h3','pet-heading',tr('车队涂装 · 按里程解锁','Team colours · Unlock with mileage')));
    const paintNames = tr(['原装','奶油','樱粉','海蓝','鎏金'],['Stock','Cream','Pink','Blue','Gold']);
    const paints = options('paint',[0,1,2,3,4],()=>{tour.wear&=~2;refresh();},i=>paintNames[i]);
    for (const [i, b] of [...paints.children].entries()) {
      const swatch = el('i','paint');
      if (i) swatch.style.background = finishes[i][1];
      b.prepend(swatch);
      if (club.metres < unlockAt[i]) {
        b.disabled = true;
        b.append(el('small','',unlockAt[i]/1000+' km'));
      }
    }
    content.append(el('h3', 'pet-heading', tr('选择车手', 'Choose your cat')));
    const petRow = el('div', 'pet-row');
    const petButton = button('', 'choice pet-choice', () => {
      prefs.usePet = true;
      changed();
      refresh();
    });
    const thumbnail = el('canvas');
    const placeholder = icon('paw');
    const petLabel = el('span', 'pet-label');
    const petName = el('b');
    const petStatus = el('small');
    petStatus.setAttribute('aria-live', 'polite');
    petLabel.append(petName, petStatus);
    petButton.append(thumbnail, placeholder, petLabel);
    const refreshButton = button(tr('重新实拍', 'Refresh'), 'link', () => loadPet());
    refreshButton.hidden = !hasCamera;
    petRow.append(petButton, refreshButton);
    const hint = hasCamera
      ? tr('在 KuroCat 中切换内置猫或自定义猫，车库会跟着更新。', 'Switch built-in or custom cats in KuroCat to update this garage.')
      : tr('在 KuroCat 中打开技能，就能让你的内置猫或自定义猫上车。', 'Open the skill in KuroCat to race your own built-in or custom cat.');
    content.append(petRow, el('p', 'pet-hint', hint));
    const catOptions = options('cat', [0, 1, 2, 3], () => {
      prefs.usePet = false;
      refresh();
    }, i => nameOf(cats[i]));
    for (const b of [...carOptions.children, ...catOptions.children]) b.prepend(el('canvas'));
    for (const b of catOptions.children) b.classList.add('driver');
    buttons(button(tr('准备好了', 'Ready'), 'primary', hidePanel));
    content.lastElementChild.classList.add('driver-ready');
    refreshChooser = refresh;
    if (petState === 'idle') loadPet();
    else refresh();
  }

  function configure() {
    showPanel('mode', tr('比赛设置', 'Race setup'));
    const description = el('p');
    function changeMode() {
      description.textContent = prefs.items
        ? tr('一圈，四只猫。自动过弯，左右换道，空格用道具。','One lap, four cats. Switch lanes and press Space to use an item.')
        : prefs.trial
        ? tr('单人挑战最佳影车。顺弯漂移，反打回正后点 W。','Chase your ghost. Drift, countersteer and tap W.')
        : tr('六车自由竞速。顺弯漂移，点 W 小喷，按空格接氮气。','Race five cats. Steer, drift, tap W to jet and Space for nitro.');
      lapsTitle.hidden = lapChoices.hidden = prefs.trial || prefs.items;
      gasOption.hidden = cameraOption.hidden = prefs.items;
      mirrorOption.hidden = replayOption.hidden = !prefs.items;
      ghostOption.hidden = !prefs.trial;
    }
    const modes = el('div','choice-row');
    for (const [index,title] of [tr('道具赛','Items'),tr('竞速赛','Race'),tr('计时赛','Time trial')].entries()) {
      const b = button(title,'choice',()=>{
        prefs.items=index===0;
        prefs.trial=index===2;
        for(const node of modes.children) pressed(node,node===b);
        changeMode();
        changed();
      });
      pressed(b,index===(prefs.items ? 0 : prefs.trial ? 2 : 1));
      modes.append(b);
    }
    content.append(modes);
    const lapsTitle = el('h3', '', tr('比赛圈数', 'Race length'));
    content.append(description, lapsTitle);
    const lapChoices = options('laps', [1, 2, 3], null, n => tr(n + ' 圈', n + (n === 1 ? ' lap' : ' laps')));
    toggle('ghost', tr('显示这条赛道的个人最佳影车', 'Show my best ghost on this track'));
    const ghostOption = content.lastElementChild;
    toggle('auto',tr('自动油门（关闭后按住 ↑ 加速）','Auto gas (hold ↑ if off)'));
    const gasOption=content.lastElementChild;
    toggle('camera', tr('车手镜头 · 比赛时显示猫咪正脸', 'Show the on-board driver camera'));
    const cameraOption=content.lastElementChild;
    toggle('mirror',tr('后视镜与追兵距离 · 道具赛和大奖赛','Rear view and gap in item races and cups'));
    const mirrorOption=content.lastElementChild;
    toggle('replay',tr('本场回放 · 只保留在内存','Race replay · in memory only'));
    const replayOption=content.lastElementChild;
    toggle('scenes', tr('发车特写与冲线庆祝', 'Start and finish close-ups'));
    if (api?.dock?.set || api?.bubble?.show) {
      toggle('desktop', tr('猫旁进度、气泡和桌宠动作', 'Dock, bubbles and pet reactions'), on => {
        if (!on) clearDesktop();
        else if (trip) queueMicrotask(() => rideDock(true));
      });
    }
    buttons(button(tr('完成', 'Done'), 'primary', hidePanel));
    changeMode();
  }

  function chooseMusic() {
    showPanel('music', tr('比赛配乐', 'Race soundtrack'));
    const picks = new Map(), play = new Map();
    const modes = el('div','choice-row song-modes');
    const settings = el('div','mix-options');
    const note = el('p','audio-note');
    note.setAttribute('role','status');
    function stopPreview() {
      previewing = -1;
      audio.stop();
    }
    function update() {
      const chosen = songIndex(prefs.song);
      picks.forEach((b,i) => {
        pressed(b,i === prefs.song);
        if (music[i].lead) {
          b.classList.toggle('on-track',chosen === i);
          b.lastElementChild.style.visibility = chosen === i ? 'visible' : 'hidden';
        }
      });
      play.forEach((b,i) => {
        const active = i === previewing;
        b.replaceChildren(icon(active ? 'pause' : 'play'));
        b.disabled = prefs.mute || !prefs.musicVolume || !window.AudioContext;
        pressed(b,active);
        label(b,(active ? tr('停止试听','Stop') : tr('试听','Preview'))+' · '+nameOf(music[i]));
      });
      note.textContent = !window.AudioContext ? tr('当前环境不支持音频。','Audio is unavailable here.')
        : prefs.mute ? tr('已静音，取消静音后可试听。','Unmute to preview.')
        : !prefs.musicVolume ? tr('调高配乐音量可试听。','Raise music volume to preview.') : '';
    }
    function choose(i) {
      prefs.song = i;
      if (previewing !== songIndex(i)) stopPreview();
      changed();
      update();
    }
    for (const i of [5,3]) {
      const pick = button(nameOf(music[i]),'choice',() => choose(i));
      picks.set(i,pick);
      modes.append(pick);
    }
    content.append(modes);
    [0,1,2,4].forEach((i,track) => {
      const song = music[i], line = el('div','tune');
      const pick = button('','choose',() => choose(i));
      pick.append(icon('music'),el('span','',nameOf(song)),el('small','',song.bpm+' bpm'),
        el('span','tune-course',nameOf(tracks[track])),icon('check'));
      picks.set(i,pick);
      const listen = button('','round',() => {
        const starting = previewing !== i;
        if (!starting) stopPreview();
        else previewing = audio.play(i) ? i : -1;
        update();
        if (starting && previewing < 0) note.textContent = tr('无法试听。','Preview unavailable.');
      });
      play.set(i,listen);
      line.append(pick,listen);
      content.append(line);
    });
    function volume(key,title) {
      const row = el('label','volume');
      const slider = el('input'), value = el('span');
      slider.type = 'range';
      slider.min = '0';
      slider.max = '100';
      slider.value = prefs[key];
      label(slider,title);
      const display = () => { value.textContent = prefs[key]+'%'; };
      display();
      slider.addEventListener('input',() => {
        prefs[key] = slider.valueAsNumber;
        prefs.effects = prefs.fxVolume > 0;
        if (!prefs.musicVolume && previewing >= 0) stopPreview();
        audio.mix();
        display();
        update();
      });
      slider.addEventListener('change',() => {
        changed();
        if (key === 'fxVolume') audio.effect('gold');
      });
      row.append(el('span','',title),slider,value);
      content.append(row);
    }
    volume('musicVolume',tr('配乐音量','Music'));
    volume('fxVolume',tr('比赛音效','Effects'));
    for (const key of ['engine','mute']) {
      const row = el('label','toggle',key === 'engine' ? tr('引擎声','Engine') : tr('全部静音','Mute all'));
      const input = el('input');
      input.type = 'checkbox';
      input.checked = prefs[key];
      input.addEventListener('change',() => {
        prefs[key] = input.checked;
        if (prefs.mute) stopPreview();
        changed();
        update();
      });
      row.append(input);
      settings.append(row);
    }
    content.append(settings,note);
    buttons(button(tr('完成','Done'),'primary',hidePanel));
    update();
  }

  function instructions() {
    showPanel('help', tr('驾驶指南', 'How to race'));
    content.append(el('p', '', tr('在 KuroCat 中切换内置或自定义猫咪，车库会自动更新。点猫咪或车名可重新实拍、换车手和赛车。发车后，换猫会在下一场生效。',
      'Switch built-in or custom cats in KuroCat. Tap the cat or kart name to refresh the photo, pick a driver or change karts. Mid-race switches apply to the next run.')));
    row(tr('开关后视镜或车手镜头', 'Rear view or driver camera'), 'V');
    row(tr('竞速 · 顺弯漂移 / 小喷','Race · Drift / Jet'),'Shift / W');
    content.append(el('p','',tr('车库选择竞速或计时，点「驾驶训练」练一圈。道具赛保留三车道操作，点「比赛图鉴」试卡和练习换道喷射。','Select Race or Time trial to practise road handling. In Items, open Guide to try cards and lane boosts.')));
    content.append(el('h3','',tr('道具赛','Item race')));
    content.append(el('p','',tr('点赛道左侧或右侧换道，横拖再按住蓄力，松开喷射。也可按方向键或 A / D 换道。点右下卡片、按空格或右键点赛道用道具。遇到红色准星赶快换道。竞速赛可以自由转弯和刹车。','Tap either side of the road to steer, or drag and hold to drift. Arrow keys and A / D also switch lanes. Tap your card, press Space or right-click the road to use it. Dodge red targets. Race mode has manual steering and brakes.')));
    content.append(el('p','',tr('回正时按住漂移再换道，亮起「接漂就绪」后保持按住，下一次漂移会自动开始。连续三次金喷，车后会留下猫爪！','Hold Drift and switch lanes during recovery. Keep holding when ready to chain the next drift. Three gold boosts leave pawprints!')));
    content.append(el('p','',tr('点车库的贴纸进度看本圈挑战。完成挑战后记得冲线领贴纸。成绩页点「看回放」，选一帧抓拍猫咪。','Tap sticker progress in the garage to see the challenge. Finish the lap to earn your sticker. In the results, open Replay to take a photo.')));
    content.append(el('h3','',tr('竞速与计时','Race and time trial')));
    content.append(el('p', '', tr('倒计时出现「踩！」时点闪电或按空格弹射。跟在前车后面可持续充能。完成比赛后，在战绩的手账里查看印章。',
      'Tap boost or press Space on NOW! for a fast launch. Draft behind a rival to charge. Finish to collect stamps in Records.')));
    row(tr('左右转向', 'Steer'), '← →  /  A D');
    row(tr('手动油门 / 刹车与倒车','Throttle / Brake and reverse'),'↑ / ↓');
    row(tr('氮气 / 复位 / 暂停','Nitro / Reset / Pause'),tr('空格 / R / Esc','Space / R / Esc'));
    content.append(el('p', '', tr('默认自动加速。也可按住屏幕上的方向键和踏板。离开窗口会暂停比赛。',
      'Auto gas is on by default. Hold the on-screen arrows and pedals to drive. Losing focus pauses the race.')));
    content.append(el('h3', '', tr('出弯时冲刺', 'Boost out of corners')));
    content.append(el('p','',tr('按住 Shift 顺弯转向，松开后点 W 小喷。金色箭头出现时，先轻点反方向再松开漂移，按提示点两次 W。直道摆动车身不攒喷。','Steer into a curve with Shift. Release and tap W. At gold, countersteer before release and tap W twice. Straight-line swerves do not earn jets.')));
    content.append(el('p','',tr('橙色跳台起飞和落地各可喷一次。半管能量换一次氮气，氮气中小喷能延长加速。鼠标横拖赛道控制方向，拖动漂移键也能转向。','Tap W over the orange ramp and again on landing. Nitro costs half a tank. Jet during nitro to extend it. Drag the road or Drift to steer.')));
    buttons(button(tr('知道了', 'Got it'), 'primary', hidePanel));
  }

  function cupTable(rounds) {
    const board=el('div','cup-board');
    standings(rounds).forEach(({id,points},index)=>{
      const item=el('div',id===0 ? 'cup-me' : '');
      const number=el('b','',String(index+1));
      number.style.color=medals[index];
      item.append(number,el('strong','',slotName(id)));
      for(let i=0;i<4;i++) {
        const score=rounds[i] ? awards[rounds[i].order.indexOf(id)] : '·';
        item.append(el('span',score===10 ? 'cup-win' : '',String(score)));
      }
      item.append(el('b','',points+tr(' 分',' pts')));
      board.append(item);
    });
    content.append(board);
  }

  function cupStrip(rounds) {
    const strip=el('div','cup-strip');
    tracks.forEach((track,i)=>{
      const cell=el('div',i===rounds.length ? 'next-track' : '');
      const art=bitmap(244,144,c=>preview(c,i,244,144));
      cell.append(art,el('b','',nameOf(track)));
      if (rounds[i]) cell.append(el('span','','#'+(rounds[i].order.indexOf(0)+1)));
      strip.append(cell);
    });
    content.append(strip);
  }

  function grandHub(wall=false) {
    const n=tour.rounds.length;
    let expert=isMasters(tour.rounds);
    showPanel('grand',n&&!wall ? cupName(expert)+tr(' · 进行中',' · In progress') : tr('猫咪大奖赛','Cat Grand Prix'));
    const tabs=el('div','choice-row');
    const raceTab=button(tr('四站杯赛','Championship'),'choice',()=>grandHub());
    const trophyTab=button(tr('荣誉墙','Trophy room'),'choice',()=>grandHub(true));
    pressed(raceTab,!wall);
    pressed(trophyTab,wall);
    tabs.append(raceTab,trophyTab);
    content.append(tabs);
    if (wall) {
      trophyRoom();
      return;
    }
    cupStrip(tour.rounds);
    const go=button('','primary',()=>start(null,true,expert));
    go.id='start-cup';
    const updateStart=()=>{
      go.textContent=(n ? tr('继续第 '+(n+1)+' 站','Resume · '+(n+1)+'/4') :
        tr(cupName(expert)+'开跑','Start '+cupName(expert)))+' · '+nameOf(tracks[n]);
    };
    updateStart();
    if (n) cupTable(tour.rounds);
    else {
      const intro=el('div','cup-intro');
      intro.append(bitmap(160,150,c=>at(c,80,69,1.63,()=>victoryCup(c))));
      const copy=el('div');
      const levels=el('div','cup-levels');
      levels.setAttribute('role','group');
      levels.setAttribute('aria-label',tr('对手难度','Opponent difficulty'));
      const hint=el('p');
      function selectLevel(hard) {
        expert=hard;
        pressed(levels.firstChild,!hard);
        pressed(levels.lastChild,hard);
        hint.textContent=hard
          ? tr('对手全员弹射，换道会漂移。看准「踩！」按空格起步，争夺高手杯。','All rivals launch fast and drift often. Hit Space at NOW! to keep up.')
          : tr('每站一圈道具赛，冲线自动保存。跑完四站解锁薄荷围巾。','One item lap per stop. Each finish saves progress. Finish all four for a scarf.');
        updateStart();
      }
      for (const hard of [false,true]) {
        const b=button(cupName(hard),'cup-level',()=>selectLevel(hard));
        b.id=hard ? 'masters' : 'classic';
        b.prepend(icon(hard ? 'boost' : 'flag'));
        levels.append(b);
      }
      selectLevel(false);
      copy.append(levels,hint);
      intro.append(copy);
      content.append(intro);
    }
    content.append(el('p','gp-help',tr('每站按冲线时的名次得 10 / 7 / 4 / 1 分。同分先比胜场，再比末站名次。','Earn 10 / 7 / 4 / 1 points at your finish. Ties go to more wins, then the last race.')));
    buttons(go);
    showSaveStatus();
  }

  function trophyRoom() {
    const stats=el('div','cup-stats');
    const labels=tr(['总冠军','领奖台','完赛','最高积分'],['Titles','Podiums','Cups','Best']);
    [tour.gold,tour.podiums,tour.cups,tour.best].forEach((n,i)=>{
      const col=el('div');
      col.append(el('b','',String(n)),el('small','',labels[i]));
      stats.append(col);
    });
    content.append(stats);
    if (tour.fastest) {
      const pb=el('div','cup-pb');
      pb.append(icon('timer'),tr('四站最快总用时','Best total time'),el('b','',shortTime(tour.fastest)));
      content.append(pb);
    }
    if (tour.proBest) {
      const pro=el('div','cup-pb masters-total');
      pro.append(icon('boost'),tr('高手杯夺冠 × ','Masters titles × ')+tour.masters,
        el('b','',tr('最高 ','Best ')+tour.proBest+tr(' 分',' pts')));
      content.append(pro);
    }
    const outfit=el('div','cup-outfit');
    const example=bitmap(320,220,c=>at(c,0,4,.66,()=>showcase(c,prefs.car,prefs.cat,true)));
    outfit.append(example);
    const list=el('div');
    const tasks=tr(['跑完四站','总榜前三','总冠军'],['Finish cup','Top three','Win cup']);
    perkNames().forEach((txt,i)=>{
      const bit=1<<i;
      const free=Boolean(unlocked(tour)&bit);
      const wear=button('', 'costume',()=>{
        tour.wear^=bit;
        changed(true);
        grandHub(true);
        content.querySelectorAll('.costume')[i].focus({preventScroll:true});
      });
      wear.disabled=!free;
      pressed(wear,Boolean(tour.wear&bit));
      wear.append(el('b','',txt),el('span','',!free ? tasks[i] : tour.wear&bit ? tr('已装备','On') : tr('装备','Equip')));
      list.append(wear);
    });
    outfit.append(list);
    content.append(outfit);
    content.append(el('h3','',tr('杯赛留影 · 最近 6 届','Cup album · Last six')));
    if (!tour.album.length) content.append(el('p','',tr('跑完首届大奖赛，来这里收藏合照。','Complete a cup to unlock a souvenir.')));
    else content.append(el('p','gp-help',tr('合照用成绩重新绘制。桌宠车手使用当前猫咪，未保存实拍图。','Album art is redrawn from results. Pet slots use your current cat. No photos are stored.')));
    tour.album.forEach((rounds,i)=>{
      const table=standings(rounds);
      const index=table.findIndex(a=>a.id===0);
      const link=button('','cup-memory',()=>souvenir(rounds,pet,'album'));
      link.append(bitmap(288,128,c=>at(c,0,0,.4,()=>drawPodium(c,rounds,pet,null))),
        el('strong','',isMasters(rounds) ? cupName(true)+' #'+(tour.cups-i) : tr('第 '+(tour.cups-i)+' 届','Cup '+(tour.cups-i))),
        el('span','', '#'+(index+1)+' · '+table[index].points+tr(' 分',' pts')),el('b','',tr('合照 ›','Photo ›')));
      content.append(link);
    });
  }

  function souvenir(rounds,driver,source) {
    const title=isMasters(rounds) ? tr('高手杯纪念照','Masters souvenir') : tr('大奖赛纪念照','Grand Prix souvenir');
    showPanel(source,title);
    const last=rounds.at(-1);
    const table=standings(rounds);
    const place=table.findIndex(a=>a.id===0);
    const name=driverName(last.cat,last.cat===petSlot ? driver : null);
    const sheet=bitmap(1080,1350,c=>{
      c.scale(1.5,1.5);
      c.fillStyle='#1b1b32';
      c.fillRect(0,0,720,900);
      badge(c,title,360,62,43,'#ffdd84');
      at(c,0,114,1,()=>drawPodium(c,rounds,driver,null));
      checks(c,0,434,36,2,20,'#292643','#ffcd67');
      at(c,32,520,.62,()=>showcase(c,last.car,last.cat,true,last.cat===petSlot ? driver : null));
      badge(c,'#'+(place+1)+'   '+table[place].points+tr(' 分',' pts'),505,568,48,'#ffe085');
      c.font='bold 31px "Segoe UI",sans-serif';
      c.fillStyle=white;
      c.fillText(name,505,632,327);
      badge(c,tr('漂移喷射 ','Drift boosts ')+rounds.reduce((sum,x)=>sum+x.jets,0),505,689,24,'#7ae3da');
      rounds.forEach((stage,i)=>{
        const x=99+i*174;
        badge(c,nameOf(tracks[i]),x,782,21,'#ffdda2');
        badge(c,'#'+(stage.order.indexOf(0)+1),x,834,31,white);
      });
    });
    exportSheet(sheet,title+' · '+name,'cup');
    buttons(button(tr('返回','Back'),'secondary',dismiss));
  }

  function grandResult(r) {
    const n=r.rounds.length, final=n===4;
    const {title,entry}=r.result;
    showPanel('result',final ? title : (r.expert ? cupName(true)+' · ' : '')+tr('第 '+n+' 站 · ','Race '+n+' · ')+nameOf(r.track));
    if (final) {
      podium(r.rounds,r.driver,!r.podiumSeen);
      r.podiumSeen=true;
    } else cupStrip(r.rounds);
    const line=el('div','cup-line');
    line.append(el('b','',tr('本站 #','Place #')+r.rank),el('span','',shortTime(entry.ms)),
      el('span',r.goldMax>=3 ? 'gold-run' : '',r.goldMax>=2 ? tr('连金 × ','Gold run × ')+r.goldMax
        : tr('漂移喷射 × ','Drift × ')+r.jets),el('b','','+'+awards[r.rank-1]+tr(' 分',' pts')));
    content.append(line);
    if (r.reel?.length) line.append(replayButton(r));
    cupTable(r.rounds);
    stickerNews(r);
    if (final && r.prizes) {
      const names=perkNames().filter((_,i)=>r.prizes&(1<<i));
      content.append(el('div','stamp-news',tr('解锁 · ','New · ')+names.join(' · ')));
    }
    if (final) {
      buttons(button(tr('回车库','Garage'),'secondary',returnHome),
        button(tr('纪念照','Photo'),'secondary',()=>souvenir(r.rounds,r.driver,'print-result')),
        button(tr('荣誉墙','Trophies'),'primary',()=>{returnHome();grandHub(true);}));
    } else {
      buttons(button(tr('回车库','Garage'),'secondary',returnHome),
        button(tr('下一站 · ','Next · ')+nameOf(tracks[n]),'primary',()=>start(null,true)));
      content.append(el('p','center gp-help',tr('回车库可更换赛车，点「续赛」继续。','Switch karts in the garage and resume the cup.')));
    }
    content.querySelector('.primary').focus({preventScroll:true});
    showSaveStatus();
  }

  function showRecords() {
    showPanel('records', tr('我的战绩', 'My records'));
    const board = el('div');
    function render(isHistory) {
      board.replaceChildren();
      const list = isHistory ? recent : Object.values(records).sort((a, b) =>
        a.track - b.track || Number(a.trial) - Number(b.trial) || a.laps - b.laps);
      if (!list.length) {
        board.append(el('p', 'center', tr('还没有成绩，跑完第一场比赛就会出现在这里。', 'Finish your first race to see it here.')));
      }
      for (const entry of list) {
        const { track, car, cat, rank, trial, laps, ms } = entry;
        const li = button('', 'record', () => {
          Object.assign(prefs, { track, car, trial, items:!!entry.items });
          if (!trial) prefs.laps = laps;
          hidePanel();
          rollIn = performance.now();
          changed(true);
          toast(nameOf(tracks[track]) + ' · ' + nameOf(cars[car]));
        });
        li.title = tr('使用这场比赛的赛车和赛道', 'Load this kart and track');
        const info = el('div', '', nameOf(tracks[track]) + ' · ' + raceType(trial,laps,entry.items) +
          (!entry.items&&(!entry.road || entry.track===0&&!entry.bay) ? tr(' · 旧版',' · Legacy') : ''));
        info.append(el('small', '', nameOf(cars[car]) + ' / ' + driverName(cat)));
        li.append(info, el('b', '', shortTime(ms)), el('span', 'rank' + (rank === 1 ? ' win' : ''),
          trial ? tr('单人', 'Solo') : '#' + rank));
        board.append(li);
      }
    }
    const best = button(tr('个人最佳', 'Bests'), 'choice', () => tab(false));
    const history = button(tr('最近 12 场', 'Last 12'), 'choice', () => tab(true));
    const tabs = el('div', 'choice-row');
    const book = button(tr('手账', 'Stamps'), 'choice', () => tab(null));
    tabs.append(best, history, book);
    content.append(tabs, board);
    function tab(isHistory) {
      pressed(best, isHistory === false);
      pressed(history, isHistory === true);
      pressed(book, isHistory === null);
      if (isHistory === null) {
        board.replaceChildren();
        const count = stamps.reduce((n, mask) => n + earned(mask).length, 0);
        board.append(el('h3', 'center', tr('旅途印章　', 'Race stamps · ') + count + ' / ' + (4 * tracks.length)));
        tracks.forEach((track, id) => {
          const ticket = button('', 'ticket', () => {
            prefs.track = id;
            hidePanel();
            changed(true);
          });
          const picture = el('canvas');
          picture.width = 240;
          picture.height = 170;
          preview(picture.getContext('2d'), id, 240, 170);
          const info = el('div');
          const heading = el('div','track-stamps');
          heading.append(el('strong', '', nameOf(track) + '　' + earned(stamps[id]).length + '/4'));
          const record = el('div', 'gold-record');
          if (goldRecords[id]>=3) record.classList.add('gold-run');
          record.append(icon('paw'),tr('最长连金 ','Streak × ')+goldRecords[id]);
          record.title=tr('连续金色强喷最佳纪录','Best gold drift streak');
          heading.append(record);
          info.append(heading);
          const seals = el('div', 'seals');
          stampLabels().forEach((text, i) => {
            const seal = el('span', stamps[id] & (1 << i) ? 'lit' : '');
            seal.append(icon(['flag','boost','paw','cup'][i]), text);
            seals.append(seal);
          });
          info.append(seals);
          ticket.append(picture, info);
          board.append(ticket);
        });
        board.append(el('p', 'center', tr('道具赛和杯赛每站记录最长连金，连续强喷 3 次亮起金爪。', 'Tap a track to drive. Item races and cup rounds save gold drift streaks. Three in a row light up the paw.')));
      } else {
        render(isHistory);
        if (board.querySelector('.record')) board.prepend(el('p', 'center', tr('点成绩，带上原赛车和赛道回车库', 'Tap a time to load the kart and track')));
      }
      panel.scrollTop = 0;
    }
    tab(false);
    content.append(button(tr('大奖赛 · 荣誉墙','Grand Prix · Trophies'),'secondary wide',()=>grandHub(true)));
    if (recent.length || Object.keys(records).length || club.outings || tour.cups || tour.rounds.length) {
      content.append(button(tr('清空战绩与旅途', 'Clear racing and trip data'), 'link danger', () => {
        showPanel('erase', tr('清空战绩与旅途？', 'Clear all data?'));
        content.append(el('p', '', tr('将删除全部成绩、奖杯、杯赛进度、解锁奖励、印章、贴纸、影车、车库累计和旅途。保留赛车、配乐和驾驶设置。此操作无法撤销。',
          'All results, trophies, cup progress, rewards, stamps, stickers, ghosts, club totals and trips will be erased. Your preferences stay. This cannot be undone.')));
        buttons(button(tr('取消', 'Cancel'), 'secondary', showRecords),
          button(tr('确认清空', 'Clear all'), 'primary', () => {
            recent.length = 0;
            stamps.fill(0);
            goldRecords.fill(0);
            tricks.fill(0);
            garageLine='';
            stopTimer();
            trip = passenger = null;
            club = emptyClub();
            tour=freshTour();
            if (unlockAt[prefs.paint]) prefs.paint = 0;
            clearDesktop();
            for (const k of Object.keys(records)) delete records[k];
            changed();
            showRecords();
          }));
        content.querySelector('button').focus();
      }));
    }
    showSaveStatus();
  }

  // The replay stores only transient world poses. It never records input
  // messages, pixels or sounds. Static scenery and the driver are reused.
  const filmRate=30;
  let closeReplay;
  function rememberFrame(r) {
    const frames=r.reel;
    const prev=frames.at(-1);
    if (prev && !r.done && r.elapsed-prev.elapsed<1/filmRate-1e-6) return;
    const spot=kart=>({d:kart.d,x:kart.x});
    const f={
      elapsed:r.elapsed,d:r.d,x:r.x,lane:r.lane,v:r.v,vx:r.vx,rank:r.rank,steer:r.steer,
      yaw:r.yaw,skid:r.skid,slide:r.slide,steered:r.steered,bump:r.bump,
      boost:r.boost,flash:r.flash,flashEnd:r.flashEnd,jets:r.jets,goldChain:r.goldChain,pose:driverPose(r),
      mood:r.mood,shield:r.shield,snare:r.snare,magnet:r.magnet,jump:r.jump,
      counters:r.counters,perfect:r.perfect,pocket:r.pocket,
      collected:prev?.collected.size===r.collected.size ? prev.collected : new Set(r.collected),
      rivals:r.rivals.map(a=>({
        d:a.d,x:a.x,role:a.role,cat:a.cat,car:a.car,lean:a.lean,slide:a.slide,guard:a.guard,
        stuck:a.stuck,yarn:a.yarn,turbo:a.turbo,finished:a.finished
      })),
      warning:r.warning && {x:r.warning.x,at:r.warning.at},
      duel:r.duel && {start:r.duel.start,shooter:spot(r.duel.shooter),target:spot(r.duel.target)},
      tosses:r.tosses.map(t=>({start:t.start,target:spot(t.target)}))
    };
    frames.push(f);
    if (frames.length>filmRate*60) frames.shift();
  }

  function replayCues(frames) {
    const options=[];
    const last=frames.length-1;
    for (let i=1;i<last;i++) {
      const f=frames[i],p=frames[i-1];
      if (i<filmRate*1.8 || i>last-filmRate*3) continue;
      const add=(weight,tag)=>options.push({i,weight,tag});
      if (f.counters>p.counters) add(10,tr('反击','Counter'));
      if (f.perfect>p.perfect) add(9,tr('险避','Dodge'));
      if (f.rank===1 && p.rank>1) add(7,tr('反超','Lead'));
      if (f.jets>p.jets && f.flash===2) {
        if (f.goldChain>=3) add(11,tr('金爪','Paws'));
        else add(8,tr('强喷','Drift'));
      }
      if (f.mood===p.mood || !f.mood) continue;
      const {key,id}=f.mood;
      if (key==='use') add(5,nameOf(loot[id]));
      if (key==='block') add(8,tr('反冲','Block'));
      if (key==='hit') add(7,tr('命中','Hit'));
      if (key==='surf') add(6,tr('冲浪','Surf'));
      if (key==='jump') add(6,tr('飞跃','Jump'));
      if (key==='neon') add(6,tr('光门','Gate'));
      if (key==='bloom') add(6,tr('双樱','Bloom'));
      if (key==='pick') add(2,tr('拾取','Pick-up'));
    }
    const picks=[];
    for (const m of options.sort((a,b)=>b.weight-a.weight || b.i-a.i)) {
      if (picks.some(old=>old.tag===m.tag || abs(old.i-m.i)<filmRate*2.4)) continue;
      picks.push(m);
      if (picks.length===2) break;
    }
    const featured=picks[0]?.i ?? 0;
    const first=frames[0].elapsed<.001 ? tr('整圈','Full lap') : tr('前段','Start');
    const cues=[{tag:first,i:0},...picks.sort((a,b)=>a.i-b.i),
      {tag:tr('冲线','Finish'),i:last}];
    for (const cue of cues) cue.from=Math.max(0,cue.i-filmRate*(cue.i===last ? 2 : 1));
    return {featured,cues};
  }

  function replayButton(r) {
    const watch=button(tr('看回放','Replay'),'secondary watch',()=>openReplay(r));
    watch.id='watch';
    return watch;
  }

  // Rebuild one paused replay frame on a fixed canvas. Only the artwork and
  // stats in this race are included. A name is printed only on request.
  function printMoment(state,portrait,quote) {
    const name=driverName(state.catId,state.driver);
    const title=nameOf(state.track)+' · '+shortTime(state.elapsed*1000);
    const cream='#fff6dd', gold='#ffd273', mint='#83f4da';
    let signed=false;
    const sheet=bitmap(1080,1350,()=>{});
    const c=sheet.getContext('2d');
    const write=(text,x,y,size,color=cream,align='left',weight=800,max=640)=>{
      c.textAlign=align;
      c.textBaseline='middle';
      c.font=weight+' '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
      c.fillStyle=color;
      c.fillText(text,x,y,max);
    };
    function paint() {
      c.setTransform(1.5,0,0,1.5,0,0);
      c.fillStyle=grad(c,0,900,'#292c42','#131727','#202237');
      c.fillRect(0,0,720,900);
      box(c,12,12,696,876,30,null,'#8a754f',2);
      checks(c,40,43,4,2,16,'#434158',gold);
      write(tr('猫眯赛车','Meow Racers'),119,60,31,gold);
      write(nameOf(state.track),677,60,26,cream,'right',800,277);
      c.save();
      c.beginPath();
      c.roundRect(29,103,662,506,18);
      c.clip();
      c.translate(29,103);
      paintRace(state,{c,w:662,h:506});
      c.restore();
      box(c,29,103,662,506,18,null,'#ffffff30',2);
      box(c,39,624,119,48,12,gold);
      badge(c,'#'+state.rank,79,650,34,ink);
      write('/ 4',115,650,22,ink);
      write(shortTime(round(state.elapsed*1000)),176,650,31,cream,'left',850,220);
      const speed=round(state.v*3.6);
      badge(c,String(speed),529,647,44,mint);
      write('km/h',592,650,21,'#c5dcdd');
      line(c,'#706650',1.6,40,688,680,688);
      c.save();
      c.beginPath();
      c.roundRect(31,700,658,171,16);
      c.clip();
      c.drawImage(portrait,35,701,224,171);
      c.restore();
      write(quote || tr('一起跑一圈！','One more lap!'),272,743,35,gold,'left',900,394);
      const car='#'+cars[state.carId].number+'  '+nameOf(cars[state.carId]);
      write(signed ? name : car,273,796,26,cream,'left',760,390);
      write(signed ? car : tr('本场回放 · 赛道抓拍','Race replay · On track'),274,840,20,'#b5b7c8','left',650,315);
      paw(c,641,826,1.55,'#6d6481');
    }
    paint();
    const sign=button(tr('加上猫名','Add name'),'secondary',()=>{
      signed=!signed;
      paint();
      sign.textContent=signed ? tr('隐藏猫名','Hide name') : tr('加上猫名','Add name');
      pressed(sign,signed);
      label(sheet,(signed ? name+' · ' : '')+title);
      const note=content.querySelector('.note');
      if (note) note.textContent='';
    });
    sign.id='shot-name';
    pressed(sign,false);
    exportSheet(sheet,title,'moment',[sign]);
  }

  function openReplay(r) {
    showPanel('replay',tr('本场回放','Race replay'));
    const frames=r.reel;
    const last=frames.length-1;
    const {featured,cues}=replayCues(frames);
    const state={
      playback:true,items:true,countdown:0,track:r.track,car:r.car,carId:r.carId,catId:r.catId,
      driver:r.driver,total:r.total,rows:r.rows,gates:r.gates
    };
    const film=el('div','film');
    const area=el('div','film-stage');
    const screen=el('canvas','film-road');
    const portrait=el('canvas','film-pet');
    portrait.width=440;
    portrait.height=336;
    const rank=el('span','film-rank'),speed=el('span','film-speed');
    const voice=el('span','film-quote');
    const snap=button('','shutter',()=>{
      if (film.hidden) {
        content.replaceChildren(film);
        film.hidden=false;
        setText('panel-title',tr('本场回放','Race replay'));
        snap.id='take-shot';
        snap.replaceChildren(icon('snap'),tr('抓拍','Photo'));
        sizeFilm();
      } else {
        stop();
        film.hidden=true;
        setText('panel-title',tr('赛道抓拍','On track'));
        snap.id='shot-back';
        snap.replaceChildren('‹ '+tr('回到回放','Back to replay'));
        printMoment(state,portrait,voice.textContent);
      }
      panel.scrollTop=0;
      snap.focus({preventScroll:true});
    });
    snap.id='take-shot';
    snap.append(icon('snap'),tr('抓拍','Photo'));
    $('close').before(snap);
    area.append(screen,portrait,rank,speed,voice);
    const rail=el('div','scrub'),clock=el('b'),slider=el('input');
    slider.id='playhead';
    slider.type='range';
    slider.min=0;
    slider.max=last;
    slider.step=1;
    label(slider,tr('回放进度','Replay position'));
    const stamp=i=>shortTime(round(frames[i].elapsed*1000));
    rail.append(clock,slider,el('span','',stamp(last)));
    const tabs=el('div','choice-row');
    const play=button('','primary',()=>playing ? stop() : runFilm());
    play.id='film-play';
    const rate=button('1×','secondary',()=>{
      slow=!slow;
      rate.textContent=slow ? '0.5×' : '1×';
      pressed(rate,slow);
    });
    rate.id='film-rate';
    label(rate,tr('切换半速回放','Toggle half speed'));
    const back=button(tr('回到成绩','Results'),'secondary',dismiss);
    const controls=el('div','buttons');
    controls.append(play,rate,back);
    film.append(area,rail,tabs,controls);
    content.append(film);
    let view,playing=false,slow=false,index=-1,cursor=0,raf=0,previous=0;
    function paintSlot(i) {
      if (i===index) return;
      index=i;
      Object.assign(state,frames[i]);
      paintRace(state,view);
      drawBuddy(state,portrait);
      rank.textContent='#'+state.rank+' / 4';
      speed.textContent=round(state.v*3.6)+' km/h';
      voice.textContent=state.mood?.end>state.elapsed ? state.mood.text
        : state.skid>=slipGold && state.steered ? tr('金色蓄力','Gold charged')
        : state.flashEnd>state.elapsed ? (state.flash===2 ? tr('强喷！','Super!') : tr('小喷！','Boost!')) : '';
      clock.textContent=stamp(i);
      slider.value=i;
      slider.setAttribute('aria-valuetext',clock.textContent);
      cues.forEach(({from},n)=>{
        const b=tabs.children[n];
        const on=i>=from && i<(cues[n+1]?.from ?? Infinity);
        if (b.getAttribute('aria-pressed')!==String(on)) pressed(b,on);
      });
    }
    function sizeFilm() {
      if (film.hidden) return;
      view=surface(screen,1.75);
      index=-1;
      paintSlot(floor(cursor));
    }
    function stop() {
      cancelAnimationFrame(raf);
      playing=false;
      play.textContent=index===last ? tr('再看一次','Replay') : tr('播放','Play');
    }
    function tick(now) {
      if (document.hidden) return stop();
      cursor=Math.min(last,cursor+Math.max(0,now-previous)*filmRate*(slow ? .5 : 1)/1000);
      previous=now;
      paintSlot(floor(cursor));
      if (cursor>=last) stop();
      else raf=requestAnimationFrame(tick);
    }
    function runFilm() {
      if (playing) return;
      if (cursor>=last) cursor=0;
      playing=true;
      play.textContent=tr('暂停','Pause');
      previous=performance.now();
      raf=requestAnimationFrame(tick);
    }
    function jump(cue) {
      stop();
      cursor=reduced.matches ? cue.i : cue.from;
      paintSlot(cursor);
      if (!reduced.matches) runFilm();
      else stop();
    }
    cues.forEach(cue=>tabs.append(button(cue.tag,'choice',()=>jump(cue))));
    slider.addEventListener('pointerdown',stop);
    slider.addEventListener('input',()=>{
      cursor=Number(slider.value);
      paintSlot(cursor);
      stop();
    });
    const scope=new AbortController();
    const opts={signal:scope.signal};
    window.addEventListener('blur',stop,opts);
    window.addEventListener('resize',sizeFilm,opts);
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) stop(); },opts);
    reduced.addEventListener?.('change',()=>{stop();sizeFilm();},opts);
    closeReplay=()=>{
      cancelAnimationFrame(raf);
      scope.abort();
      snap.remove();
      closeReplay=null;
    };
    sizeFilm();
    jump(cues.find(cue=>cue.i===featured));
    play.focus({preventScroll:true});
  }

  function finish() {
    const r = race;
    clearInput();
    audio.stop();
    audio.effect('finish');
    if (prefs.desktop) desktopCall('dock', 'clear');
    if (r.training) return completeDrill(r);
    const entry = {
      ...(r.pilot?{road:true}:{}), ...(r.track===skyBay?{bay:true}:{}), items: Boolean(r.items), track: prefs.track, car: r.carId, cat: r.catId, laps: laps(), trial: prefs.trial,
      ms: round(r.elapsed * 1000), rank: r.rank
    };
    const key = currentKey();
    const previous = records[key];
    const valid = entry.ms <= maxTime;
    const best = valid && (!previous || entry.ms < previous.ms);
    if (valid) {
      if (r.grand) scoreStage(r,entry);
      if (best) {
        records[key] = prefs.trial ? { ...entry, ghost: r.samples } : entry;
      }
      const mask = 1 | (r.launched ? 2 : 0) | (r.fish >= 5 ? 4 : 0) | (!entry.trial && entry.rank === 1 ? 8 : 0);
      r.newStamps = mask & ~stamps[entry.track];
      stamps[entry.track] |= mask;
      if (r.items) {
        goldRecords[entry.track] = Math.min(999, Math.max(goldRecords[entry.track], r.goldMax));
        completeTrick(r);
      }
      r.highPaw=Boolean(r.pilot?.doubles || r.items && (r.perfect || r.counters || r.goldMax>=3));
      if(r.highPaw) add('hearts',1);
      add('metres', r.track.length * entry.laps);
      if (!entry.trial) {
        add('starts', 1);
        if (entry.rank === 1) add('wins', 1);
      }
      react(entry.trial ? 'happy' : finishRank(r)===1 ? 'cheer' : finishRank(r)>3 ? 'wave' : 'happy', true);
      recent.unshift(entry);
      recent.length = Math.min(recent.length, 12);
      save();
    }
    r.highlight=raceHighlight(r);
    const title = r.rounds?.length===4 ? (r.expert ? cupName(true) : tr('大奖赛','Grand Prix'))+
      (r.totalRank===1 ? tr('冠军！',' champion!') : tr('第 '+r.totalRank+' 名',' #'+r.totalRank))
      : r.highlight || (prefs.trial ? tr('计时完成', 'Time trial complete')
      : r.rank === 1 ? tr('冠军到站！', 'First place!') : tr('冲线！第 ' + r.rank + ' 名', 'Finished · #' + r.rank));
    const course = nameOf(r.track) + ' · ' + raceType(prefs.trial, laps(),r.items);
    if (prefs.desktop) {
      const result = r.rounds ? tr('第 '+r.rounds.length+' 站','Race '+r.rounds.length)+' · '+
        standings(r.rounds)[r.totalRank-1].points+tr(' 分 · 总榜第 '+r.totalRank+' 名',' pts · Cup #'+r.totalRank)
        : best ? (previous ? tr('刷新纪录','New record') : tr('首次完赛','First finish'))
        : r.jets ? tr('漂移喷射 × ','Drift boosts × ')+r.jets : '';
      desktopCall('bubble', 'show', {
        title: tr('猫眯赛车', 'Meow Racers') + ' · ' + title,
        sub: [nameOf(r.track), shortTime(entry.ms), result].filter(Boolean).join(' · '),
        icon: r.totalRank === 1 && r.rounds?.length === 4 ? '🏆' : '🏁',
        actionLabel: tr('查看战绩', 'See result'), accent: best || r.totalRank === 1 ? 'amber' : 'sky', ttlMs: 6500
      });
    }
    // Commit the result before the optional shot. Skipping it, minimizing
    // or resizing can never advance the simulation or save a second score.
    r.result = { entry, best, previous, title, course, valid };
    if (!prefs.scenes || reduced.matches || document.hidden) {
      showResults();
      return;
    }
    game.classList.add('parade');
    roadView = surface($('road'), 1.75);
    $('skip-scene').hidden = false;
    const startTime = performance.now();
    function celebrate(now) {
      if (race !== r || panel.open) return;
      r.sceneTime = Math.max(0, (now - startTime) / 1000);
      if (r.sceneTime >= (r.items ? 2.25 : 1.75) || document.hidden || reduced.matches) {
        showResults();
        return;
      }
      paintRace();
      frameId = requestAnimationFrame(celebrate);
    }
    celebrate(startTime);
  }

  function showResults() {
    const r = race;
    if (!r?.result || panel.open) return;
    cancelAnimationFrame(frameId);
    $('skip-scene').hidden = true;
    const { entry, best, previous, title, course, valid } = r.result;
    if (r.rounds) return grandResult(r);
    showPanel('result', title);
    const art = el('canvas', 'finish-art');
    const sub = el('p', 'center', course);
    if (r.margin) {
      const {role,seconds,metres}=r.margin;
      const who=nameOf(team[role]);
      const gap=seconds!=null ? (seconds<.01 ? '<0.01' : seconds.toFixed(2))+' s'
        : (metres<.1 ? '<0.1' : metres.toFixed(1))+' m';
      const note=seconds!=null ? tr('落后'+who+' ','Behind '+who+' ') : tr('领先'+who+' ','Ahead of '+who+' ');
      sub.textContent=nameOf(r.track)+' · '+note+gap;
    }
    const time = el('div', 'result-time', shortTime(entry.ms));
    const ribbon = el('div', 'center');
    if (best) ribbon.append(el('span', 'new-best', previous ? tr('刷新纪录', 'New record') : tr('首次完赛', 'First finish')));
    if (r.versus) {
      ribbon.append(el('span','',tr(' 同局再战 · 与上次相比',' Rematch · vs last run')));
    } else if (previous) {
      const diff = (entry.ms - previous.ms) / 1000;
      ribbon.append(el('span', '', '  ' + tr('与原纪录相差 ', 'vs best ') + (diff > 0 ? '+' : '') + diff.toFixed(3) + ' s'));
    }
    const splits = el('div', 'result-laps');
    if (r.versus) {
      splits.classList.add('rematch');
      r.checkpoints.forEach((ms, i) => {
        const diff=ms-r.versus[i];
        const mark=el('span');
        mark.dataset.gap=Math.sign(diff);
        mark.append(el('small','',i===3 ? tr('冲线','Finish') : (i+1)*25+'%'),el('b','',gapText(diff)));
        splits.append(mark);
      });
    }
    if (r.lapTimes.length > 1) {
      r.lapTimes.forEach((ms, i) => splits.append(el('span', '', tr('第 ' + (i+1) + ' 圈 ', 'Lap ' + (i+1) + ' ') + shortTime(ms))));
    }
    content.append(art, sub, time, ribbon, splits);
    if (r.items) {
      const moment = r.route===2 && r.maxChain>=2 ? tr('霓虹连击 ','Gate streak ')+r.maxChain
        : r.route===1 && r.routeScore>=2 ? tr('双樱加速 ','Petal pairs ')+r.routeScore
        : r.counters ? tr('打断攻击 ','Counters ')+r.counters
        : r.perfect ? tr('极限闪避 ','Perfect dodges ')+r.perfect
        : r.routeScore ? tr(['破浪冲刺 ','双樱加速 ','穿过光门 ','飞跃文具 '][r.route],['Waves cleared ','Petal pairs ','Gates ','Desk jumps '][r.route])+r.routeScore
        : r.blocks ? tr('纸箱反冲 ','Blocks ')+r.blocks
        : r.hits ? tr('毛线命中 ','Yarn hits ')+r.hits
        : r.dodges ? tr('成功闪避 ','Dodges ')+r.dodges
        : r.pulls ? tr('吸来小鱼 ','Fish pulled ')+r.pulls
        : r.struck ? tr('试试换道躲开攻击','Switch lanes to dodge') : tr('平安冲线','Clean finish');
      const line=el('div','recap');
      line.append(el('strong','',moment),el('span','',tr('拾取 ','Caught ')+r.caught+tr(' · 使用 ',' · Used ')+r.spent));
      content.append(line);
    }
    if (r.pilot) {
      const h=r.pilot;
      const line=el('div','recap');
      line.append(el('strong','',tr('出弯 ','Exits ')+h.exits+tr(' · 双喷 ',' · Doubles ')+h.doubles),
        el('span','',tr('氮气延续 ','Links ')+h.links+(r.highPaw?'  ♥ +1':'')));
      content.append(line);
      if(r.track===skyBay && (h.rings||h.runs)) sub.append(
        tr(' · 穿环 ',' · Rings ')+h.rings+(h.runs?tr(' · 满潮 ',' · Tide ')+h.runs:''));
    } else if (r.highPaw) sub.append('  ♥ +1');
    if (r.jets) {
      const jets=el('span','jet-score',tr('喷射 × ','Drift × ')+r.jets);
      if (r.items && r.goldMax>=2) jets.append(el('span',r.goldMax>=3 ? 'gold-run' : '',tr(' · 连金 × ',' · Gold run × ')+r.goldMax));
      sub.append(' ',jets);
    }
    if (r.newStamps) content.append(el('div', 'stamp-news', tr('新印章　', 'New · ') + earned(r.newStamps).join(' · ')));
    stickerNews(r);
    content.append(el('p', 'center result-driver', driverName(r.catId, r.driver) + ' · ' + nameOf(cars[r.carId]) + ' · ' + tr('小鱼 × ', 'Fish × ') + r.fish));
    if (!valid) content.append(el('p', 'center', tr('赛程超过 24 小时，未保存。', 'Runs longer than 24 hours are not saved.')));
    buttons(button(tr('回到车库', 'Garage'), 'secondary', returnHome),
      button(r.items?tr('同局再战','Rematch'):tr('再跑一场','Race again'),'primary',()=>start(r.items?r.rows:null)));
    const extras = [button(tr('成绩卡', 'Race card'), 'secondary', () => {
      showPanel('print-result', tr('完赛纪念','Race finish'));
      printCard(entry, r.driver, 'result');
    })];
    if (r.items) extras.push(button(tr('换组再跑','New drops'), 'secondary', () => start()));
    if (r.reel?.length) extras.push(replayButton(r));
    if (entry.trial && getLesson(entry.track)?.ghost) {
      extras.push(button(tr('让猫咪试试', 'Ride along'), 'secondary', () => {
        returnHome();
        if (prefs.usePet && petState === 'loading') return;
        depart(-1);
      }));
    }
    buttons(...extras);
    drawFinishArt(art,r);
    content.querySelector('.primary').focus({ preventScroll: true });
    showSaveStatus();
  }

  function drawFinishArt(art,r) {
    const { c, w, h } = surface(art);
    const k = Math.min(h / 332, w * .87 / 480);
    for (let i = 0; i < 34; i++) {
      const x = (.5 + .47 * sin(i * 71)) * w;
      const y = (.5 + .4 * cos(i * 31)) * h;
      if (abs(x - w / 2) < k * 190) continue;
      const color = ['#18aed6', '#ffc02a', '#ff5561', '#9263eb'][i % 4];
      if (i % 3 === 0) star(c, x, y, 7, color);
      else line(c, color, 4, x, y, x + 6 * sin(i), y + 7 * cos(i));
    }
    at(c, w / 2 - 240 * k, 3, k, () => showcase(c, r.carId, r.catId, true, r.driver));
  }

  // Race lifecycle. Only controls held right now exist in memory.
  const pedals = [...document.querySelectorAll('[data-control]')];
  const controlSources = new Map();
  const bindings = new Map([
    ['ArrowLeft', 'left'], ['KeyA', 'left'], ['ArrowRight', 'right'], ['KeyD', 'right'],
    ['ArrowUp', 'gas'], ['KeyW', 'jet'], ['KeyR','reset'], ['ControlLeft','boost'], ['ControlRight','boost'], ['ArrowDown', 'brake'], ['KeyS', 'brake'],
    ['Space', 'boost'], ['ShiftLeft','drift'], ['ShiftRight','drift']
  ]);
  const active = () => race && !race.done && !race.paused && !panel.open;
  function syncControls() {
    const actions = new Set(controlSources.values());
    for (const key of Object.keys(inputs)) inputs[key] = actions.has(key);
    for (const b of pedals) b.classList.toggle('held', actions.has(b.dataset.control));
  }
  function clearInput() {
    endRoadDrag(true);
    wheelDrag=null;
    driftPointer=null;
    controlSources.clear();
    syncControls();
    if (race) {
      if(race.pilot){
        clearSlide(race);
        race.pilot.blocked=false;
        race.pilot.travel=race.pilot.heading=race.pilot.yawRate=0;
        race.pilot.tracks.length=0;
      } else stopSlip(race,false);
      race.yaw=0;
      race.locked=false;
      race.nextTurn=0;
      race.switched=-1;
    }
  }
  function press(source, action) {
    if (!advanceToControl()) return;
    controlSources.set(source, action);
    syncControls();
    if (race.items && (action==='left'||action==='right')) {
      race.lane=clamp(race.lane+(action==='left' ? -1 : 1),-1,1);
    }
    if(action==='boost') boost();
    if(race.pilot && action==='jet') roadJet(race);
    if(race.pilot && action==='reset') resetKart(race);
  }
  function release(source) {
    if (!controlSources.has(source)) return;
    if (active() && !advanceToControl()) return;
    const drift=controlSources.get(source)==='drift';
    if (controlSources.delete(source)) syncControls();
    if (drift && !inputs.drift && race?.items) finishSteering(race);
  }
  // The road is also a one-handed controller in item races. A tap or flick
  // only steers. Keep dragging for a drift. The normal pedals stay independent.
  const road=$('road');
  let roadDrag=null,driftPointer=null;
  function stepLane(source,dir) {
    press(source,dir<0 ? 'left' : 'right');
    release(source);
  }
  function endRoadDrag(cancelled) {
    if (!roadDrag) return;
    clearTimeout(roadDrag.timer);
    roadDrag=null;
    const drifting=controlSources.has('road');
    release('road');
    if (cancelled && drifting && !inputs.drift && race) stopSlip(race,false);
  }
  // The first mouse button owns the pointer. Additional buttons deliver
  // mousedown/up instead of another pointerdown/up on the same pointer.
  let wheelDrag=null;
  road.addEventListener('contextmenu',e=>{ if(active()) e.preventDefault(); });
  road.addEventListener('mousedown',e=>{
    if(!active() || e.button!==2) return;
    e.preventDefault();
    if(roadDrag && race.items) {
      if(advanceToControl()) boost();
    } else if(wheelDrag && race.pilot) press('wheel-slide','drift');
  });
  window.addEventListener('mouseup',e=>{
    if(e.button===2) release('wheel-slide');
    if(e.button===0 && wheelDrag?.mouse) endWheel(false);
    if(e.button===0 && roadDrag) endRoadDrag(false);
  });
  function endWheel(cancelled) {
    if(!wheelDrag) return;
    wheelDrag=null;
    release('wheel-turn');
    release('wheel-slide');
    if(cancelled && race?.pilot) clearSlide(race);
  }
  road.addEventListener('pointerdown',e=>{
    if(!active() || !race.pilot || wheelDrag) return;
    if(e.button===2) {
      if(advanceToControl()) {
        if(jetReady(race.pilot)) roadJet(race);
        else boost();
      }
      return;
    }
    if(e.button!==0 || race.countdown) return;
    road.setPointerCapture(e.pointerId);
    wheelDrag={id:e.pointerId,anchor:e.clientX,mouse:e.pointerType==='mouse'};
  });
  road.addEventListener('pointermove',e=>{
    if(!active() || wheelDrag?.id!==e.pointerId || !race.pilot) return;
    const delta=e.clientX-wheelDrag.anchor;
    const dir=abs(delta)<11?'':delta<0?'left':'right';
    if(!dir) release('wheel-turn');
    else if(controlSources.get('wheel-turn')!==dir) press('wheel-turn',dir);
  });
  for(const type of ['pointerup','lostpointercapture','pointercancel']) {
    road.addEventListener(type,e=>{
      if(wheelDrag?.id===e.pointerId) endWheel(type!=='pointerup');
    });
  }
  road.addEventListener('pointerdown',e=>{
    if (!active() || !race.items || roadDrag) return;
    if (e.button===2 && e.pointerType==='mouse') {
      e.preventDefault();
      if (advanceToControl()) boost();
      return;
    }
    if (race.countdown || e.button!==0) return;
    const box=road.getBoundingClientRect();
    if (e.clientY-box.top<Math.min(72,box.height*.21)) return;
    e.preventDefault();
    road.setPointerCapture(e.pointerId);
    roadDrag={id:e.pointerId,x:e.clientX,y:e.clientY,start:performance.now(),
      side:(e.clientX-box.left)/box.width-.5,step:clamp(box.width*.105,38,68),dir:0,timer:0};
  });
  function dragOnRoad(e) {
    const p=roadDrag;
    if (!p || p.id!==e.pointerId || !active()) return;
    const dx=e.clientX-p.x;
    if (!p.dir && abs(e.clientY-p.y)>Math.max(22,abs(dx)*1.5)) return endRoadDrag(true);
    const dir=Math.sign(dx);
    if (abs(dx)<(dir===p.dir ? p.step : 23)) return;
    const before=race.lane;
    stepLane('road-step',dir);
    p.dir=dir;
    p.x=e.clientX;
    if (race.lane!==before && !p.timer) {
      p.timer=setTimeout(()=>{
        if (roadDrag===p && active()) press('road','drift');
      },90);
    }
  }
  road.addEventListener('pointermove',dragOnRoad);
  road.addEventListener('pointerup',e=>{
    // A short flick can end between two frames without a final move event.
    dragOnRoad(e);
    const p=roadDrag;
    if (!p || p.id!==e.pointerId) return;
    if (active() && !p.dir && abs(p.side)>.08 && performance.now()-p.start<360 &&
        abs(e.clientX-p.x)<23 && abs(e.clientY-p.y)<22) stepLane('road-step',p.side);
    endRoadDrag(false);
  });
  for (const type of ['pointercancel','lostpointercapture']) {
    road.addEventListener(type,e=>{ if (roadDrag?.id===e.pointerId) endRoadDrag(true); });
  }
  for (const b of pedals) {
    let anchor=null;
    function dragDrift(e) {
      if (!active() || driftPointer!==e.pointerId || anchor==null || controlSources.get(e.pointerId)!=='drift') return;
      const dx=e.clientX-anchor;
      // Let the wheel return to centre without lifting off the drift button.
      if (abs(dx)<23) {
        if (!race.items && abs(dx)<14) release('drag'+e.pointerId);
        return;
      }
      const action=dx<0 ? 'left' : 'right';
      press('drag'+e.pointerId,action);
      if (race.items) {
        release('drag'+e.pointerId);
        anchor=e.clientX;
      }
    }
    if (b.id==='drift') b.addEventListener('pointermove',dragDrift);
    b.addEventListener('pointerdown', e => {
      if (!active() || e.button !== 0) return;
      if (b.id==='drift' && driftPointer!==null) return;
      e.preventDefault();
      b.setPointerCapture(e.pointerId);
      if (b.id==='drift') {
        anchor=e.clientX;
        driftPointer=e.pointerId;
      }
      press(e.pointerId, b.dataset.control);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      b.addEventListener(type, e => {
        const cancel=type!=='pointerup' && race && controlSources.get(e.pointerId)==='drift';
        if (type==='pointerup' && b.id==='drift' && race?.items) dragDrift(e);
        if (driftPointer===e.pointerId) driftPointer=null;
        release('drag'+e.pointerId);
        release(e.pointerId);
        if(cancel && !inputs.drift) {
          if (race.pilot) clearSlide(race);
          else stopSlip(race,false);
        }
      });
    }
    b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => {
      if (e.detail === 0 && active()) {
        press('click',b.dataset.control);
        release('click');
      }
    });
  }
  window.addEventListener('keydown', e => {
    const nitroKey=e.code==='ControlLeft'||e.code==='ControlRight';
    if (e.metaKey || e.altKey || e.isComposing || (e.ctrlKey&&!nitroKey) || (nitroKey&&!race?.pilot)) return;
    // Don't spend a late item press on the newly focused rematch button.
    if (panelName === 'result' && ((e.code === 'Space' && performance.now()-resultsShownAt < 420)
      || (e.repeat && (e.code === 'Space' || e.code === 'Enter')))) {
      e.preventDefault();
      return;
    }
    if (race?.done && !panel.open && !e.repeat && ['Escape', 'Enter', 'Space'].includes(e.code)) {
      e.preventDefault();
      showResults();
      return;
    }
    if (e.code === 'KeyP' && panelName === 'pause' && !e.repeat) {
      e.preventDefault();
      resume();
      return;
    }
    if (!active()) return;
    if (race.items && (e.code==='KeyW'||e.code==='KeyR')) return;
    if (e.code==='Space' && race.items && document.activeElement===$('slot')) game.focus({preventScroll:true});
    if (e.code === 'KeyV') {
      e.preventDefault();
      if (!e.repeat) {
        const option=race.items ? 'mirror' : 'camera';
        prefs[option]=!prefs[option];
        save();
        if (!race.items) announce(prefs.camera ? tr('镜头已开启', 'Camera on') : tr('镜头已关闭', 'Camera off'), .65);
      }
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault();
      if (!e.repeat) pause();
      return;
    }
    const action = bindings.get(e.code);
    if (!action) return;
    e.preventDefault();
    if (!e.repeat) press('key-'+e.code,action);
  });
  window.addEventListener('keyup', e => {
    const action = bindings.get(e.code);
    if (action) release('key-'+e.code);
  });

  let frameId = 0;
  let previousFrame = 0;
  let accumulator = 0;
  // Integrate the old controls up to the change, including a short tap
  // entirely between two draws. The clock never goes back to an older RAF.
  function advanceRace(now) {
    const delta = (now - previousFrame) / 1000;
    if (delta > 1 || document.hidden) {
      pause();
      return false;
    }
    if (delta <= 0) return true;
    previousFrame = now;
    accumulator += delta;
    while (accumulator + 1e-9 >= STEP && !race.done) {
      if (race.countdown > 0) {
        const before = Math.ceil(race.countdown);
        race.countdown = Math.max(0, race.countdown - STEP);
        if (!race.launchAttempt && race.countdown <= launchWindow && race.countdown + STEP > launchWindow) audio.effect('ready');
        if (race.countdown < 1e-8) {
          race.countdown = 0;
          if (race.launched) {
            race.v = 12;
            race.turbo = 1.18;
          }
          for (const [i, ai] of race.rivals.entries()) {
            ai.v = [2, 4, 6, 8, 11][i];
            if (i >= 3) ai.turbo = i === 4 ? 2.6 : 1.35;
          }
          audio.play(prefs.song, true);
          audio.effect('go');
          if (race.reel) rememberFrame(race);
        } else if (Math.ceil(race.countdown) < before) audio.effect('tick');
      } else {
        drive(race, STEP);
        if (race.reel) rememberFrame(race);
      }
      accumulator -= STEP;
    }
    return true;
  }

  function presentRace() {
    audio.rev(race.v);
    paintRace();
    updateHud();
    if (race.done) finish();
    else publishProgress();
  }

  function advanceToControl() {
    if (!active() || !advanceRace(performance.now())) return false;
    if (!race.done) return true;
    // Crossing between frames consumes this event and commits the result once.
    cancelAnimationFrame(frameId);
    presentRace();
    return false;
  }

  function frame(now) {
    if (!active() || !advanceRace(now)) return;
    presentRace();
    if (active()) frameId = requestAnimationFrame(frame);
  }

  function run() {
    game.focus({ preventScroll: true });
    previousFrame = performance.now();
    frameId = requestAnimationFrame(frame);
  }

  function start(layout,grand=false,expert=false,training=false) {
    if (trip) {
      toast(tr('车手还在兜风。点金色按钮继续或提前返程。', 'Still cruising! Use the gold button to return.'));
      return;
    }
    if (prefs.usePet && petState === 'loading') {
      if (race) returnHome();
      return;
    }
    if (training) {
      if(!garageMode) garageMode={items:prefs.items,trial:prefs.trial,track:prefs.track,auto:prefs.auto,ghost:prefs.ghost};
      Object.assign(prefs,{items:false,trial:true,auto:true,ghost:false});
    }
    if (grand) {
      if (!garageMode) garageMode={items:prefs.items,trial:prefs.trial,track:prefs.track};
      Object.assign(prefs,{items:true,trial:false,track:tour.rounds.length});
    }
    cancelAnimationFrame(frameId);
    hidePanel();
    clearInput();
    clearDesktop();
    $('toast').hidden = true;
    cancelAnimationFrame(showroomFrame);
    garage.hidden = true;
    game.hidden = false;
    game.classList.remove('parade');
    game.classList.toggle('manual', !prefs.auto && !prefs.items);
    delete $('lap').dataset.gap;
    $('lap').removeAttribute('aria-label');
    $('lap').removeAttribute('title');
    label($('delta'), tr('与个人最佳影车的差距，负数表示领先', 'Gap to personal best. Negative means ahead.'));
    label($('fish-count'), tr('收集的小鱼', 'Fish collected'));
    document.querySelector('[data-control="gas"]').hidden = prefs.auto;
    $('place').replaceChildren();
    if (prefs.trial) $('place').append(icon('timer'));
    audio.stop();
    audio.open();
    audio.effect('tick');
    if (race?.reel) race.reel.length=0;
    // Restart keeps the previous completed attempt. A new deal resets it.
    const same = prefs.items && !grand && race && race.rows === layout && Array.isArray(layout);
    const versus = same && (race.result?.valid && race.checkpoints.length === 4 ? race.checkpoints : race.versus);
    race = makeRace();
    race.grand=grand;
    race.training=training;
    game.classList.toggle('training',training);
    race.expert=grand && (tour.rounds.length ? isMasters(tour.rounds) : expert);
    game.classList.toggle('items',prefs.items);
    game.classList.toggle('racing',!prefs.items);
    if (!prefs.items) race.pilot=roadHandling();
    if (prefs.items) {
      setupSprint(race,Array.isArray(layout) ? layout : null);
      if (versus) race.versus = versus.slice();
      if (prefs.replay) race.reel=[];
    }
    accumulator = 0;
    prepareArtwork(prefs.track);
    roadView = surface($('road'), 1.75);
    paintRace();
    updateHud();
    run();
  }

  function pause() {
    if (!active()) return;
    cancelAnimationFrame(frameId);
    cancelReaction();
    race.paused = true;
    audio.stop();
    clearInput();
    publishProgress(true);
    showPanel('pause', tr('比赛暂停', 'Paused'));
    row(nameOf(race.track),race.grand ? cupName(race.expert) : raceType(prefs.trial, laps(),race.items));
    row(tr('当前用时', 'Elapsed'), shortTime(race.elapsed * 1000));
    toggle('mute', tr('静音', 'Mute'));
    if (race.items) toggle('mirror',tr('后视镜与追兵距离 · V','Rear view and gap · V'));
    else toggle('camera', tr('车手镜头 · V', 'Driver camera · V'));
    if (race.items) content.append(el('p','center',tr('← → 换道　空格出牌　Shift 换道蓄金后松手喷射','← → steer · Space use card · Hold Shift through a lane change, release at gold')));
    else {
      content.append(el('p','center',tr('← → 转向　↓ 刹车　R 复位　空格氮气','← → steer · ↓ brake · R reset · Space nitro')));
      content.append(el('p','center',tr('Shift 顺弯漂移，金色箭头时反打回正，松开后点两次 W。','Slide with Shift. Countersteer at gold, release and tap W twice.')));
    }
    buttons(button(tr('继续比赛', 'Resume'), 'primary', resume));
    buttons(button(tr('回到车库', 'Garage'), 'secondary', returnHome),
      button(tr('重新开始', 'Restart'), 'secondary', () => start(race.rows,race.grand,race.expert,race.training)));
    content.append(el('p', 'center', tr('未完赛的成绩不会保存。', 'Unfinished races are not saved.')));
    content.querySelector('.primary').focus({ preventScroll: true });
  }

  function resume() {
    if (!race?.paused || document.hidden) return;
    hidePanel();
    race.paused = false;
    if (race.countdown <= 0) audio.play(prefs.song, true, race.elapsed);
    else audio.open();
    publishProgress(true);
    run();
  }

  function returnHome() {
    cancelAnimationFrame(frameId);
    garageLine=race?.result?.valid && (!race.driver || race.driver===selectedPet()) ? raceLine(race) : '';
    if (race?.result) waveHello(140);
    hidePanel();
    clearDesktop();
    audio.stop();
    clearInput();
    if (race?.reel) race.reel.length=0;
    race = null;
    if (garageMode) {
      Object.assign(prefs,garageMode);
      garageMode=null;
    }
    props.clear();
    panorama = null;
    roadView = null;
    game.hidden = true;
    garage.hidden = false;
    syncGarage();
    drawGarage();
    $('start').focus({ preventScroll: true });
  }

  function loseFocus() {
    cancelReaction();
    if (race?.done && !panel.open) showResults();
    if (active()) pause();
    else if (panelName === 'music' && previewing >= 0) {
      audio.stop();
      previewing = -1;
      chooseMusic();
    } else audio.stop();
    clearInput();
  }
  window.addEventListener('blur', loseFocus);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus();
    else {
      wakeShowroom();
      if (trip) updateTrip(true);
      animateTrip();
    }
  });
  reduced.addEventListener?.('change', () => { wakeShowroom(); paintTrip(); animateTrip(); });
  window.addEventListener('pagehide', () => {
    loseFocus();
    if (!trip || !supportsTimer() || trip.hold) clearDesktop();
  });
  window.addEventListener('resize', () => {
    if (!garage.hidden) {
      drawGarage();
      if (panelName === 'driver') refreshChooser?.();
    } else if (!journey.hidden) {
      rideView = surface($('journey'), 1.65);
      paintTrip();
    } else if (race) {
      roadView = surface($('road'), 1.75);
      paintRace();
      const finishArt = panelName === 'result' && content.querySelector('.finish-art');
      if (finishArt) drawFinishArt(finishArt,race);
    }
  });

  async function boot() {
    garage.inert = true;
    storageState = 'memory';
    let meta;
    if (api?.ready) {
      try {
        const init = await withTimeout(api.ready(), 2400);
        meta = init?.petMeta;
        english = Boolean(init?.locale && !/^zh/i.test(init.locale));
        restore(await withTimeout(api.storage.get(storageKey), 2400));
        storageState = 'ready';
      } catch {
        // A failed read must never lead to overwriting a previous save.
        storageState = 'failed';
      }
    }
    if (!hasCamera || !prefs.usePet) waveHello(160);
    initGarage();
    if (hasCamera) {
      api.on?.('pet-changed', petChanged);
      if (prefs.usePet || trip?.cat === petSlot) loadPet(meta);
    }

    bindClub();
    garage.inert = false;
    if (storageState === 'failed') showSaveStatus();
  }
  boot();
})();
