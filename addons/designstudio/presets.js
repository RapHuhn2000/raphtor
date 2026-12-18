// Vorlagen: Grundfarbe, Akzent, Helligkeit (0-10) und Animation. Die Oberflaechenfarben werden daraus berechnet.
window.PRESETS = [
  { name: 'Raphtor Standard (zum Anpassen)', base: '#2a1a4a', accent: '#7c5cff', lum: 5, fx: { type: 'glow', color: '#7c5cff', speed: 1, amount: 0.5 } },
  { name: 'Schlicht (ohne Animation)', base: '#26242e', accent: '#7c5cff', lum: 4, fx: { type: 'none', color: '#7c5cff', speed: 1, amount: 0.5 } },
  { name: 'Kaminfeuer', base: '#3a1a10', accent: '#ff9a3c', lum: 4, fx: { type: 'flicker', color: '#ff9a3c', speed: 1, amount: 0.5 } },
  { name: 'Mitternachtsblau', base: '#1d3a6e', accent: '#5aa2ff', lum: 5, fx: { type: 'stars', color: '#bcd7ff', speed: 1, amount: 0.5 } },
  { name: 'Cyberpunk Neon', base: '#35114f', accent: '#ff2fb3', lum: 5, fx: { type: 'rain', color: '#37e6ff', speed: 1.4, amount: 0.55 } },
  { name: 'Wüste', base: '#5a3b1c', accent: '#f0a34a', lum: 6, fx: { type: 'drift', color: '#f0a34a', speed: 0.8, amount: 0.5 } },
  { name: 'Rot und Schwarz', base: '#4a1010', accent: '#ff3b3b', lum: 3, fx: { type: 'embers', color: '#ff6a3b', speed: 1, amount: 0.5 } },
  { name: 'Nordlicht', base: '#0f3b3a', accent: '#43e8b0', lum: 4, fx: { type: 'aurora', color: '#43e8b0', speed: 0.9, amount: 0.6 } },
  { name: 'Ozean', base: '#0f3f5a', accent: '#3fc7e8', lum: 5, fx: { type: 'bubbles', color: '#8fe3ff', speed: 0.9, amount: 0.5 } },
  { name: 'Winterlicht', base: '#243a52', accent: '#8fd0ff', lum: 6, fx: { type: 'snow', color: '#e8f4ff', speed: 0.8, amount: 0.5 } },
  { name: 'Sakura', base: '#4a2236', accent: '#ff9fc4', lum: 5, fx: { type: 'petals', color: '#ffb8d2', speed: 0.8, amount: 0.5 } },
  { name: 'Matrix', base: '#0a2a12', accent: '#37ff6a', lum: 2, fx: { type: 'rain', color: '#37ff6a', speed: 1.6, amount: 0.7 } },
  { name: 'Glühwürmchen', base: '#16301f', accent: '#d8f060', lum: 4, fx: { type: 'fireflies', color: '#e8ff7a', speed: 1, amount: 0.5 } },
  { name: 'Lavendel', base: '#3a2f5e', accent: '#b69cff', lum: 6, fx: { type: 'glow', color: '#b69cff', speed: 1, amount: 0.5 } },
  { name: 'Synthwave', base: '#2a0f4a', accent: '#ff4fd8', lum: 4, fx: { type: 'grid', color: '#ff4fd8', speed: 1, amount: 0.6 } },
  { name: 'Sternschnuppen', base: '#14204a', accent: '#8fb0ff', lum: 4, fx: { type: 'comets', color: '#ffffff', speed: 1, amount: 0.5 } },
  { name: 'Tiefsee', base: '#0a2a40', accent: '#35d0c0', lum: 3, fx: { type: 'waves', color: '#35d0c0', speed: 0.8, amount: 0.6 } },
  { name: 'Champagner', base: '#3a3020', accent: '#f0d27a', lum: 5, fx: { type: 'sparkle', color: '#fff0b0', speed: 1, amount: 0.5 } },
  { name: 'Graphit', base: '#2c2c32', accent: '#9aa4b8', lum: 5, fx: { type: 'none', color: '#9aa4b8', speed: 1, amount: 0.5 } }
];
