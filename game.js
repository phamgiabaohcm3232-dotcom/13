/* VÔ HẠN VỖ TAY — V15 COMPLETE (3 Dãy 3 Tầng, Cầu thang mượt, Lỗ chó, Tủ trốn, Bóng ném 15s, Hầm Xe Tăng & Nuke AOE) */
'use strict';

const CHARACTERS = {
  lvl:        { name: 'Thầy Hiệu Trưởng LVL',     img: 'lvl.png.jpg',   fb: ['lvl.jpg', 'lvl.png'] },
  ddq:        { name: 'Thầy Phó Hiệu Trưởng ĐĐQ', img: 'quang.png',     fb: ['quang.png.jpg', 'quang.jpg', 'ddq.png'] },
  VoThiThuHa: { name: 'Cô Võ Thị Thu Hà',         img: 'ha.png.png',    fb: ['ha.png', 'ha.jpg', 'vothithuha.png'] },
  quy:        { name: 'Quý',                      img: 'quy.png.png',   fb: ['quy.png', 'quy.jpg'] },
  tinh:       { name: 'Tình',                     img: 'tinh.png.png',  fb: ['tinh.png', 'tinh.jpg'] },
  nhien:      { name: 'Nhiên',                    img: 'nhien.png.png', fb: ['nhien.png', 'nhien.jpg'] },
  thach:      { name: 'Thạch',                    img: 'thach.png.png', fb: ['thach.png', 'thach.jpg'] },
  huan:       { name: 'Huấn',                     img: 'huan.png.png',  fb: ['huan.png', 'huan.jpg'] },
  vu:         { name: 'Vũ',                       img: 'vu.png.png',    fb: ['vu.png', 'vu.jpg'] }
};

const $ = id => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const snd = (n, v) => { if (typeof soundEngine !== 'undefined' && soundEngine[n]) soundEngine[n](v); };
const V3 = (x, z, y) => new THREE.Vector3(x, y || 0, z);

let renderer, scene, camera, ambient, flashlight, batonMesh, clk;
let started = false, over = false, T = 0;
let difficulty = 1;
let solids = [], interacts = [], bosses = [], ghosts = [], bots = [], traps = [], hides = [], balls = [], ramps = [];
let solidGrid = {};
const GRID_SIZE = 10;
const keys = {};

// Tốc độ chuẩn tỷ lệ 20 (đi bộ) / 30 (chạy) / 18.5 (Boss tuần)
const SPEED_WALK = 7.2, SPEED_RUN = 10.8, SPEED_BOSS = 6.65;
const GRAVITY = 21.0, JUMP_FORCE = 7.6;

const P = {
  pos: new THREE.Vector3(0, 1.7, 72), vy: 0, onGround: true,
  yaw: 0, pitch: 0, crouch: false, hidden: null,
  noise: 0, baton: 0, buff: 0, frozen: 0, exposed: 0,
  st: 100, tired: false, flashOn: true
};

const S = {
  code: false, breakers: [], lab: false,
  chainCut: false, tankKey: false, gas: false, fuse: false, power: false,
  hold: 0, gateOpen: false
};
const inv = { acid: false, tankKey: false, gas: false, cutters: false, ball: false };
const ORDER = [0, 2, 3, 1], BRN = ['Đỏ', 'Lam', 'Vàng', 'Lục'], BRC = [0xff2222, 0x2266ff, 0xffd22a, 0x22cc55];
const notes = [];

let dlgQ = [], dlgDone = null, modalOpen = false, msgT = 0;
let CAUGHT_CUT = null, END = null;
let CUTSCENE_CAM = null, CUT_ANIM = null;
let WA, WB, WC, lockLab, lockElec, lockWare, gate, tankGroup, heroMesh;

// ============================================================
// 1. SPATIAL GRID, TEXTURES & ZONE BANNER 2 GIÂY
// ============================================================
function addToGrid(s) {
  const minX = Math.floor(s.minX / GRID_SIZE), maxX = Math.floor(s.maxX / GRID_SIZE);
  const minZ = Math.floor(s.minZ / GRID_SIZE), maxZ = Math.floor(s.maxZ / GRID_SIZE);
  for (let x = minX; x <= maxX; x++) {
    for (let z = minZ; z <= maxZ; z++) {
      const k = x + ',' + z;
      if (!solidGrid[k]) solidGrid[k] = [];
      solidGrid[k].push(s);
    }
  }
}

function getSolidsNear(x, z, r) {
  const minX = Math.floor((x - r) / GRID_SIZE), maxX = Math.floor((x + r) / GRID_SIZE);
  const minZ = Math.floor((z - r) / GRID_SIZE), maxZ = Math.floor((z + r) / GRID_SIZE);
  const res = new Set();
  for (let cx = minX; cx <= maxX; cx++) {
    for (let cz = minZ; cz <= maxZ; cz++) {
      const k = cx + ',' + cz;
      if (solidGrid[k]) {
        const list = solidGrid[k];
        for (let i = 0; i < list.length; i++) res.add(list[i]);
      }
    }
  }
  return res;
}

const MT = {};
function noiseTex(hex, varAlpha, repX, repY) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = hex;
  g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 650; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * varAlpha})`;
    g.fillRect(Math.random() * 64, Math.random() * 64, 2, 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repX || repY) t.repeat.set(repX || 1, repY || 1);
  return t;
}

function mat(k) {
  if (MT[k]) return MT[k];
  const colors = {
    brick: '#33221e',
    wall: '#6e6b5c',
    wood: '#452b18',
    concrete: '#4a4d4a',
    metal: '#334155',
    tile: '#3b424c',
    grass: '#101f12',
    spike: '#cbd5e1',
    stair: '#64748b'
  };
  if (k === 'lamp' || k === 'lampF') return MT[k] = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  return MT[k] = new THREE.MeshLambertMaterial({ map: noiseTex(colors[k] || '#333', 0.45) });
}

function makeSignBoard(text, borderHex, x, y, z, rotY) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 112;
  const g = c.getContext('2d');
  g.fillStyle = '#060911';
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = borderHex || '#facc15';
  g.lineWidth = 8;
  g.strokeRect(4, 4, 504, 104);
  g.fillStyle = borderHex || '#facc15';
  g.font = 'bold 30px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 256, 56);
  const tex = new THREE.CanvasTexture(c);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 1.35),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })
  );
  mesh.position.set(x, y, z);
  if (rotY) mesh.rotation.y = rotY;
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  scene.add(mesh);
  return mesh;
}

const ZONES = [
  { id: 'yard',      name: '🏫 SÂN TRƯỜNG TRUNG TÂM',                 minX: -28, maxX: 28,  minZ: 34,   maxZ: 125, minY: -1, maxY: 3.5 },
  { id: 'k10',       name: '🏫 DÃY KHỐI 10 (3 TẦNG — PTN HÓA HỌC)',    minX: -92, maxX: -28, minZ: 58,   maxZ: 82,  minY: -1, maxY: 13 },
  { id: 'k11',       name: '🏫 DÃY KHỐI 11 (3 TẦNG — Y TẾ & CAN XĂNG)', minX: 28,  maxX: 92,  minZ: 58,   maxZ: 82,  minY: -1, maxY: 13 },
  { id: 'k12',       name: '🏫 DÃY KHỐI 12 (3 TẦNG — THƯ VIỆN & ĐIỆN)', minX: -52, maxX: 52,  minZ: 8,    maxZ: 32,  minY: -1, maxY: 13 },
  { id: 'gym',       name: '🏀 NHÀ THI ĐẤU & PHÒNG BẢO VỆ',            minX: 84,  maxX: 108, minZ: -32,  maxZ: -8,  minY: -1, maxY: 9 },
  { id: 'tunnel',    name: '🕳️ HẦM TRÚ ẨN (LỖ CHÓ CẦU CHÌ)',           minX: -70, maxX: -60, minZ: 38,   maxZ: 62,  minY: -1, maxY: 3 },
  { id: 'bunker',    name: '🚜 MẬT THẤT NGẦM — HẦM XE TĂNG',           minX: -12, maxX: 12,  minZ: -112, maxZ: -74, minY: -6, maxY: -0.5 },
  { id: 'gate',      name: '🚪 CỔNG BẮC — LỐI THOÁT HIỂM',             minX: -15, maxX: 15,  minZ: -129, maxZ: -114,minY: -1, maxY: 5 }
];
let currentZoneId = '';
let zoneBannerTimer = 0;

function updateZoneBanner(dt) {
  let banner = $('zoneBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'zoneBanner';
    banner.style.cssText = 'position:fixed;top:76px;left:50%;transform:translateX(-50%);z-index:35;background:rgba(6,10,20,0.92);border:2px solid #38bdf8;border-radius:10px;padding:8px 24px;font-size:15px;font-weight:bold;color:#e0f2fe;letter-spacing:1px;box-shadow:0 4px 20px rgba(0,0,0,0.75);pointer-events:none;opacity:0;transition:opacity 0.25s;';
    document.body.appendChild(banner);
  }
  if (zoneBannerTimer > 0) {
    zoneBannerTimer -= dt;
    if (zoneBannerTimer <= 0) banner.style.opacity = '0';
  }
  const feetY = P.pos.y - (P.crouch ? 0.95 : 1.7);
  let found = null;
  for (let i = 0; i < ZONES.length; i++) {
    const z = ZONES[i];
    if (P.pos.x >= z.minX && P.pos.x <= z.maxX && P.pos.z >= z.minZ && P.pos.z <= z.maxZ && feetY >= z.minY && feetY <= z.maxY) {
      found = z;
      break;
    }
  }
  if (found && found.id !== currentZoneId) {
    currentZoneId = found.id;
    const floorTag = (found.id === 'k10' || found.id === 'k11' || found.id === 'k12')
      ? ` — TẦNG ${Math.min(3, Math.floor((feetY + 0.5) / 4) + 1)}`
      : '';
    banner.textContent = found.name + floorTag;
    banner.style.opacity = '1';
    zoneBannerTimer = 2.0;
  } else if (!found) {
    currentZoneId = '';
  }
}

// ============================================================
// 2. KIẾN TRÚC 3 DÃY 3 TẦNG, CẦU THANG DỐC, LỖ CHÓ, HẦM XE TĂNG
// ============================================================
function box(x, y, z, w, h, d, m, o) {
  o = o || {};
  const g = new THREE.BoxGeometry(w, h, d);
  const me = new THREE.Mesh(g, typeof m === 'string' ? mat(m) : m);
  me.position.set(x, y + h / 2, z);
  if (!o.dyn) { me.matrixAutoUpdate = false; me.updateMatrix(); }
  scene.add(me);
  const a = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, minY: y, maxY: y + h, mesh: me };
  if (!o.ns) { solids.push(a); addToGrid(a); }
  return a;
}

function kill(s) {
  if (!s) return;
  s.dead = true;
  if (s.mesh) s.mesh.visible = false;
}

function wall(ax, f, a, b, gaps, m, h, yBase) {
  m = m || 'wall'; h = h || 4; yBase = yBase || 0;
  const T2 = 0.4;
  gaps = (gaps || []).sort((p, q) => p.c - q.c);
  let cur = a;
  const put = (s, e, y, hh) => {
    if (e - s < 0.05 || hh <= 0) return;
    const c = (s + e) / 2, l = e - s;
    ax === 'x' ? box(c, yBase + y, f, l, hh, T2, m) : box(f, yBase + y, c, T2, hh, l, m);
  };
  gaps.forEach(g => {
    put(cur, g.c - g.w / 2, 0, h);
    put(g.c - g.w / 2, g.c + g.w / 2, g.t, h - g.t);
    cur = g.c + g.w / 2;
  });
  put(cur, b, 0, h);
}

const D = c => ({ c, w: 2.4, t: 2.6 });
const V = c => ({ c, w: 1.5, t: 1.25 }); // Lỗ chó thấp (phải bấm C cúi mới chui qua được)

// Thêm dốc cầu thang mượt (ramp) + bậc thang trực quan
function addStairRamp(x, zStart, zEnd, yStart, yEnd, width) {
  ramps.push({
    minX: x - width / 2, maxX: x + width / 2,
    z1: zStart, z2: zEnd, y1: yStart, y2: yEnd
  });
  const steps = 14;
  const dz = (zEnd - zStart) / steps;
  const dy = (yEnd - yStart) / steps;
  for (let i = 0; i < steps; i++) {
    const sy = yStart + i * dy;
    const sz = zStart + (i + 0.5) * dz;
    box(x, sy, sz, width - 0.1, Math.abs(dy) + 0.12, Math.abs(dz) + 0.1, 'stair', { ns: 1 });
  }
}

function getFloorHeight(x, z, feetY) {
  // Kiểm tra các cầu thang & đường dốc hầm
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (x >= r.minX && x <= r.maxX) {
      const minZ = Math.min(r.z1, r.z2), maxZ = Math.max(r.z1, r.z2);
      if (z >= minZ && z <= maxZ) {
        const t = THREE.MathUtils.clamp((z - r.z1) / (r.z2 - r.z1), 0, 1);
        const rampY = r.y1 + t * (r.y2 - r.y1);
        if (Math.abs(feetY - rampY) < 1.35) return rampY;
      }
    }
  }
  // Mật thất hầm ngầm xe tăng (y = -4.0)
  if (x >= -10 && x <= 10 && z >= -106 && z <= -86 && feetY < -1.0) {
    return -4.0;
  }
  // Sàn các tầng của 3 dãy phòng học (Tầng 1: 0, Tầng 2: 4, Tầng 3: 8)
  const inK10 = (x >= -85 && x <= -25 && z >= 60 && z <= 80);
  const inK11 = (x >= 25 && x <= 85 && z >= 60 && z <= 80);
  const inK12 = (x >= -45 && x <= 45 && z >= 10 && z <= 30);
  if (inK10 || inK11 || inK12) {
    if (feetY >= 7.2) return 8.0;
    if (feetY >= 3.2) return 4.0;
  }
  return 0;
}

// Dựng dãy phòng học 3 tầng rộng rãi (mỗi tầng 6–8 phòng, có hành lang, cầu thang 2 đầu, lỗ chó & tủ trốn)
function build3StoryWing(cx, cz, roomCount, labelTitle, borderHex) {
  const len = roomCount * 10;
  const x0 = cx - len / 2, x1 = cx + len / 2;
  const zN = cz - 10, zS = cz + 10;
  const R = [];

  for (let floor = 0; floor < 3; floor++) {
    const y = floor * 4.0;
    const isGround = floor === 0;

    // Tường bao ngoài 4 mặt (Tầng 1 có cửa ra sân ở giữa và 2 đầu)
    wall('x', zN, x0, x1, isGround ? [D(cx), D(x0 + 5), D(x1 - 5)] : [], 'brick', 4, y);
    wall('x', zS, x0, x1, isGround ? [D(cx)] : [], 'brick', 4, y);
    wall('z', x0, zN, zS, isGround ? [D(cz)] : [], 'brick', 4, y);
    wall('z', x1, zN, zS, isGround ? [D(cz)] : [], 'brick', 4, y);

    // Sàn từng tầng (tách độ cao Y tránh Z-fighting; chừa ô thông tầng ở đầu cầu thang x0+3 và x1-3)
    if (isGround) {
      box(cx, 0.02, cz, len, 0.08, 20, 'tile', { ns: 1 });
    } else {
      // Sàn giữa không đè lên giếng cầu thang 2 đầu
      box(cx, y, cz, len - 12, 0.25, 20, 'tile');
      // Chiếu nghỉ 2 đầu cầu thang
      box(x0 + 3, y, cz + 6.5, 6, 0.25, 7, 'tile');
      box(x1 - 3, y, cz - 6.5, 6, 0.25, 7, 'tile');
      // Lan can giếng thang tầng trên
      box(x0 + 6, y + 0.25, cz - 2.5, 0.2, 0.9, 13, 'metal');
      box(x1 - 6, y + 0.25, cz + 2.5, 0.2, 0.9, 13, 'metal');
    }

    // Dựng các phòng học dọc theo dãy (trừ 2 khoang đầu làm giếng cầu thang)
    for (let k = 1; k < roomCount - 1; k++) {
      const rx = x0 + k * 10 + 5;
      // Vách ngăn ngang tạo hành lang rộng 4m ở giữa (từ cz-2 đến cz+2)
      // Phòng lẻ ở phía Bắc (z từ zN đến cz-2): một số phòng khóa cửa ngoài, chỉ chui lỗ chó từ phòng bên cạnh vào!
      const northLocked = (k === 2 || k === 4);
      wall('x', cz - 2, rx - 5, rx + 5, northLocked ? [] : [D(rx)], 'wall', 4, y);
      wall('x', cz + 2, rx - 5, rx + 5, [D(rx)], 'wall', 4, y);

      // Vách ngăn dọc giữa các phòng (k chẵn có LỖ CHÓ thông sang phòng khóa bên cạnh)
      if (k < roomCount - 2) {
        const hasDogHole = (k % 2 === 1);
        wall('z', rx + 5, zN, cz - 2, hasDogHole ? [V(cz - 6)] : [], 'wall', 4, y);
        wall('z', rx + 5, cz + 2, zS, hasDogHole ? [V(cz + 6)] : [], 'wall', 4, y);
      }

      // Lưu thông tin phòng (Tầng 1..3)
      R.push({ floor, x: rx, z: cz - 6, y, side: -1, locked: northLocked });
      R.push({ floor, x: rx, z: cz + 6, y, side: 1, locked: false });

      // Bàn ghế học sinh trong phòng
      box(rx - 2.2, y + 0.1, cz - 6, 1.5, 0.78, 0.75, 'wood');
      box(rx + 2.2, y + 0.1, cz - 6, 1.5, 0.78, 0.75, 'wood');
      box(rx - 2.2, y + 0.1, cz + 6, 1.5, 0.78, 0.75, 'wood');
      box(rx + 2.2, y + 0.1, cz + 6, 1.5, 0.78, 0.75, 'wood');

      // Tủ sắt đặt dọc hành lang để chui vào trốn (bấm E)
      if (k % 2 === 1) {
        const lx = rx - 3.6, lz = cz + 1.3;
        box(lx, y + 0.1, lz, 1.2, 2.2, 0.9, 'metal');
        hides.push({
          pos: new THREE.Vector3(lx, y + 1.1, lz),
          out: new THREE.Vector3(lx, y + 1.7, cz - 0.5)
        });
      }
    }

    // Cầu thang dốc nối lên tầng trên (Tầng 1->2 ở đầu trái x0+3, Tầng 2->3 ở đầu phải x1-3)
    if (floor < 2) {
      if (floor === 0) {
        addStairRamp(x0 + 3, cz - 6, cz + 3, 0, 4.0, 4.6);
      } else {
        addStairRamp(x1 - 3, cz + 6, cz - 3, 4.0, 8.0, 4.6);
      }
    }

    const pl = new THREE.PointLight(0xfef3c7, 0.65, 42);
    pl.position.set(cx, y + 3.4, cz);
    scene.add(pl);
  }

  // Mái tòa nhà 3 tầng
  box(cx, 12.0, cz, len + 1, 0.45, 21, 'concrete', { ns: 1 });
  makeSignBoard(labelTitle, borderHex, cx, 13.5, zN - 0.3, 0);
  makeSignBoard(labelTitle, borderHex, cx, 13.5, zS + 0.3, Math.PI);

  return { R, cz, x0, x1 };
}

function buildTankModel() {
  const g = new THREE.Group();
  const armor = new THREE.MeshLambertMaterial({ color: 0x365314 });
  const track = new THREE.MeshLambertMaterial({ color: 0x18181b });
  [-1.5, 1.5].forEach(tx => {
    const tr = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.85, 5.2), track);
    tr.position.set(tx, 0.42, 0);
    g.add(tr);
  });
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.7, 1.05, 4.8), armor);
  hull.position.y = 0.95;
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.85, 12), armor);
  turret.position.y = 1.85;
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 3.8, 10), armor);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 1.85, -2.5);
  const light = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfef08a }));
  light.position.set(0, 1.15, -2.45);
  g.add(hull, turret, barrel, light);
  g.position.set(0, -4.0, -98);
  scene.add(g);
  return g;
}

function buildWorld() {
  const gm = new THREE.MeshLambertMaterial({ map: noiseTex('#101f12', 0.45, 60, 60) });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), gm);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  scene.add(ground);

  // Đường sân bê tông (chừa hở đoạn z từ -75 đến -87 để làm lối dốc xuống mật thất hầm xe tăng)
  box(0, 0.015, 25, 10, 0.02, 195, 'concrete', { ns: 1 });
  box(0, 0.015, 70, 160, 0.02, 8, 'concrete', { ns: 1 });

  // 3 Dãy phòng học 3 tầng: Khối 10, Khối 11, Khối 12
  WA = build3StoryWing(-55, 70, 6, 'DÃY KHỐI 10 (3 TẦNG)', '#facc15');
  WB = build3StoryWing(55, 70, 6,  'DÃY KHỐI 11 (3 TẦNG)', '#38bdf8');
  WC = build3StoryWing(0, 20, 8,   'DÃY KHỐI 12 (3 TẦNG)', '#facc15');

  // Nhà Thể Dục & Phòng Bảo Vệ (Đông Bắc)
  box(96, 0.02, -20, 18, 0.08, 20, 'wood', { ns: 1 });
  box(96, 7.0, -20, 19, 0.4, 21, 'concrete', { ns: 1 });
  wall('x', -30, 87, 105, [], 'brick', 7);
  wall('z', 87, -30, -10, [D(-20)], 'brick', 7);
  wall('z', 105, -30, -10, [], 'brick', 7);
  wall('x', -10, 87, 105, [D(96)], 'brick', 7);
  makeSignBoard('PHÒNG THỂ DỤC & BẢO VỆ', '#22c55e', 96, 8.2, -9.6, 0);

  // MẬT THẤT NGẦM DƯỚI LÒNG ĐẤT CHỨA XE TĂNG (y = -4.0)
  addStairRamp(0, -75, -87, 0, -4.0, 5.6); // Dốc đi xuống lòng đất
  box(0, -4.05, -96, 18, 0.1, 20, 'concrete'); // Sàn hầm ngầm
  box(0, -0.15, -96, 18, 0.25, 18, 'concrete'); // Trần hầm
  wall('x', -106, -9, 9, [], 'concrete', 4, -4);
  wall('z', -9, -106, -86, [], 'concrete', 4, -4);
  wall('z', 9, -106, -86, [], 'concrete', 4, -4);
  // Cửa sắt khóa dây xích chặn lối vào hầm ngầm tại z = -87
  lockWare = box(0, -4.0, -87, 5.8, 3.8, 0.4, new THREE.MeshLambertMaterial({ color: 0x991b1b }), { dyn: 1 });
  makeSignBoard('⚠️ MẬT THẤT NGẦM — HẦM XE TĂNG', '#ef4444', 0, 2.2, -74.5, 0);
  tankGroup = buildTankModel();

  // Cổng Bắc & Tường bao
  gate = box(0, 0, -128, 12, 5, 0.6, 'metal', { dyn: 1 });
  wall('x', -128, -130, -6, [], 'metal', 3.8);
  wall('x', -128, 6, 130, [], 'metal', 3.8);
  wall('x', 128, -130, 130, [], 'metal', 3.8);
  wall('z', -128, -130, 130, [], 'metal', 3.8);
  wall('z', 128, -130, 130, [], 'metal', 3.8);
  makeSignBoard('CỔNG BẮC (LỐI THOÁT HIỂM)', '#22c55e', 0, 5.8, -127.2, 0);

  // Hầm Trú Ẩn (Đường luồn lỗ chó lấy Cầu Chì)
  box(-65, 0.02, 48, 4, 0.08, 18, 'concrete', { ns: 1 });
  box(-67, 0, 48, 0.25, 1.35, 18, 'concrete');
  box(-63, 0, 48, 0.25, 1.35, 18, 'concrete');
  box(-65, 1.35, 48, 4.5, 0.3, 18, 'concrete');
  makeSignBoard('HẦM TRÚ ẨN (BÒ C)', '#a855f7', -65, 2.3, 57.2, 0);

  // Đặt các vật phẩm & cơ chế giải đố khắp 3 dãy 3 tầng
  const k12_lib  = WC.R[0];  // Tầng 1 Khối 12: Thư Viện
  const k12_elec = WC.R[4];  // Tầng 1 Khối 12: Phòng Cầu Dao
  const k12_top  = WC.R[14]; // Tầng 2 Khối 12: Phòng Tin Học / Sổ Trực
  const k10_lab  = WA.R[8];  // Tầng 2 Khối 10: PTN Hóa Học
  const k11_med  = WB.R[1];  // Tầng 1 Khối 11: Phòng Y Tế
  const k11_top  = WB.R[16]; // Tầng 3 Khối 11: Kho Dụng Cụ (Can Xăng)

  lockElec = box(k12_elec.x, 0.1, k12_elec.z + 4, 2.4, 2.6, 0.3, new THREE.MeshLambertMaterial({ color: 0xb91c1c }), { dyn: 1 });
  lockLab  = box(k10_lab.x, 4.1, k10_lab.z + 4, 2.4, 2.6, 0.3, new THREE.MeshLambertMaterial({ color: 0xb91c1c }), { dyn: 1 });

  item(k12_lib.x, 1.2, k12_lib.z, 'Mở Máy Tính Thư Viện (Khối 12 - Tầng 1)', () => {
    if (S.code) say('Phòng Cầu Dao đã mở khóa rồi!');
    else openComputer();
  });
  item(k12_lib.x + 2.8, 1.2, k12_lib.z, 'Tra Sổ Mượn Sách', () => {
    note('Sổ mượn sách: Mật mã máy tính là 3740. Cầu chì ở Hầm Trú Ẩn (bấm C để bò).');
  });
  item(k12_top.x, 5.2, k12_top.z, 'Đọc Sổ Trực Ban (Khối 12 - Tầng 2)', () => {
    note('Sổ trực ban: Gạt cầu dao theo thứ tự ĐỎ → VÀNG → LỤC → LAM.');
  });

  // Phòng Bảo Vệ & Thể Dục: Kìm Cắt Xích + Quả Bóng Rổ
  item(91, 1.2, -16, 'Lấy Kìm Cắt Xích (Phòng Bảo Vệ)', () => {
    if (inv.cutters) return;
    inv.cutters = true;
    note('[Kìm Cắt Xích] Xuống dốc hầm ngầm phía Bắc để cắt xích khóa hầm Xe Tăng!');
  });
  item(99, 1.2, -23, 'Lấy Quả Bóng Rổ (Ném Chuột Trái choáng Boss 15s)', () => {
    if (inv.ball) return;
    inv.ball = true;
    say('🏀 Đã nhặt Bóng Rổ! Bấm CHUỘT TRÁI ném thẳng vào mặt Boss để làm choáng 15 giây!');
  });

  // Khối 10 Tầng 2: Axit
  item(k10_lab.x, 5.2, k10_lab.z, 'Lấy Lọ Axit Ăn Mòn (Khối 10 - Tầng 2)', () => {
    if (inv.acid) return;
    inv.acid = true;
    note('[Lọ Axit] Dùng để ăn mòn chốt khóa bên trong hầm Xe Tăng.');
  });

  // Khối 11 Tầng 1 & Tầng 3: Chìa Khóa Xe Tăng & Can Xăng
  item(k11_med.x, 1.2, k11_med.z, 'Lấy Chìa Khóa Xe Tăng (Khối 11 - Tầng 1)', () => {
    if (inv.tankKey) return;
    inv.tankKey = true;
    S.tankKey = true;
    note('[Chìa Khóa Xe Tăng] Cần thêm Can Xăng (Khối 11 - Tầng 3) và Kìm Cắt Xích.');
  });
  item(k11_top.x, 9.2, k11_top.z, 'Lấy Can Xăng Đầy (Khối 11 - Tầng 3)', () => {
    if (inv.gas) return;
    inv.gas = true;
    S.gas = true;
    note('[Can Xăng Đầy] Đã có xăng cho Xe Tăng!');
  });

  // Hầm Trú Ẩn: Cầu Chì
  item(-65, 1.0, 41, 'Lấy Cầu Chì Trong Hầm (Bò C)', () => {
    if (S.fuse) return;
    S.fuse = true;
    note('[Cầu Chì] Đem xuống Mật Thất Hầm Xe Tăng để kích hoạt hệ thống!');
  });

  // 4 Cầu dao trong Phòng Cầu Dao (Khối 12 Tầng 1)
  for (let i = 0; i < 4; i++) {
    const bx = k12_elec.x - 3 + i * 2;
    box(bx, 1.0, k12_elec.z - 2.6, 1.1, 1.3, 0.3, new THREE.MeshLambertMaterial({ color: BRC[i] }), { ns: 1 });
    item(bx, 1.4, k12_elec.z - 1.8, 'Gạt Cầu Dao ' + BRN[i], () => pull(i));
  }

  // Tương tác tại cửa Hầm Ngầm & Xe Tăng dưới lòng đất
  item(0, -2.8, -86.2, 'Cắt Dây Xích Khóa Mật Thất Xe Tăng', () => {
    if (!inv.cutters) return say('Dây xích thép quá dày! Cần Kìm Cắt Xích ở Phòng Bảo Vệ (Đông Bắc).');
    inv.cutters = false;
    S.chainCut = true;
    kill(lockWare);
    snd('playBlackout');
    say('✂️ ĐÃ CẮT ĐỨT XÍCH! Mật thất ngầm đã mở — tiến vào khởi động Xe Tăng!');
  });

  item(0, -2.8, -94.5, 'KHỞI ĐỘNG XE TĂNG TỔNG LỰC (Thoát Hiểm)', () => {
    if (!S.chainCut) return say('Cửa hầm đang khóa xích!');
    const miss = [];
    if (!S.tankKey) miss.push('Chìa Khóa Xe Tăng (Khối 11 - Tầng 1)');
    if (!S.gas) miss.push('Can Xăng (Khối 11 - Tầng 3)');
    if (!S.fuse) miss.push('Cầu Chì (Hầm Trú Ẩn)');
    if (miss.length > 0) return say('Chưa đủ phụ tùng Xe Tăng! Còn thiếu: ' + miss.join(', '));
    over = true;
    startEnding();
  });

  // Bẫy gai đặt rải rác
  [[-22, 20, 0], [18, 20, 0], [-55, 70, 0], [55, 70, 0], [0, -45, 0], [-45, 70, 4]].forEach(p => {
    const g = new THREE.Group();
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.55, 5), mat('spike'));
      c.position.set(rnd(-0.45, 0.45), 0.27, rnd(-0.45, 0.45));
      g.add(c);
    }
    g.position.set(p[0], p[2] + 0.02, p[1]);
    scene.add(g);
    traps.push({ x: p[0], z: p[1], y: p[2], g, on: true });
  });
}

function item(x, y, z, label, act) {
  const it = { pos: new THREE.Vector3(x, y, z), label, act };
  interacts.push(it);
  const g = new THREE.Group();
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0x22ff88 }));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 16), new THREE.MeshBasicMaterial({ color: 0x22ff88, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -0.85;
  g.add(orb, ring);
  g.position.set(x, y, z);
  scene.add(g);
  it.mesh = g;
  return it;
}

function pull(i) {
  S.breakers.push(i);
  snd('playPickup');
  const n = S.breakers.length - 1;
  if (S.breakers[n] !== ORDER[n]) {
    S.breakers = [];
    say('⚠️ SAI THỨ TỰ CẦU DAO! Còi báo động vang lên — Lộ vị trí!');
    snd('playAlarm');
    P.exposed = 6;
  } else if (S.breakers.length === 4) {
    S.lab = true;
    kill(lockLab);
    say('⚡ Đã cấp điện! Cửa PTN Hóa Học (Khối 10 - Tầng 2) đã mở!');
  } else {
    say('Gạt đúng cầu dao ' + BRN[i] + ' (' + S.breakers.length + '/4)');
  }
}

function openComputer() {
  modalOpen = true;
  $('computerModal').classList.remove('hidden');
  $('computerHint').textContent = 'Nhập mật mã 4 chữ số (Gợi ý: Sổ mượn sách ngay bên cạnh).';
  $('computerInput').value = '';
  $('computerError').textContent = '';
  if (document.exitPointerLock) document.exitPointerLock();
  setTimeout(() => $('computerInput').focus(), 50);
}

function submitComputerPassword() {
  if ($('computerInput').value.trim() === '3740') {
    S.code = true;
    kill(lockElec);
    say('💻 Mở khóa thành công! Phòng Cầu Dao (Khối 12 - Tầng 1) đã mở.');
    closeComputerModal();
  } else {
    $('computerError').textContent = 'SAI MẬT MÃ! Xem Sổ mượn sách ngay trong Thư Viện.';
  }
}

function closeComputerModal() {
  modalOpen = false;
  $('computerModal').classList.add('hidden');
  if (renderer && renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock();
}

// ============================================================
// 3. NHÂN VẬT 3D & GẮN ẢNH MẶT (9 NHÂN VẬT + 5 BẢO VỆ + 7 BÓNG MA)
// ============================================================
function human(col, skin, tieCol) {
  const g = new THREE.Group();
  const M = c => new THREE.MeshLambertMaterial({ color: c });
  const add = (geo, c, x, y, z) => {
    const m = new THREE.Mesh(geo, M(c));
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  add(new THREE.BoxGeometry(0.56, 0.78, 0.30), col, 0, 1.28, 0);
  if (tieCol) add(new THREE.BoxGeometry(0.08, 0.45, 0.04), tieCol, 0, 1.32, 0.16);
  add(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 8), skin, 0, 1.74, 0);
  g.head = add(new THREE.SphereGeometry(0.22, 12, 10), skin, 0, 1.94, 0);
  add(new THREE.SphereGeometry(0.23, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), 0x0f172a, 0, 1.96, -0.02);

  const armL = new THREE.Group(); armL.position.set(-0.37, 1.62, 0);
  const aLM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.15), M(col)); aLM.position.y = -0.34;
  armL.add(aLM); g.add(armL); g.armL = armL;

  const armR = new THREE.Group(); armR.position.set(0.37, 1.62, 0);
  const aRM = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.72, 0.15), M(col)); aRM.position.y = -0.34;
  armR.add(aRM); g.add(armR); g.armR = armR;

  const legL = new THREE.Group(); legL.position.set(-0.15, 0.88, 0);
  const lLM = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.88, 0.20), M(0x0f172a)); lLM.position.y = -0.44;
  legL.add(lLM); g.add(legL); g.legL = legL;

  const legR = new THREE.Group(); legR.position.set(0.15, 0.88, 0);
  const lRM = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.88, 0.20), M(0x0f172a)); lRM.position.y = -0.44;
  legR.add(lRM); g.add(legR); g.legR = legR;

  return g;
}

function makeFallbackFaceTex(label) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#f1c27d';
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#0f172a';
  g.font = 'bold 34px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, 64, 64);
  return new THREE.CanvasTexture(c);
}

function loadFace(key, cb) {
  const c = CHARACTERS[key];
  if (!c) { cb(makeFallbackFaceTex('GV')); return; }
  const list = [c.img].concat(c.fb || []).filter(Boolean);
  const shortLabel = key === 'ddq' ? 'ĐĐQ' : (c.name ? c.name.split(' ').pop() : key);
  function go(i) {
    if (i >= list.length) { cb(makeFallbackFaceTex(shortLabel)); return; }
    new THREE.TextureLoader().load(list[i], cb, undefined, () => go(i + 1));
  }
  go(0);
}

function makeChar(key, col, x, z, isBoss, tieCol) {
  const g = human(col, 0xf1c27d, tieCol);
  g.scale.setScalar(isBoss ? 1.15 : 0.96);
  g.position.set(x, 0, z);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(0.38, 0.42),
    new THREE.MeshBasicMaterial({ map: makeFallbackFaceTex(key === 'ddq' ? 'ĐĐQ' : key.toUpperCase()) })
  );
  face.position.set(0, 1.94, 0.22);
  g.add(face);
  loadFace(key, t => {
    face.material.map = t;
    face.material.needsUpdate = true;
  });
  scene.add(g);
  return { key, g };
}

// ============================================================
// 4. VA CHẠM 3D CHUẨN (BOSS KHÔNG BAO GIỜ ĐI XUYÊN TƯỜNG)
// ============================================================
function collide3D(p, r, feetY, headY) {
  const near = getSolidsNear(p.x, p.z, r + 1);
  for (const s of near) {
    if (s.dead) continue;
    // Bỏ qua sàn dưới chân hoặc trần phía trên đầu
    if (s.maxY <= feetY + 0.18 || s.minY >= headY - 0.1) continue;
    if (p.x > s.minX - r && p.x < s.maxX + r && p.z > s.minZ - r && p.z < s.maxZ + r) {
      const l = p.x - (s.minX - r), rr = s.maxX + r - p.x, t = p.z - (s.minZ - r), b = s.maxZ + r - p.z;
      const m = Math.min(l, rr, t, b);
      if (m === l) p.x = s.minX - r;
      else if (m === rr) p.x = s.maxX + r;
      else if (m === t) p.z = s.minZ - r;
      else p.z = s.maxZ + r;
    }
  }
}

function los(a, b) {
  const d = a.distanceTo(b), n = Math.ceil(d / 2);
  const midY = (a.y + b.y) * 0.5 + 1.2;
  for (let i = 1; i < n; i++) {
    const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n;
    const near = getSolidsNear(x, z, 0.5);
    for (const s of near) {
      if (!s.dead && x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ && s.minY < midY && s.maxY > midY) return false;
    }
  }
  return true;
}

function makeBoss(key, col, tieCol, x, z, route) {
  const b = makeChar(key, col, x, z, true, tieCol);
  bosses.push({ key, g: b.g, route, ri: 0, state: 'patrol', target: V3(x, z, 0), wait: 0, stun: 0, clapCd: 0, stuck: 0, prevX: x, prevZ: z });
}

function updBoss(b, dt) {
  const g = b.g;
  if (b.stun > 0) {
    b.stun -= dt;
    g.rotation.z = Math.sin(T * 28) * 0.25;
    return;
  }
  g.rotation.z = 0;

  const feetY = P.pos.y - (P.crouch ? 0.95 : 1.7);
  const sameFloor = Math.abs(g.position.y - feetY) < 2.2;
  const dist = g.position.distanceTo(P.pos);
  const viewDist = P.crouch ? 14 : 30;
  const sees = sameFloor && dist < viewDist && !P.hidden && los(g.position, P.pos);

  if (sees || (P.exposed > 0 && sameFloor)) {
    b.state = 'chase';
    b.target.set(P.pos.x, feetY, P.pos.z);
  } else if (b.state === 'chase' && dist > 36) {
    b.state = 'patrol';
  }

  // Bắt trúng người chơi -> Cutscene Nút đỏ + Bom nguyên tử nổ AOE toàn trường
  if (sameFloor && Math.hypot(g.position.x - P.pos.x, g.position.z - P.pos.z) < 1.85 && !P.hidden) {
    caught(b);
    return;
  }

  // Cảnh báo áp sát: CHỈ tiếng vỗ tay + viền đỏ (KHÔNG rung màn hình)
  b.clapCd -= dt;
  if (dist < 28 && b.clapCd <= 0) {
    const vol = Math.max(0.08, 1 - dist / 28);
    snd('playClap', vol);
    b.clapCd = Math.max(0.28, dist / 24);
  }

  const tg = b.state === 'chase' ? b.target : b.route[b.ri];
  const dx = tg.x - g.position.x, dz = tg.z - g.position.z, d = Math.hypot(dx, dz);
  const spd = (b.state === 'chase' ? SPEED_BOSS * 1.22 : SPEED_BOSS) * difficulty * (P.buff > 0 ? 1.15 : 1);

  if (d > 0.8) {
    // Tách bước di chuyển X và Z + va chạm 3D để Boss trượt dọc tường, tuyệt đối không đi xuyên tường
    g.position.x += (dx / d) * spd * dt;
    collide3D(g.position, 0.55, g.position.y, g.position.y + 2.2);
    g.position.z += (dz / d) * spd * dt;
    collide3D(g.position, 0.55, g.position.y, g.position.y + 2.2);
    g.position.y += (getFloorHeight(g.position.x, g.position.z, g.position.y) - g.position.y) * 0.25;
    g.rotation.y = Math.atan2(dx, dz);

    // Chống kẹt tường khi đang đuổi (ví dụ người chơi chui lỗ chó vào phòng khóa)
    if (Math.hypot(g.position.x - b.prevX, g.position.z - b.prevZ) < 0.01) {
      b.stuck += dt;
      if (b.stuck > 1.2) { b.state = 'patrol'; b.stuck = 0; }
    } else {
      b.stuck = 0;
    }
    b.prevX = g.position.x;
    b.prevZ = g.position.z;
  } else if (b.state === 'patrol') {
    b.ri = (b.ri + 1) % b.route.length;
  }

  const sw = Math.sin(T * 10) * 0.55;
  g.legL.rotation.x = sw; g.legR.rotation.x = -sw;
  g.armL.rotation.x = -sw * 0.7; g.armR.rotation.x = sw * 0.7;
}

// 5 Bảo vệ tuần tra 5 trình tự riêng biệt (đi cả sân trường, cầu thang lên xuống 3 tầng và các phòng học)
function makeBot(route) {
  const g = human(0x1e3a8a, 0xf1c27d, 0xfacc15);
  g.position.set(route[0].x, route[0].y || 0, route[0].z);
  scene.add(g);
  bots.push({ g, route, ri: 0, wait: 0 });
}

function updBot(b, dt) {
  const g = b.g;
  if (b.wait > 0) {
    b.wait -= dt;
    g.rotation.y += dt * 1.1;
    return;
  }
  const tg = b.route[b.ri];
  const dx = tg.x - g.position.x, dz = tg.z - g.position.z, d = Math.hypot(dx, dz);
  if (d > 0.7) {
    g.position.x += (dx / d) * 4.5 * dt;
    collide3D(g.position, 0.4, g.position.y, g.position.y + 2.0);
    g.position.z += (dz / d) * 4.5 * dt;
    collide3D(g.position, 0.4, g.position.y, g.position.y + 2.0);
    g.position.y += (getFloorHeight(g.position.x, g.position.z, g.position.y) - g.position.y) * 0.25;
    g.rotation.y = Math.atan2(dx, dz);
  } else {
    b.ri = (b.ri + 1) % b.route.length;
    b.wait = 0.7;
  }
  const sw = Math.sin(T * 8) * 0.5;
  g.legL.rotation.x = sw; g.legR.rotation.x = -sw;

  const feetY = P.pos.y - (P.crouch ? 0.95 : 1.7);
  if (Math.abs(g.position.y - feetY) < 2.2 && g.position.distanceTo(P.pos) < (P.crouch ? 8 : 16) && !P.hidden && los(g.position, P.pos)) {
    if (P.exposed <= 0) {
      snd('playAlarm');
      say('🚨 BẢO VỆ PHÁT HIỆN! Đã hú còi gọi Thầy LVL & ĐĐQ!');
    }
    P.exposed = 5.0;
  }
}

// 7 Bóng ma lang thang (bám đầu 2.0s -> vô hiệu hóa 8.0s)
function makeGhost(x, z) {
  const g = new THREE.Group();
  const cloakMat = new THREE.MeshBasicMaterial({ color: 0x1e1b4b, transparent: true, opacity: 0.85 });
  const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.0, 10), cloakMat);
  cloak.position.y = 1.0;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: 0x090d16 }));
  head.position.y = 1.85;
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
  const eL = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat); eL.position.set(-0.08, 1.88, 0.18);
  const eR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 6, 6), eyeMat); eR.position.set(0.08, 1.88, 0.18);
  g.add(cloak, head, eL, eR);
  g.position.set(x, 0, z);
  scene.add(g);
  ghosts.push({ g, cloakMat, home: V3(x, z), t: V3(x + rnd(-25, 25), z + rnd(-25, 25)), att: 0, off: 0 });
}

function updGhost(gh, dt) {
  const g = gh.g;
  if (gh.off > 0) {
    gh.off -= dt;
    gh.cloakMat.color.setHex(0x64748b);
    gh.cloakMat.opacity = 0.35;
    g.rotation.y += dt * 0.5;
    return;
  }
  gh.cloakMat.color.setHex(0x1e1b4b);
  gh.cloakMat.opacity = 0.85;

  if (gh.att > 0) {
    gh.att -= dt;
    g.position.set(P.pos.x, P.pos.y + 0.6, P.pos.z);
    g.rotation.y += dt * 7;
    P.buff = 6;
    P.exposed = 2.5;
    if (gh.att <= 0) {
      gh.off = 8.0;
      g.position.y = 0;
      say('👻 Bóng ma cạn năng lượng — bị vô hiệu hóa 8 giây!');
    }
    return;
  }

  const dist = g.position.distanceTo(P.pos);
  if (dist < (P.crouch ? 9 : 18) && !P.hidden && los(g.position, P.pos)) {
    const dx = P.pos.x - g.position.x, dz = P.pos.z - g.position.z, d = Math.hypot(dx, dz);
    if (d > 0.05) {
      g.position.x += (dx / d) * 8.2 * dt;
      g.position.z += (dz / d) * 8.2 * dt;
      g.rotation.y = Math.atan2(dx, dz);
    }
    if (d < 1.6) { gh.att = 2.0; snd('playGhost'); }
  } else {
    const dx = gh.t.x - g.position.x, dz = gh.t.z - g.position.z, d = Math.hypot(dx, dz);
    if (d < 1.5) gh.t.set(THREE.MathUtils.clamp(gh.home.x + rnd(-35, 35), -115, 115), 0, THREE.MathUtils.clamp(gh.home.z + rnd(-35, 35), -115, 115));
    else { g.position.x += (dx / d) * 5.0 * dt; g.position.z += (dz / d) * 5.0 * dt; g.rotation.y = Math.atan2(dx, dz); }
  }
  g.position.y = Math.sin(T * 2.5 + g.position.x) * 0.12;
}

// ============================================================
// 5. PLAYER (NHẢY SPACE, CHUI LỖ CHÓ, TRỐN TỦ, NÉM BÓNG 15S)
// ============================================================
function nearest() {
  let best = null, bd = 3.5;
  for (const i of interacts) {
    if (i.dead) continue;
    const d = Math.hypot(i.pos.x - P.pos.x, i.pos.z - P.pos.z);
    if (d < bd && Math.abs(i.pos.y - P.pos.y) < 2.2) { bd = d; best = i; }
  }
  return best;
}

function nearHide() {
  return hides.find(h => Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z) < 2.4 && Math.abs(h.pos.y - P.pos.y) < 2.0);
}

function interact() {
  if (dlgQ.length || P.frozen > 0 || modalOpen) return;
  if (P.hidden) {
    P.pos.copy(P.hidden.out);
    P.hidden = null;
    say('Đã bước ra khỏi tủ!');
    return;
  }
  const it = nearest();
  if (it && it.act) {
    it.act();
    if (it.label.includes('Lấy') || it.label.includes('Cắt')) {
      it.dead = true;
      if (it.mesh) it.mesh.visible = false;
    }
    return;
  }
  const h = nearHide();
  if (h) {
    P.hidden = h;
    P.pos.copy(h.pos);
    P.vy = 0;
    say('🫥 Đã chui vào tủ trốn! Bấm [E] để ra ngoài.');
  }
}

function useBaton() {
  if (P.baton > 0 || P.hidden) return;
  P.baton = 30;
  snd('playBaton');
  let hit = false;
  bosses.forEach(b => {
    if (b.g.position.distanceTo(P.pos) < 5.5) { b.stun = 10; hit = true; }
  });
  if (hit) { snd('playHakiBurst'); say('⚡ TRÚNG ĐIỆN! Boss choáng 10 giây!'); }
  else say('⚡ Phóng điện trượt! (Hồi chiêu 30s)');
}

function throwBall() {
  if (!inv.ball || P.hidden) return;
  inv.ball = false;
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), new THREE.MeshLambertMaterial({ color: 0xf97316 }));
  mesh.position.copy(P.pos);
  scene.add(mesh);
  const dir = new THREE.Vector3(-Math.sin(P.yaw) * Math.cos(P.pitch), Math.sin(P.pitch), -Math.cos(P.yaw) * Math.cos(P.pitch)).normalize();
  balls.push({ mesh, vel: dir.multiplyScalar(28) });
  snd('playPickup');
  say('🏀 Đã ném bóng!');
}

function updPlayer(dt) {
  if (P.hidden) { P.noise = 0; return; }
  const frozen = P.frozen > 0;
  if (frozen) P.frozen -= dt;

  const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0);
  const s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  const moving = !frozen && (f !== 0 || s !== 0);

  if (P.st < 5) P.tired = true;
  if (P.st > 28) P.tired = false;

  const run = (keys.ShiftLeft || keys.ShiftRight) && !P.crouch && !P.tired && moving;
  const sp = P.crouch ? SPEED_WALK * 0.55 : (run ? SPEED_RUN : SPEED_WALK);
  const eyeH = P.crouch ? 0.95 : 1.7;

  if (moving) {
    const mx = -Math.sin(P.yaw) * f + Math.cos(P.yaw) * s;
    const mz = -Math.cos(P.yaw) * f - Math.sin(P.yaw) * s;
    const l = Math.hypot(mx, mz);
    const feetY = P.pos.y - eyeH;
    P.pos.x = THREE.MathUtils.clamp(P.pos.x + (mx / l) * sp * dt, -126, 126);
    collide3D(P.pos, 0.35, feetY, P.pos.y + 0.15);
    P.pos.z = THREE.MathUtils.clamp(P.pos.z + (mz / l) * sp * dt, -126, 126);
    collide3D(P.pos, 0.35, feetY, P.pos.y + 0.15);
    P.noise = run ? 90 : (P.crouch ? 12 : 42);
    if (run) P.exposed = Math.max(P.exposed, 0.4);
  } else {
    P.noise = 0;
  }

  // Trọng lực & Nhảy Space + Bám dốc cầu thang & hầm ngầm
  const feetY = P.pos.y - eyeH;
  const floorY = getFloorHeight(P.pos.x, P.pos.z, feetY);
  P.vy -= GRAVITY * dt;
  P.pos.y += P.vy * dt;

  if (P.pos.y - eyeH <= floorY && P.vy <= 0) {
    P.pos.y = floorY + eyeH;
    P.vy = 0;
    P.onGround = true;
  } else {
    P.onGround = false;
  }

  P.st = Math.max(0, Math.min(100, P.st + (run ? -15 : 22) * dt));

  // Bẫy gai
  if (!frozen) {
    for (const t of traps) {
      if (t.on && Math.abs(t.y - floorY) < 1.2 && Math.hypot(t.x - P.pos.x, t.z - P.pos.z) < 0.9) {
        t.on = false;
        P.frozen = 5.0;
        P.exposed = 6.0;
        snd('playTrap');
        say('⚠️ DẪM BẪY GAI! Bị khựng 5 giây & lộ vị trí!');
      }
    }
  }
}

// ============================================================
// 6. CUTSCENE 3D ĐẦU GAME & 2 ENDING BOM HẠT NHÂN KHỔNG LỒ
// ============================================================
function setCutCam(x, y, z, lx, ly, lz) {
  CUTSCENE_CAM = { p: new THREE.Vector3(x, y, z), l: new THREE.Vector3(lx, ly, lz) };
}

function runCutscene() {
  window.STU = {};
  ['quy', 'tinh', 'nhien', 'thach', 'huan', 'vu'].forEach((k, i) => {
    window.STU[k] = makeChar(k, 0xf8fafc, -7.5 + i * 3, 114, false, 0x1d4ed8);
    window.STU[k].g.rotation.y = Math.PI;
  });
  const b1 = bosses[0], b2 = bosses[1];
  b1.g.position.set(-20, 0, 114); b1.g.lookAt(0, 1.5, 110);
  b2.g.position.set(20, 0, 114);  b2.g.lookAt(0, 1.5, 110);

  camera.position.set(0, 8, 92);
  camera.lookAt(0, 2, 114);
  setCutCam(0, 6, 94, 0, 2, 114);

  dialog([
    ['CẢNH 1 — 11:00 ĐÊM TẠI TRƯỜNG THPT', 'Cô Võ Thị Thu Hà ở lại trường dọn phòng. Ngoài cổng Nam, 6 học sinh (Quý, Tình, Nhiên, Thạch, Huấn, Vũ) đang lén tiến vào sân...', () => {
      setCutCam(0, 3.2, 123, 0, 1.6, 112);
    }],
    ['CẢNH 2 — HÀNH TRÌNH TRONG ĐÊM', 'Cả nhóm tiến sâu vào sân giữa 3 dãy phòng học Khối 10, 11, 12. Thầy LVL và Phó Hiệu Trưởng ĐĐQ lặng lẽ dõi theo...', () => {
      CUT_ANIM = { walk: true, t: 0 };
      setCutCam(12, 3.5, 102, 0, 1.6, 105);
    }],
    ['CẢNH 3 — BIẾN CỐ BẤT NGỜ', '*TÁCH!* Hai Thầy đồng loạt búng tay! Cổng trường sập khóa, Haki Bá Vương hắc ám cuộn trào!', () => {
      CUT_ANIM = null;
      b1.g.position.set(-4.5, 0, 86); b1.g.rotation.y = 0;
      b2.g.position.set(4.5, 0, 86);  b2.g.rotation.y = 0;
      Object.values(window.STU).forEach((st, idx) => {
        st.g.position.set(-5 + idx * 2, 0, 94);
        st.g.rotation.y = Math.PI;
      });
      setCutCam(0, 3.0, 99, 0, 1.8, 86);
      snd('playHakiBurst');
    }],
    ['CẢNH 4 — BÀNH TRƯỚNG LÃNH ĐỊA: VÔ HẠN VỖ TAY!', 'Hai Thầy kết ấn Sukuna! Toàn bộ 6 học sinh bị đóng băng tại chỗ, hai tay vỗ liên hồi trong tuyệt vọng!', () => {
      snd('playDomainExpansion');
      Object.values(window.STU).forEach(st => {
        st.g.armL.rotation.x = -2.4;
        st.g.armR.rotation.x = -2.4;
      });
      scene.fog.color.setHex(0x220408);
      setCutCam(-7, 2.8, 92, 0, 1.8, 90);
    }],
    ['CẢNH 5 — SINH TỒN & GIẢI CỨU', 'Hãy dùng tủ trốn, lỗ chó, bóng rổ (Chuột Trái) và dùi cui (Chuột Phải) để sống sót mở mật thất Xe Tăng!', () => {
      CUTSCENE_CAM = null;
      scene.fog.color.setHex(0x03050a);
      Object.values(window.STU).forEach(st => { st.g.visible = false; });
      b1.g.position.set(-55, 0, 70);
      b2.g.position.set(55, 0, 70);
      P.pos.set(0, 1.7, 72);
      P.yaw = 0;
      say('Space: Nhảy · C: Bò chui lỗ chó · E: Tương tác/Trốn tủ · Chuột Trái: Ném bóng · Chuột Phải: Dùi cui');
    }]
  ], () => {
    CUTSCENE_CAM = null;
    scene.fog.color.setHex(0x03050a);
  });
}

function dialog(lines, done) {
  dlgQ = lines.slice();
  dlgDone = done;
  $('cutscene').classList.remove('hidden');
  nextLine();
}

function nextLine() {
  if (!dlgQ.length) {
    $('cutscene').classList.add('hidden');
    const d = dlgDone;
    dlgDone = null;
    if (d) d();
    return;
  }
  const l = dlgQ.shift();
  $('dialogName').textContent = l[0];
  $('dialogText').textContent = l[1];
  if (typeof l[2] === 'function') l[2]();
}

function buildNukeBomb() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 11, 16), new THREE.MeshLambertMaterial({ color: 0x365314 }));
  const nose = new THREE.Mesh(new THREE.ConeGeometry(2.2, 4.2, 16), new THREE.MeshLambertMaterial({ color: 0xdc2626 }));
  nose.position.y = -7.6; nose.rotation.x = Math.PI;
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 2.26, 0.9, 16), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  g.add(body, nose, stripe);
  return g;
}

function buildMegaMushroomCloud() {
  const g = new THREE.Group();
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(9, 18, 55, 18), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 }));
  stem.position.y = 27;
  const cap = new THREE.Mesh(new THREE.SphereGeometry(36, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.95 }));
  cap.position.y = 55; cap.scale.set(1.3, 0.72, 1.3);
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(42, 5, 10, 24), new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.75 }));
  ring1.position.y = 50; ring1.rotation.x = Math.PI / 2;
  const shockwave = new THREE.Mesh(new THREE.RingGeometry(5, 160, 32), new THREE.MeshBasicMaterial({ color: 0xff4500, side: THREE.DoubleSide, transparent: true, opacity: 0.6 }));
  shockwave.rotation.x = -Math.PI / 2; shockwave.position.y = 0.5;
  g.add(stem, cap, ring1, shockwave);
  return g;
}

function caught() {
  if (over) return;
  over = true;
  snd('playCaught');
  if (document.exitPointerLock) document.exitPointerLock();
  $('hud').classList.add('hidden');
  $('cutscene').classList.remove('hidden');

  const cx = P.pos.x, cz = P.pos.z, cy = Math.max(0, P.pos.y - 1.7);
  heroMesh = makeChar('VoThiThuHa', 0x38bdf8, cx, cz, false, 0xffffff).g;
  heroMesh.position.y = cy;
  const redBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.14, 12), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
  redBtn.position.set(0.38, 1.35, 0.35);
  heroMesh.add(redBtn);
  heroMesh.armR.rotation.x = -1.4;

  bosses[0].g.position.set(cx - 2.5, cy, cz - 3.5); bosses[0].g.lookAt(cx, cy + 1, cz);
  bosses[1].g.position.set(cx + 2.5, cy, cz - 3.5); bosses[1].g.lookAt(cx, cy + 1, cz);

  const bomb = buildNukeBomb();
  bomb.scale.setScalar(1.6);
  bomb.position.set(cx, 120, cz);
  bomb.visible = false;
  scene.add(bomb);

  const cloud = buildMegaMushroomCloud();
  cloud.position.set(cx, 0, cz);
  cloud.visible = false;
  scene.add(cloud);

  CAUGHT_CUT = { t: 0, cx, cy, cz, bomb, cloud, boomed: false, endShown: false, cap: '' };
}

function updCaughtCutscene(dt) {
  const E = CAUGHT_CUT;
  E.t += dt;
  const cap = (n, s) => { if (E.cap !== s) { E.cap = s; $('dialogName').textContent = n; $('dialogText').textContent = s; } };

  if (E.t < 2.6) {
    cap('Thầy LVL & ĐĐQ', '"Hết đường chạy rồi! Tới giờ hiến tế!"');
    camera.position.set(E.cx + 6, E.cy + 2.8, E.cz + 6);
    camera.lookAt(E.cx, E.cy + 1.5, E.cz);
  } else if (E.t < 5.6) {
    cap('Cô Võ Thị Thu Hà', '"TẤT CẢ CÙNG CHÔN VÙI!" — *BẤM NÚT ĐỎ KÍCH HOẠT BOM NGUYÊN TỬ!*');
    E.bomb.visible = true;
    const p = Math.min(1, (E.t - 2.6) / 3.0);
    E.bomb.position.y = 120 - (p * p) * 116;
    E.bomb.rotation.y += dt * 3;
    camera.position.set(E.cx + 22, Math.max(8, E.bomb.position.y + 6), E.cz + 22);
    camera.lookAt(E.cx, E.bomb.position.y, E.cz);
  } else if (E.t < 9.5) {
    if (!E.boomed) {
      E.boomed = true;
      E.bomb.visible = false;
      E.cloud.visible = true;
      snd('playBoom');
      $('flashOverlay').classList.add('on');
      setTimeout(() => $('flashOverlay').classList.remove('on'), 450);
    }
    cap('☢️ VỤ NỔ HẠT NHÂN AOE TOÀN TRƯỜNG!', 'Sóng xung kích hạt nhân càn quét xóa sổ toàn bộ 3 dãy phòng học Khối 10, 11, 12 trong biển lửa!');
    const gs = 0.8 + Math.min(3.5, (E.t - 5.6) * 1.1);
    E.cloud.scale.set(gs, gs * 1.2, gs);
    camera.position.set(E.cx + 75, 55, E.cz + 75);
    camera.lookAt(E.cx, 35, E.cz);
  } else if (!E.endShown) {
    E.endShown = true;
    $('endTitle').textContent = '☢️ BỊ BẮT — BOM NGUYÊN TỬ XÓA SỔ TOÀN TRƯỜNG!';
    $('endTitle').style.color = '#ef4444';
    $('endText').textContent = 'Cô Võ Thị Thu Hà đã bấm nút đỏ gọi quả bom nguyên tử khổng lồ giáng xuống, chôn vùi toàn bộ ngôi trường...';
    $('endScreen').classList.remove('hidden');
    $('cutscene').classList.add('hidden');
  }
}

function startEnding() {
  if (document.exitPointerLock) document.exitPointerLock();
  $('hud').classList.add('hidden');
  $('cutscene').classList.remove('hidden');
  snd('playTankRoar');

  tankGroup.position.set(0, -4.0, -98);
  bosses[0].g.position.set(-2.2, 0, -108); bosses[0].g.rotation.set(0, 0, 0);
  bosses[1].g.position.set(2.2, 0, -114);  bosses[1].g.rotation.set(0, 0, 0);

  const missiles = [];
  const colors = [0x1d4ed8, 0xdc2626, 0xf8fafc];
  for (let i = 0; i < 16; i++) {
    const m = buildNukeBomb();
    m.scale.setScalar(0.55);
    m.children[1].material = new THREE.MeshBasicMaterial({ color: colors[i % 3] });
    m.position.set(rnd(-45, 45), 110 + i * 7, rnd(-30, 75));
    m.visible = false;
    scene.add(m);
    missiles.push(m);
  }

  const megaCloud = buildMegaMushroomCloud();
  megaCloud.position.set(0, 0, 35);
  megaCloud.visible = false;
  scene.add(megaCloud);

  if (window.STU) {
    Object.values(window.STU).forEach((st, i) => {
      st.g.visible = true;
      st.g.position.set(-10 + i * 4, 65, 35);
      st.g.armL.rotation.x = -2.4;
      st.g.armR.rotation.x = -2.4;
    });
  }

  END = { t: 0, hit1: false, hit2: false, boomed: false, done: false, missiles, megaCloud, cap: '' };
}

function updEnding(dt) {
  const E = END;
  E.t += dt;
  const cap = (n, s) => { if (E.cap !== s) { E.cap = s; $('dialogName').textContent = n; $('dialogText').textContent = s; } };

  if (E.t < 4.5) {
    cap('CÔ VÕ THỊ THU HÀ', '"TỔNG TẤN CÔNG!" — Xe tăng lao vút từ mật thất ngầm lên mặt đất, húc bay Thầy LVL & ĐĐQ, tông sập Cổng Bắc!');
    tankGroup.position.z = -98 - E.t * 14;
    tankGroup.position.y = Math.min(0, -4.0 + E.t * 3.5);
    if (!E.hit1 && tankGroup.position.z <= -107) { E.hit1 = true; snd('playHakiBurst'); }
    if (!E.hit2 && tankGroup.position.z <= -113) { E.hit2 = true; snd('playHakiBurst'); }
    if (E.hit1) { bosses[0].g.position.y += 22 * dt; bosses[0].g.rotation.x += 8 * dt; }
    if (E.hit2) { bosses[1].g.position.y += 22 * dt; bosses[1].g.rotation.z += 8 * dt; }
    camera.position.set(10, 5.5, tankGroup.position.z + 11);
    camera.lookAt(0, 2.5, tankGroup.position.z - 6);
  } else if (E.t < 8.5) {
    cap('BẦU TRỜI RỰC LỬA', '16 quả tên lửa hạt nhân của Mỹ, Triều Tiên và Nga đồng loạt trút xuống toàn bộ 3 dãy phòng học!');
    const lt = E.t - 4.5;
    E.missiles.forEach((m, idx) => {
      m.visible = true;
      m.position.y = Math.max(1, (110 + idx * 6) - lt * 38);
    });
    camera.position.set(0, 32, -145);
    camera.lookAt(0, 28, 35);
  } else if (E.t < 13.0) {
    if (!E.boomed) {
      E.boomed = true;
      E.missiles.forEach(m => m.visible = false);
      E.megaCloud.visible = true;
      snd('playBoom');
      snd('playWin');
      $('flashOverlay').classList.add('on');
      setTimeout(() => $('flashOverlay').classList.remove('on'), 500);
    }
    cap('☢️ CHIẾN THẮNG TUYỆT ĐỐI!', 'Cột nấm hạt nhân khổng lồ như Hiroshima & Nagasaki bốc lên ngút trời — trong khi 6 học sinh vẫn lơ lửng vỗ tay trên mây!');
    const gs = 1.4 + Math.min(3.8, (E.t - 8.5) * 0.95);
    E.megaCloud.scale.set(gs, gs * 1.35, gs);
    camera.position.set(0, 48, -160);
    camera.lookAt(0, 42, 35);
  } else if (!E.done) {
    E.done = true;
    $('endTitle').textContent = '🏆 CHIẾN THẮNG — THE END!';
    $('endTitle').style.color = '#22c55e';
    $('endText').textContent = 'Cô Võ Thị Thu Hà đã lái xe tăng từ mật thất ngầm thoát khỏi trường an toàn giữa mưa tên lửa hạt nhân tạo cột nấm khổng lồ!';
    $('endScreen').classList.remove('hidden');
    $('cutscene').classList.add('hidden');
  }
}

// ============================================================
// 7. HUD, LA BÀN MŨI TÊN & MAIN LOOP
// ============================================================
function getGoalInfo() {
  if (!S.code) return { text: '1. Vào Khối 12 (Tầng 1 - Thư Viện) mở Máy Tính (mã 3740)', pos: V3(-25, 14) };
  if (!S.lab) return { text: '2. Vào Khối 12 (Tầng 1 - Phòng Điện) gạt Đỏ → Vàng → Lục → Lam', pos: V3(15, 14) };
  if (!inv.cutters) return { text: '3. Tới Phòng Bảo Vệ & Thể Dục (Đông Bắc) lấy Kìm Cắt Xích + Bóng Rổ', pos: V3(91, -16) };
  if (!S.tankKey) return { text: '4. Vào Khối 11 (Tầng 1) lấy Chìa Khóa Xe Tăng', pos: V3(-15, 64) };
  if (!S.gas) return { text: '5. Lên Khối 11 (Tầng 3) lấy Can Xăng Đầy', pos: V3(75, 76) };
  if (!S.fuse) return { text: '6. Bò [C] vào Hầm Trú Ẩn (Tây) lấy Cầu Chì', pos: V3(-65, 41) };
  if (!S.chainCut) return { text: '7. Xuống dốc hầm phía Bắc dùng Kìm Cắt Xích mở Mật Thất Xe Tăng', pos: V3(0, -86) };
  return { text: '8. Tiến vào Mật Thất Ngầm khởi động Xe Tăng thoát hiểm!', pos: V3(0, -95) };
}

function hud(dt) {
  updateZoneBanner(dt);
  if (msgT > 0 && (msgT -= dt) <= 0) $('message').classList.remove('show');
  $('staminaBar').style.width = P.st + '%';
  $('noiseBar').style.width = P.noise + '%';

  const goal = getGoalInfo();
  $('objective').textContent = goal.text;

  // La bàn mũi tên hướng dẫn
  const dx = goal.pos.x - P.pos.x, dz = goal.pos.z - P.pos.z;
  const distGoal = Math.round(Math.hypot(dx, dz));
  const targetYaw = Math.atan2(-dx, -dz);
  let rel = targetYaw - P.yaw;
  while (rel > Math.PI) rel -= Math.PI * 2;
  while (rel < -Math.PI) rel += Math.PI * 2;
  let arrow = '⬆️ THẲNG TRƯỚC';
  if (rel > 0.45 && rel <= 2.35) arrow = '⬅️ RẼ TRÁI';
  else if (rel < -0.45 && rel >= -2.35) arrow = '➡️ RẼ PHẢI';
  else if (Math.abs(rel) > 2.35) arrow = '⬇️ SAU LƯNG';

  const deg = (((-P.yaw * 180 / Math.PI) % 360) + 360) % 360;
  const dirs = ['BẮC', 'ĐÔNG BẮC', 'ĐÔNG', 'ĐÔNG NAM', 'NAM', 'TÂY NAM', 'TÂY', 'TÂY BẮC'];
  $('compassDir').textContent = `🧭 ${dirs[Math.round(deg / 45) % 8]} · ${arrow}`;
  $('compassTarget').textContent = `Mục tiêu: cách ${distGoal}m`;

  const attachedGhost = ghosts.find(g => g.att > 0);
  if (attachedGhost) {
    $('ghostAlert').classList.remove('hidden');
    $('ghostTimer').textContent = attachedGhost.att.toFixed(1);
  } else {
    $('ghostAlert').classList.add('hidden');
  }

  $('stCrouch').classList.toggle('off', !P.crouch);
  $('stHidden').classList.toggle('off', !P.hidden);
  $('stTrap').classList.toggle('off', P.frozen <= 0);
  if (P.frozen > 0) $('trapTimer').textContent = P.frozen.toFixed(1);
  $('stExposed').classList.toggle('off', P.exposed <= 0);

  let minBoss = 999;
  bosses.forEach(b => { const d = b.g.position.distanceTo(P.pos); if (d < minBoss) minBoss = d; });
  $('vignette').classList.toggle('danger', minBoss < 20 || P.exposed > 0);

  const it = nearest();
  const h = nearHide();
  if (P.hidden) $('prompt').textContent = '[E] Chui ra khỏi tủ';
  else if (P.frozen <= 0 && !modalOpen && it) $('prompt').textContent = '[E] ' + it.label;
  else if (P.frozen <= 0 && !modalOpen && h) $('prompt').textContent = '[E] Chui vào tủ trốn';
  else $('prompt').textContent = '';

  $('batonBar').style.width = Math.max(0, Math.min(100, (1 - P.baton / 30) * 100)) + '%';
  $('batonText').textContent = P.baton > 0 ? `⚡ ĐANG SẠC: ${Math.ceil(P.baton)}s` : '⚡ DÙI CUI: SẴN SÀNG [Chuột Phải]';
  $('batonText').classList.toggle('cd', P.baton > 0);

  [['acid', '🧪'], ['tankKey', '🗝️'], ['gas', '⛽'], ['cutters', '✂️'], ['ball', '🏀']].forEach((a, i) => {
    if ($('slot' + i)) {
      $('slot' + i).textContent = inv[a[0]] ? a[1] : '';
      $('slot' + i).classList.toggle('filled', inv[a[0]]);
    }
  });
}

function loop() {
  requestAnimationFrame(loop);
  try {
    const dt = Math.min(clk.getDelta(), 0.05);
    T += dt;
    const paused = over || modalOpen || !$('cutscene').classList.contains('hidden');

    if (!paused) {
      updPlayer(dt);
      bosses.forEach(b => updBoss(b, dt));
      bots.forEach(b => updBot(b, dt));
      ghosts.forEach(g => updGhost(g, dt));
      interacts.forEach(it => { if (!it.dead && it.mesh) it.mesh.rotation.y += dt * 2.0; });

      // Cập nhật bóng rổ ném vào mặt Boss (choáng 15s)
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.mesh.position.addScaledVector(b.vel, dt);
        b.vel.y -= GRAVITY * 0.45 * dt;
        if (b.mesh.position.y < -4.5 || b.mesh.position.length() > 160) {
          scene.remove(b.mesh);
          balls.splice(i, 1);
          continue;
        }
        let hit = false;
        for (const boss of bosses) {
          const bossHead = boss.g.position.clone().add(new THREE.Vector3(0, 1.5, 0));
          if (bossHead.distanceTo(b.mesh.position) < 1.65) {
            boss.stun = 15.0;
            snd('playHakiBurst');
            say('🏀 TRÚNG MẶT BOSS! Thầy bị choáng 15 giây — Chạy mau!');
            hit = true;
          }
        }
        if (hit) {
          scene.remove(b.mesh);
          balls.splice(i, 1);
        }
      }

      P.baton = Math.max(0, P.baton - dt);
      P.exposed = Math.max(0, P.exposed - dt);
      P.buff = Math.max(0, P.buff - dt);
      hud(dt);
    }

    if (CUT_ANIM && CUT_ANIM.walk) {
      CUT_ANIM.t += dt;
      Object.values(window.STU || {}).forEach(st => {
        st.g.position.z -= 4.5 * dt;
        const sw = Math.sin(CUT_ANIM.t * 10) * 0.5;
        st.g.legL.rotation.x = sw;
        st.g.legR.rotation.x = -sw;
      });
    }

    if (END) updEnding(dt);
    else if (CAUGHT_CUT) updCaughtCutscene(dt);
    else if (CUTSCENE_CAM) {
      camera.position.lerp(CUTSCENE_CAM.p, 0.06);
      camera.lookAt(CUTSCENE_CAM.l);
    } else {
      const bob = (P.noise > 0 && !P.crouch && P.onGround) ? Math.sin(T * 13) * 0.035 : 0;
      camera.position.set(P.pos.x, P.pos.y + bob, P.pos.z);
      camera.rotation.order = 'YXZ';
      camera.rotation.set(P.pitch, P.yaw, 0);
    }
    renderer.render(scene, camera);
  } catch (e) {
    console.error('Game Loop Error:', e);
  }
}

function init() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.shadowMap.enabled = false;
  document.body.appendChild(renderer.domElement);

  // Bầu trời u tối kinh dị hơn
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x03050a);
  scene.fog = new THREE.FogExp2(0x03050a, 0.011);

  camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.1, 340);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  ambient = new THREE.HemisphereLight(0x64748b, 0x0f172a, 0.72);
  scene.add(ambient);
  const moon = new THREE.DirectionalLight(0x94a3b8, 0.45);
  moon.position.set(45, 110, 40);
  scene.add(moon);

  // Đèn pin soi xa & rõ trong đêm tối
  flashlight = new THREE.SpotLight(0xfffbeb, 3.2, 75, Math.PI / 4.2, 0.5, 1);
  flashlight.position.set(0.22, -0.15, -0.1);
  flashlight.target.position.set(0, -0.2, -10);
  camera.add(flashlight);
  camera.add(flashlight.target);

  batonMesh = new THREE.Group();
  const h = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.3, 8), new THREE.MeshLambertMaterial({ color: 0x0f172a }));
  h.rotation.x = Math.PI / 2;
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.08), new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
  t.position.z = -0.18;
  batonMesh.add(h, t);
  batonMesh.position.set(0.32, -0.26, -0.45);
  camera.add(batonMesh);

  buildWorld();

  // 2 Boss chính (LVL & ĐĐQ)
  makeBoss('lvl', 0x0f172a, 0xdc2626, -55, 70, [V3(-55, 70, 0), V3(0, 45, 0), V3(55, 70, 0), V3(0, 20, 0)]);
  makeBoss('ddq', 0x1e3a8a, 0xfacc15,  55, 70, [V3(55, 70, 0), V3(0, -35, 0), V3(-55, 70, 0), V3(0, 45, 0)]);

  // 5 Bảo vệ tuần tra 5 lộ trình khác nhau (đi cả sân, cầu thang và bên trong 3 dãy 3 tầng)
  makeBot([V3(-75, 70, 0), V3(-82, 64, 0), V3(-82, 73, 4), V3(-45, 70, 4), V3(-82, 73, 4), V3(-82, 64, 0)]); // BV 1: Khối 10 Tầng 1 <-> Tầng 2
  makeBot([V3(35, 70, 0),  V3(28, 64, 0),  V3(28, 73, 4),  V3(75, 70, 4),  V3(28, 73, 4),  V3(28, 64, 0)]);  // BV 2: Khối 11 Tầng 1 <-> Tầng 2
  makeBot([V3(-30, 20, 0), V3(30, 20, 0),  V3(30, 26, 0),  V3(-30, 26, 0)]);                                 // BV 3: Khối 12 Tầng 1 (Thư Viện & Điện)
  makeBot([V3(-20, 45, 0), V3(20, 45, 0),  V3(20, 95, 0),  V3(-20, 95, 0)]);                                 // BV 4: Sân Trường Trung Tâm
  makeBot([V3(-18, -30, 0),V3(18, -30, 0), V3(18, -72, 0), V3(-18, -72, 0)]);                                // BV 5: Khu Phía Bắc & Cửa Mật Thất Ngầm

  // 7 Bóng ma lang thang
  [[-55, 45], [55, 45], [-85, 90], [85, 90], [-35, -55], [35, -55], [0, 0]].forEach(([gx, gz]) => makeGhost(gx, gz));

  addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Space' && !e.repeat) {
      if (!$('cutscene').classList.contains('hidden')) {
        nextLine();
      } else if (!over && !modalOpen && P.onGround && !P.hidden && P.frozen <= 0) {
        P.vy = JUMP_FORCE;
        P.onGround = false;
      }
    }
    if (e.code === 'Escape' && !$('cutscene').classList.contains('hidden')) { dlgQ = []; nextLine(); }
    if (e.code === 'KeyC' && !e.repeat) P.crouch = !P.crouch;
    if (e.code === 'KeyF' && !e.repeat && flashlight) {
      P.flashOn = !P.flashOn;
      flashlight.intensity = P.flashOn ? 3.2 : 0;
    }
    if (e.code === 'KeyE' && !e.repeat) interact();
  });

  addEventListener('keyup', e => { keys[e.code] = false; });
  addEventListener('blur', () => { Object.keys(keys).forEach(k => keys[k] = false); });
  addEventListener('mousemove', e => {
    if (document.pointerLockElement && !CUTSCENE_CAM && !over) {
      P.yaw -= e.movementX * 0.0022;
      P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - e.movementY * 0.0022));
    }
  });
  addEventListener('resize', () => {
    if (!camera || !renderer) return;
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  });

  renderer.domElement.addEventListener('click', e => {
    if (!$('cutscene').classList.contains('hidden')) {
      nextLine();
      return;
    }
    if (!over && !modalOpen && !CUTSCENE_CAM) {
      if (document.pointerLockElement !== renderer.domElement) {
        renderer.domElement.requestPointerLock();
      } else if (e.button === 0) {
        throwBall();
      }
    }
  });
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  renderer.domElement.addEventListener('mousedown', e => {
    if (e.button === 2 && !over && !modalOpen && !dlgQ.length) useBaton();
  });

  clk = new THREE.Clock();
  loop();
}

function say(t, s) { $('message').textContent = t; $('message').classList.add('show'); msgT = s || 4; }
function note(t) {
  if (notes.includes(t)) return;
  notes.push(t);
  const list = $('notesList');
  if (notes.length === 1) list.innerHTML = '';
  const d = document.createElement('div');
  d.style.marginBottom = '4px';
  d.textContent = '• ' + t;
  list.appendChild(d);
  say('Đã ghi vào sổ tay!');
  snd('playPickup');
}
function startGame(skip) {
  if (started) return;
  started = true;
  $('mainMenu').classList.add('hidden');
  $('hud').classList.remove('hidden');
  init();
  try { soundEngine.init(); } catch (e) {}
  if (renderer.domElement.requestPointerLock) renderer.domElement.requestPointerLock();
  if (!skip) runCutscene();
  else {
    P.pos.set(0, 1.7, 72);
    say('Khám phá 3 dãy 3 tầng, trốn tủ, chui lỗ chó và mở mật thất Xe Tăng!');
  }
}
function selectDifficulty(d) {
  difficulty = d === 'hard' ? 1.2 : d === 'easy' ? 0.85 : 1;
  document.querySelectorAll('.diff-btn').forEach(b => b.classList.toggle('active', b.dataset.d === d));
}
function startDirectlyAtScene5() { startGame(true); }
function retryGame() { location.reload(); }