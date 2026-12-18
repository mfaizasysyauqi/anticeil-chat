import React from 'react';
import { Composition } from 'remotion';
import config from '../asset-config.json';
import { CapybaraBundleIcon } from './compositions/bundle-icon';
import { CapybaraEarDeco } from './compositions/ear-deco';
import { CapybaraPoolFrame } from './compositions/pool-frame';
import { CapybaraRiverPlate } from './compositions/river-plate';
import { CapybaraSplashFx } from './compositions/splash-fx';

const componentById: Record<string, React.ComponentType> = {
  'capybara-ear-deco': CapybaraEarDeco,
  'capybara-pool-frame': CapybaraPoolFrame,
  'capybara-river-plate': CapybaraRiverPlate,
  'capybara-splash-fx': CapybaraSplashFx,
  'capybara-bundle-icon': CapybaraBundleIcon,
};

export function RemotionRoot() {
  return (
    <>
      {config.items.map((item) => {
        const Component = componentById[item.compositionId];
        if (!Component) return null;
        return (
          <Composition
            key={item.compositionId}
            id={item.compositionId}
            component={Component}
            durationInFrames={item.durationInFrames}
            fps={config.fps}
            width={item.width}
            height={item.height}
          />
        );
      })}
    </>
  );
}
