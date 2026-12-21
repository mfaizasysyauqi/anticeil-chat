import { Children, isValidElement, type ElementType, type ReactNode } from 'react';

export function containsElement(children: ReactNode, targets: ElementType[]): boolean {
  return Children.toArray(children).some((child) => {
    if (!isValidElement(child)) return false;
    if (targets.includes(child.type as ElementType)) return true;
    const nested = (child.props as { children?: ReactNode }).children;
    return nested ? containsElement(nested, targets) : false;
  });
}
