/* A small transparent overlay for the sunlit window and its rain-night counterpart. */
window.mountCafeWeather = function (canvas) {
  if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const context = canvas.getContext("2d");
  if (!context) return;
  const bits = Array.from({ length: 26 }, () => [Math.random(), Math.random(), Math.random()]);
  let visible = false,
    frame = 0,
    width = 0,
    height = 0;
  let night = window.MikkauoWorld.get().world === "night";
  const palette = getComputedStyle(document.body);
  const gold = palette.getPropertyValue("--lamp"),
    pale = palette.getPropertyValue("--archive");
  window.MikkauoWorld.subscribe((detail) => {
    night = detail.world === "night";
  });
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  }
  function paint(ms) {
    frame = 0;
    if (!visible || document.hidden) return;
    const time = ms * 0.001;
    context.clearRect(0, 0, width, height);
    context.fillStyle = gold;
    context.strokeStyle = pale;
    for (const [u, v, seed] of bits) {
      const x = width * (0.03 + u * 0.43) + Math.sin(seed * 14 + time * 0.29) * 4;
      const y = height * ((v + time * (night ? 0.34 + seed * 0.18 : 0.008 + seed * 0.01)) % 1);
      context.globalAlpha = night ? 0.07 + seed * 0.09 : 0.12 + seed * 0.13;
      context.beginPath();
      if (night) {
        context.moveTo(x, y);
        context.lineTo(x - 3 - seed * 4, y + 12 + seed * 18);
        context.stroke();
      } else {
        context.arc(x, y, 0.65 + seed * 0.95, 0, Math.PI * 2);
        context.fill();
      }
    }
    frame = requestAnimationFrame(paint);
  }
  function update() {
    if (visible && !document.hidden && !frame) frame = requestAnimationFrame(paint);
    else if ((!visible || document.hidden) && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  document.addEventListener("visibilitychange", update);
};
