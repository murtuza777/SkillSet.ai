'use client';

import { motion } from 'motion/react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { sound } from '../sound';

type Tone = 'ink' | 'sun' | 'alarm' | 'back';
export type SlabProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & { tone?: Tone; size?: 'big' | 'small' | 'long'; more?: ReactNode; children: ReactNode };

/** Something you can choose. `sun` is the one thing to do next, at most one on a screen. */
export const Slab = ({ tone = 'ink', size, more, className = '', onClick, children, ...rest }: SlabProps) => {
  // A long sentence is easier to read in the softer letters.
  const long = size === 'long' || (size !== 'big' && size !== 'small' && typeof children === 'string' && children.length > 36);
  return (
    <button type="button" className={`slab ${tone} ${long ? 'long' : size === 'small' ? 'small' : ''} ${className}`} onClick={(event) => { sound(tone === 'back' ? 'back' : 'tap'); onClick?.(event); }} {...rest}>
      <span className="face"><b>{children}</b>{more && <small>{more}</small>}</span>
    </button>
  );
};

/** Choices that slam in one after another. Every child becomes one line. */
export const Slabs = ({ children, label, className = '', from = 'right' }: { children: ReactNode[]; label?: string; className?: string; from?: 'left' | 'right' }) => (
  <motion.ul className={`slabs ${className}`} aria-label={label} initial="out" animate="in" exit="gone" variants={{ in: { transition: { staggerChildren: 0.045 } }, gone: { transition: { staggerChildren: 0.03 } } }}>
    {children.flat().filter(Boolean).map((child, i) => (
      <motion.li key={(child as { key?: string }).key ?? i} variants={{ out: { x: from === 'right' ? 60 : -60, opacity: 0 }, in: { x: 0, opacity: 1, transition: { duration: 0.26, ease: [0.16, 1, 0.3, 1] } }, gone: { x: from === 'right' ? 700 : -700, rotate: 6, transition: { duration: 0.2, ease: [0.7, 0, 0.84, 0] } } }}>{child}</motion.li>
    ))}
  </motion.ul>
);
