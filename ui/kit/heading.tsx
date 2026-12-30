'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** Moves the keyboard and screen readers to the new scene. */
export const Heading = ({ children, level: Tag = 'h1', className }: { children: ReactNode; level?: 'h1' | 'h2'; className?: string }) => {
  const here = useRef<HTMLHeadingElement>(null);
  useEffect(() => { here.current?.focus({ preventScroll: true }); }, []);
  return <Tag ref={here} tabIndex={-1} className={className}>{children}</Tag>;
};
