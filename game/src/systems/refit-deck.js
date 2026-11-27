// Loadout deck: two pre-run loadouts, chosen on the title screen. No mid-run refit shop —
// the choice is the trade-off: carry more water or keep the turn sharp when the tank is full.

export const LOADOUTS = [
  {
    id: 'big-tank',
    name: 'TANK BESAR',
    key: '1',
    desc: 'Kapasitas 140% — bawa air lebih banyak, belok lebih berat saat penuh.',
  },
  {
    id: 'swift',
    name: 'TURN CEPAT',
    key: '2',
    desc: 'Tangki penuh tidak memperlebar belok — lincah di kanal sempit.',
  },
];

/** The two loadouts, in deck order. */
export function listRefits() {
  return LOADOUTS;
}

/** Apply a loadout to the plane before the run starts. */
export function applyRefit(state, id) {
  const loadout = LOADOUTS.find((l) => l.id === id) ?? LOADOUTS[0];
  state.plane.loadout = loadout.id;
  state.plane.tankCapacity = loadout.id === 'big-tank' ? 140 : 100;
  state.plane.tank = 0;
  return loadout;
}

/** Draw the two loadout cards on the title screen. */
export function drawRefitCards(ctx, state) {
  const cards = listRefits();
  cards.forEach((card, i) => {
    const x = 390 + i * 260;
    const y = 470;
    const selected = state.plane.loadout === card.id;
    ctx.fillStyle = selected ? 'rgba(255,210,31,0.16)' : 'rgba(8,20,24,0.78)';
    ctx.strokeStyle = selected ? '#ffd21f' : '#9db8ae';
    ctx.lineWidth = selected ? 3 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, 240, 110, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#eef4f0';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`[${card.key}] ${card.name}`, x + 16, y + 32);
    ctx.fillStyle = '#9db8ae';
    ctx.font = '14px system-ui, sans-serif';
    const words = card.desc.split(' ');
    let line = '';
    let ly = y + 58;
    for (const word of words) {
      if ((line + word).length > 26) {
        ctx.fillText(line, x + 16, ly);
        line = '';
        ly += 18;
      }
      line += `${word} `;
    }
    ctx.fillText(line, x + 16, ly);
  });
}
