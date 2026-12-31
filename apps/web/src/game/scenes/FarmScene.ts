import Phaser from 'phaser';
import {
  AnimalState,
  computeCropProgress,
  PlotState,
  QuestStatus,
  type FarmPlotDto,
  type PlayerAnimalDto,
} from '@happy-valley/shared';
import { CROPS_BY_ID, QUESTS_BY_ID } from '@happy-valley/game-data';
import { gameEventBus } from '../eventBus';
import { gridToIso, isoDepth, ISO_HALF_H, ISO_HALF_W } from '../iso';
import { useGameStore } from '../../store/useGameStore';

interface PlotVisual {
  plotIndex: number;
  col: number;
  row: number;
  container: Phaser.GameObjects.Container;
  groundSprite: Phaser.GameObjects.Image;
  highlightSprite: Phaser.GameObjects.Image;
  cropSprite: Phaser.GameObjects.Image;
  readySparkle: Phaser.GameObjects.Image;
  progressBg: Phaser.GameObjects.Rectangle;
  progressFill: Phaser.GameObjects.Rectangle;
}

interface AnimalVisual {
  slotIndex: number;
  container: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Image;
  sprite: Phaser.GameObjects.Image;
  readySparkle: Phaser.GameObjects.Image;
  progressBg: Phaser.GameObjects.Rectangle;
  progressFill: Phaser.GameObjects.Rectangle;
}

const PLOT_START_COL = 5;
const PLOT_START_ROW = 6;

const ANIMAL_PASTURE_SLOTS = [
  { col: 4.9, row: 9.7 },
  { col: 6.1, row: 9.9 },
  { col: 5.0, row: 10.9 },
  { col: 6.3, row: 11.0 },
];

export class FarmScene extends Phaser.Scene {
  private plotVisuals = new Map<number, PlotVisual>();
  private animalVisuals = new Map<number, AnimalVisual>();
  private houseSprite!: Phaser.GameObjects.Image;
  private houseLabel!: Phaser.GameObjects.Text;
  private barnSprite!: Phaser.GameObjects.Image;
  private barnShadow!: Phaser.GameObjects.Image;
  private barnLabel!: Phaser.GameObjects.Text;
  private marketStallSprite!: Phaser.GameObjects.Image;
  private marketStallShadow!: Phaser.GameObjects.Image;
  private bridgeSprite!: Phaser.GameObjects.Image;
  private bridgeLabel!: Phaser.GameObjects.Text;
  private forgeSprite!: Phaser.GameObjects.Image;
  private forgeLabel!: Phaser.GameObjects.Text;
  private festivalSprite!: Phaser.GameObjects.Image;
  private festivalShadow!: Phaser.GameObjects.Image;
  private festivalLabel!: Phaser.GameObjects.Text;
  private decorationVisuals = new Map<string, Phaser.GameObjects.Image[]>();
  private gateLabel!: Phaser.GameObjects.Text;
  private jackGroup!: {
    sprite: Phaser.GameObjects.Image;
    shadow: Phaser.GameObjects.Image;
    label: Phaser.GameObjects.Text;
  };
  private lunaGroup!: {
    sprite: Phaser.GameObjects.Image;
    shadow: Phaser.GameObjects.Image;
    label: Phaser.GameObjects.Text;
  };
  private npcBadges = new Map<string, Phaser.GameObjects.Text>();
  private playerSprite!: Phaser.GameObjects.Image;
  private playerShadow!: Phaser.GameObjects.Image;
  private playerCol = 4.35;
  private playerRow = 6.85;
  private walkTween?: Phaser.Tweens.Tween;
  private hopTween?: Phaser.Tweens.Tween;
  private chimneyTimer?: Phaser.Time.TimerEvent;
  private inputLocked = false;
  private isDraggingCamera = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private unsubscribeStore?: () => void;
  private unbindInputLock?: () => void;
  private unbindAutoFarmPlots?: () => void;

  constructor() {
    super({ key: 'FarmScene' });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#9ed3e8');

    this.buildSkyBackdrop();
    this.buildIsometricMeadow();
    this.buildFarmhouse();
    this.buildBarnAndPasture();
    this.buildMarketStall();
    this.buildForestBridgeAndLake();
    this.buildNorthernForgeAndFestival();
    this.buildDecorations();
    this.buildFarmPlots();
    this.buildNpcsAndPlayer();
    this.buildTreesAndGate();
    this.spawnAmbientPollen();
    this.setupCameraControls();

    const initState = useGameStore.getState();
    this.inputLocked =
      initState.authStatus !== 'authenticated' ||
      initState.activeModal !== null ||
      initState.activeDialogue !== null;

    this.syncFromStore();
    this.unsubscribeStore = useGameStore.subscribe(() => {
      this.syncFromStore();
    });

    this.unbindInputLock = gameEventBus.on('input:lock', ({ locked }) => {
      this.inputLocked = locked;
    });

    this.unbindAutoFarmPlots = gameEventBus.on('autofarm:plots', ({ plotIndices }) => {
      for (const idx of plotIndices) {
        const visual = this.plotVisuals.get(idx);
        if (!visual) continue;
        this.playPlotActionBurst(visual.container.x, visual.container.y - 12, 'HARVEST');
      }
    });

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        this.refreshGrowingPlots();
        this.refreshProducingAnimals();
      },
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeStore?.();
      this.unbindInputLock?.();
      this.unbindAutoFarmPlots?.();
      this.chimneyTimer?.remove(false);
    });

    gameEventBus.emit('scene:ready', { sceneKey: 'FarmScene' });
  }

  private buildSkyBackdrop(): void {
    const center = gridToIso(6.5, 6.5);
    const halo = this.add.graphics().setDepth(-100);
    halo.fillStyle(0xc9e8c5, 0.45);
    halo.fillEllipse(center.x, center.y + 30, 2150, 1140);
    halo.fillStyle(0x95c77e, 0.35);
    halo.fillEllipse(center.x, center.y + 50, 1820, 960);
  }

  private buildIsometricMeadow(): void {
    const gridSize = 13;

    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const { x, y } = gridToIso(col, row);

        const isMainPath =
          (row === 5 && col >= 4 && col <= 12) ||
          (col === 4 && row >= 4 && row <= 10);
        const isForestPond = col >= 10 && col <= 12 && row >= 9 && row <= 11;
        const isForestZone = !isForestPond && col >= 9 && col <= 12 && row >= 7 && row <= 12;

        let key = (col + row) % 2 === 0 ? 'iso-grass-a' : 'iso-grass-b';
        if (isForestPond) {
          key = 'iso-water';
        } else if (isForestZone) {
          key = 'iso-forest-grass';
        } else if (isMainPath) {
          key = 'iso-path';
        } else if ((col * 7 + row * 13) % 9 === 0 && col < 11) {
          key = 'iso-grass-flower';
        }

        const tile = this.add
          .image(x, y, key)
          .setOrigin(0.5, 0.39)
          .setDepth(isoDepth(col, row, 0));

        if (isForestPond || isForestZone) {
          const diamond = new Phaser.Geom.Polygon([
            ISO_HALF_W, 0,
            ISO_HALF_W * 2, ISO_HALF_H,
            ISO_HALF_W, ISO_HALF_H * 2,
            0, ISO_HALF_H,
          ]);
          tile.setInteractive(diamond, Phaser.Geom.Polygon.Contains);
          if (tile.input) tile.input.cursor = 'pointer';
          tile.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.inputLocked || pointer.rightButtonDown() || pointer.middleButtonDown()) {
              return;
            }
            useGameStore.getState().openModal('FOREST');
          });
        } else if (isMainPath || col < PLOT_START_COL || row < PLOT_START_ROW) {
          const diamond = new Phaser.Geom.Polygon([
            ISO_HALF_W, 0,
            ISO_HALF_W * 2, ISO_HALF_H,
            ISO_HALF_W, ISO_HALF_H * 2,
            0, ISO_HALF_H,
          ]);
          tile.setInteractive(diamond, Phaser.Geom.Polygon.Contains);
          tile.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            if (this.inputLocked || pointer.rightButtonDown() || pointer.middleButtonDown()) {
              return;
            }
            this.walkPlayerTo(col, row);
          });
        }
      }
    }

    const focus = gridToIso(6.0, 5.9);
    this.cameras.main.centerOn(focus.x, focus.y);
    this.cameras.main.setZoom(0.86);
  }

  private buildFarmhouse(): void {
    const col = 2.6;
    const row = 3.0;
    const pos = gridToIso(col, row);

    this.add
      .image(pos.x + 2, pos.y + 38, 'soft-shadow')
      .setScale(2.55, 1.85)
      .setAlpha(0.75)
      .setDepth(isoDepth(col, row, 140));

    this.houseSprite = this.add
      .image(pos.x, pos.y + 46, 'house-damaged')
      .setOrigin(0.5, 0.8)
      .setScale(0.74)
      .setDepth(isoDepth(col + 0.8, row + 0.8, 200))
      .setInteractive({ useHandCursor: true });

    this.houseSprite.on('pointerover', () => {
      if (!this.inputLocked) this.houseSprite.setTint(0xfffbeb);
    });
    this.houseSprite.on('pointerout', () => this.houseSprite.clearTint());
    this.houseSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      useGameStore.getState().openModal('BUILDINGS');
    });

    this.houseLabel = this.add
      .text(pos.x, pos.y - 224, 'Căn nhà cũ · Bấm để sửa', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fef3c7',
        backgroundColor: '#292524cc',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(1000);

    this.chimneyTimer = this.time.addEvent({
      delay: 750,
      loop: true,
      callback: () => {
        if (!useGameStore.getState().player?.worldState.houseRepaired) return;
        const puff = this.add
          .image(pos.x + 44, pos.y - 202, 'fx-puff')
          .setScale(0.32)
          .setAlpha(0.65)
          .setDepth(900);
        this.tweens.add({
          targets: puff,
          x: pos.x + 64 + Phaser.Math.Between(-8, 10),
          y: pos.y - 262,
          scale: 1.05,
          alpha: 0,
          duration: 2100,
          ease: 'Sine.easeOut',
          onComplete: () => puff.destroy(),
        });
      },
    });
  }

  private buildBarnAndPasture(): void {
    const col = 3.1;
    const row = 9.5;
    const pos = gridToIso(col, row);

    this.barnShadow = this.add
      .image(pos.x + 4, pos.y + 34, 'soft-shadow')
      .setScale(2.1, 1.5)
      .setAlpha(0.72)
      .setDepth(isoDepth(col, row, 140))
      .setVisible(false);

    this.barnSprite = this.add
      .image(pos.x, pos.y + 40, 'barn-coop')
      .setOrigin(0.5, 0.8)
      .setScale(0.68)
      .setDepth(isoDepth(col + 0.6, row + 0.6, 200))
      .setVisible(false)
      .setInteractive({ useHandCursor: true });

    this.barnSprite.on('pointerover', () => {
      if (!this.inputLocked) this.barnSprite.setTint(0xfffbeb);
    });
    this.barnSprite.on('pointerout', () => this.barnSprite.clearTint());
    this.barnSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      useGameStore.getState().openModal('LIVESTOCK');
    });

    this.barnLabel = this.add
      .text(pos.x, pos.y - 165, 'Bãi cỏ chăn nuôi · Dựng chuồng', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fef3c7',
        backgroundColor: '#292524cc',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(970)
      .setInteractive({ useHandCursor: true });

    this.barnLabel.on('pointerdown', () => {
      if (this.inputLocked) return;
      const built = Boolean(useGameStore.getState().player?.worldState.barnBuilt);
      useGameStore.getState().openModal(built ? 'LIVESTOCK' : 'BUILDINGS');
    });

    // Pre-create 4 pasture slots for live 2.5D Chickens & Cows
    ANIMAL_PASTURE_SLOTS.forEach((slot, slotIndex) => {
      const aPos = gridToIso(slot.col, slot.row);
      const shadow = this.add
        .image(aPos.x, aPos.y + 6, 'soft-shadow')
        .setScale(0.45, 0.34)
        .setDepth(isoDepth(slot.col, slot.row, 185))
        .setVisible(false);

      const container = this.add
        .container(aPos.x, aPos.y)
        .setDepth(isoDepth(slot.col, slot.row, 200, 2))
        .setVisible(false);

      const sprite = this.add
        .image(0, 4, 'animal-chicken')
        .setOrigin(0.5, 0.9)
        .setScale(0.42);

      this.tweens.add({
        targets: sprite,
        y: 0,
        duration: 1100 + slotIndex * 220,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const readySparkle = this.add
        .image(0, -56, 'fx-sparkle')
        .setScale(0.95)
        .setVisible(false);
      this.tweens.add({
        targets: readySparkle,
        y: -64,
        scale: { from: 0.78, to: 1.08 },
        duration: 850,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const progressBg = this.add
        .rectangle(0, 14, 42, 5, 0x1c1917, 0.85)
        .setVisible(false);
      const progressFill = this.add
        .rectangle(-20, 14, 0, 3, 0x38bdf8, 1)
        .setOrigin(0, 0.5)
        .setVisible(false);

      container.add([sprite, readySparkle, progressBg, progressFill]);
      container.setSize(68, 68);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.inputLocked || pointer.rightButtonDown()) return;
        const store = useGameStore.getState();
        const animal = store.animals.find((a) => a.slotIndex === slotIndex);
        if (!animal) return;

        if (
          animal.state === AnimalState.PRODUCING &&
          animal.readyAt &&
          Date.parse(animal.readyAt) <= Date.now() + store.serverTimeOffsetMs
        ) {
          void store.collectAnimal(slotIndex).then((ok) => {
            if (ok) this.playPlotActionBurst(aPos.x, aPos.y - 24, 'HARVEST');
          });
        } else {
          store.openModal('LIVESTOCK');
        }
      });

      this.animalVisuals.set(slotIndex, {
        slotIndex,
        container,
        shadow,
        sprite,
        readySparkle,
        progressBg,
        progressFill,
      });
    });
  }

  private buildMarketStall(): void {
    const col = 9.4;
    const row = 3.5;
    const pos = gridToIso(col, row);

    this.marketStallShadow = this.add
      .image(pos.x, pos.y + 28, 'soft-shadow')
      .setScale(1.7, 1.2)
      .setAlpha(0.72)
      .setDepth(isoDepth(col, row, 140))
      .setVisible(false);

    this.marketStallSprite = this.add
      .image(pos.x, pos.y + 34, 'market-stall')
      .setOrigin(0.5, 0.8)
      .setScale(0.68)
      .setDepth(isoDepth(col + 0.4, row + 0.4, 200))
      .setVisible(false)
      .setInteractive({ useHandCursor: true });

    this.marketStallSprite.on('pointerover', () => {
      if (!this.inputLocked) this.marketStallSprite.setTint(0xfffbeb);
    });
    this.marketStallSprite.on('pointerout', () => this.marketStallSprite.clearTint());
    this.marketStallSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      useGameStore.getState().openModal('ORDERS');
    });
  }

  private buildForestBridgeAndLake(): void {
    const col = 10.1;
    const row = 9.7;
    const pos = gridToIso(col, row);

    this.add
      .image(pos.x, pos.y + 18, 'soft-shadow')
      .setScale(1.4, 0.9)
      .setAlpha(0.55)
      .setDepth(isoDepth(col, row, 140));

    this.bridgeSprite = this.add
      .image(pos.x, pos.y + 16, 'forest-bridge')
      .setOrigin(0.5, 0.72)
      .setScale(0.62)
      .setAlpha(0.58)
      .setTint(0x9ca3af)
      .setDepth(isoDepth(col + 0.3, row + 0.3, 195))
      .setInteractive({ useHandCursor: true });

    this.bridgeSprite.on('pointerover', () => {
      if (!this.inputLocked) this.bridgeSprite.setScale(0.65);
    });
    this.bridgeSprite.on('pointerout', () => {
      this.bridgeSprite.setScale(0.62);
    });
    this.bridgeSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      const repaired = Boolean(useGameStore.getState().player?.worldState.bridgeRepaired);
      useGameStore.getState().openModal(repaired ? 'FOREST' : 'BUILDINGS');
    });

    this.bridgeLabel = this.add
      .text(pos.x + 8, pos.y - 98, 'Cầu gỗ cũ · Bấm sửa để mở Hồ cá', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#bae6fd',
        backgroundColor: '#0c4a6ed9',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(965)
      .setInteractive({ useHandCursor: true });

    this.bridgeLabel.on('pointerdown', () => {
      if (this.inputLocked) return;
      const repaired = Boolean(useGameStore.getState().player?.worldState.bridgeRepaired);
      useGameStore.getState().openModal(repaired ? 'FOREST' : 'BUILDINGS');
    });

    // Gentle shimmering water sparkles on the forest lake
    const lakeSpots = [
      { col: 10.8, row: 10.4 },
      { col: 11.4, row: 9.6 },
      { col: 11.2, row: 11.0 },
    ];
    lakeSpots.forEach((spot, i) => {
      const lp = gridToIso(spot.col, spot.row);
      const glint = this.add
        .image(lp.x, lp.y - 4, 'fx-sparkle')
        .setTint(0xe0f2fe)
        .setScale(0.55)
        .setAlpha(0.35)
        .setDepth(isoDepth(spot.col, spot.row, 160));
      this.tweens.add({
        targets: glint,
        alpha: { from: 0.2, to: 0.85 },
        scale: { from: 0.45, to: 0.72 },
        duration: 1400 + i * 420,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    });
  }

  private buildNorthernForgeAndFestival(): void {
    // Chapter 4: Jack's Blacksmith Forge (north clearing)
    const forgeCol = 7.4;
    const forgeRow = 2.3;
    const forgePos = gridToIso(forgeCol, forgeRow);

    this.add
      .image(forgePos.x, forgePos.y + 28, 'soft-shadow')
      .setScale(1.85, 1.35)
      .setAlpha(0.65)
      .setDepth(isoDepth(forgeCol, forgeRow, 140));

    this.forgeSprite = this.add
      .image(forgePos.x, forgePos.y + 34, 'blacksmith-forge')
      .setOrigin(0.5, 0.8)
      .setScale(0.66)
      .setAlpha(0.52)
      .setTint(0x9ca3af)
      .setDepth(isoDepth(forgeCol + 0.5, forgeRow + 0.5, 200))
      .setInteractive({ useHandCursor: true });

    this.forgeSprite.on('pointerover', () => {
      if (!this.inputLocked) this.forgeSprite.setScale(0.69);
    });
    this.forgeSprite.on('pointerout', () => {
      this.forgeSprite.setScale(0.66);
    });
    this.forgeSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      const restored = Boolean(useGameStore.getState().player?.worldState.forgeRestored);
      useGameStore.getState().openModal(restored ? 'MOUNTAIN' : 'BUILDINGS');
    });

    this.forgeLabel = this.add
      .text(forgePos.x, forgePos.y - 148, 'Lò rèn cũ · Bấm để khôi phục', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fed7aa',
        backgroundColor: '#431407d9',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(965)
      .setInteractive({ useHandCursor: true });

    this.forgeLabel.on('pointerdown', () => {
      if (this.inputLocked) return;
      const restored = Boolean(useGameStore.getState().player?.worldState.forgeRestored);
      useGameStore.getState().openModal(restored ? 'MOUNTAIN' : 'BUILDINGS');
    });

    // Chapter 5: Harvest Festival Pavilion (west-center plaza)
    const festCol = 1.6;
    const festRow = 5.6;
    const festPos = gridToIso(festCol, festRow);

    this.festivalShadow = this.add
      .image(festPos.x, festPos.y + 30, 'soft-shadow')
      .setScale(2.0, 1.45)
      .setAlpha(0.72)
      .setDepth(isoDepth(festCol, festRow, 140))
      .setVisible(false);

    this.festivalSprite = this.add
      .image(festPos.x, festPos.y + 36, 'festival-stage')
      .setOrigin(0.5, 0.8)
      .setScale(0.68)
      .setDepth(isoDepth(festCol + 0.5, festRow + 0.5, 200))
      .setVisible(false)
      .setInteractive({ useHandCursor: true });

    this.festivalSprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked || pointer.rightButtonDown()) return;
      useGameStore.getState().openModal('FESTIVAL');
    });

    this.festivalLabel = this.add
      .text(festPos.x, festPos.y - 160, 'Quảng trường Lễ hội Mùa màng', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#fbcfe8',
        backgroundColor: '#500724d9',
        padding: { x: 9, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(975)
      .setVisible(false);
  }

  private buildDecorations(): void {
    const placeDeco = (
      id: string,
      texture: string,
      spots: { col: number; row: number; scale: number }[],
    ) => {
      const sprites: Phaser.GameObjects.Image[] = [];
      for (const s of spots) {
        const pos = gridToIso(s.col, s.row);
        const img = this.add
          .image(pos.x, pos.y + 6, texture)
          .setOrigin(0.5, 0.88)
          .setScale(s.scale)
          .setDepth(isoDepth(s.col, s.row, 205))
          .setVisible(false);
        this.tweens.add({
          targets: img,
          y: pos.y + 3,
          duration: 1800,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        sprites.push(img);
      }
      this.decorationVisuals.set(id, sprites);
    };

    placeDeco('deco_lantern', 'deco-lantern', [
      { col: 4.1, row: 4.2, scale: 0.9 },
      { col: 7.2, row: 4.6, scale: 0.9 },
    ]);
    placeDeco('deco_flower_arch', 'deco-flower-arch', [{ col: 6.1, row: 4.9, scale: 0.88 }]);
    placeDeco('deco_fountain', 'deco-fountain', [{ col: 2.4, row: 7.4, scale: 0.85 }]);
    placeDeco('deco_windmill', 'deco-windmill', [{ col: 1.0, row: 9.0, scale: 0.95 }]);
  }

  private buildFarmPlots(): void {
    const initialPlots = useGameStore.getState().plots;
    const hitDiamond = new Phaser.Geom.Polygon([
      0, -28,
      56, 0,
      0, 28,
      -56, 0,
    ]);

    for (const plot of initialPlots) {
      const col = PLOT_START_COL + plot.x;
      const row = PLOT_START_ROW + plot.y;
      const pos = gridToIso(col, row);

      const container = this.add
        .container(pos.x, pos.y)
        .setDepth(isoDepth(col, row, 150));

      const groundSprite = this.add.image(0, 4, 'iso-plot-empty').setOrigin(0.5, 0.5);
      const highlightSprite = this.add
        .image(0, 4, 'iso-plot-highlight')
        .setOrigin(0.5, 0.5)
        .setVisible(false);

      const cropSprite = this.add
        .image(0, -14, 'crop-stage-0')
        .setOrigin(0.5, 0.72)
        .setVisible(false);

      this.tweens.add({
        targets: cropSprite,
        angle: { from: -2.2, to: 2.2 },
        duration: 1800 + (plot.plotIndex % 4) * 260,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const readySparkle = this.add
        .image(0, -48, 'fx-sparkle')
        .setScale(0.9)
        .setVisible(false);
      this.tweens.add({
        targets: readySparkle,
        y: -56,
        alpha: { from: 0.55, to: 1 },
        scale: { from: 0.75, to: 1.05 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const progressBg = this.add
        .rectangle(0, 22, 46, 6, 0x1c1917, 0.85)
        .setVisible(false);
      const progressFill = this.add
        .rectangle(-22, 22, 0, 4, 0x84cc16, 1)
        .setOrigin(0, 0.5)
        .setVisible(false);

      container.add([
        groundSprite,
        highlightSprite,
        cropSprite,
        readySparkle,
        progressBg,
        progressFill,
      ]);

      container.setInteractive(hitDiamond, Phaser.Geom.Polygon.Contains);
      if (container.input) {
        container.input.cursor = 'pointer';
      }

      container.on('pointerover', () => {
        if (this.inputLocked) return;
        highlightSprite.setVisible(true);
      });

      container.on('pointerout', () => {
        const selected = useGameStore.getState().selectedPlotIndex === plot.plotIndex;
        highlightSprite.setVisible(selected);
      });

      container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.inputLocked || pointer.rightButtonDown() || pointer.middleButtonDown()) {
          return;
        }
        const store = useGameStore.getState();
        store.selectPlot(plot.plotIndex);
        gameEventBus.emit('plot:selected', { plotIndex: plot.plotIndex });

        this.walkPlayerTo(col - 0.55, row + 0.35, () => {
          const latest = useGameStore.getState();
          const currentPlot = latest.plots.find((p) => p.plotIndex === plot.plotIndex);
          if (!currentPlot) return;

          // Auto-harvest ripe crops on click regardless of which tool is selected
          const isCropReady =
            currentPlot.state === PlotState.GROWING &&
            Boolean(currentPlot.harvestableAt) &&
            Date.parse(currentPlot.harvestableAt!) <= Date.now() + latest.serverTimeOffsetMs;

          if (isCropReady) {
            void latest.performPlotAction(plot.plotIndex, 'HARVEST').then((ok) => {
              if (ok) {
                this.playPlotActionBurst(pos.x, pos.y - 12, 'HARVEST');
              }
            });
            return;
          }

          // Clicking a still-growing crop with Clear/Plant just opens its countdown inspector cleanly
          if (currentPlot.state === PlotState.GROWING && latest.selectedTool !== 'HARVEST') {
            return;
          }

          if (latest.selectedTool === 'INSPECT') return;
          const toolUsed = latest.selectedTool;
          void latest.performPlotAction(plot.plotIndex, toolUsed).then((ok) => {
            if (ok) {
              this.playPlotActionBurst(pos.x, pos.y - 12, toolUsed);
            }
          });
        });
      });

      this.plotVisuals.set(plot.plotIndex, {
        plotIndex: plot.plotIndex,
        col,
        row,
        container,
        groundSprite,
        highlightSprite,
        cropSprite,
        readySparkle,
        progressBg,
        progressFill,
      });
    }
  }

  private buildNpcsAndPlayer(): void {
    const createNpc = (
      npcId: string,
      texture: string,
      labelText: string,
      col: number,
      row: number,
      initiallyVisible = true,
    ) => {
      const pos = gridToIso(col, row);

      const shadow = this.add
        .image(pos.x, pos.y + 4, 'soft-shadow')
        .setScale(0.55, 0.42)
        .setDepth(isoDepth(col, row, 185))
        .setVisible(initiallyVisible);

      const sprite = this.add
        .image(pos.x, pos.y + 8, texture)
        .setOrigin(0.5, 0.92)
        .setScale(0.46)
        .setDepth(isoDepth(col, row, 200))
        .setVisible(initiallyVisible)
        .setInteractive({ useHandCursor: true });

      this.tweens.add({
        targets: sprite,
        scaleY: 0.476,
        scaleX: 0.454,
        duration: 1350,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      const label = this.add
        .text(pos.x, pos.y - 104, labelText, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fefce8',
          backgroundColor: '#1c1917d9',
          padding: { x: 8, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(950)
        .setVisible(initiallyVisible);

      const badge = this.add
        .text(pos.x, pos.y - 130, '!', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#422006',
          backgroundColor: '#facc15',
          padding: { x: 7, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(960)
        .setVisible(false);

      this.tweens.add({
        targets: badge,
        y: pos.y - 137,
        duration: 750,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.npcBadges.set(npcId, badge);

      sprite.on('pointerover', () => {
        if (!this.inputLocked) sprite.setTint(0xfffbeb);
      });
      sprite.on('pointerout', () => sprite.clearTint());
      sprite.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.inputLocked || pointer.rightButtonDown()) return;
        void useGameStore.getState().talkToNpc(npcId);
        gameEventBus.emit('npc:clicked', { npcId });
      });

      return { sprite, shadow, label };
    };

    createNpc('henry', 'npc-henry', 'Bác Henry', 4.3, 5.15, true);
    createNpc('mia', 'npc-mia', 'Mia', 9.7, 5.15, true);
    this.jackGroup = createNpc('jack', 'npc-jack', 'Thợ rèn Jack', 8.35, 4.7, false);
    this.lunaGroup = createNpc('luna', 'npc-luna', 'Luna · Rừng Đông', 9.65, 7.65, false);

    // Playable 2.5D farmer character
    const pPos = gridToIso(this.playerCol, this.playerRow);
    this.playerShadow = this.add
      .image(pPos.x, pPos.y + 4, 'soft-shadow')
      .setScale(0.55, 0.42)
      .setDepth(isoDepth(this.playerCol, this.playerRow, 185));

    this.playerSprite = this.add
      .image(pPos.x, pPos.y + 8, 'player-farmer')
      .setOrigin(0.5, 0.92)
      .setScale(0.45)
      .setDepth(isoDepth(this.playerCol, this.playerRow, 200, 4));

    this.tweens.add({
      targets: this.playerSprite,
      scaleY: 0.465,
      duration: 1150,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private buildTreesAndGate(): void {
    const trees = [
      { col: 0.9, row: 1.5, scale: 0.62 },
      { col: 6.4, row: 1.2, scale: 0.56 },
      { col: 11.2, row: 1.6, scale: 0.6 },
      { col: 1.0, row: 7.1, scale: 0.56 },
      { col: 1.2, row: 11.2, scale: 0.6 },
      { col: 11.5, row: 7.4, scale: 0.58 },
      { col: 8.6, row: 11.2, scale: 0.52 },
    ];

    for (let i = 0; i < trees.length; i++) {
      const t = trees[i];
      const pos = gridToIso(t.col, t.row);
      this.add
        .image(pos.x, pos.y + 12, 'soft-shadow')
        .setScale(1.15 * t.scale, 0.85 * t.scale)
        .setDepth(isoDepth(t.col, t.row, 180));

      const tree = this.add
        .image(pos.x, pos.y + 16, 'tree-oak')
        .setOrigin(0.5, 0.88)
        .setScale(t.scale)
        .setDepth(isoDepth(t.col, t.row, 200));

      this.tweens.add({
        targets: tree,
        angle: { from: -1.1, to: 1.1 },
        duration: 2400 + i * 250,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const gateCol = 11.3;
    const gateRow = 5.0;
    const gatePos = gridToIso(gateCol, gateRow);

    this.add
      .image(gatePos.x, gatePos.y + 18, 'soft-shadow')
      .setScale(1.25, 0.8)
      .setDepth(isoDepth(gateCol, gateRow, 180));

    this.add
      .image(gatePos.x, gatePos.y + 24, 'village-gate')
      .setOrigin(0.5, 0.82)
      .setScale(0.68)
      .setDepth(isoDepth(gateCol, gateRow, 200));

    this.gateLabel = this.add
      .text(gatePos.x + 12, gatePos.y - 154, 'Lối vào Làng\n(Mở ở Chapter 2)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '11px',
        fontStyle: 'bold',
        align: 'center',
        color: '#fef3c7',
        backgroundColor: '#292524cc',
        padding: { x: 8, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(950);
  }

  private walkPlayerTo(targetCol: number, targetRow: number, onArrive?: () => void): void {
    const clampedCol = Phaser.Math.Clamp(targetCol, 1.5, 10.6);
    const clampedRow = Phaser.Math.Clamp(targetRow, 2.2, 10.8);
    const startPos = gridToIso(this.playerCol, this.playerRow);
    const endPos = gridToIso(clampedCol, clampedRow);

    const dist = Phaser.Math.Distance.Between(startPos.x, startPos.y, endPos.x, endPos.y);
    if (dist < 10) {
      onArrive?.();
      return;
    }

    if (Math.abs(endPos.x - startPos.x) > 4) {
      this.playerSprite.setFlipX(endPos.x < startPos.x);
    }

    this.walkTween?.stop();
    this.hopTween?.stop();

    const duration = Phaser.Math.Clamp(dist * 3.4, 180, 950);
    const progressState = { col: this.playerCol, row: this.playerRow, hopOffset: 0 };

    this.hopTween = this.tweens.add({
      targets: progressState,
      hopOffset: 9,
      duration: 130,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeOut',
    });

    this.walkTween = this.tweens.add({
      targets: progressState,
      col: clampedCol,
      row: clampedRow,
      duration,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.playerCol = progressState.col;
        this.playerRow = progressState.row;
        const p = gridToIso(this.playerCol, this.playerRow);
        this.playerShadow.setPosition(p.x, p.y + 4);
        this.playerShadow.setDepth(isoDepth(this.playerCol, this.playerRow, 185));
        this.playerSprite.setPosition(p.x, p.y + 8 - progressState.hopOffset);
        this.playerSprite.setDepth(isoDepth(this.playerCol, this.playerRow, 200, 4));
      },
      onComplete: () => {
        this.hopTween?.stop();
        const p = gridToIso(this.playerCol, this.playerRow);
        this.playerSprite.setPosition(p.x, p.y + 8);
        onArrive?.();
      },
    });
  }

  private playPlotActionBurst(x: number, y: number, tool: string): void {
    const texture = tool === 'HARVEST' ? 'fx-sparkle' : 'fx-puff';
    const tint = tool === 'HARVEST' ? 0xfef08a : tool === 'PLANT' ? 0x86efac : 0xd6b88e;

    for (let i = 0; i < 6; i++) {
      const p = this.add
        .image(x + Phaser.Math.Between(-14, 14), y + Phaser.Math.Between(-8, 8), texture)
        .setTint(tint)
        .setScale(tool === 'HARVEST' ? 0.75 : 0.45)
        .setDepth(980);

      this.tweens.add({
        targets: p,
        x: p.x + Phaser.Math.Between(-28, 28),
        y: p.y - Phaser.Math.Between(18, 42),
        alpha: 0,
        scale: 0.1,
        duration: 520 + i * 40,
        ease: 'Quad.easeOut',
        onComplete: () => p.destroy(),
      });
    }
  }

  private spawnAmbientPollen(): void {
    const center = gridToIso(6.0, 6.0);
    for (let i = 0; i < 16; i++) {
      const x = center.x + Phaser.Math.Between(-560, 560);
      const y = center.y + Phaser.Math.Between(-300, 260);
      const mote = this.add
        .circle(x, y, Phaser.Math.Between(2, 3), 0xfef9c3, 0.55)
        .setDepth(920);

      this.tweens.add({
        targets: mote,
        x: x + Phaser.Math.Between(-35, 35),
        y: y - Phaser.Math.Between(18, 45),
        alpha: { from: 0.18, to: 0.65 },
        duration: Phaser.Math.Between(3200, 5600),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private setupCameraControls(): void {
    this.input.mouse?.disableContextMenu();

    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.inputLocked) return;
      if (pointer.rightButtonDown() || pointer.middleButtonDown()) {
        this.isDraggingCamera = true;
        this.dragStartX = pointer.x;
        this.dragStartY = pointer.y;
      }
    });

    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      if (!this.isDraggingCamera || this.inputLocked) return;
      const cam = this.cameras.main;
      const dx = (pointer.x - this.dragStartX) / cam.zoom;
      const dy = (pointer.y - this.dragStartY) / cam.zoom;
      cam.scrollX -= dx;
      cam.scrollY -= dy;
      this.dragStartX = pointer.x;
      this.dragStartY = pointer.y;
    });

    this.input.on('pointerup', () => {
      this.isDraggingCamera = false;
    });

    this.input.on(
      'wheel',
      (_pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, deltaY: number) => {
        if (this.inputLocked) return;
        const cam = this.cameras.main;
        const nextZoom = Phaser.Math.Clamp(cam.zoom - deltaY * 0.001, 0.55, 1.8);
        cam.setZoom(nextZoom);
      },
    );
  }

  private syncFromStore(): void {
    const state = useGameStore.getState();
    const ws = state.player?.worldState;
    const houseRepaired = Boolean(ws?.houseRepaired);
    const barnBuilt = Boolean(ws?.barnBuilt);
    const marketRestored = Boolean(ws?.marketRestored);
    const jackReturned = Boolean(ws?.jackReturned);
    const forestUnlocked =
      Boolean(ws?.forestUnlocked) ||
      Boolean(ws?.bridgeRepaired) ||
      (state.player?.level ?? 1) >= 5;
    const bridgeRepaired = Boolean(ws?.bridgeRepaired);
    const forgeRestored = Boolean(ws?.forgeRestored);
    const festivalHeld = Boolean(ws?.festivalHeld);
    const placedDecos = new Set(state.player?.placedDecorations ?? []);

    // 1. Farmhouse world state
    const expectedTexture = houseRepaired ? 'house-repaired' : 'house-damaged';
    if (this.houseSprite.texture.key !== expectedTexture) {
      this.houseSprite.setTexture(expectedTexture);
      this.tweens.add({
        targets: this.houseSprite,
        scaleX: 0.81,
        scaleY: 0.81,
        duration: 210,
        yoyo: true,
        ease: 'Back.easeOut',
      });
      this.playPlotActionBurst(this.houseSprite.x, this.houseSprite.y - 90, 'HARVEST');
    }
    this.houseLabel.setText(
      houseRepaired ? 'Căn nhà trang trại (Đã sửa)' : 'Căn nhà cũ · Bấm để sửa',
    );

    // 2. Livestock Barn world state
    if (barnBuilt && !this.barnSprite.visible) {
      this.barnSprite.setVisible(true);
      this.barnShadow.setVisible(true);
      this.playPlotActionBurst(this.barnSprite.x, this.barnSprite.y - 70, 'HARVEST');
    } else if (!barnBuilt) {
      this.barnSprite.setVisible(false);
      this.barnShadow.setVisible(false);
    }
    this.barnLabel.setText(
      barnBuilt
        ? `Chuồng trại (${state.animals.length}/4 vật nuôi)`
        : 'Bãi cỏ chăn nuôi · Bấm dựng chuồng',
    );

    // 3. Mia's Market Stall world state
    if (marketRestored && !this.marketStallSprite.visible) {
      this.marketStallSprite.setVisible(true);
      this.marketStallShadow.setVisible(true);
      this.playPlotActionBurst(this.marketStallSprite.x, this.marketStallSprite.y - 60, 'HARVEST');
    } else if (!marketRestored) {
      this.marketStallSprite.setVisible(false);
      this.marketStallShadow.setVisible(false);
    }

    // 4. Jack's return in Chapter 2
    if (jackReturned && !this.jackGroup.sprite.visible) {
      this.jackGroup.sprite.setVisible(true);
      this.jackGroup.shadow.setVisible(true);
      this.jackGroup.label.setVisible(true);
      this.playPlotActionBurst(this.jackGroup.sprite.x, this.jackGroup.sprite.y - 50, 'HARVEST');
    } else if (!jackReturned) {
      this.jackGroup.sprite.setVisible(false);
      this.jackGroup.shadow.setVisible(false);
      this.jackGroup.label.setVisible(false);
    }

    // 4b. Luna & Wooden Forest Bridge in Chapter 3
    if (forestUnlocked && !this.lunaGroup.sprite.visible) {
      this.lunaGroup.sprite.setVisible(true);
      this.lunaGroup.shadow.setVisible(true);
      this.lunaGroup.label.setVisible(true);
      this.playPlotActionBurst(this.lunaGroup.sprite.x, this.lunaGroup.sprite.y - 50, 'HARVEST');
    } else if (!forestUnlocked) {
      this.lunaGroup.sprite.setVisible(false);
      this.lunaGroup.shadow.setVisible(false);
      this.lunaGroup.label.setVisible(false);
    }

    if (bridgeRepaired) {
      if (this.bridgeSprite.alpha < 0.99) {
        this.bridgeSprite.setAlpha(1).clearTint();
        this.playPlotActionBurst(this.bridgeSprite.x, this.bridgeSprite.y - 40, 'HARVEST');
      }
      this.bridgeLabel.setText('Hồ rừng phía Đông · Bấm câu cá');
      this.bridgeLabel.setColor('#a7f3d0');
    } else {
      this.bridgeSprite.setAlpha(0.58).setTint(0x9ca3af);
      this.bridgeLabel.setText('Cầu gỗ cũ · Bấm sửa để mở Hồ cá');
      this.bridgeLabel.setColor('#bae6fd');
    }

    // 4c. Chapter 4 Jack's Forge & Chapter 5 Festival Stage + Decorations
    if (forgeRestored) {
      if (this.forgeSprite.alpha < 0.99) {
        this.forgeSprite.setAlpha(1).clearTint();
        this.playPlotActionBurst(this.forgeSprite.x, this.forgeSprite.y - 60, 'HARVEST');
      }
      this.forgeLabel.setText('Lò rèn Jack · Mỏ & Chế tác');
      this.forgeLabel.setColor('#fde68a');
    } else {
      this.forgeSprite.setAlpha(0.52).setTint(0x9ca3af);
      this.forgeLabel.setText('Lò rèn cũ · Bấm để khôi phục');
      this.forgeLabel.setColor('#fed7aa');
    }

    if (festivalHeld && !this.festivalSprite.visible) {
      this.festivalSprite.setVisible(true);
      this.festivalShadow.setVisible(true);
      this.festivalLabel.setVisible(true);
      this.playPlotActionBurst(this.festivalSprite.x, this.festivalSprite.y - 70, 'HARVEST');
    } else if (!festivalHeld) {
      this.festivalSprite.setVisible(false);
      this.festivalShadow.setVisible(false);
      this.festivalLabel.setVisible(false);
    }

    for (const [decoId, sprites] of this.decorationVisuals.entries()) {
      const visible = placedDecos.has(decoId);
      for (const sprite of sprites) {
        sprite.setVisible(visible);
      }
    }

    // 5. Village Gate milestone label
    const villageReady = Boolean(ws?.villageUnlocked || marketRestored);
    this.gateLabel.setText(
      villageReady
        ? 'Chợ làng Happy Valley\n(Đã thức tỉnh!)'
        : 'Lối vào Làng\n(Mở ở Chapter 2)',
    );
    this.gateLabel.setColor(villageReady ? '#bef264' : '#fef3c7');

    // 6. Dynamic NPC Quest Bubbles
    for (const [npcId, badge] of this.npcBadges.entries()) {
      if (npcId === 'jack' && !jackReturned) {
        badge.setVisible(false);
        continue;
      }
      if (npcId === 'luna' && !forestUnlocked) {
        badge.setVisible(false);
        continue;
      }
      const npcQuests = state.quests.filter(
        (q) => QUESTS_BY_ID.get(q.questId)?.giverNpcId === npcId,
      );
      const hasCompleted = npcQuests.some((q) => q.status === QuestStatus.COMPLETED);
      const hasActive = npcQuests.some((q) => q.status === QuestStatus.ACTIVE);

      if (hasCompleted) {
        badge.setText('?').setBackgroundColor('#4ade80').setColor('#052e16').setVisible(true);
      } else if (hasActive) {
        badge.setText('!').setBackgroundColor('#facc15').setColor('#422006').setVisible(true);
      } else {
        badge.setVisible(false);
      }
    }

    // 7. Plots & Animals
    for (const plot of state.plots) {
      this.renderPlot(plot, state.selectedPlotIndex === plot.plotIndex, state.serverTimeOffsetMs);
    }
    this.renderAnimals(state.animals, state.serverTimeOffsetMs);
  }

  private refreshGrowingPlots(): void {
    const state = useGameStore.getState();
    for (const plot of state.plots) {
      if (plot.state === PlotState.GROWING) {
        this.renderPlot(
          plot,
          state.selectedPlotIndex === plot.plotIndex,
          state.serverTimeOffsetMs,
        );
      }
    }
  }

  private refreshProducingAnimals(): void {
    const state = useGameStore.getState();
    if (state.animals.length > 0) {
      this.renderAnimals(state.animals, state.serverTimeOffsetMs);
    }
  }

  private renderAnimals(animals: PlayerAnimalDto[], serverTimeOffsetMs: number): void {
    const bySlot = new Map(animals.map((a) => [a.slotIndex, a]));
    const nowMs = Date.now() + serverTimeOffsetMs;

    for (const [slotIndex, visual] of this.animalVisuals.entries()) {
      const animal = bySlot.get(slotIndex);
      if (!animal) {
        visual.container.setVisible(false);
        visual.shadow.setVisible(false);
        continue;
      }

      visual.container.setVisible(true);
      visual.shadow.setVisible(true);

      const isCow = animal.animalType === 'cow';
      visual.sprite.setTexture(isCow ? 'animal-cow' : 'animal-chicken');
      visual.sprite.setScale(isCow ? 0.44 : 0.36);

      if (animal.state === AnimalState.PRODUCING && animal.fedAt && animal.readyAt) {
        const info = computeCropProgress(animal.fedAt, animal.readyAt, nowMs);
        visual.readySparkle.setVisible(info.isReady);
        visual.progressBg.setVisible(!info.isReady);
        visual.progressFill.setVisible(!info.isReady);
        visual.progressFill.width = Math.max(2, Math.round(40 * info.progress));
      } else {
        visual.readySparkle.setVisible(false);
        visual.progressBg.setVisible(false);
        visual.progressFill.setVisible(false);
      }
    }
  }

  private renderPlot(plot: FarmPlotDto, isSelected: boolean, serverTimeOffsetMs: number): void {
    const visual = this.plotVisuals.get(plot.plotIndex);
    if (!visual) return;

    visual.highlightSprite.setVisible(isSelected);

    if (plot.state === PlotState.WEEDS) {
      visual.groundSprite.setTexture('iso-plot-weeds');
      visual.cropSprite.setVisible(false);
      visual.readySparkle.setVisible(false);
      visual.progressBg.setVisible(false);
      visual.progressFill.setVisible(false);
      return;
    }

    visual.groundSprite.setTexture('iso-plot-empty');

    if (plot.state === PlotState.GROWING && plot.plantedAt && plot.harvestableAt) {
      const info = computeCropProgress(
        plot.plantedAt,
        plot.harvestableAt,
        Date.now() + serverTimeOffsetMs,
      );
      const crop = plot.cropId ? CROPS_BY_ID.get(plot.cropId) : undefined;

      visual.cropSprite.setVisible(true);
      if (info.stage === 3 && crop) {
        const ripeKey = `crop-ripe-${crop.id}`;
        visual.cropSprite.setTexture(
          this.textures.exists(ripeKey) ? ripeKey : 'crop-ripe-wheat',
        );
      } else {
        visual.cropSprite.setTexture(`crop-stage-${info.stage}`);
      }

      visual.readySparkle.setVisible(info.isReady);
      visual.progressBg.setVisible(!info.isReady);
      visual.progressFill.setVisible(!info.isReady);
      visual.progressFill.width = Math.max(2, Math.round(44 * info.progress));
      visual.progressFill.setFillStyle(0x84cc16, 1);
    } else {
      visual.cropSprite.setVisible(false);
      visual.readySparkle.setVisible(false);
      visual.progressBg.setVisible(false);
      visual.progressFill.setVisible(false);
    }
  }
}
