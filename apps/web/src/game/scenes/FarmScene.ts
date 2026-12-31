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
import { soundFx } from '../sound';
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
  animalType: string;
  col: number;
  row: number;
  container: Phaser.GameObjects.Container;
  shadow: Phaser.GameObjects.Image;
  sprite: Phaser.GameObjects.Sprite;
  readySparkle: Phaser.GameObjects.Image;
  progressBg: Phaser.GameObjects.Rectangle;
  progressFill: Phaser.GameObjects.Rectangle;
  speechBubble: Phaser.GameObjects.Text;
  roamTween?: Phaser.Tweens.Tween;
  breatheTween?: Phaser.Tweens.Tween;
  aiTimer?: Phaser.Time.TimerEvent;
  speechTimer?: Phaser.Time.TimerEvent;
  isBusyAnimating: boolean;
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
  private pastureRoamTimer?: Phaser.Time.TimerEvent;
  private pastureVoiceTimer?: Phaser.Time.TimerEvent;
  private inputLocked = false;
  private isDraggingCamera = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private unsubscribeStore?: () => void;
  private unbindInputLock?: () => void;
  private unbindAutoFarmPlots?: () => void;
  private unbindFarmFx?: () => void;
  private unbindAnimalFx?: () => void;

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
        this.playPlotActionBurst(visual.container.x, visual.container.y - 12, 'PLANT');
      }
    });

    this.unbindFarmFx = gameEventBus.on('farm:fx', (evt) => {
      if (evt.kind === 'HARVEST') {
        this.playHarvestAnimation(
          evt.plotIndex,
          evt.cropId ?? 'wheat',
          evt.itemName ?? 'Nông sản',
          evt.quantity ?? 1,
          evt.xpGained ?? 0,
        );
      } else if (evt.kind === 'PLANT') {
        this.playPlantAnimation(evt.plotIndex, evt.itemName ?? 'Hạt giống');
      } else if (evt.kind === 'CLEAR') {
        this.playClearAnimation(evt.plotIndex);
      }
    });

    this.unbindAnimalFx = gameEventBus.on('animal:fx', (evt) => {
      this.playAnimalReaction(evt.slotIndex, evt.animalType, evt.kind, evt.itemName, evt.quantity, evt.xpGained);
    });

    this.startPastureLife();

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
      this.unbindFarmFx?.();
      this.unbindAnimalFx?.();
      this.chimneyTimer?.remove(false);
      this.pastureRoamTimer?.remove(false);
      this.pastureVoiceTimer?.remove(false);
      for (const visual of this.animalVisuals.values()) {
        visual.roamTween?.stop();
        visual.breatheTween?.stop();
        visual.aiTimer?.remove(false);
        visual.speechTimer?.remove(false);
      }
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
        .sprite(0, 6, 'animal-chicken-sheet', 0)
        .setOrigin(0.5, 0.92)
        .setScale(0.37);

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

      const speechBubble = this.add
        .text(0, -70, '', {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#292524',
          backgroundColor: '#fffbebee',
          padding: { x: 7, y: 3 },
        })
        .setOrigin(0.5)
        .setVisible(false);

      container.add([sprite, readySparkle, progressBg, progressFill, speechBubble]);
      container.setSize(72, 72);
      container.setInteractive({ useHandCursor: true });

      container.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.inputLocked || pointer.rightButtonDown()) return;
        const store = useGameStore.getState();
        const animal = store.animals.find((a) => a.slotIndex === slotIndex);
        if (!animal) return;

        const isReady =
          animal.state === AnimalState.PRODUCING &&
          Boolean(animal.readyAt) &&
          Date.parse(animal.readyAt!) <= Date.now() + store.serverTimeOffsetMs;

        if (isReady) {
          void store.collectAnimal(slotIndex);
        } else {
          soundFx.playAnimalSound(animal.animalType, 0.95);
          this.playAnimalExciteHop(slotIndex);
          this.showAnimalSpeech(
            slotIndex,
            animal.animalType === 'cow' ? 'Ùm bòòò~ ♥' : 'Cục tác! ♥',
          );
          this.time.delayedCall(260, () => {
            if (!useGameStore.getState().activeModal) {
              useGameStore.getState().openModal('LIVESTOCK');
            }
          });
        }
      });

      this.animalVisuals.set(slotIndex, {
        slotIndex,
        animalType: 'chicken',
        col: slot.col,
        row: slot.row,
        container,
        shadow,
        sprite,
        readySparkle,
        progressBg,
        progressFill,
        speechBubble,
        isBusyAnimating: false,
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
            void latest.performPlotAction(plot.plotIndex, 'HARVEST');
            return;
          }

          // Clicking a still-growing crop with Clear/Plant just opens its countdown inspector cleanly
          if (currentPlot.state === PlotState.GROWING && latest.selectedTool !== 'HARVEST') {
            return;
          }

          if (latest.selectedTool === 'INSPECT') return;
          void latest.performPlotAction(plot.plotIndex, latest.selectedTool);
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

  private playPlayerActionBounce(): void {
    if (!this.playerSprite) return;
    this.tweens.add({
      targets: this.playerSprite,
      angle: { from: -9, to: 8 },
      scaleY: 0.49,
      duration: 120,
      yoyo: true,
      ease: 'Sine.easeOut',
      onComplete: () => {
        this.playerSprite.setAngle(0);
      },
    });
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color = '#fef08a',
    fontSize = '14px',
    delayMs = 0,
  ): void {
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'system-ui, sans-serif',
        fontSize,
        fontStyle: 'bold',
        color,
        stroke: '#292524',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(1040)
      .setAlpha(0)
      .setScale(0.75);

    this.tweens.add({
      targets: label,
      y: y - 48,
      alpha: { from: 1, to: 0 },
      scale: { from: 1.08, to: 0.96 },
      delay: delayMs,
      duration: 1250,
      ease: 'Cubic.easeOut',
      onStart: () => label.setAlpha(1),
      onComplete: () => label.destroy(),
    });
  }

  private playHarvestAnimation(
    plotIndex: number,
    cropId: string,
    itemName: string,
    quantity: number,
    xpGained: number,
  ): void {
    const visual = this.plotVisuals.get(plotIndex);
    if (!visual) return;

    const x = visual.container.x;
    const y = visual.container.y - 10;

    this.playPlayerActionBounce();

    // 1. Soil bed spring squash-and-pop
    this.tweens.add({
      targets: visual.groundSprite,
      scaleX: 1.07,
      scaleY: 0.92,
      duration: 110,
      yoyo: true,
      ease: 'Back.easeOut',
    });

    // 2. Expanding warm golden harvest ring
    const ring = this.add
      .ellipse(x, y + 8, 36, 18, 0xfef08a, 0)
      .setStrokeStyle(3, 0xfde047, 0.95)
      .setDepth(975);
    this.tweens.add({
      targets: ring,
      scaleX: 2.9,
      scaleY: 2.7,
      alpha: 0,
      duration: 460,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });

    // 3. Flying harvested crop sprite(s) popping out in joyful arc
    const ripeKey = `crop-ripe-${cropId}`;
    const texKey = this.textures.exists(ripeKey) ? ripeKey : 'crop-ripe-wheat';
    const popCount = Math.min(3, Math.max(1, quantity));

    for (let i = 0; i < popCount; i++) {
      const spreadX = popCount === 1 ? Phaser.Math.Between(-16, 16) : (i - (popCount - 1) / 2) * 34;
      const flyCrop = this.add
        .image(x, y - 4, texKey)
        .setOrigin(0.5, 0.72)
        .setScale(0.85)
        .setDepth(1015);

      this.tweens.add({
        targets: flyCrop,
        y: y - 58 - i * 10,
        x: x + spreadX * 0.55,
        scale: 1.18,
        angle: spreadX >= 0 ? 12 : -12,
        duration: 240,
        delay: i * 65,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.tweens.add({
            targets: flyCrop,
            x: x + spreadX * 1.4,
            y: y - 92,
            scale: 0.35,
            alpha: 0,
            angle: spreadX >= 0 ? 28 : -28,
            duration: 420,
            ease: 'Quad.easeIn',
            onComplete: () => flyCrop.destroy(),
          });
        },
      });
    }

    // 4. Sparkling golden & emerald celebration burst
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + Phaser.Math.FloatBetween(-0.2, 0.2);
      const dist = Phaser.Math.Between(28, 62);
      const spark = this.add
        .image(x, y - 8, i % 3 === 0 ? 'fx-puff' : 'fx-sparkle')
        .setTint(i % 2 === 0 ? 0xfef08a : 0x86efac)
        .setScale(i % 3 === 0 ? 0.35 : 0.85)
        .setDepth(1020);

      this.tweens.add({
        targets: spark,
        x: x + Math.cos(angle) * dist,
        y: y - 16 + Math.sin(angle) * (dist * 0.55) - Phaser.Math.Between(14, 34),
        alpha: 0,
        scale: 0.1,
        angle: Phaser.Math.Between(-90, 90),
        duration: 540 + (i % 4) * 70,
        ease: 'Cubic.easeOut',
        onComplete: () => spark.destroy(),
      });
    }

    // 5. Crisp floating harvest & XP labels
    const qtyLabel = quantity > 1 ? `+${quantity} ${itemName} ✨ x${quantity}!` : `+1 ${itemName}`;
    this.spawnFloatingText(x, y - 34, qtyLabel, quantity > 1 ? '#fde047' : '#fef9c3', '14px', 40);
    if (xpGained > 0) {
      this.spawnFloatingText(x, y - 16, `+${xpGained} XP`, '#86efac', '12px', 150);
    }
  }

  private playPlantAnimation(plotIndex: number, itemName: string): void {
    const visual = this.plotVisuals.get(plotIndex);
    if (!visual) return;

    const x = visual.container.x;
    const y = visual.container.y - 4;
    this.playPlayerActionBounce();

    this.tweens.add({
      targets: visual.groundSprite,
      scaleY: 0.92,
      scaleX: 1.05,
      duration: 110,
      yoyo: true,
      ease: 'Sine.easeOut',
    });

    // Little seeds dropping into tilled soil
    for (let i = 0; i < 5; i++) {
      const seed = this.add
        .circle(x + Phaser.Math.Between(-18, 18), y - 34 - i * 4, 3, 0xfde68a, 1)
        .setStrokeStyle(1, 0x78350f)
        .setDepth(1010);
      this.tweens.add({
        targets: seed,
        y: y + Phaser.Math.Between(-4, 6),
        alpha: { from: 1, to: 0.2 },
        scale: 0.5,
        duration: 240 + i * 35,
        ease: 'Quad.easeIn',
        onComplete: () => seed.destroy(),
      });
    }

    this.playPlotActionBurst(x, y, 'PLANT');
    this.spawnFloatingText(x, y - 24, `🌱 ${itemName}`, '#bbf7d0', '12px');
  }

  private playClearAnimation(plotIndex: number): void {
    const visual = this.plotVisuals.get(plotIndex);
    if (!visual) return;

    const x = visual.container.x;
    const y = visual.container.y - 6;
    this.playPlayerActionBounce();

    for (let i = 0; i < 8; i++) {
      const leaf = this.add
        .ellipse(x + Phaser.Math.Between(-14, 14), y, 9, 5, i % 2 === 0 ? 0x65a30d : 0xa16207, 1)
        .setDepth(1010);
      this.tweens.add({
        targets: leaf,
        x: leaf.x + Phaser.Math.Between(-42, 42),
        y: leaf.y - Phaser.Math.Between(22, 46),
        angle: Phaser.Math.Between(-160, 160),
        alpha: 0,
        duration: 480 + i * 30,
        ease: 'Quad.easeOut',
        onComplete: () => leaf.destroy(),
      });
    }

    this.playPlotActionBurst(x, y, 'CLEAR');
    this.spawnFloatingText(x, y - 26, '+1 Gỗ · +1 Đá', '#fde68a', '12px');
  }

  private getAnimalBaseScale(animalType: string): number {
    return animalType === 'cow' ? 0.45 : 0.37;
  }

  private startAnimalBreathing(visual: AnimalVisual): void {
    visual.breatheTween?.stop();
    const base = this.getAnimalBaseScale(visual.animalType);
    visual.sprite.setScale(base, base);
    visual.breatheTween = this.tweens.add({
      targets: visual.sprite,
      scaleY: base * 1.04,
      scaleX: base * 0.985,
      duration: visual.animalType === 'cow' ? 1450 : 1050,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  private startPastureLife(): void {
    // Launch an independent, staggered organic AI loop for each pasture slot
    for (const visual of this.animalVisuals.values()) {
      this.scheduleAnimalAi(visual, 700 + visual.slotIndex * 850);
    }

    // Gentle ambient animal clucks/moos + speech bubbles every ~10s
    this.pastureVoiceTimer = this.time.addEvent({
      delay: 10000,
      loop: true,
      callback: () => {
        const visible = Array.from(this.animalVisuals.values()).filter((v) => v.container.visible);
        if (visible.length === 0) return;

        const chosen = Phaser.Utils.Array.GetRandom(visible);
        const isCow = chosen.animalType === 'cow';
        const lines = isCow
          ? ['Ùm bòò~', 'Bòòò~ 🌿', 'Mooo~ ♥']
          : ['Cục tác~', 'Cục ta cục tác!', 'Chíp chíp~ ♥'];
        this.showAnimalSpeech(chosen.slotIndex, Phaser.Utils.Array.GetRandom(lines));
        if (!chosen.isBusyAnimating) {
          this.playAnimalExciteHop(chosen.slotIndex, 0.65);
        }

        if (!this.inputLocked && soundFx.isAmbientReady()) {
          soundFx.playAnimalSound(chosen.animalType, 0.4);
        }
      },
    });
  }

  private scheduleAnimalAi(visual: AnimalVisual, delayMs?: number): void {
    visual.aiTimer?.remove(false);
    const wait =
      delayMs ??
      (visual.animalType === 'cow'
        ? Phaser.Math.Between(1800, 4200)
        : Phaser.Math.Between(1200, 3200));

    visual.aiTimer = this.time.delayedCall(wait, () => {
      if (!visual.container.visible) {
        this.scheduleAnimalAi(visual, 2500);
        return;
      }
      if (visual.isBusyAnimating) {
        this.scheduleAnimalAi(visual, 1400);
        return;
      }

      const roll = Math.random();
      if (roll < 0.62) {
        this.roamAnimal(visual);
      } else if (roll < 0.9) {
        this.playAnimalIdleEmote(visual);
      } else {
        // Curious look-around turn
        const base = this.getAnimalBaseScale(visual.animalType);
        visual.sprite.setFlipX(!visual.sprite.flipX);
        this.tweens.add({
          targets: visual.sprite,
          scaleX: base * 0.9,
          scaleY: base * 1.05,
          duration: 130,
          yoyo: true,
          ease: 'Sine.easeOut',
          onComplete: () => this.startAnimalBreathing(visual),
        });
        this.scheduleAnimalAi(visual);
      }
    });
  }

  private pickFreePastureTarget(visual: AnimalVisual): { col: number; row: number } {
    const others = Array.from(this.animalVisuals.values()).filter(
      (v) => v.slotIndex !== visual.slotIndex && v.container.visible,
    );

    let best = {
      col: Phaser.Math.FloatBetween(3.85, 7.45),
      row: Phaser.Math.FloatBetween(9.05, 11.45),
    };
    let bestScore = -Infinity;

    for (let attempt = 0; attempt < 10; attempt++) {
      const candCol = Phaser.Math.Clamp(
        visual.col + Phaser.Math.FloatBetween(-1.55, 1.55),
        3.85,
        7.45,
      );
      const candRow = Phaser.Math.Clamp(
        visual.row + Phaser.Math.FloatBetween(-1.2, 1.2),
        9.05,
        11.45,
      );
      const moveDist = Math.hypot(candCol - visual.col, candRow - visual.row);
      if (moveDist < 0.45) continue;

      const minPeerDist = others.reduce(
        (min, o) => Math.min(min, Math.hypot(candCol - o.col, candRow - o.row)),
        99,
      );
      const score = Math.min(minPeerDist, 1.8) * 2 + Math.min(moveDist, 1.4);
      if (score > bestScore) {
        bestScore = score;
        best = { col: candCol, row: candRow };
      }
    }
    return best;
  }

  private roamAnimal(visual: AnimalVisual): void {
    const isCow = visual.animalType === 'cow';
    const target = this.pickFreePastureTarget(visual);
    const startCol = visual.col;
    const startRow = visual.row;

    const startPos = gridToIso(startCol, startRow);
    const endPos = gridToIso(target.col, target.row);
    const dist = Phaser.Math.Distance.Between(startPos.x, startPos.y, endPos.x, endPos.y);
    if (dist < 14) {
      this.scheduleAnimalAi(visual, 1200);
      return;
    }

    // Gentle curved control point so animals meander naturally instead of sliding in rigid lines
    const midCol = (startCol + target.col) / 2 + Phaser.Math.FloatBetween(-0.35, 0.35);
    const midRow = (startRow + target.row) / 2 + Phaser.Math.FloatBetween(-0.35, 0.35);

    visual.isBusyAnimating = true;
    visual.roamTween?.stop();
    visual.breatheTween?.stop();

    const baseScale = this.getAnimalBaseScale(visual.animalType);
    visual.sprite.setScale(baseScale, baseScale);
    visual.sprite.play(isCow ? 'cow-walk' : 'chicken-walk', true);

    const duration = isCow
      ? Phaser.Math.Clamp(dist * 20, 1150, 2900)
      : Phaser.Math.Clamp(dist * 12, 720, 1950);

    const strideFreq = isCow ? 5.2 : 8.5;
    const stepBounce = isCow ? 3.5 : 6.5;
    const baseShadowX = isCow ? 0.56 : 0.38;
    const baseShadowY = isCow ? 0.42 : 0.28;
    const stateObj = { t: 0 };
    let lastDustT = 0;

    visual.roamTween = this.tweens.add({
      targets: stateObj,
      t: 1,
      duration,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        const t = stateObj.t;
        const inv = 1 - t;
        const nextCol = inv * inv * startCol + 2 * inv * t * midCol + t * t * target.col;
        const nextRow = inv * inv * startRow + 2 * inv * t * midRow + t * t * target.row;

        const prevPos = gridToIso(visual.col, visual.row);
        const pos = gridToIso(nextCol, nextRow);

        // Both chicken and cow spritesheets natively face RIGHT -> flipX when heading LEFT
        if (Math.abs(pos.x - prevPos.x) > 0.25) {
          visual.sprite.setFlipX(pos.x < prevPos.x);
        }

        visual.col = nextCol;
        visual.row = nextRow;

        const bounceWave = Math.abs(Math.sin(t * Math.PI * strideFreq));
        visual.container.setPosition(pos.x, pos.y);
        visual.container.setDepth(isoDepth(visual.col, visual.row, 200, 2));
        visual.shadow.setPosition(pos.x, pos.y + 6);
        visual.shadow.setDepth(isoDepth(visual.col, visual.row, 185));
        visual.shadow.setScale(
          baseShadowX * (1 - bounceWave * 0.14),
          baseShadowY * (1 - bounceWave * 0.14),
        );

        visual.sprite.y = 6 - bounceWave * stepBounce;
        visual.sprite.setScale(
          baseScale * (1 - bounceWave * 0.03),
          baseScale * (1 + bounceWave * 0.04),
        );

        // Subtle grassy footstep dust speck
        if (t - lastDustT > 0.26 && t < 0.92) {
          lastDustT = t;
          const puff = this.add
            .image(pos.x + Phaser.Math.Between(-5, 5), pos.y + 4, 'fx-puff')
            .setTint(0xd9f99d)
            .setScale(0.16)
            .setAlpha(0.45)
            .setDepth(isoDepth(visual.col, visual.row, 188));
          this.tweens.add({
            targets: puff,
            y: pos.y - 6,
            scale: 0.34,
            alpha: 0,
            duration: 360,
            onComplete: () => puff.destroy(),
          });
        }
      },
      onComplete: () => {
        visual.sprite.stop();
        visual.sprite.setFrame(0);
        visual.sprite.y = 6;
        visual.sprite.setAngle(0);
        visual.shadow.setScale(baseShadowX, baseShadowY);
        visual.isBusyAnimating = false;
        this.startAnimalBreathing(visual);
        this.scheduleAnimalAi(visual);
      },
    });
  }

  private playAnimalIdleEmote(visual: AnimalVisual): void {
    const isCow = visual.animalType === 'cow';
    visual.isBusyAnimating = true;
    visual.breatheTween?.stop();

    const animKey = isCow ? 'cow-graze' : 'chicken-peck';
    visual.sprite.play(animKey, true);

    // Emit tiny grass blades / grain crumbs near mouth/beak while eating
    const dir = visual.sprite.flipX ? -1 : 1;
    const crumbEvent = this.time.addEvent({
      delay: isCow ? 520 : 340,
      repeat: 2,
      callback: () => {
        if (!visual.container.visible) return;
        const fx = this.add
          .circle(
            visual.container.x + dir * (isCow ? 26 : 16) + Phaser.Math.Between(-4, 4),
            visual.container.y - 2,
            2.4,
            isCow ? 0x86efac : 0xfde68a,
            0.9,
          )
          .setDepth(isoDepth(visual.col, visual.row, 205));
        this.tweens.add({
          targets: fx,
          x: fx.x + dir * Phaser.Math.Between(6, 14),
          y: fx.y - Phaser.Math.Between(8, 16),
          alpha: 0,
          duration: 380,
          ease: 'Quad.easeOut',
          onComplete: () => fx.destroy(),
        });
      },
    });

    visual.sprite.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => {
      crumbEvent.remove(false);
      visual.sprite.setFrame(0);
      visual.isBusyAnimating = false;
      this.startAnimalBreathing(visual);
      this.scheduleAnimalAi(visual);
    });
  }

  private playAnimalExciteHop(slotIndex: number, intensity = 1): void {
    const visual = this.animalVisuals.get(slotIndex);
    if (!visual || !visual.container.visible) return;
    const isCow = visual.animalType === 'cow';
    const baseScale = this.getAnimalBaseScale(visual.animalType);
    const jump = Math.round((isCow ? 12 : 18) * intensity);

    visual.breatheTween?.stop();
    this.tweens.add({
      targets: visual.sprite,
      y: 6 - jump,
      scaleX: baseScale * 0.93,
      scaleY: baseScale * 1.12,
      duration: 145,
      yoyo: true,
      repeat: intensity >= 1 ? 1 : 0,
      ease: 'Back.easeOut',
      onComplete: () => {
        visual.sprite.y = 6;
        if (!visual.isBusyAnimating) {
          this.startAnimalBreathing(visual);
        } else {
          visual.sprite.setScale(baseScale);
        }
      },
    });
  }

  private showAnimalSpeech(slotIndex: number, text: string): void {
    const visual = this.animalVisuals.get(slotIndex);
    if (!visual || !visual.container.visible) return;

    visual.speechTimer?.remove(false);
    visual.speechBubble.setText(text).setVisible(true).setAlpha(0).setScale(0.7).setY(-64);
    this.tweens.add({
      targets: visual.speechBubble,
      y: -78,
      alpha: 1,
      scale: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });

    visual.speechTimer = this.time.delayedCall(1850, () => {
      this.tweens.add({
        targets: visual.speechBubble,
        alpha: 0,
        y: -86,
        duration: 240,
        onComplete: () => visual.speechBubble.setVisible(false),
      });
    });
  }

  private playAnimalReaction(
    slotIndex: number,
    animalType: string,
    kind: 'COLLECT' | 'FEED' | 'BUY',
    itemName?: string,
    quantity?: number,
    xpGained?: number,
  ): void {
    const visual = this.animalVisuals.get(slotIndex);
    if (!visual) return;

    const x = visual.container.x;
    const y = visual.container.y - 26;
    const isCow = animalType === 'cow';

    this.playAnimalExciteHop(slotIndex, 1.15);

    if (kind === 'FEED') {
      this.showAnimalSpeech(slotIndex, isCow ? 'Ngon quá! Bòò~ ♥' : 'Cục tác! Ngon ♥');
      this.spawnFloatingText(x, y - 16, '♥ ♥', '#fda4af', '14px');
    } else if (kind === 'BUY') {
      this.showAnimalSpeech(slotIndex, isCow ? 'Xin chào! Bòòò~ ♥' : 'Cục tác! Xin chào ♥');
      this.playPlotActionBurst(x, y, 'HARVEST');
    } else if (kind === 'COLLECT') {
      this.showAnimalSpeech(slotIndex, isCow ? 'Ùm bòò~ 🥛' : 'Cục tác! 🥚');
      this.playPlotActionBurst(x, y, 'HARVEST');
      if (itemName) {
        this.spawnFloatingText(x, y - 18, `+${quantity ?? 1} ${itemName}`, '#fef08a', '14px');
      }
      if (xpGained) {
        this.spawnFloatingText(x, y, `+${xpGained} XP`, '#86efac', '12px', 120);
      }
    }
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

      const wasHidden = !visual.container.visible;
      visual.container.setVisible(true);
      visual.shadow.setVisible(true);
      visual.animalType = animal.animalType;

      const isCow = animal.animalType === 'cow';
      const expectedSheet = isCow ? 'animal-cow-sheet' : 'animal-chicken-sheet';
      const baseScale = this.getAnimalBaseScale(animal.animalType);

      if (visual.sprite.texture.key !== expectedSheet) {
        visual.sprite.stop();
        visual.sprite.setTexture(expectedSheet, 0);
        visual.sprite.setScale(baseScale);
        visual.shadow.setScale(isCow ? 0.56 : 0.38, isCow ? 0.42 : 0.28);
        if (!visual.isBusyAnimating) {
          this.startAnimalBreathing(visual);
        }
      } else if (wasHidden) {
        visual.shadow.setScale(isCow ? 0.56 : 0.38, isCow ? 0.42 : 0.28);
        if (!visual.isBusyAnimating) {
          this.startAnimalBreathing(visual);
        }
      }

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
