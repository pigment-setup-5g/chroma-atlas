/**
 * Historical pigment optical mixing (Kubelka-Munk absorption/scattering approximation)
 * and conservation chemistry compatibility analysis.
 */

const CLAMP = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

export function hexToRgb(hex) {
  const clean = hex.replace('#', '').trim();
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex({ r, g, b }) {
  const toHex = (n) => Math.round(CLAMP(n, 0, 255)).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function srgbToLinear(c) {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearToSrgb(lin) {
  const v = CLAMP(lin, 0, 1);
  const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(CLAMP(s * 255, 0, 255));
}

/**
 * Kubelka-Munk K/S conversion per channel:
 * R -> (1 - R)^2 / (2R), mixed linearly by pigment weight, then inverted back to reflectance R.
 * Gives authentic subtractive behavior (e.g., Prussian Blue + Indian Yellow -> Viridian Green).
 */
function reflectanceToKS(r) {
  const clamped = CLAMP(r, 0.006, 0.995);
  return ((1 - clamped) * (1 - clamped)) / (2 * clamped);
}

function ksToReflectance(ks) {
  const safe = Math.max(0, ks);
  return CLAMP(1 + safe - Math.sqrt(safe * safe + 2 * safe), 0, 1);
}

/**
 * Mix multiple pigments with arbitrary weights: [{ pigment, weight }, ...]
 */
export function mixPigments(entries) {
  const active = entries.filter((e) => e && e.pigment && e.weight > 0);
  if (active.length === 0) {
    return {
      hex: '#E8DFCF',
      rgb: { r: 232, g: 223, b: 207 },
      glazeName: 'Clean Parchment Ground',
      glazeZhName: '素净羊皮纸底色',
    };
  }

  const totalWeight = active.reduce((sum, e) => sum + e.weight, 0);
  let ksR = 0;
  let ksG = 0;
  let ksB = 0;

  for (const { pigment, weight } of active) {
    const w = weight / totalWeight;
    const { r, g, b } = hexToRgb(pigment.hex);
    ksR += w * reflectanceToKS(srgbToLinear(r));
    ksG += w * reflectanceToKS(srgbToLinear(g));
    ksB += w * reflectanceToKS(srgbToLinear(b));
  }

  const outRgb = {
    r: linearToSrgb(ksToReflectance(ksR)),
    g: linearToSrgb(ksToReflectance(ksG)),
    b: linearToSrgb(ksToReflectance(ksB)),
  };

  const label = classifyHistoricalGlaze(active.map((a) => a.pigment.id));
  return {
    hex: rgbToHex(outRgb),
    rgb: outRgb,
    glazeName: label.en,
    glazeZhName: label.zh,
  };
}

function classifyHistoricalGlaze(ids) {
  const set = new Set(ids);
  if (set.size === 1) {
    return { en: 'Single-Pigment Tempera', zh: '单色矿物质地' };
  }
  if ((set.has('prussian-blue') || set.has('egyptian-blue') || set.has('maya-blue')) &&
      (set.has('indian-yellow') || set.has('saffron-yellow') || set.has('orpiment'))) {
    return { en: 'Botanical Viridian Glaze', zh: '古法植物翠绿罩染' };
  }
  if (set.has('ultramarine') && (set.has('cinnabar') || set.has('cochineal'))) {
    return { en: 'Illuminated Manuscript Violet', zh: '泥金手抄本紫罗兰' };
  }
  if (set.has('ultramarine') && set.has('malachite')) {
    return { en: 'Qinglü Shanshui (Blue-Green Landscape)', zh: '宋代青绿山水叠色' };
  }
  if (set.has('raw-sienna') && set.has('pine-soot-ink')) {
    return { en: 'Old Master Warm Umber', zh: '古典大师暖赭阴影' };
  }
  if (set.has('red-ochre') && set.has('pine-soot-ink')) {
    return { en: 'Lascaux Cave Bistre', zh: '史前岩画烟赭' };
  }
  if (set.has('cochineal') && set.has('indian-yellow')) {
    return { en: 'Titian Sunset Scarlet', zh: '提香式落日绯红' };
  }
  return { en: 'Custom Archival Mulling Blend', zh: '馆藏定制调和釉色' };
}

/**
 * Inspect a set of selected pigments for real historical conservation risks.
 * Returns array of { level: 'danger' | 'warn' | 'info' | 'safe', title, zhTitle, detail, zhDetail }.
 */
export function checkCompatibility(pigments) {
  const unique = [];
  const seen = new Set();
  for (const p of pigments) {
    if (p && !seen.has(p.id)) {
      seen.add(p.id);
      unique.push(p);
    }
  }

  if (unique.length === 0) return [];

  const warnings = [];
  const sulfurPigments = unique.filter((p) => p.sulfurBearing);
  const copperPigments = unique.filter((p) => p.heavyMetal === 'copper');

  // 1. Classic sulfide + copper blackening (e.g., Orpiment or Cinnabar + Verdigris or Malachite)
  if (sulfurPigments.length > 0 && copperPigments.length > 0) {
    for (const s of sulfurPigments) {
      for (const c of copperPigments) {
        if (s.id === 'ultramarine') {
          // Lazurite's sulfur radical is locked inside an aluminosilicate cage unless acid attacks it
          warnings.push({
            level: 'info',
            title: `Cage-Locked Sulfur: ${s.name} + ${c.name}`,
            zhTitle: `硅酸盐笼锁硫：${s.zhName} + ${c.zhName}`,
            detail:
              'Natural ultramarine traps its polysulfide chromophore inside a silicate lattice, so it stays far safer beside copper pigments than orpiment—provided acidic binders are avoided.',
            zhDetail:
              '天然群青的多硫发色团被锁在铝硅酸盐晶格笼中，因此不像雌黄那样直接与铜盐反应发黑，但仍须避免酸性介质。',
          });
        } else {
          warnings.push({
            level: 'danger',
            title: `Sulfide-Copper Blackening: ${s.name} + ${c.name}`,
            zhTitle: `硫铜黑变反应：${s.zhName} + ${c.zhName}`,
            detail:
              `Historical treatise warning: reactive sulfur in ${s.name} (${s.chemicalFormula}) migrates into copper-bearing ${c.name}, forming dark brown-black copper sulfide (CuS) across the glaze.`,
            zhDetail:
              `古代画论禁忌：${s.zhName}中的硫离子会与${c.zhName}中的铜反应，在数十年间生成深褐黑色的硫化铜（CuS），导致画面局部发黑。`,
          });
        }
      }
    }
  }

  // 2. Verdigris parchment/paper corrosion
  if (seen.has('verdigris')) {
    warnings.push({
      level: 'warn',
      title: 'Cellulose & Vellum Embrittlement (Verdigris)',
      zhTitle: '铜绿蚀纸警告（Verdigris）',
      detail:
        'Copper acetate catalyzes oxidative cleavage of parchment and rag paper fibers ("verdigris burn"). Medieval scribes buffered it with saffron or gum arabic.',
      zhDetail:
        '乙酸铜会缓慢催化羊皮纸与麻纸纤维氧化脆裂（称为“铜绿灼穿”），中世纪抄本常需混入藏红花或阿拉伯树胶缓冲。',
    });
  }

  // 3. Prussian Blue alkaline fading in fresco
  if (seen.has('prussian-blue')) {
    warnings.push({
      level: 'info',
      title: 'Alkali Sensitivity (Prussian Blue)',
      zhTitle: '忌碱性湿壁画（普鲁士蓝）',
      detail:
        'Prussian Blue is stable in oil and woodblock binders, but fresh lime plaster (buon fresco) hydrolyzes ferric ferrocyanide into rust-brown iron hydroxide.',
      zhDetail:
        '普鲁士蓝在油画与木版浮世绘中表现极佳，但在强碱性的新鲜石灰湿壁画（Fresco）上会迅速分解褪成铁锈褐色。',
    });
  }

  // 4. Hazardous heavy metals (Arsenic / Mercury)
  const hazardous = unique.filter((p) => p.toxicity === 'Hazardous');
  if (hazardous.length > 0) {
    warnings.push({
      level: 'warn',
      title: `Workshop Toxicity Protocol: ${hazardous.map((p) => p.name).join(', ')}`,
      zhTitle: `作坊毒理提示：${hazardous.map((p) => p.zhName).join('、')}`,
      detail:
        'Contains arsenic or mercury sulfides. Historic guilds ground these wet under water with cloth masks to prevent inhalation of toxic mineral dust.',
      zhDetail:
        '含砷或汞化合物。历史作坊采用“水飞法”湿磨以防吸入有毒矿尘，现代修复需佩戴防护呼吸器。',
    });
  }

  if (warnings.length === 0) {
    warnings.push({
      level: 'safe',
      title: 'Chemically Harmonious Archival Pairing',
      zhTitle: '化学性质稳定 · 典藏级相容配色',
      detail:
        'No destructive sulfide-metal or corrosive acid reactions detected between the selected pigments. Suitable for tempera, oil glaze, and illuminated parchment.',
      zhDetail:
        '所选颜料之间不存在已知的硫铜黑变或强腐蚀性冲突，可安全用于蛋彩、油画罩染或手抄本设色。',
    });
  }

  return warnings;
}
