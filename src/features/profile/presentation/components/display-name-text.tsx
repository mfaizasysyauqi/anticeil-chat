import React, { useEffect, useState } from 'react';
import {
  ensureDisplayNameStylesLoaded,
  getUserDisplayNameStyle,
  resolveDisplayNameInlineStyles,
  setUserDisplayNameStyle,
  subscribeDisplayNameStyle,
} from '@/features/profile/data/display-name-styles';

export interface DisplayNameTextProps {
  name: string;
  userId?: string | null;
  displayNameStyle?: string | null;
  className?: string;
  style?: React.CSSProperties;
  isLightBackground?: boolean;
  as?: 'span' | 'h1' | 'h2' | 'h3' | 'p' | 'div';
  title?: string;
}

/**
 * Shared DRY component for rendering a user's display name / full name
 * (never @username) with their configured Display Name Style.
 */
export function DisplayNameText({
  name,
  userId,
  displayNameStyle,
  className,
  style,
  isLightBackground,
  as: Component = 'span',
  title,
}: DisplayNameTextProps) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (userId && displayNameStyle && displayNameStyle !== 'default') {
      setUserDisplayNameStyle(userId, displayNameStyle);
    }
  }, [userId, displayNameStyle]);

  useEffect(() => {
    ensureDisplayNameStylesLoaded();
    return subscribeDisplayNameStyle(() => setTick((t) => t + 1));
  }, []);

  const effectiveStyle =
    displayNameStyle && displayNameStyle !== 'default'
      ? displayNameStyle
      : getUserDisplayNameStyle(userId);

  const inlineStyles = resolveDisplayNameInlineStyles(effectiveStyle, { isLightBackground });

  return (
    <Component className={className} style={{ ...inlineStyles, ...style }} title={title}>
      {name}
    </Component>
  );
}
