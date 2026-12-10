import Phaser from 'phaser';
import './style.css';
import { BootScene } from './game/scenes/BootScene';
import { ExploreScene } from './game/scenes/ExploreScene';
import { initUI } from './ui/ui';

initUI();

const game = new Phaser.Game({
  type: Phaser.WEBGL,
  parent: 'game',
  backgroundColor: '#e9e0cd',
  scale: {
    mode: Phaser.Scale.RESIZE,
    width: window.innerWidth,
    height: window.innerHeight,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
  },
  input: {
    activePointers: 3,
  },
  scene: [BootScene, ExploreScene],
});

if (import.meta.env.DEV) {
  (window as unknown as { __game: Phaser.Game }).__game = game;
}

