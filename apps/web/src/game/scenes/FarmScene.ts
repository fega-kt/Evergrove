import Phaser from 'phaser';
import { computeCropProgress, PlotState, type FarmPlotDto } from '@happy-valley/shared';
import { CROPS_BY_ID } from '@happy-valley/game-data';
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

const PLOT_START_COL = 5;
const PLOT_START_ROW = 6;

export class FarmScene extends Phaser.Scene {
  private plotVisuals = new Map<number, PlotVisual>();
  private houseSprite!: Phaser.GameObjects.Image;
  private houseLabel!: Phaser.GameObjects.Text;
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

  constructor() {
    super({ key: 'FarmScene' });
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#9ed3e8');

    this.buildSkyBackdrop();
    this.buildIsometricMeadow();
    this.buildFarmhouse();
    this.buildFarmPlots();
    this.buildNpcsAndPlayer();
    this.buildTreesAndGate();
    this.spawnAmbientPollen();
    this.setupCameraControls();

    // Sync visuals with Zustand Single Source of Truth
    this.syncFromStore();
    this.unsubscribeStore = useGameStore.subscribe(() => {
      this.syncFromStore();
    });

    this.unbindInputLock = gameEventBus.on('input:lock', ({ locked }) => {
      this.inputLocked = locked;
    });

    // Tick once per second to animate crop growth progress bars & stages
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => this.refreshGrowingPlots(),
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.unsubscribeStore?.();
      this.unbindInputLock?.();
      this.chimneyTimer?.remove(false);
    });

    gameEventBus.emit('scene:ready', { sceneKey: 'FarmScene' });
  }

  private buildSkyBackdrop(): void {
    // Soft warm valley meadow halo behind the isometric island
    const center = gridToIso(6.5, 6.5);
    const halo = this.add.graphics().setDepth(-100);
    halo.fillStyle(0xc9e8c5, 0.45);
    halo.fillEllipse(center.x, center.y + 30, 2100, 1100);
    halo.fillStyle(0x95c77e, 0.35);
    halo.fillEllipse(center.x, center.y + 50, 1780, 920);
  }

  private buildIsometricMeadow(): void {
    const gridSize = 13;

    for (let row = 0; row < gridSize; row++) {
      for (let col = 0; col < gridSize; col++) {
        const { x, y } = gridToIso(col, row);

        const isMainPath =
          (row === 5 && col >= 4 && col <= 12) ||
          (col === 4 && row >= 4 && row <= 9);

        let key = (col + row) % 2 === 0 ? 'iso-grass-a' : 'iso-grass-b';
        if (isMainPath) {
          key = 'iso-path';
        } else if ((col * 7 + row * 13) % 9 === 0 && col < 11) {
          key = 'iso-grass-flower';
        }

        const tile = this.add
          .image(x, y, key)
          .setOrigin(0.5, 0.39)
          .setDepth(isoDepth(col, row, 0));

        // Allow strolling onto empty grass/path tiles
        if (isMainPath || col < PLOT_START_COL || row < PLOT_START_ROW) {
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

    // Center camera nicely on the heart of the farm
    const focus = gridToIso(6.1, 5.5);
    this.cameras.main.centerOn(focus.x, focus.y - 10);
    this.cameras.main.setZoom(0.9);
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
      .setDepth(isoDepth(col + 0.8, row + 0.8, 200));

    this.houseLabel = this.add
      .text(pos.x, pos.y - 224, 'Căn nhà cũ (Chưa sửa)', {
        fontFamily: 'system-ui, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#fef3c7',
        backgroundColor: '#292524cc',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(1000);

    // Gentle chimney smoke when repaired (aligned directly with brick chimney mouth)
    this.chimneyTimer = this.time.addEvent({
      delay: 750,
      loop: true,
      callback: () => {
        if (!useGameStore.getState().worldState.houseRepaired) return;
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

      // Gentle breeze sway on crops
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

        // Walk farmer right next to the clicked plot before performing tool action
        this.walkPlayerTo(col - 0.55, row + 0.35, () => {
          const latest = useGameStore.getState();
          if (latest.selectedTool !== 'INSPECT') {
            const beforeState = latest.plots.find((p) => p.plotIndex === plot.plotIndex)?.state;
            latest.applyPreviewToolOnPlot(plot.plotIndex);
            const afterState = useGameStore
              .getState()
              .plots.find((p) => p.plotIndex === plot.plotIndex)?.state;

            if (beforeState !== afterState) {
              this.playPlotActionBurst(pos.x, pos.y - 12, latest.selectedTool);
            }
          }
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
      label: string,
      col: number,
      row: number,
      hasQuestBadge: boolean,
    ) => {
      const pos = gridToIso(col, row);

      this.add
        .image(pos.x, pos.y + 4, 'soft-shadow')
        .setScale(0.55, 0.42)
        .setDepth(isoDepth(col, row, 185));

      const npc = this.add
        .image(pos.x, pos.y + 8, texture)
        .setOrigin(0.5, 0.92)
        .setScale(0.46)
        .setDepth(isoDepth(col, row, 200))
        .setInteractive({ useHandCursor: true });

      // Gentle cozy breathing scale animation
      this.tweens.add({
        targets: npc,
        scaleY: 0.476,
        scaleX: 0.454,
        duration: 1350,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });

      this.add
        .text(pos.x, pos.y - 104, label, {
          fontFamily: 'system-ui, sans-serif',
          fontSize: '12px',
          fontStyle: 'bold',
          color: '#fefce8',
          backgroundColor: '#1c1917d9',
          padding: { x: 8, y: 3 },
        })
        .setOrigin(0.5)
        .setDepth(950);

      if (hasQuestBadge) {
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
          .setDepth(960);

        this.tweens.add({
          targets: badge,
          y: pos.y - 137,
          duration: 750,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }

      npc.on('pointerover', () => {
        if (!this.inputLocked) npc.setTint(0xfffbeb);
      });
      npc.on('pointerout', () => npc.clearTint());
      npc.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
        if (this.inputLocked || pointer.rightButtonDown()) return;
        useGameStore.getState().openDialogue(npcId);
        gameEventBus.emit('npc:clicked', { npcId });
      });
    };

    createNpc('henry', 'npc-henry', 'Bác Henry', 4.3, 5.15, true);
    createNpc('mia', 'npc-mia', 'Mia', 9.65, 5.15, false);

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
      { col: 10.6, row: 1.8, scale: 0.6 },
      { col: 1.1, row: 7.4, scale: 0.58 },
      { col: 2.2, row: 10.6, scale: 0.64 },
      { col: 10.8, row: 9.8, scale: 0.6 },
      { col: 7.6, row: 11.1, scale: 0.52 },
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

    // Rustic locked wooden gate leading east to Happy Valley Village (Chapter 2)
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

    this.add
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
    const clampedRow = Phaser.Math.Clamp(targetRow, 2.2, 10.5);
    const startPos = gridToIso(this.playerCol, this.playerRow);
    const endPos = gridToIso(clampedCol, clampedRow);

    const dist = Phaser.Math.Distance.Between(startPos.x, startPos.y, endPos.x, endPos.y);
    if (dist < 10) {
      onArrive?.();
      return;
    }

    // Flip sprite horizontally based on movement direction (base art faces right)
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
        const nextZoom = Phaser.Math.Clamp(cam.zoom - deltaY * 0.001, 0.6, 1.8);
        cam.setZoom(nextZoom);
      },
    );
  }

  private syncFromStore(): void {
    const state = useGameStore.getState();

    // Update farmhouse world state (Old <-> Repaired)
    const expectedTexture = state.worldState.houseRepaired ? 'house-repaired' : 'house-damaged';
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
      state.worldState.houseRepaired ? 'Căn nhà trang trại (Đã sửa)' : 'Căn nhà cũ (Chưa sửa)',
    );

    for (const plot of state.plots) {
      this.renderPlot(plot, state.selectedPlotIndex === plot.plotIndex);
    }
  }

  private refreshGrowingPlots(): void {
    const state = useGameStore.getState();
    for (const plot of state.plots) {
      if (plot.state === PlotState.GROWING) {
        this.renderPlot(plot, state.selectedPlotIndex === plot.plotIndex);
      }
    }
  }

  private renderPlot(plot: FarmPlotDto, isSelected: boolean): void {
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
      const info = computeCropProgress(plot.plantedAt, plot.harvestableAt);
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
