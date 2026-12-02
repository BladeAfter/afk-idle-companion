/** Pure presentation adapter: the container is the feet; texture padding never moves the ground point. */
export function createGroundedActor(scene, { id, key, x, y, height, flip, footprints, body }) {
  const actor = scene.add.container(x, y).setDepth(Math.round((y / scene.scale.height) * 900));
  actor.combatId = id;
  actor.referenceHeight = height;
  if (!scene.textures.exists("actor-contact-shadow")) {
    const texture = scene.textures.createCanvas("actor-contact-shadow", 128, 32),
      ctx = texture.getContext();
    ctx.fillStyle = "rgba(8,12,16,.34)";
    ctx.beginPath();
    ctx.ellipse(64, 16, 58, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    texture.refresh();
  }
  const shadow = scene.add.image(0, 0, "actor-contact-shadow");
  const sprite = scene.add.image(0, 0, key).setOrigin(0.5, 0.5).setFlipX(flip);
  actor.add([shadow, sprite]);
  let visibleHeight = height;
  const meta = () => {
    const source = sprite.texture.getSourceImage(),
      name = (source.src ?? "").split("/").at(-1);
    return (
      footprints[name] ?? {
        width: source.width,
        height: source.height,
        bounds: [0, 0, 1, 1],
        foot: [0.5, 1],
        flying: false,
      }
    );
  };
  const layout = () => {
    const m = meta(),
      span = Math.max(0.2, m.foot[1] - m.bounds[1]),
      rawHeight = visibleHeight / span,
      rawWidth = (rawHeight * m.width) / m.height;
    const fx = flip ? 1 - m.foot[0] : m.foot[0],
      hover = m.flying ? visibleHeight * 0.11 : 0;
    sprite
      .setDisplaySize(rawWidth, rawHeight)
      .setPosition((0.5 - fx) * rawWidth, (0.5 - m.foot[1]) * rawHeight - hover);
    shadow
      .setDisplaySize(visibleHeight * (m.flying ? 0.48 : 0.65), visibleHeight * 0.08)
      .setAlpha(m.flying ? 0.5 : 1);
    actor.setSize(visibleHeight, visibleHeight);
    actor.flying = m.flying;
  };
  actor.setTexture = (texture) => {
    sprite.setTexture(texture);
    layout();
    return actor;
  };
  actor.setDisplaySize = (_width, visualHeight) => {
    visibleHeight = visualHeight;
    layout();
    return actor;
  };
  actor.setTint = (...args) => {
    sprite.setTint(...args);
    return actor;
  };
  actor.clearTint = () => {
    sprite.clearTint();
    return actor;
  };
  actor.setTintMode = (mode) => {
    sprite.setTintMode?.(mode);
    return actor;
  };
  Object.defineProperty(actor, "texture", { get: () => sprite.texture });
  const hp =
      body?.closest("[data-combat-unit]")?.querySelector(".battle-unit-hp") ??
      Array.from(
        body?.closest("[data-phaser-battle]")?.querySelectorAll("[data-combat-hp]") ?? [],
      ).find((node) => node.dataset.combatHp === id),
    initial = { x: x / scene.scale.width, y: y / scene.scale.height },
    originalBottom = hp?.style.bottom ?? "";
  const follow = () => {
    actor.setDepth(Math.round((actor.y / scene.scale.height) * 900));
    if (hp) {
      if (hp.dataset.combatHp) {
        hp.dataset.phaserX = String(actor.x / scene.scale.width);
        hp.dataset.phaserY = String(actor.y / scene.scale.height);
        hp.dataset.phaserHeight = String(actor.displayHeight / scene.scale.width);
        return;
      }
      const scale = scene.game.canvas.getBoundingClientRect().width / scene.scale.width;
      hp.style.translate = `${(actor.x - initial.x * scene.scale.width) * scale}px ${(actor.y - initial.y * scene.scale.height) * scale}px`;
      if (!hp.dataset.combatHp)
        hp.style.bottom = `${(actor.displayHeight / height) * 100 + 4 + (meta().flying ? 11 : 0)}%`;
    }
  };
  scene.events.on("update", follow);
  actor.once("destroy", () => {
    scene.events.off("update", follow);
    if (hp) {
      delete hp.dataset.phaserX;
      delete hp.dataset.phaserY;
      delete hp.dataset.phaserHeight;
      hp.style.translate = "";
      hp.style.bottom = originalBottom;
    }
  });
  layout();
  return actor;
}
