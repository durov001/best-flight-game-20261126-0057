// Chase camera: follows the seaplane with a 120 px look-ahead along its velocity, clamped
// to the delta, with a short shake on impact. One camera only, no zoom fights.

/** Follow the plane with look-ahead and shake; returns the camera in world coordinates. */
export function updateChaseCamera(state, dt) {
  const plane = state.plane;
  const cam = state.camera;
  const lookX = plane.x + Math.cos(plane.heading) * 120;
  const lookY = plane.y + Math.sin(plane.heading) * 120;
  cam.x += (lookX - cam.x) * Math.min(1, 5 * dt);
  cam.y += (lookY - cam.y) * Math.min(1, 5 * dt);
  const halfW = 640 / cam.zoom;
  const halfH = 360 / cam.zoom;
  cam.x = Math.max(halfW, Math.min(state.terrain.width - halfW, cam.x));
  cam.y = Math.max(halfH, Math.min(state.terrain.height - halfH, cam.y));
  if (cam.shakeT > 0) cam.shakeT -= dt;
  return cam;
}

/** World point to screen point through the camera (with shake applied). */
export function projectTerrain(cam, wx, wy) {
  const shakeX = cam.shakeT > 0 ? (Math.sin(cam.shakeT * 90) * 4) : 0;
  const shakeY = cam.shakeT > 0 ? (Math.cos(cam.shakeT * 70) * 4) : 0;
  return {
    x: (wx - cam.x) * cam.zoom + 640 + shakeX,
    y: (wy - cam.y) * cam.zoom + 360 + shakeY,
  };
}

/** Draw the yellow seaplane: fuselage, floats, canopy, tail and a spinning propeller blur. */
export function drawSeaplane(ctx, plane, cam) {
  const p = projectTerrain(cam, plane.x, plane.y);
  const zoom = cam.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(plane.heading);
  ctx.scale(zoom, zoom);
  // Shadow on the water below.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(4, 10, 52, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  // Floats.
  ctx.fillStyle = '#1c2b33';
  ctx.fillRect(-34, -20, 68, 7);
  ctx.fillRect(-34, 13, 68, 7);
  ctx.fillStyle = '#33454f';
  ctx.fillRect(-34, -20, 68, 3);
  ctx.fillRect(-34, 13, 68, 3);
  // Fuselage.
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath();
  ctx.ellipse(0, 0, 48, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b8910a';
  ctx.beginPath();
  ctx.ellipse(-30, 0, 16, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  // Wings.
  ctx.fillStyle = '#ffd21f';
  ctx.fillRect(-8, -34, 20, 68);
  ctx.fillStyle = '#b8910a';
  ctx.fillRect(-8, -34, 20, 4);
  ctx.fillRect(-8, 30, 20, 4);
  // Canopy.
  ctx.fillStyle = '#123a4d';
  ctx.beginPath();
  ctx.ellipse(16, 0, 14, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fd8e8';
  ctx.beginPath();
  ctx.ellipse(18, -2, 8, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.fillStyle = '#ffd21f';
  ctx.beginPath();
  ctx.moveTo(-44, 0);
  ctx.lineTo(-58, -14);
  ctx.lineTo(-58, 14);
  ctx.closePath();
  ctx.fill();
  // Propeller blur.
  ctx.strokeStyle = 'rgba(238,244,240,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(50, 0, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1c2b33';
  ctx.beginPath();
  ctx.arc(50, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  // Wingtip lights.
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.arc(-8, -34, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7ddc8a';
  ctx.beginPath();
  ctx.arc(-8, 34, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
