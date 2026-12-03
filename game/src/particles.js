// particles.js — smoke, spray, dust, sparks and skid marks.
//
// One pooled particle system draws everything that makes speed and contact
// readable without sound: drift smoke off the rear tires, rain spray rooster
// tails, dust when a car runs wide, sparks on a scrape, and persistent skid
// marks that fade slowly. Particles live in world space and are culled by
// the camera in render.js.

export class Particles {
  constructor() {
    this.list = [];
    this.skids = [];
  }

  spawn(x, y, vx, vy, life, size, color, kind) {
    if (this.list.length > 900) this.list.splice(0, this.list.length - 900);
    this.list.push({ x, y, vx, vy, life, maxLife: life, size, color, kind });
  }

  driftSmoke(car) {
    const bx = car.x - Math.cos(car.heading) * car.def.len * 0.34;
    const by = car.y - Math.sin(car.heading) * car.def.len * 0.34;
    this.spawn(bx, by, -car.vx * 0.12 + (Math.random() - 0.5) * 14, -car.vy * 0.12 + (Math.random() - 0.5) * 14,
      0.7 + Math.random() * 0.5, 7 + Math.random() * 7, 'rgba(235,238,242,', 'smoke');
  }

  spray(car, strength) {
    const bx = car.x - Math.cos(car.heading) * car.def.len * 0.4;
    const by = car.y - Math.sin(car.heading) * car.def.len * 0.4;
    this.spawn(bx, by, -car.vx * 0.35 + (Math.random() - 0.5) * 30, -car.vy * 0.35 + (Math.random() - 0.5) * 30,
      0.35 + Math.random() * 0.3, 5 + Math.random() * 6 * strength, 'rgba(190,215,240,', 'spray');
  }

  dust(car, snowy) {
    this.spawn(car.x, car.y, -car.vx * 0.2 + (Math.random() - 0.5) * 24, -car.vy * 0.2 + (Math.random() - 0.5) * 24,
      0.5 + Math.random() * 0.4, 6 + Math.random() * 6, snowy ? 'rgba(245,248,255,' : 'rgba(196,170,120,', 'dust');
  }

  sparks(car) {
    for (let i = 0; i < 5; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 60 + Math.random() * 160;
      this.spawn(car.x, car.y, Math.cos(a) * sp - car.vx * 0.3, Math.sin(a) * sp - car.vy * 0.3,
        0.18 + Math.random() * 0.2, 2.2, 'rgba(255,190,70,', 'spark');
    }
  }

  skidMark(car) {
    const fx = Math.cos(car.heading), fy = Math.sin(car.heading);
    const rx = -fy, ry = fx;
    const bx = car.x - fx * car.def.len * 0.32, by = car.y - fy * car.def.len * 0.32;
    this.skids.push({ x1: bx - rx * car.def.wid * 0.42, y1: by - ry * car.def.wid * 0.42, x2: bx + rx * car.def.wid * 0.42, y2: by + ry * car.def.wid * 0.42, life: 22 });
    if (this.skids.length > 1400) this.skids.splice(0, this.skids.length - 1400);
  }

  exhaust(car) {
    const bx = car.x - Math.cos(car.heading) * car.def.len * 0.52;
    const by = car.y - Math.sin(car.heading) * car.def.len * 0.52;
    this.spawn(bx, by, -car.vx * 0.4, -car.vy * 0.4, 0.16, 3.4, 'rgba(120,180,255,', 'flame');
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      if (p.life <= 0) { this.list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - dt * 1.6); p.vy *= (1 - dt * 1.6);
      if (p.kind === 'smoke' || p.kind === 'dust') p.size += dt * 16;
    }
    for (let i = this.skids.length - 1; i >= 0; i--) {
      this.skids[i].life -= dt;
      if (this.skids[i].life <= 0) this.skids.splice(i, 1);
    }
  }

  draw(ctx, cam) {
    // Skid marks under everything else.
    ctx.lineCap = 'round';
    for (const s of this.skids) {
      if (!cam.visible(s.x1, s.y1, 40)) continue;
      ctx.strokeStyle = `rgba(14,14,18,${Math.min(0.72, s.life / 22 * 0.72)})`;
      ctx.lineWidth = 5.2;
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    }
    for (const p of this.list) {
      if (!cam.visible(p.x, p.y, 30)) continue;
      const t = p.life / p.maxLife;
      if (p.kind === 'spark') {
        ctx.fillStyle = p.color + (0.9 * t) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'flame') {
        ctx.fillStyle = p.color + (0.75 * t) + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * t + 1, 0, Math.PI * 2); ctx.fill();
      } else {
        const alpha = (p.kind === 'spray' ? 0.5 : 0.34) * t;
        ctx.fillStyle = p.color + alpha + ')';
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
}
