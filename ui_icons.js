// Operation Cold War — Crisp Original Vector SVG & Canvas Iconography + PBR Unit Portrait Mapping

export const UNIT_IMAGE_MAP = {
  motorized_infantry: 'motorized_infantry.webp',
  mechanized_infantry: 'mechanized_infantry.webp',
  airborne_infantry: 'airborne_infantry.webp',
  special_forces: 'airborne_infantry.webp',
  recon_vehicle: 'recon_vehicle.webp',
  main_battle_tank: 'main_battle_tank.webp',
  tank_destroyer: 'main_battle_tank.webp',
  mobile_artillery: 'mobile_artillery.webp',
  mlrs: 'mobile_artillery.webp',
  sam_battery: 'sam_battery.webp',
  air_superiority_fighter: 'air_superiority_fighter.webp',
  strike_fighter: 'strike_fighter.webp',
  heavy_bomber: 'heavy_bomber.webp',
  corvette: 'corvette.webp',
  destroyer: 'destroyer.webp',
  attack_submarine: 'attack_submarine.webp',
  aircraft_carrier: 'aircraft_carrier.webp',
  cruise_missile_battery: 'cruise_missile_battery.webp',
  ballistic_missile: 'cruise_missile_battery.webp',
  insurgent_militia: 'insurgent_militia.webp',
};

export const RESEARCH_IMAGE_MAP = {
  inf_motorized: 'motorized_infantry.webp',
  inf_mechanized: 'mechanized_infantry.webp',
  inf_airborne: 'airborne_infantry.webp',
  inf_special_forces: 'airborne_infantry.webp',
  arm_recon: 'recon_vehicle.webp',
  arm_mbt: 'main_battle_tank.webp',
  arm_tank_destroyer: 'main_battle_tank.webp',
  sup_artillery: 'mobile_artillery.webp',
  sup_mlrs: 'mobile_artillery.webp',
  sup_sam: 'sam_battery.webp',
  air_fighter_gen4: 'air_superiority_fighter.webp',
  air_strike: 'strike_fighter.webp',
  air_heavy_bomber: 'heavy_bomber.webp',
  nav_corvette: 'corvette.webp',
  nav_destroyer: 'destroyer.webp',
  nav_submarine: 'attack_submarine.webp',
  nav_carrier: 'aircraft_carrier.webp',
  msl_cruise: 'cruise_missile_battery.webp',
  msl_ballistic: 'cruise_missile_battery.webp',
};

export function unitImageSrc(unitOrTechId) {
  const file = UNIT_IMAGE_MAP[unitOrTechId] || RESEARCH_IMAGE_MAP[unitOrTechId] || 'motorized_infantry.webp';
  return './assets/units/' + file;
}

export const SVG = {
  play: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><polygon points="7 5 19 12 7 19 7 5"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>',
  money: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#e8b84b" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v10M9.5 10c0-1.1 1.1-2 2.5-2s2.5.9 2.5 2-1.1 2-2.5 2-2.5.9-2.5 2 1.1 2 2.5 2 2.5-.9 2.5-2"/></svg>',
  manpower: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#7ec4ff" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="3.5"/><path d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6"/></svg>',
  supplies: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#6ee7b7" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 3 7.5 12 12l9-4.5L12 3Z"/><path d="M3 12l9 4.5 9-4.5"/><path d="M3 16.5 12 21l9-4.5"/></svg>',
  components: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#b3c7e0" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>',
  fuel: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fb923c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c4 5.5 6 8.5 6 12a6 6 0 1 1-12 0c0-3.5 2-6.5 6-12Z"/></svg>',
  electronics: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#67e8f9" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="7" y="7" width="10" height="10" rx="2"/><path d="M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4"/></svg>',
  rareMaterials: '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#c084fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 21 9 17 21 7 21 3 9 12 2"/></svg>',
  airbase: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 9.5 11H4l-1 2.5h6.5L11 19l-2.5 2v1l3.5-1 3.5 1v-1L13 19l1.5-5.5H21L20 11h-5.5L12 3Z"/></svg>',
  armyBase: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 4 7v5c0 5 3.5 8.5 8 10 4.5-1.5 8-5 8-10V7l-8-4Z"/><path d="m9 12 3-3 3 3"/></svg>',
  navalBase: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2.2"/><path d="M12 7.2V20"/><path d="M5 13a7 7 0 0 0 14 0"/><path d="M8 10h8"/></svg>',
  armsIndustry: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1"/></svg>',
  bunkers: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 19h18"/><path d="M5 19v-5a7 7 0 0 1 14 0v5"/><path d="M9 13h6"/></svg>',
  highway: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19 8 5"/><path d="M20 19 16 5"/><path d="M12 6v3M12 12v3M12 18v1"/></svg>',
  sword: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5 3 6V3h3l11.5 11.5"/><path d="m13 19 6-6"/><path d="M9.5 17.5 21 6V3h-3L6.5 14.5"/></svg>',
  split: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"/><path d="M8 3H3v5"/><path d="M12 22v-8.3a4 4 0 0 0-1.17-2.83L3 3"/><path d="m15 9 6-6"/></svg>',
  merge: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m8 6 4-4 4 4"/><path d="M12 2v10.3a4 4 0 0 1-1.17 2.83L4 22"/><path d="m20 22-5-5"/></svg>',
  move: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>',
  send: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
  infantry: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 14a7 7 0 0 1 14 0v2H5v-2Z"/><path d="M3 16h18"/><path d="M9 11h6"/></svg>',
  armor: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="13" width="18" height="5" rx="2.5"/><path d="M7 13v-3h7l2 3"/><path d="M14 10h7"/></svg>',
  support: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="16" r="3"/><path d="M11 14 20 7"/><path d="M4 19h14"/></svg>',
  air: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3 9 11H3l-1 2.5h7L11 19l-2.5 2v1l3.5-1 3.5 1v-1L13 19l2-5.5h7L21 11h-6L12 3Z"/></svg>',
  naval: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 16h18l-2 4H5l-2-4Z"/><path d="M7 16v-4h10v4"/><path d="M11 12V7h3v5"/></svg>',
  missiles: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2c3 3 4 7 4 11l-4 4-4-4c0-4 1-8 4-11Z"/><path d="M8 13 4 16v3l4-1"/><path d="M16 13l4 3v3l-4-1"/></svg>',
};

// Mobile UI Phase 1 — original inline UI glyphs for command bars, diplomacy tiles & settings
export const UI_SVG = {
  infra: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M6 21V9l6-4 6 4v12"/><path d="M10 21v-5h4v5"/><path d="M9 11h.01M15 11h.01"/></svg>',
  mobilize: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="7" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/><path d="M12 12v3"/></svg>',
  economy: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19V9"/><path d="M10 19V5"/><path d="M16 19v-7"/><path d="M22 19H2"/></svg>',
  peace: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3c-2 4-6 5-6 10a6 6 0 0 0 12 0c0-5-4-6-6-10z"/><path d="M12 13v8"/><path d="m9 17 3-3 3 3"/></svg>',
  row: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18"/><path d="m14 5 7 7-7 7"/><path d="M3 6v12"/></svg>',
  trade: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h14"/><path d="m15 5 3 3-3 3"/><path d="M20 16H6"/><path d="m9 13-3 3 3 3"/></svg>',
  message: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4V5z"/></svg>',
  jump: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/></svg>',
  select: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8V4h4"/><path d="M16 4h4v4"/><path d="M20 16v4h-4"/><path d="M8 20H4v-4"/><circle cx="12" cy="12" r="2.5"/></svg>',
  audioOn: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
  audioOff: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m17 9 5 6"/><path d="m22 9-5 6"/></svg>',
  anim: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v3"/><path d="M12 18v3"/><path d="M3 12h3"/><path d="M18 12h3"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 2.1 2.1"/><path d="m16.3 16.3 2.1 2.1"/></svg>',
  layers: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 12 12 17 22 12"/><polyline points="2 17 12 22 22 17"/></svg>',
  flag: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/></svg>',
  restart: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v5h5"/></svg>',
};

export function categorySvg(cat) {
  return SVG[cat] || SVG.infantry;
}

export function unitArtHtml(unitOrTechId, alt, cat = 'infantry', portrait = null) {
  const src = portrait ? './assets/units/' + portrait : unitImageSrc(unitOrTechId);
  const safeAlt = String(alt || unitOrTechId).replace(/"/g, '&quot;');
  return '<img class="unit-art" src="' + src + '" alt="' + safeAlt + '" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'flex\'">' +
    '<div class="unit-art-fallback">' + categorySvg(cat) + '</div>';
}

export function unitIconKey(unit) {
  const t = unit?.type || '';
  if (t.includes('submarine')) return 'sub';
  if (t.includes('bomber')) return 'bomber';
  if (unit?.domain === 'air' || t.includes('fighter')) return 'fighter';
  if (unit?.domain === 'naval' || t.includes('corvette') || t.includes('destroyer') || t.includes('carrier')) return 'naval';
  if (unit?.domain === 'missile' || t.includes('missile')) return 'missile';
  if (t.includes('tank') || t.includes('recon')) return 'armor';
  if (t.includes('artillery') || t.includes('sam') || t.includes('mlrs')) return 'support';
  return 'infantry';
}

// Render crisp 2x vector silhouettes into PixiJS Textures once at startup
export function createMapIconTextures(Texture) {
  function drawIcon(drawFn, size = 36) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    ctx.translate(size / 2, size / 2);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    drawFn(ctx, size);
    return Texture.from(c);
  }

  return {
    infantry: drawIcon((g) => {
      // Tactical combat helmet + chevron
      g.beginPath();
      g.arc(0, -1, 8.5, Math.PI, 0, false);
      g.lineTo(10, 3);
      g.lineTo(-10, 3);
      g.closePath();
      g.fill();
      g.lineWidth = 2.6;
      g.beginPath();
      g.moveTo(-6, 10); g.lineTo(0, 6); g.lineTo(6, 10);
      g.stroke();
    }),
    armor: drawIcon((g) => {
      // Main Battle Tank silhouette
      g.beginPath();
      g.roundRect(-12, 1, 24, 7.5, 3.5);
      g.fill();
      g.beginPath();
      g.moveTo(-7, 1); g.lineTo(-5, -5.5); g.lineTo(4, -5.5); g.lineTo(7, 1);
      g.closePath();
      g.fill();
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(4, -3); g.lineTo(14, -3);
      g.stroke();
    }),
    support: drawIcon((g) => {
      // Howitzer / Artillery silhouette
      g.lineWidth = 3.2;
      g.beginPath();
      g.moveTo(-5, 3); g.lineTo(11, -8);
      g.stroke();
      g.beginPath();
      g.arc(-4, 6, 4.5, 0, Math.PI * 2);
      g.fill();
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(-12, 10); g.lineTo(9, 10);
      g.stroke();
    }),
    fighter: drawIcon((g) => {
      // Delta-wing jet silhouette
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(3, -3);
      g.lineTo(13, 3);
      g.lineTo(13, 6);
      g.lineTo(3, 4);
      g.lineTo(2, 9);
      g.lineTo(6, 12);
      g.lineTo(0, 10.5);
      g.lineTo(-6, 12);
      g.lineTo(-2, 9);
      g.lineTo(-3, 4);
      g.lineTo(-13, 6);
      g.lineTo(-13, 3);
      g.lineTo(-3, -3);
      g.closePath();
      g.fill();
    }),
    bomber: drawIcon((g) => {
      // Heavy swept-wing bomber
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(3, -4);
      g.lineTo(15, 0);
      g.lineTo(14, 4);
      g.lineTo(3, 2);
      g.lineTo(2, 9);
      g.lineTo(7, 12);
      g.lineTo(0, 10);
      g.lineTo(-7, 12);
      g.lineTo(-2, 9);
      g.lineTo(-3, 2);
      g.lineTo(-14, 4);
      g.lineTo(-15, 0);
      g.lineTo(-3, -4);
      g.closePath();
      g.fill();
    }),
    naval: drawIcon((g) => {
      // Warship cruiser silhouette
      g.beginPath();
      g.moveTo(-13, 3); g.lineTo(14, 3); g.lineTo(10, 9); g.lineTo(-10, 9);
      g.closePath();
      g.fill();
      g.fillRect(-6, -3, 10, 6);
      g.fillRect(-2, -9, 3, 6);
    }),
    sub: drawIcon((g) => {
      // Attack submarine silhouette
      g.beginPath();
      g.roundRect(-13, 1, 26, 7, 3.5);
      g.fill();
      g.fillRect(-3, -6, 6, 7);
      g.fillRect(-1, -10, 2, 4);
    }),
    missile: drawIcon((g) => {
      // Tactical missile
      g.beginPath();
      g.moveTo(0, -13);
      g.lineTo(4, -5); g.lineTo(4, 7); g.lineTo(9, 11); g.lineTo(4, 10);
      g.lineTo(0, 13); g.lineTo(-4, 10); g.lineTo(-9, 11); g.lineTo(-4, 7); g.lineTo(-4, -5);
      g.closePath();
      g.fill();
    }),
    airbase: drawIcon((g) => {
      g.beginPath();
      g.moveTo(0, -11); g.lineTo(3, -2); g.lineTo(12, 2); g.lineTo(12, 5); g.lineTo(3, 3);
      g.lineTo(2, 9); g.lineTo(5, 11); g.lineTo(0, 9.5); g.lineTo(-5, 11); g.lineTo(-2, 9);
      g.lineTo(-3, 3); g.lineTo(-12, 5); g.lineTo(-12, 2); g.lineTo(-3, -2);
      g.closePath(); g.fill();
    }, 28),
    port: drawIcon((g) => {
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, -7, 2.5, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.moveTo(0, -4.5); g.lineTo(0, 9); g.moveTo(-5, -1); g.lineTo(5, -1); g.stroke();
      g.beginPath(); g.arc(0, 2, 7, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    }, 28),
    industry: drawIcon((g) => {
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, 0, 4.5, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        g.beginPath(); g.moveTo(Math.cos(a) * 6, Math.sin(a) * 6); g.lineTo(Math.cos(a) * 9.5, Math.sin(a) * 9.5); g.stroke();
      }
    }, 28),
    bunker: drawIcon((g) => {
      g.lineWidth = 2.4;
      g.beginPath(); g.arc(0, 4, 8, Math.PI, 0); g.lineTo(8, 8); g.lineTo(-8, 8); g.closePath(); g.fill();
    }, 28),
  };
}
