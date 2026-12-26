import { useEffect, useState } from 'react';

export default function AnimatedNumber({ value, prefix = '', suffix = '', decimals = 0 }) {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    const start = performance.now();
    const duration = 420;
    let raf;

    const tick = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(target * eased);
      if (progress < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString('en-IN');

  return (
    <span className="font-display tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}
