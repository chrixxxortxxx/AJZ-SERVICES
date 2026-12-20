import { motion, useReducedMotion } from 'framer-motion';

/** Subtle fade-up on scroll. Renders a plain element when the user prefers reduced motion. */
export default function Reveal({ as = 'div', delay = 0, children, ...rest }) {
  const reduce = useReducedMotion();
  if (reduce) {
    const Tag = as;
    return <Tag {...rest}>{children}</Tag>;
  }
  const M = motion[as] || motion.div;
  return (
    <M
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.5, delay, ease: [0.2, 0.7, 0.2, 1] }}
      {...rest}
    >
      {children}
    </M>
  );
}
