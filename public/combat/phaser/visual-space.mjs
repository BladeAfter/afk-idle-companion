/** Authored VFX dimensions are relative to a 180-unit hero, not a screen resolution. */
export const visualScale = (ctx) => ctx.caster.displayHeight / 180;
export function visualSize(ctx, authored) {
  return Math.min(
    authored * visualScale(ctx),
    ctx.caster.displayHeight * 3,
    Math.min(ctx.caster.scene.scale.width, ctx.caster.scene.scale.height) * 0.65,
  );
}
export function refreshAnchors(ctx) {
  const { caster, target, skill, dir } = ctx;
  ctx.source.x = caster.x + dir * caster.displayHeight * (skill.id === "goku" ? 0.28 : 0.18);
  ctx.source.y =
    caster.y -
    caster.displayHeight * (skill.type === "cookie" ? 0.95 : skill.id === "goku" ? 0.58 : 0.62);
  if (skill.type === "cookie") ctx.source.x = caster.x;
  ctx.destination.x = target.x;
  ctx.destination.y = target.y - target.displayHeight * (0.5 + (target.flying ? 0.11 : 0));
}
export function approach(ctx) {
  const { caster, target, dir } = ctx,
    margin = caster.displayHeight * 0.55;
  return {
    x: Math.max(
      margin,
      Math.min(
        caster.scene.scale.width - margin,
        target.x - dir * (caster.displayHeight + target.displayHeight) * 0.42,
      ),
    ),
    y: target.y,
  };
}
export function prepareVisualContext(ctx) {
  if (ctx.responsiveVisual) return;
  ctx.responsiveVisual = true;
  refreshAnchors(ctx);
  ctx.drawers.unshift(() => {
    refreshAnchors(ctx);
    ctx.chargeOrb?.setPosition(ctx.source.x, ctx.source.y);
    ctx.genkiCharge?.setPosition(
      ctx.source.x,
      Math.max(visualSize(ctx, 180) * 0.5, ctx.caster.y - ctx.caster.displayHeight * 1.65),
    );
  });
  const tween = ctx.tween;
  // Animate authored size values, applying the current uniform unit scale on every frame.
  ctx.tween = (object, props) => {
    if (props.displayWidth === undefined && props.displayHeight === undefined)
      return tween(object, props);
    const proxy = {
      displayWidth: object.displayWidth / visualScale(ctx),
      displayHeight: object.displayHeight / visualScale(ctx),
    };
    const apply = () => {
      if (object.active)
        object.setDisplaySize(
          visualSize(ctx, proxy.displayWidth),
          visualSize(ctx, proxy.displayHeight),
        );
    };
    ctx.drawers.push(apply);
    return tween(proxy, { ...props, onUpdate: apply });
  };
}
