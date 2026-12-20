import Phaser from 'phaser';
import { MapScene } from './scene.ts';
import { startUi } from './ui.ts';

startUi();

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#6f93b4',
  scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' },
  antialias: true,
  scene: [MapScene],
});
