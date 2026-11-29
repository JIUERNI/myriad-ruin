import React from 'react';

export interface PageTransitionProps {
  transitionKey: string | number;
  mode?: 'ink' | 'scroll';
  className?: string;
  children: React.ReactNode;
}

/**
 * 页面转场容器：支持水墨晕开（ink）与古卷展开（scroll）两种转场
 */
export const PageTransition: React.FC<PageTransitionProps> = ({
  transitionKey,
  mode = 'ink',
  className,
  children,
}) => (
  <div
    key={transitionKey}
    className={`fs-transition-stage fs-transition--${mode}${className ? ` ${className}` : ''}`}
  >
    {children}
  </div>
);
