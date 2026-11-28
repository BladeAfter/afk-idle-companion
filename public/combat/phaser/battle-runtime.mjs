import { DragonBallSpecials, dragonBallDefinition } from "./dragon-ball-specials.mjs";

class SpriteDragonBallSpecials extends DragonBallSpecials {
  _charge(ctx) {
    if (ctx.skill.type !== "genki") return super._charge(ctx);
    const orb = this.scene.add
      .sprite(ctx.source.x, Math.max(95, ctx.source.y - 155), "genki-orb")
      .setDisplaySize(35, 35)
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
    const from = options.from ?? ctx.source,
      to = ctx.destination;
    const orb = this.scene.add
      .sprite(from.x, Math.max(95, from.y), "genki-orb")
      .setDisplaySize(180, 180)
      .play("genki-orb");
    ctx.root.add(orb);
    ctx.tween(orb, {
      x: to.x,
      y: to.y,
      duration: Math.min(ctx.skill.attack * 0.65, 500),
      ease: "Quad.easeIn",
      onComplete: () => {
        orb.setVisible(false);
        ctx.hit(options.fraction ?? 1);
        const impact = this.scene.add
          .sprite(to.x, to.y, "genki-impact")
          .setDisplaySize(350, 350)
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
        for (const u of units) {
          this.load.image(u.id, u.asset);
          if (u.id.startsWith("db-goku:") || u.id.startsWith("db-vegeta:"))
            this.load.image(
              u.id + ":ssj",
              "/combat/units/form-" + (u.id.startsWith("db-goku:") ? 106 : 107) + "-ssj.png",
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
        this.load.on("loaderror", (file) =>
          callbacks.onError?.(new Error("Combat asset: " + file.key)),
        );
      }
      create() {
        scene = this;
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
        type: Phaser.AUTO,
        parent,
        width: 1280,
        height: 720,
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
    game.scale.resize(1280, (1280 * Math.max(1, rect.height)) / Math.max(1, rect.width));
    game.canvas.style.width = "100%";
    game.canvas.style.height = "100%";
    game.canvas.style.display = "block";
  };
  const observer = new ResizeObserver(resize);
  observer.observe(parent);
  await ready;
  resize();
  const cleanup = () => {
    active?.cancel();
    active = null;
    scene?.children.removeAll(true);
    restore();
  };
  return {
    async cast(cast) {
      if (disposed) return;
      cleanup();
      const token = ++serial,
        definition = dragonBallDefinition(cast.special, cast.variant ?? "default");
      if (!definition) throw new Error("Unknown special " + cast.special);
      const casterUnit = units.find((u) => u.id === cast.casterId),
        targetUnit = units.find((u) => u.id === cast.targetId);
      if (!casterUnit || !targetUnit) throw new Error("Missing combat actor");
      const w = scene.scale.width,
        h = scene.scale.height;
      const actor = (u, x, y) => {
        const formed =
          scene.textures.exists(u.id + ":ssj") &&
          (u.id === cast.casterId || body(u.id)?.querySelector("img")?.src.includes("/form-"));
        return scene.add
          .image((x * w) / 100, (y * h) / 100, u.id + (formed ? ":ssj" : ""))
          .setOrigin(0.5, 1)
          .setDisplaySize((w * u.width) / 100, (w * u.width) / 100)
          .setFlipX(u.flip)
          .setDepth(10);
      };
      const caster = actor(casterUnit, cast.x, cast.y),
        target = actor(targetUnit, cast.tx, cast.ty);
      hide(cast.casterId);
      hide(cast.targetId);
      const duration = definition.charge + definition.attack + 650;
      const rate = duration / cast.duration;
      scene.time.timeScale = rate;
      scene.tweens.timeScale = rate;
      parent.dataset.special = cast.special;
      parent.dataset.variant = cast.variant ?? "default";
      parent.dataset.engine = "phaser-4";
      parent.dataset.state = "casting";
      parent.dataset.hits = "0";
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
              .setDisplaySize(w * 0.06, w * 0.06)
              .clearTint();
          callbacks.onImpact?.({ id: cast.id, hit: hit.hit });
        },
        onComplete: (result) => {
          if (token !== serial) return;
          parent.dataset.state = result.cancelled ? "cancelled" : "complete";
          restore();
          caster.destroy();
          target.destroy();
          active = null;
          callbacks.onComplete?.(cast.id);
        },
      });
      return active.finished;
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
      };
    },
  };
}
window.CloverDragonBallRuntime = { createBattleRuntime };
