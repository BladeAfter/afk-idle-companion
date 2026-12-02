import { prepareVisualContext, visualSize } from "./visual-space.mjs";
import { DragonBallSpecials, dragonBallDefinition } from "./dragon-ball-specials.mjs";
import { PaintedDragonBallSpecials, preloadPainted, createPainted } from "./painted-specials.mjs";
import { createGroundedActor } from "./grounded-actor.mjs";

class SpriteDragonBallSpecials extends PaintedDragonBallSpecials {
  _isKame(ctx) {
    return (
      ["goku", "goten", "mestre-kame", "vegetto"].includes(ctx.skill.id) &&
      ["beam", "spiral"].includes(ctx.skill.type)
    );
  }
  _beam(ctx) {
    if (!this._isKame(ctx)) return super._beam(ctx);
    ctx.chargeOrb?.setVisible(false);
    const { source: s, destination: d, skill } = ctx;
    const key = "kame-live-" + (this.beamSerial = (this.beamSerial ?? 0) + 1);
    const texture = this.scene.textures.createCanvas(key, 444, 444),
      paint = texture.getContext();
    const beam = this.scene.add.image(s.x, s.y, key).setOrigin(0.5, 0.5);
    beam.setDepth(1000);
    ctx.root.once("destroy", () => {
      beam.destroy();
      this.scene.textures.remove(key);
    });
    ctx.drawers.push(() => {
      const distance = Math.hypot(d.x - s.x, d.y - s.y),
        angle = Math.atan2(d.y - s.y, d.x - s.x);
      const t = ctx.elapsed - skill.charge,
        reach = Math.min(1, Math.max(0.01, t / 180)),
        fade = 1 - Math.max(0, (t - skill.attack + 200) / 200);
      const frame = Math.max(0, Math.floor(t / 50)) % 8;
      paint.clearRect(0, 0, 444, 444);
      paint.drawImage(
        this.scene.textures.get("kame-frame-" + frame).getSourceImage(),
        0,
        0,
        444,
        444,
      );
      texture.refresh();
      beam
        .setOrigin(0.5, 0.5)
        .setDisplaySize((distance / 0.925) * reach, (distance / 0.925) * reach)
        .setRotation(angle)
        .setPosition(
          s.x + Math.cos(angle) * beam.displayWidth * 0.5,
          s.y + Math.sin(angle) * beam.displayWidth * 0.5,
        )
        .setAlpha(Math.max(0, fade));
      if (t > skill.attack) beam.setVisible(false);
    });
    ctx.at(180, () => ctx.hit());
  }
  _burst(ctx, x, y, color, radius) {
    if (!this._isKame(ctx)) return super._burst(ctx, x, y, color, radius);
    const impact = this.scene.add
      .sprite(x, y, "genki-impact")
      .setDisplaySize(
        visualSize(ctx, Math.max(130, radius * 2)),
        visualSize(ctx, Math.max(130, radius * 2)),
      )
      .play("genki-impact");
    ctx.root.add(impact);
  }
  _charge(ctx) {
    prepareVisualContext(ctx);
    if (this._isKame(ctx)) {
      if (ctx.skill.id === "goku") ctx.source.y = ctx.caster.y - ctx.caster.displayHeight * 0.58;
      const orb = this.scene.add
        .sprite(ctx.source.x, ctx.source.y, "genki-orb")
        .setDisplaySize(visualSize(ctx, 12), visualSize(ctx, 12))
        .play("genki-orb");
      ctx.root.add(orb);
      ctx.chargeOrb = orb;
      ctx.tween(orb, {
        displayWidth: 58,
        displayHeight: 58,
        duration: ctx.skill.charge,
        ease: "Sine.easeOut",
      });
      return;
    }
    if (ctx.skill.type !== "genki") return super._charge(ctx);
    const orb = this.scene.add
      .sprite(
        ctx.source.x,
        Math.max(visualSize(ctx, 180) * 0.5, ctx.caster.y - ctx.caster.displayHeight * 1.65),
        "genki-orb",
      )
      .setDisplaySize(visualSize(ctx, 35), visualSize(ctx, 35))
      .play("genki-orb");
    ctx.root.add(orb);
    ctx.genkiCharge = orb;
    ctx.tween(orb, {
      displayWidth: 180,
      displayHeight: 180,
      duration: ctx.skill.charge,
      ease: "Sine.easeOut",
    });
  }
  _projectile(ctx, options = {}) {
    if (ctx.skill.type !== "genki") return super._projectile(ctx, options);
    ctx.genkiCharge?.setVisible(false);
    const from = {
        x: ctx.genkiCharge.x / this.scene.scale.width,
        y: ctx.genkiCharge.y / this.scene.scale.height,
      },
      to = ctx.destination,
      motion = { p: 0 };
    const orb = this.scene.add
      .sprite(from.x * this.scene.scale.width, from.y * this.scene.scale.height, "genki-orb")
      .setDisplaySize(visualSize(ctx, 180), visualSize(ctx, 180))
      .play("genki-orb");
    ctx.root.add(orb);
    ctx.drawers.push(() =>
      orb.setPosition(
        from.x * this.scene.scale.width + (to.x - from.x * this.scene.scale.width) * motion.p,
        from.y * this.scene.scale.height + (to.y - from.y * this.scene.scale.height) * motion.p,
      ),
    );
    ctx.tween(motion, {
      p: 1,
      duration: Math.min(ctx.skill.attack * 0.65, 500),
      ease: "Quad.easeIn",
      onComplete: () => {
        orb.setVisible(false);
        ctx.hit(options.fraction ?? 1);
        const impact = this.scene.add
          .sprite(to.x, to.y, "genki-impact")
          .setDisplaySize(visualSize(ctx, 350), visualSize(ctx, 350))
          .play("genki-impact");
        ctx.root.add(impact);
      },
    });
  }
}

let engine;
function loadEngine() {
  if (!engine)
    engine = new Promise((resolve, reject) => {
      if (window.Phaser) return resolve(window.Phaser);
      const script = document.createElement("script");
      script.src = new URL("./vendor/phaser.min.js", import.meta.url).href;
      script.onload = () => resolve(window.Phaser);
      script.onerror = () => reject(new Error("Phaser runtime failed to load"));
      document.head.append(script);
    });
  return engine;
}

/** Actual Phaser 4 timelines. Combat damage remains owned by the host simulator. */
export async function createBattleRuntime(parent, units, callbacks = {}) {
  const Phaser = await loadEngine();
  let game,
    scene,
    active,
    disposed = false,
    serial = 0;
  const hidden = new Map();
  const root = parent.closest("[data-phaser-battle]") ?? parent.parentElement;
  const body = (id) =>
    Array.from(root.querySelectorAll("[data-combat-body]")).find(
      (el) => el.dataset.combatBody === id,
    );
  const hide = (id) => {
    const node = body(id);
    if (node && !hidden.has(node)) {
      hidden.set(node, node.style.visibility);
      node.style.visibility = "hidden";
    }
    const shadow = Array.from(root.querySelectorAll("[data-combat-shadow]")).find(
      (el) => el.dataset.combatShadow === id,
    );
    if (shadow && !hidden.has(shadow)) {
      hidden.set(shadow, shadow.style.visibility);
      shadow.style.visibility = "hidden";
    }
  };
  const restore = () => {
    for (const [node, value] of hidden) node.style.visibility = value;
    hidden.clear();
  };
  const ready = new Promise((resolve, reject) => {
    class BattleSpecialScene extends Phaser.Scene {
      constructor() {
        super("ImportedDragonBall");
      }
      preload() {
        this.load.json("sprite-grounding", "/combat/assets/rigs/sprite-grounding.json");
        preloadPainted(this);
        for (const u of units) {
          this.load.image(u.id, u.asset);
          if (u.form || u.id.startsWith("db-goku:") || u.id.startsWith("db-vegeta:"))
            this.load.image(
              u.id + ":ssj",
              "/combat/units/form-" +
                (u.form === "goku" || u.id.startsWith("db-goku:") ? 106 : 107) +
                "-ssj.png",
            );
        }
        const base = "/combat/assets/dragon-ball/";
        this.load.image("db-kame", "/combat/units/goku-ssj-kame.png");
        this.load.image("db-genki", "/combat/units/goku-ssj-genki.png");
        this.load.image("db-cookie", base + "majin-boo-cookie.png");
        this.load.spritesheet("genki-orb", base + "vfx/genki-orb.png", {
          frameWidth: 443,
          frameHeight: 443,
        });
        this.load.spritesheet("genki-impact", base + "vfx/genki-impact.png", {
          frameWidth: 443,
          frameHeight: 443,
        });
        for (let i = 0; i < 8; i++)
          this.load.image("kame-frame-" + i, base + "vfx/kamehameha/frame-" + i + ".png");
        this.load.image("aura-ssj", base + "vfx/aura-ssj.png");
        this.load.on("loaderror", (file) =>
          callbacks.onError?.(new Error("Combat asset: " + file.key)),
        );
      }
      create() {
        scene = this;
        createPainted(this);
        for (const key of ["aura-ssj"]) {
          const texture = this.textures.get(key),
            image = texture.getSourceImage(),
            w = image.width / 4,
            h = image.height / 2;
          for (let i = 0; i < 8; i++) texture.add(i, 0, (i % 4) * w, Math.floor(i / 4) * h, w, h);
          this.anims.create({
            key,
            frames: Array.from({ length: 8 }, (_, frame) => ({ key, frame })),
            frameRate: key === "kame-beam" ? 20 : 16,
            repeat: -1,
          });
        }
        this.auraActors = [];
        this.presentationActors = [];
        this.events.on("update", () => {
          for (const { actor, aura } of this.auraActors) {
            aura
              .setDisplaySize(actor.displayHeight * 1.58, actor.displayHeight * 1.58)
              .setPosition(actor.x, actor.y - actor.displayHeight * 0.055)
              .setDepth(actor.depth - 1)
              .setVisible(actor.active && actor.texture.key !== "db-cookie");
          }
        });
        this.fx = new SpriteDragonBallSpecials(this, {
          reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
          poseKeys: { kamehameha: "db-kame", genki: "db-genki" },
        });
        for (const key of ["genki-orb", "genki-impact"])
          if (!this.anims.exists(key))
            this.anims.create({
              key,
              frames: this.anims.generateFrameNumbers(key, { start: 0, end: 7 }),
              frameRate: 16,
              repeat: key === "genki-orb" ? -1 : 0,
            });
        resolve();
      }
    }
    try {
      game = new Phaser.Game({
        // Canvas 2D renderer avoids Android/Telegram WebView WebGL context loss (solid white screen).
        type: Phaser.CANVAS,
        parent,
        width: 960,
        height: 540,
        transparent: true,
        antialias: true,
        scene: [BattleSpecialScene],
        audio: { noAudio: true },
        banner: false,
        render: { roundPixels: false },
        fps: { target: 30 },
      });
    } catch (error) {
      reject(error);
    }
  });
  const resize = () => {
    if (!game || disposed) return;
    const rect = parent.getBoundingClientRect();
    // One transparent canvas, at most 2x CSS resolution on mobile (960 logical pixels maximum).
    const targetW = Math.max(
      1,
      Math.min(960, Math.round(rect.width * Math.min(devicePixelRatio || 1, 2))),
    );
    const targetH = Math.round((targetW * Math.max(1, rect.height)) / Math.max(1, rect.width));
    const oldSizes = new Map(
      [...(scene?.fx?.active ?? [])].map((ctx) => [ctx, ctx.caster.displayHeight]),
    );
    const oldW = game.scale.width,
      oldH = game.scale.height;
    game.scale.resize(targetW, targetH);
    for (const actor of scene?.presentationActors ?? []) {
      if (!actor.active) continue;
      actor.setPosition((actor.x / oldW) * targetW, (actor.y / oldH) * targetH);
      const dom = body(actor.combatId)?.closest("[data-combat-unit]")?.getBoundingClientRect();
      if (dom?.height) {
        const ratio = actor.displayHeight / actor.referenceHeight;
        actor.referenceHeight = (dom.height * targetW) / rect.width;
        actor.setDisplaySize(actor.referenceHeight * ratio, actor.referenceHeight * ratio);
      }
    }
    for (const ctx of scene?.fx?.active ?? [])
      for (const sprite of ctx.root.list ?? []) {
        sprite.setPosition((sprite.x / oldW) * targetW, (sprite.y / oldH) * targetH);
        const ratio = ctx.caster.displayHeight / oldSizes.get(ctx);
        if (sprite.setDisplaySize)
          sprite.setDisplaySize(sprite.displayWidth * ratio, sprite.displayHeight * ratio);
      }
    game.canvas.style.width = "100%";
    game.canvas.style.height = "100%";
    game.canvas.style.display = "block";
    game.canvas.style.background = "transparent";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  await ready;
  resize();
  let safetyTimer = null;
  const cleanup = () => {
    if (safetyTimer) {
      clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    active?.cancel();
    active = null;
    scene?.children.removeAll(true);
    if (scene) {
      scene.auraActors = [];
      scene.presentationActors = [];
    }
    scene?.activePaints?.clear();
    restore();
  };
  return {
    async cast(cast) {
      if (disposed) return;
      cleanup();
      const token = ++serial,
        definition = dragonBallDefinition(cast.special, cast.variant ?? "default");
      if (!definition) return;
      const casterUnit = units.find((u) => u.id === cast.casterId),
        targetUnit = units.find((u) => u.id === cast.targetId);
      if (!casterUnit || !targetUnit) return;
      try {
        const w = scene.scale.width,
          h = scene.scale.height;
        const actor = (u, x, y) => {
          const formed =
            scene.textures.exists(u.id + ":ssj") &&
            (u.id === cast.casterId || body(u.id)?.querySelector("img")?.src.includes("/form-"));
          const dom = body(u.id),
            rect = dom?.closest("[data-combat-unit]")?.getBoundingClientRect();
          const height = rect?.height
            ? (rect.height * w) / parent.getBoundingClientRect().width
            : (w * u.width) / 100;
          const field = parent.getBoundingClientRect();
          const image = createGroundedActor(scene, {
            id: u.id,
            key: u.id + (formed ? ":ssj" : ""),
            x: rect
              ? ((rect.left + rect.width * 0.5 - field.left) * w) / field.width
              : (x * w) / 100,
            y: rect ? ((rect.bottom - field.top) * h) / field.height : (y * h) / 100,
            height,
            flip: u.flip,
            footprints: scene.cache.json.get("sprite-grounding"),
            body: dom,
          });
          scene.presentationActors.push(image);
          if (formed) {
            const size = image.displayHeight * 1.58;
            const aura = scene.add
              .sprite(image.x, image.y, "aura-ssj", 0)
              .setOrigin(0.5, 0.928)
              .setDisplaySize(size, size)
              .setAlpha(0.78)
              .setDepth(9)
              .play("aura-ssj");
            scene.auraActors.push({ actor: image, aura });
          }
          return image;
        };
        const caster = actor(casterUnit, cast.x, cast.y),
          target = actor(targetUnit, cast.tx, cast.ty);
        hide(cast.casterId);
        hide(cast.targetId);
        safetyTimer = setTimeout(
          () => {
            if (token === serial && !disposed) cleanup();
          },
          Math.max(cast.duration + 900, 2600),
        );
        const duration = definition.charge + definition.attack + 650;
        const rate = duration / cast.duration;
        scene.time.timeScale = rate;
        scene.tweens.timeScale = rate;
        parent.dataset.special = cast.special;
        parent.dataset.variant = cast.variant ?? "default";
        parent.dataset.engine = "phaser-4";
        parent.dataset.state = "casting";
        parent.dataset.hits = "0";
        parent.dataset.auraCount = String(scene.auraActors.length);
        parent.dataset.beamRenderer =
          ["goku", "goten", "mestre-kame", "vegetto"].includes(cast.special) &&
          cast.variant !== "genki-dama"
            ? "sprite-atlas"
            : "original";
        active = scene.fx.cast(cast.special, {
          caster,
          target,
          variant: cast.variant ?? "default",
          onHit: (hit) => {
            if (disposed || token !== serial) return;
            parent.dataset.hits = String(hit.hit);
            if (hit.status?.kind === "cookie")
              target
                .setTexture("db-cookie")
                .setDisplaySize(target.displayHeight * 0.55, target.displayHeight * 0.55)
                .clearTint();
            callbacks.onImpact?.({ id: cast.id, hit: hit.hit });
          },
          onComplete: (result) => {
            if (token !== serial) return;
            if (safetyTimer) {
              clearTimeout(safetyTimer);
              safetyTimer = null;
            }
            parent.dataset.state = result.cancelled ? "cancelled" : "complete";
            restore();
            caster.destroy();
            target.destroy();
            for (const item of scene.auraActors) item.aura.destroy();
            scene.auraActors = [];
            scene.activePaints.clear();
            active = null;
            callbacks.onComplete?.(cast.id);
          },
        });
        return active.finished;
      } catch (err) {
        cleanup();
        callbacks.onError?.(err);
      }
    },
    setPaused(value) {
      if (disposed) return;
      if (value) game.scene.pause("ImportedDragonBall");
      else game.scene.resume("ImportedDragonBall");
    },
    cancel() {
      serial++;
      cleanup();
      parent.dataset.state = "cancelled";
    },
    destroy() {
      if (disposed) return;
      serial++;
      cleanup();
      disposed = true;
      observer.disconnect();
      game.destroy(true);
    },
    getState() {
      return {
        active: scene.fx.active.size,
        objects: scene.fx.objectCount,
        engine: Phaser.VERSION,
        field: { width: scene.scale.width, height: scene.scale.height },
        visuals: [...scene.fx.active].map((ctx) => ({
          source: { ...ctx.source },
          destination: { ...ctx.destination },
          caster: { x: ctx.caster.x, y: ctx.caster.y, height: ctx.caster.displayHeight },
          target: { x: ctx.target.x, y: ctx.target.y, height: ctx.target.displayHeight },
          sprites: ctx.root.list
            .filter((s) => s.displayWidth)
            .map((s) => ({ width: s.displayWidth, height: s.displayHeight })),
        })),
      };
    },
  };
}
window.CloverDragonBallRuntime = { createBattleRuntime };
