import { DragonBallSpecials } from "./dragon-ball-specials.mjs";

export function preloadPainted(scene) {
  scene.load.image("painted-families", "/combat/assets/combat/skill-families.png");
  scene.load.image("painted-elements", "/combat/assets/combat/elements-atlas.png");
  scene.load.image("painted-beams", "/combat/assets/combat/beam-families.png");
}
export function createPainted(scene) {
  scene.paintEntries = new Map();
  scene.activePaints = new Set();
  let clock = 0,
    last = 0;
  scene.events.on("update", (_time, delta) => {
    clock += delta * scene.time.timeScale;
    if (clock - last < 1000 / 16) return;
    last = clock;
    for (const key of scene.activePaints) {
      const entry = scene.paintEntries.get(key);
      if (!entry) continue;
      const { texture, source, rows, row } = entry,
        w = source.width / 4,
        h = source.height / rows,
        column = Math.floor(clock / (1000 / 16)) % 4;
      const ctx = texture.getContext();
      ctx.clearRect(0, 0, 256, 256);
      ctx.drawImage(source, column * w, row * h, w, h, 0, 0, 256, 256);
      texture.refresh();
    }
  });
}

/** Same original hit callbacks/timings; every visible attack uses painted sprite pixels. */
export class PaintedDragonBallSpecials extends DragonBallSpecials {
  _row(color) {
    const r = (color >> 16) & 255,
      g = (color >> 8) & 255,
      b = color & 255;
    return r > 190 && g > 130
      ? 5
      : g > r * 1.2 && g > b * 1.1
        ? 1
        : r > g * 1.2 && b > g * 1.2
          ? 0
          : r > b * 1.2
            ? 4
            : b > r * 1.1
              ? 2
              : 3;
  }
  _sprite(ctx, kind, row, x, y, size) {
    const key = "paint-" + kind + "-" + row,
      scene = this.scene;
    if (!scene.paintEntries.has(key)) {
      const texture = scene.textures.createCanvas(key, 256, 256),
        source = scene.textures
          .get(kind === "family" ? "painted-families" : "painted-elements")
          .getSourceImage();
      scene.paintEntries.set(key, { texture, source, rows: kind === "family" ? 5 : 6, row });
      const c = texture.getContext();
      c.drawImage(
        source,
        0,
        (row * source.height) / (kind === "family" ? 5 : 6),
        source.width / 4,
        source.height / (kind === "family" ? 5 : 6),
        0,
        0,
        256,
        256,
      );
      texture.refresh();
    }
    scene.activePaints.add(key);
    const sprite = scene.add.image(x, y, key).setOrigin(0.5, 0.5).setDisplaySize(size, size);
    ctx.root.add(sprite);
    return sprite;
  }
  _charge(ctx) {
    const row = this._row(ctx.skill.color),
      orb = this._sprite(ctx, "element", row, ctx.source.x, ctx.source.y, 16);
    ctx.chargeOrb = orb;
    ctx.tween(orb, {
      displayWidth: 65,
      displayHeight: 65,
      duration: ctx.skill.charge,
      ease: "Sine.easeOut",
    });
    ctx.at(ctx.skill.charge, () => orb.setVisible(false));
  }
  _beam(ctx) {
    ctx.chargeOrb?.setVisible(false);
    const { source: s, destination: d, skill } = ctx;
    const key = "paint-beam-" + (this.serial = (this.serial ?? 0) + 1),
      texture = this.scene.textures.createCanvas(key, 444, 444),
      paint = texture.getContext();
    const source = this.scene.textures.get("painted-beams").getSourceImage(),
      row =
        skill.type === "cookie"
          ? 1
          : skill.id === "piccolo"
            ? 1
            : skill.id === "vegeta" || skill.id === "gohan"
              ? 0
              : 2;
    const angle = Math.atan2(d.y - s.y, d.x - s.x),
      distance = Math.hypot(d.x - s.x, d.y - s.y),
      beam = this.scene.add
        .image(s.x, s.y, key)
        .setOrigin(0.5, 0.5)
        .setDepth(1000)
        .setRotation(angle);
    ctx.root.once("destroy", () => {
      beam.destroy();
      this.scene.textures.remove(key);
    });
    ctx.drawers.push(() => {
      const t = ctx.elapsed - skill.charge,
        frame = Math.max(0, Math.floor(t / 50)) % 4,
        w = source.width / 4,
        h = source.height / 4;
      paint.clearRect(0, 0, 444, 444);
      paint.drawImage(source, frame * w, row * h, w, h, 0, 0, 444, 444);
      texture.refresh();
      const length = (distance * Math.min(1, Math.max(0.01, t / 180))) / 0.9,
        fade = Math.max(0, 1 - Math.max(0, (t - skill.attack + 200) / 200));
      beam
        .setDisplaySize(length, Math.max(48, (skill.width ?? 30) * 2.4))
        .setPosition(s.x + Math.cos(angle) * length * 0.5, s.y + Math.sin(angle) * length * 0.5)
        .setAlpha(fade);
    });
    ctx.at(180, () => ctx.hit());
  }
  _projectile(
    ctx,
    { disc = false, color = ctx.skill.color, delay = 0, fraction = 1, from = ctx.source } = {},
  ) {
    const { skill, destination: d } = ctx,
      state = { p: 0 };
    const sprite = this._sprite(
      ctx,
      disc ? "family" : "element",
      disc ? 0 : this._row(color),
      from.x,
      from.y,
      disc ? 95 : 70,
    ).setVisible(false);
    ctx.drawers.push(() => {
      if (!sprite.visible) return;
      sprite.setPosition(
        from.x + (d.x - from.x) * state.p,
        from.y + (d.y - from.y) * state.p - Math.sin(state.p * Math.PI) * (disc ? 20 : 55),
      );
    });
    ctx.at(delay, () => {
      sprite.setVisible(true);
      ctx.tween(state, {
        p: 1,
        duration: Math.min(skill.attack * 0.65, 500),
        ease: "Quad.easeIn",
        onComplete: () => {
          ctx.hit(fraction);
          ctx.tween(sprite, { alpha: 0, duration: 100 });
        },
      });
    });
  }
  _combo(ctx) {
    const { caster, target, skill, dir } = ctx,
      start = { x: caster.x, y: caster.y };
    this._burst(ctx, caster.x, caster.y - caster.displayHeight * 0.5, skill.color, 50);
    ctx.tween(caster, {
      x: target.x - dir * 145,
      y: target.y,
      duration: 130,
      ease: "Quad.easeIn",
      onComplete: () => {
        for (let i = 0; i < skill.hits; i++)
          ctx.at(i * 95, () => {
            ctx.hit(1 / skill.hits);
            const slash = this._sprite(
              ctx,
              "family",
              1,
              target.x + (i % 2 ? 18 : -18),
              target.y - target.displayHeight * 0.5,
              180,
            ).setRotation(i % 2 ? 0.65 : -0.65);
            ctx.tween(slash, { alpha: 0, duration: 170 });
          });
        ctx.at(skill.hits * 95 + 20, () =>
          ctx.tween(caster, { ...start, duration: 180, ease: "Quad.easeOut" }),
        );
      },
    });
  }
  _triangle(ctx) {
    const { skill, destination: d } = ctx;
    for (let i = 0; i < skill.hits; i++)
      ctx.at(i * 150, () => {
        const blast = this._sprite(ctx, "family", 4, d.x, d.y, 240);
        ctx.tween(blast, { displayWidth: 70, displayHeight: 70, alpha: 0, duration: 300 });
        ctx.hit(1 / skill.hits);
      });
  }
  _shield(ctx) {
    const { skill, caster } = ctx;
    const shield = this._sprite(
      ctx,
      "family",
      2,
      caster.x,
      caster.y - caster.displayHeight * 0.5,
      160,
    ).setAlpha(0.7);
    ctx.tween(shield, {
      displayWidth: 900,
      displayHeight: 900,
      alpha: 0,
      duration: skill.attack,
      ease: "Cubic.easeIn",
    });
    ctx.at(340, () => this._projectile(ctx, { fraction: 1 }));
  }
  _bind(ctx) {
    const { skill, destination: d } = ctx;
    const bind = this._sprite(ctx, "family", 3, d.x, d.y, 230);
    ctx.at(200, () => ctx.hit());
    ctx.at(skill.attack - 200, () => ctx.tween(bind, { alpha: 0, duration: 200 }));
  }
  _burst(ctx, x, y, color, radius) {
    const blast = this._sprite(ctx, "element", this._row(color), x, y, radius * 2);
    ctx.tween(blast, {
      alpha: 0,
      displayWidth: radius * 2.4,
      displayHeight: radius * 2.4,
      duration: 350,
    });
    for (let i = 0; i < (this.reducedMotion ? 4 : 8); i++) {
      const a = (i * Math.PI) / 4,
        spark = this._sprite(ctx, "element", this._row(color), x, y, 16);
      ctx.tween(spark, {
        x: x + Math.cos(a) * radius,
        y: y + Math.sin(a) * radius,
        alpha: 0,
        scale: 0,
        duration: 260 + (i % 4) * 45,
      });
    }
  }
}
