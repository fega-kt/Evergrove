import Phaser from 'phaser';
import { ISO_HALF_H, ISO_HALF_W, ISO_TILE_H, ISO_TILE_W } from '../iso';

/**
 * Loads illustrated 2.5D sprites and paints seamless 2.5D isometric tiles,
 * raised soil beds, shadows, particles, and bespoke 2.5D crop stages.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload(): void {
    this.load.image('player-farmer', '/assets/sprites/player-farmer.png');
    this.load.image('npc-henry', '/assets/sprites/npc-henry.png');
    this.load.image('npc-mia', '/assets/sprites/npc-mia.png');
    this.load.image('npc-jack', '/assets/sprites/npc-jack.png');
    this.load.image('npc-luna', '/assets/sprites/npc-luna.png');
    this.load.image('house-damaged', '/assets/sprites/house-damaged.png');
    this.load.image('house-repaired', '/assets/sprites/house-repaired.png');
    this.load.image('barn-coop', '/assets/sprites/barn-coop.png');
    this.load.image('market-stall', '/assets/sprites/market-stall.png');
    this.load.image('forest-bridge', '/assets/sprites/forest-bridge.png');
    this.load.image('blacksmith-forge', '/assets/sprites/blacksmith-forge.png');
    this.load.image('festival-stage', '/assets/sprites/festival-stage.png');
    this.load.image('animal-chicken', '/assets/sprites/animal-chicken.png');
    this.load.image('animal-cow', '/assets/sprites/animal-cow.png');
    this.load.spritesheet('animal-chicken-sheet', '/assets/sprites/animal-chicken-sheet.png', {
      frameWidth: 192,
      frameHeight: 192,
    });
    this.load.spritesheet('animal-cow-sheet', '/assets/sprites/animal-cow-sheet.png', {
      frameWidth: 220,
      frameHeight: 220,
    });
    this.load.image('tree-oak', '/assets/sprites/tree-oak.png');
    this.load.image('village-gate', '/assets/sprites/village-gate.png');
  }

  create(): void {
    this.createIsometricGroundTiles();
    this.createIsometricPlotTextures();
    this.createCropTextures();
    this.createDecorationTextures();
    this.createFxTextures();
    this.createAnimalAnimations();
    this.scene.start('FarmScene');
  }

  private createAnimalAnimations(): void {
    if (!this.anims.exists('chicken-walk')) {
      this.anims.create({
        key: 'chicken-walk',
        frames: [
          { key: 'animal-chicken-sheet', frame: 1 },
          { key: 'animal-chicken-sheet', frame: 0 },
          { key: 'animal-chicken-sheet', frame: 2 },
          { key: 'animal-chicken-sheet', frame: 0 },
        ],
        frameRate: 7.5,
        repeat: -1,
      });
    }
    if (!this.anims.exists('chicken-peck')) {
      this.anims.create({
        key: 'chicken-peck',
        frames: [
          { key: 'animal-chicken-sheet', frame: 0 },
          { key: 'animal-chicken-sheet', frame: 3 },
          { key: 'animal-chicken-sheet', frame: 3 },
          { key: 'animal-chicken-sheet', frame: 0 },
          { key: 'animal-chicken-sheet', frame: 3 },
          { key: 'animal-chicken-sheet', frame: 0 },
        ],
        frameRate: 5,
        repeat: 0,
      });
    }
    if (!this.anims.exists('cow-walk')) {
      this.anims.create({
        key: 'cow-walk',
        frames: [
          { key: 'animal-cow-sheet', frame: 1 },
          { key: 'animal-cow-sheet', frame: 0 },
          { key: 'animal-cow-sheet', frame: 2 },
          { key: 'animal-cow-sheet', frame: 0 },
        ],
        frameRate: 5.5,
        repeat: -1,
      });
    }
    if (!this.anims.exists('cow-graze')) {
      this.anims.create({
        key: 'cow-graze',
        frames: [
          { key: 'animal-cow-sheet', frame: 0 },
          { key: 'animal-cow-sheet', frame: 3 },
          { key: 'animal-cow-sheet', frame: 3 },
          { key: 'animal-cow-sheet', frame: 3 },
          { key: 'animal-cow-sheet', frame: 3 },
          { key: 'animal-cow-sheet', frame: 0 },
        ],
        frameRate: 2.2,
        repeat: 0,
      });
    }
  }

  private drawIsoDiamond(
    g: Phaser.GameObjects.Graphics,
    cx: number,
    cy: number,
    hw: number,
    hh: number,
  ): void {
    g.beginPath();
    g.moveTo(cx, cy - hh);
    g.lineTo(cx + hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx - hw, cy);
    g.closePath();
  }

  private drawIsoBlock(
    g: Phaser.GameObjects.Graphics,
    topColor: number,
    leftSideColor: number,
    rightSideColor: number,
    strokeColor: number,
    depthPx: number,
  ): void {
    const cx = ISO_HALF_W;
    const cy = ISO_HALF_H;

    // Left bevel side
    g.fillStyle(leftSideColor, 1);
    g.beginPath();
    g.moveTo(cx - ISO_HALF_W, cy);
    g.lineTo(cx, cy + ISO_HALF_H);
    g.lineTo(cx, cy + ISO_HALF_H + depthPx);
    g.lineTo(cx - ISO_HALF_W, cy + depthPx);
    g.closePath();
    g.fillPath();

    // Right bevel side
    g.fillStyle(rightSideColor, 1);
    g.beginPath();
    g.moveTo(cx + ISO_HALF_W, cy);
    g.lineTo(cx, cy + ISO_HALF_H);
    g.lineTo(cx, cy + ISO_HALF_H + depthPx);
    g.lineTo(cx + ISO_HALF_W, cy + depthPx);
    g.closePath();
    g.fillPath();

    // Top diamond face
    g.fillStyle(topColor, 1);
    this.drawIsoDiamond(g, cx, cy, ISO_HALF_W, ISO_HALF_H);
    g.fillPath();

    g.lineStyle(1, strokeColor, 0.22);
    this.drawIsoDiamond(g, cx, cy, ISO_HALF_W, ISO_HALF_H);
    g.strokePath();
  }

  private createIsometricGroundTiles(): void {
    const blockH = ISO_TILE_H + 18;
    const g = this.add.graphics();

    // Sunlit grass A
    this.drawIsoBlock(g, 0x82bd57, 0x5c8f3d, 0x4b7832, 0x4f8333, 18);
    g.fillStyle(0x94cd66, 0.65);
    g.fillEllipse(44, 30, 14, 6);
    g.fillEllipse(84, 36, 12, 5);
    g.fillStyle(0x6da646, 0.65);
    g.fillRect(60, 22, 3, 5);
    g.fillRect(65, 24, 2, 4);
    g.generateTexture('iso-grass-a', ISO_TILE_W, blockH);
    g.clear();

    // Sunlit grass B (subtle variation)
    this.drawIsoBlock(g, 0x7ab451, 0x568739, 0x47712f, 0x4a7b30, 18);
    g.fillStyle(0x8dc660, 0.6);
    g.fillEllipse(56, 38, 16, 6);
    g.fillStyle(0x689e43, 0.6);
    g.fillRect(74, 24, 2, 5);
    g.fillRect(78, 25, 2, 4);
    g.generateTexture('iso-grass-b', ISO_TILE_W, blockH);
    g.clear();

    // Meadow wildflower grass
    this.drawIsoBlock(g, 0x84bf59, 0x5c8f3d, 0x4b7832, 0x4f8333, 18);
    const drawFlower = (fx: number, fy: number, petal: number) => {
      g.fillStyle(0x4b8532, 1);
      g.fillCircle(fx, fy + 2, 4);
      g.fillStyle(petal, 1);
      g.fillCircle(fx - 2, fy, 2.2);
      g.fillCircle(fx + 2, fy, 2.2);
      g.fillCircle(fx, fy - 2, 2.2);
      g.fillCircle(fx, fy + 2, 2.2);
      g.fillStyle(0xfacc15, 1);
      g.fillCircle(fx, fy, 1.8);
    };
    drawFlower(46, 30, 0xfffbeb);
    drawFlower(78, 36, 0xfef08a);
    drawFlower(64, 44, 0xfffbeb);
    g.generateTexture('iso-grass-flower', ISO_TILE_W, blockH);
    g.clear();

    // Warm cobblestone / sandy village path
    this.drawIsoBlock(g, 0xd9bd8c, 0xa88a5d, 0x8f734a, 0x9c7f54, 18);
    const stones = [
      { x: 52, y: 24, w: 18, h: 9, c: 0xcab082 },
      { x: 74, y: 30, w: 20, h: 10, c: 0xe6cda0 },
      { x: 46, y: 36, w: 16, h: 8, c: 0xe4caa0 },
      { x: 66, y: 42, w: 22, h: 10, c: 0xc5a87a },
      { x: 86, y: 36, w: 14, h: 7, c: 0xc8ac7e },
    ];
    for (const s of stones) {
      g.fillStyle(s.c, 0.9);
      g.fillEllipse(s.x, s.y, s.w, s.h);
      g.lineStyle(1, 0x8d6f47, 0.35);
      g.strokeEllipse(s.x, s.y, s.w, s.h);
    }
    g.generateTexture('iso-path', ISO_TILE_W, blockH);
    g.clear();

    // Lush deep mossy forest grass (Eastern Forest corner)
    this.drawIsoBlock(g, 0x569b5c, 0x3b7344, 0x2f5f38, 0x376d40, 18);
    g.fillStyle(0x6eb672, 0.55);
    g.fillEllipse(48, 30, 15, 6);
    g.fillEllipse(82, 38, 13, 5);
    g.fillStyle(0x2d5e37, 0.5);
    g.fillCircle(64, 34, 4);
    g.fillStyle(0xc4b5fd, 0.9);
    g.fillCircle(62, 32, 2);
    g.fillCircle(66, 33, 2);
    g.generateTexture('iso-forest-grass', ISO_TILE_W, blockH);
    g.clear();

    // Shimmering forest lake water tile
    this.drawIsoBlock(g, 0x38a3c7, 0x257796, 0x1e6480, 0x7dd3fc, 18);
    g.fillStyle(0x7dd3fc, 0.45);
    g.fillEllipse(52, 28, 22, 7);
    g.fillEllipse(76, 38, 18, 6);
    g.lineStyle(1.5, 0xe0f2fe, 0.7);
    g.beginPath();
    g.moveTo(42, 34);
    g.lineTo(58, 34);
    g.moveTo(68, 26);
    g.lineTo(82, 26);
    g.strokePath();
    g.generateTexture('iso-water', ISO_TILE_W, blockH);
    g.clear();

    g.destroy();
  }

  private createIsometricPlotTextures(): void {
    const w = 124;
    const h = 76;
    const cx = w / 2;
    const cy = 34;
    const hw = 56;
    const hh = 28;
    const depth = 11;
    const g = this.add.graphics();

    // Raised 2.5D tilled soil plot
    // Contact shadow
    g.fillStyle(0x2d4a1e, 0.35);
    this.drawIsoDiamond(g, cx, cy + depth + 2, hw + 3, hh + 2);
    g.fillPath();

    // Raised wooden/soil rim sides
    g.fillStyle(0x6e4425, 1);
    g.beginPath();
    g.moveTo(cx - hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx, cy + hh + depth);
    g.lineTo(cx - hw, cy + depth);
    g.closePath();
    g.fillPath();

    g.fillStyle(0x55331a, 1);
    g.beginPath();
    g.moveTo(cx + hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx, cy + hh + depth);
    g.lineTo(cx + hw, cy + depth);
    g.closePath();
    g.fillPath();

    // Rich dark soil top
    g.fillStyle(0x8e5c37, 1);
    this.drawIsoDiamond(g, cx, cy, hw, hh);
    g.fillPath();

    // Subtle wooden border highlight
    g.lineStyle(2.5, 0xa8764a, 0.9);
    this.drawIsoDiamond(g, cx, cy, hw - 1, hh - 1);
    g.strokePath();

    // Isometric plowed soil ridges
    g.lineStyle(3, 0x6b4123, 0.72);
    for (let i = -2; i <= 2; i++) {
      const offset = i * 9;
      g.beginPath();
      g.moveTo(cx - 26 + offset * 0.55, cy + offset * 0.45 - 6);
      g.lineTo(cx + 22 + offset * 0.55, cy + offset * 0.45 + 10);
      g.strokePath();
    }
    g.generateTexture('iso-plot-empty', w, h);
    g.clear();

    // Overgrown weeds 2.5D plot
    g.fillStyle(0x2d4a1e, 0.3);
    this.drawIsoDiamond(g, cx, cy + depth + 1, hw + 2, hh + 2);
    g.fillPath();

    g.fillStyle(0x635737, 1);
    g.beginPath();
    g.moveTo(cx - hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx, cy + hh + 8);
    g.lineTo(cx - hw, cy + 8);
    g.closePath();
    g.fillPath();

    g.fillStyle(0x4d4329, 1);
    g.beginPath();
    g.moveTo(cx + hw, cy);
    g.lineTo(cx, cy + hh);
    g.lineTo(cx, cy + hh + 8);
    g.lineTo(cx + hw, cy + 8);
    g.closePath();
    g.fillPath();

    g.fillStyle(0x7d8a4b, 1);
    this.drawIsoDiamond(g, cx, cy, hw, hh);
    g.fillPath();

    // 3D weed bushes, pebbles & twigs
    const drawWeedClump = (wx: number, wy: number, r: number) => {
      g.fillStyle(0x3f6327, 1);
      g.fillCircle(wx, wy + 2, r);
      g.fillStyle(0x5b8a36, 1);
      g.fillCircle(wx - 3, wy - 2, r * 0.85);
      g.fillCircle(wx + 4, wy - 1, r * 0.78);
      g.fillStyle(0x8bc152, 1);
      g.fillTriangle(wx - 2, wy - 1, wx, wy - r - 6, wx + 2, wy - 1);
      g.fillTriangle(wx - 6, wy + 1, wx - 9, wy - r - 2, wx - 2, wy + 1);
      g.fillTriangle(wx + 2, wy + 1, wx + 8, wy - r - 2, wx + 6, wy + 1);
    };
    drawWeedClump(cx - 16, cy - 2, 10);
    drawWeedClump(cx + 14, cy - 4, 11);
    drawWeedClump(cx - 2, cy + 8, 12);
    // Little grey stone
    g.fillStyle(0x9ca3af, 1);
    g.fillEllipse(cx + 22, cy + 6, 12, 7);
    g.fillStyle(0xd1d5db, 0.8);
    g.fillEllipse(cx + 20, cy + 4, 6, 3);
    g.generateTexture('iso-plot-weeds', w, h);
    g.clear();

    // Hover / selection golden diamond glow
    g.lineStyle(4, 0xfde047, 0.95);
    this.drawIsoDiamond(g, cx, cy, hw + 2, hh + 2);
    g.strokePath();
    g.fillStyle(0xfef08a, 0.16);
    this.drawIsoDiamond(g, cx, cy, hw + 1, hh + 1);
    g.fillPath();
    g.generateTexture('iso-plot-highlight', w, h);
    g.destroy();
  }

  private createCropTextures(): void {
    const w = 96;
    const h = 96;
    const cx = 48;
    const baseY = 66;
    const g = this.add.graphics();

    // Stage 0: freshly sown seeds in mounded soil
    const mounds = [
      { x: cx - 16, y: baseY - 4 },
      { x: cx + 14, y: baseY - 6 },
      { x: cx, y: baseY + 6 },
    ];
    for (const m of mounds) {
      g.fillStyle(0x5b351b, 1);
      g.fillEllipse(m.x, m.y, 18, 9);
      g.fillStyle(0xe5c07b, 1);
      g.fillEllipse(m.x - 3, m.y - 2, 5, 3);
      g.fillEllipse(m.x + 3, m.y - 1, 5, 3);
    }
    g.generateTexture('crop-stage-0', w, h);
    g.clear();

    // Stage 1: cute bright green sprouts
    for (const m of mounds) {
      g.fillStyle(0x5b351b, 0.85);
      g.fillEllipse(m.x, m.y + 1, 16, 7);
      g.fillStyle(0x4c9a2a, 1);
      g.fillRect(m.x - 1.5, m.y - 11, 3, 12);
      g.fillStyle(0x7ed957, 1);
      g.fillEllipse(m.x - 6, m.y - 11, 11, 6);
      g.fillEllipse(m.x + 6, m.y - 12, 11, 6);
      g.lineStyle(1.5, 0x2f6818, 0.8);
      g.strokeEllipse(m.x - 6, m.y - 11, 11, 6);
      g.strokeEllipse(m.x + 6, m.y - 12, 11, 6);
    }
    g.generateTexture('crop-stage-1', w, h);
    g.clear();

    // Stage 2: lush mid-growth leafy plants
    for (const m of mounds) {
      g.fillStyle(0x2d5e1e, 0.45);
      g.fillEllipse(m.x, m.y + 2, 24, 11);
      g.fillStyle(0x3f8f29, 1);
      g.fillCircle(m.x - 7, m.y - 9, 9);
      g.fillCircle(m.x + 7, m.y - 9, 9);
      g.fillStyle(0x65be42, 1);
      g.fillCircle(m.x, m.y - 15, 10);
      g.fillStyle(0x8ee063, 0.85);
      g.fillCircle(m.x - 2, m.y - 18, 5);
    }
    g.generateTexture('crop-stage-2', w, h);
    g.clear();

    // Bespoke Stage 3 ripe 2.5D crops
    // 1) Wheat — golden sunlit wheat sheaves
    const wheatSpots = [
      { x: cx - 17, y: baseY - 3 },
      { x: cx + 15, y: baseY - 5 },
      { x: cx, y: baseY + 5 },
      { x: cx - 2, y: baseY - 12 },
    ];
    for (const s of wheatSpots) {
      g.fillStyle(0x4b6b28, 0.4);
      g.fillEllipse(s.x, s.y + 3, 20, 8);
      g.lineStyle(3, 0xc89b2d, 1);
      g.beginPath();
      g.moveTo(s.x, s.y + 2);
      g.lineTo(s.x - 5, s.y - 26);
      g.moveTo(s.x, s.y + 2);
      g.lineTo(s.x + 5, s.y - 25);
      g.moveTo(s.x, s.y + 2);
      g.lineTo(s.x, s.y - 31);
      g.strokePath();
      g.fillStyle(0xf6c945, 1);
      g.fillEllipse(s.x - 6, s.y - 26, 7, 13);
      g.fillEllipse(s.x + 6, s.y - 25, 7, 13);
      g.fillStyle(0xffe066, 1);
      g.fillEllipse(s.x, s.y - 31, 8, 15);
      g.lineStyle(1.2, 0x926213, 0.8);
      g.strokeEllipse(s.x, s.y - 31, 8, 15);
    }
    g.generateTexture('crop-ripe-wheat', w, h);
    g.clear();

    // 2) Carrot — plump orange carrots peeking out with leafy green plumes
    for (const m of mounds) {
      g.fillStyle(0x4d2d16, 0.55);
      g.fillEllipse(m.x, m.y + 2, 22, 10);
      // Leaf plumes
      g.fillStyle(0x3f9128, 1);
      g.fillEllipse(m.x - 8, m.y - 17, 10, 16);
      g.fillEllipse(m.x + 8, m.y - 17, 10, 16);
      g.fillStyle(0x69c746, 1);
      g.fillEllipse(m.x, m.y - 21, 10, 18);
      // Orange carrot crown peeking from soil
      g.fillStyle(0xf97316, 1);
      g.fillEllipse(m.x, m.y - 4, 15, 13);
      g.fillStyle(0xfdba74, 0.8);
      g.fillEllipse(m.x - 3, m.y - 7, 5, 4);
      g.lineStyle(1.5, 0x9a3412, 0.85);
      g.strokeEllipse(m.x, m.y - 4, 15, 13);
    }
    g.generateTexture('crop-ripe-carrot', w, h);
    g.clear();

    // 3) Potato — leafy vines with golden earthy potatoes at base
    for (const m of mounds) {
      g.fillStyle(0x3f8a29, 1);
      g.fillCircle(m.x - 7, m.y - 12, 10);
      g.fillCircle(m.x + 7, m.y - 11, 10);
      g.fillStyle(0x65be42, 1);
      g.fillCircle(m.x, m.y - 18, 10);
      g.fillStyle(0xfffbeb, 1);
      g.fillCircle(m.x + 2, m.y - 20, 3);
      g.fillStyle(0xd4a373, 1);
      g.fillEllipse(m.x - 6, m.y, 13, 9);
      g.fillEllipse(m.x + 6, m.y + 2, 12, 8);
      g.lineStyle(1.5, 0x7c4d25, 0.85);
      g.strokeEllipse(m.x - 6, m.y, 13, 9);
      g.strokeEllipse(m.x + 6, m.y + 2, 12, 8);
    }
    g.generateTexture('crop-ripe-potato', w, h);
    g.clear();

    // 4) Tomato — lush green bush with glossy red tomatoes
    for (const m of mounds) {
      g.fillStyle(0x7c4a26, 1);
      g.fillRect(m.x - 2, m.y - 30, 4, 30);
      g.fillStyle(0x337d24, 1);
      g.fillCircle(m.x - 8, m.y - 14, 10);
      g.fillCircle(m.x + 8, m.y - 14, 10);
      g.fillStyle(0x52a838, 1);
      g.fillCircle(m.x, m.y - 22, 11);
      const drawTomato = (tx: number, ty: number) => {
        g.fillStyle(0xdc2626, 1);
        g.fillCircle(tx, ty, 5.5);
        g.fillStyle(0xfca5a5, 0.85);
        g.fillCircle(tx - 1.5, ty - 1.8, 1.8);
        g.lineStyle(1.2, 0x7f1d1d, 0.85);
        g.strokeCircle(tx, ty, 5.5);
      };
      drawTomato(m.x - 6, m.y - 12);
      drawTomato(m.x + 6, m.y - 16);
      drawTomato(m.x, m.y - 24);
    }
    g.generateTexture('crop-ripe-tomato', w, h);
    g.clear();

    // 5) Corn — tall stalks with golden cobs
    for (const m of mounds) {
      g.fillStyle(0x3e8c28, 1);
      g.fillRect(m.x - 3, m.y - 34, 6, 35);
      g.fillEllipse(m.x - 10, m.y - 18, 14, 6);
      g.fillEllipse(m.x + 10, m.y - 22, 14, 6);
      g.fillStyle(0xfacc15, 1);
      g.fillEllipse(m.x + 4, m.y - 20, 8, 15);
      g.fillStyle(0xfef08a, 0.85);
      g.fillEllipse(m.x + 3, m.y - 22, 3, 9);
      g.lineStyle(1.3, 0x854d0e, 0.85);
      g.strokeEllipse(m.x + 4, m.y - 20, 8, 15);
    }
    g.generateTexture('crop-ripe-corn', w, h);
    g.clear();

    // 6) Strawberry — berry bush with ruby berries & tiny white blossoms
    for (const m of mounds) {
      g.fillStyle(0x2f7d22, 1);
      g.fillCircle(m.x - 8, m.y - 9, 9);
      g.fillCircle(m.x + 8, m.y - 9, 9);
      g.fillStyle(0x4ea836, 1);
      g.fillCircle(m.x, m.y - 15, 10);
      const drawBerry = (bx: number, by: number) => {
        g.fillStyle(0xe11d48, 1);
        g.fillEllipse(bx, by, 8, 10);
        g.fillStyle(0xfef08a, 0.9);
        g.fillCircle(bx - 1.5, by, 0.9);
        g.fillCircle(bx + 1.5, by + 2, 0.9);
        g.lineStyle(1.2, 0x881337, 0.8);
        g.strokeEllipse(bx, by, 8, 10);
      };
      drawBerry(m.x - 6, m.y - 7);
      drawBerry(m.x + 6, m.y - 8);
      drawBerry(m.x, m.y - 16);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(m.x - 3, m.y - 19, 2.5);
    }
    g.generateTexture('crop-ripe-strawberry', w, h);
    g.clear();

    // 7) Lavender — fragrant violet flower spikes
    for (const m of mounds) {
      g.fillStyle(0x2f6835, 1);
      g.fillEllipse(m.x, m.y + 1, 20, 9);
      g.lineStyle(2.5, 0x4d8a55, 1);
      g.beginPath();
      g.moveTo(m.x - 6, m.y);
      g.lineTo(m.x - 9, m.y - 24);
      g.moveTo(m.x, m.y);
      g.lineTo(m.x, m.y - 29);
      g.moveTo(m.x + 6, m.y);
      g.lineTo(m.x + 9, m.y - 23);
      g.strokePath();

      const drawSpike = (sx: number, sy: number) => {
        g.fillStyle(0x7c3aed, 1);
        g.fillEllipse(sx, sy, 6, 13);
        g.fillStyle(0xc4b5fd, 0.9);
        g.fillCircle(sx - 1, sy - 3, 2.2);
        g.fillCircle(sx + 1, sy + 1, 2);
        g.lineStyle(1, 0x4c1d95, 0.8);
        g.strokeEllipse(sx, sy, 6, 13);
      };
      drawSpike(m.x - 9, m.y - 24);
      drawSpike(m.x, m.y - 29);
      drawSpike(m.x + 9, m.y - 23);
    }
    g.generateTexture('crop-ripe-lavender', w, h);
    g.clear();

    // 8) Blueberry — lush forest shrub with glossy sapphire berries
    for (const m of mounds) {
      g.fillStyle(0x25663a, 1);
      g.fillCircle(m.x - 8, m.y - 10, 10);
      g.fillCircle(m.x + 8, m.y - 10, 10);
      g.fillStyle(0x3a8d54, 1);
      g.fillCircle(m.x, m.y - 17, 11);
      const drawBlueberry = (bx: number, by: number) => {
        g.fillStyle(0x2563eb, 1);
        g.fillCircle(bx, by, 4.3);
        g.fillStyle(0x93c5fd, 0.9);
        g.fillCircle(bx - 1.3, by - 1.3, 1.5);
        g.lineStyle(1.1, 0x1e3a8a, 0.85);
        g.strokeCircle(bx, by, 4.3);
      };
      drawBlueberry(m.x - 7, m.y - 9);
      drawBlueberry(m.x + 7, m.y - 10);
      drawBlueberry(m.x - 1, m.y - 18);
      drawBlueberry(m.x + 4, m.y - 16);
      drawBlueberry(m.x - 3, m.y - 12);
    }
    g.generateTexture('crop-ripe-blueberry', w, h);
    g.clear();

    g.destroy();
  }

  private createDecorationTextures(): void {
    const g = this.add.graphics();

    // 1) Festival Lantern post
    g.fillStyle(0x78350f, 1);
    g.fillRect(28, 22, 8, 52);
    g.fillRect(22, 22, 22, 5);
    g.fillStyle(0xfef08a, 0.35);
    g.fillCircle(42, 39, 18);
    g.fillStyle(0xf59e0b, 1);
    g.fillEllipse(42, 38, 18, 22);
    g.fillStyle(0xfef3c7, 0.9);
    g.fillEllipse(42, 38, 9, 14);
    g.lineStyle(2, 0x92400e, 0.9);
    g.strokeEllipse(42, 38, 18, 22);
    g.generateTexture('deco-lantern', 64, 80);
    g.clear();

    // 2) Harvest Flower Arch
    g.lineStyle(9, 0x7c4a26, 1);
    g.beginPath();
    g.arc(64, 78, 42, Math.PI, 0, false);
    g.strokePath();
    g.fillStyle(0x7c4a26, 1);
    g.fillRect(18, 76, 9, 34);
    g.fillRect(101, 76, 9, 34);
    const blossoms = [
      { x: 26, y: 64, c: 0xf472b6 },
      { x: 38, y: 46, c: 0xfacc15 },
      { x: 64, y: 36, c: 0xfb7185 },
      { x: 90, y: 46, c: 0xc084fc },
      { x: 102, y: 64, c: 0xf472b6 },
    ];
    for (const b of blossoms) {
      g.fillStyle(0x22c55e, 1);
      g.fillCircle(b.x, b.y + 3, 9);
      g.fillStyle(b.c, 1);
      g.fillCircle(b.x, b.y, 7);
      g.fillStyle(0xfef9c3, 1);
      g.fillCircle(b.x, b.y, 2.5);
    }
    g.generateTexture('deco-flower-arch', 128, 118);
    g.clear();

    // 3) Valley Stone Fountain
    g.fillStyle(0x94a3b8, 1);
    g.fillEllipse(56, 68, 86, 36);
    g.lineStyle(3, 0x475569, 0.9);
    g.strokeEllipse(56, 68, 86, 36);
    g.fillStyle(0x38bdf8, 0.92);
    g.fillEllipse(56, 64, 72, 26);
    g.fillStyle(0xcbd5e1, 1);
    g.fillRect(48, 36, 16, 28);
    g.fillEllipse(56, 38, 34, 14);
    g.fillStyle(0xe0f2fe, 0.9);
    g.fillCircle(56, 24, 6);
    g.fillCircle(44, 34, 4);
    g.fillCircle(68, 34, 4);
    g.generateTexture('deco-fountain', 112, 96);
    g.clear();

    // 4) Mini Wooden Windmill
    g.fillStyle(0x9a5b32, 1);
    g.fillTriangle(48, 22, 26, 102, 70, 102);
    g.lineStyle(2, 0x5c3317, 0.9);
    g.strokeTriangle(48, 22, 26, 102, 70, 102);
    g.fillStyle(0xfef3c7, 0.9);
    g.fillRect(42, 78, 12, 22);
    // Blades
    g.lineStyle(5, 0xfde68a, 1);
    g.beginPath();
    g.moveTo(16, 16);
    g.lineTo(80, 64);
    g.moveTo(80, 16);
    g.lineTo(16, 64);
    g.strokePath();
    g.fillStyle(0xb45309, 1);
    g.fillCircle(48, 40, 7);
    g.generateTexture('deco-windmill', 96, 112);

    g.destroy();
  }

  private createFxTextures(): void {
    const g = this.add.graphics();

    // Soft elliptical shadow
    g.fillStyle(0x1f3615, 0.34);
    g.fillEllipse(64, 32, 112, 48);
    g.fillStyle(0x1f3615, 0.2);
    g.fillEllipse(64, 32, 126, 58);
    g.generateTexture('soft-shadow', 128, 64);
    g.clear();

    // Golden sparkle star
    g.fillStyle(0xfef08a, 1);
    g.fillCircle(12, 12, 4);
    g.fillStyle(0xffffff, 0.95);
    g.fillRect(11, 2, 2, 20);
    g.fillRect(2, 11, 20, 2);
    g.generateTexture('fx-sparkle', 24, 24);
    g.clear();

    // Soft puff (chimney smoke & soil dust)
    g.fillStyle(0xffffff, 0.72);
    g.fillCircle(16, 16, 13);
    g.fillStyle(0xffffff, 0.4);
    g.fillCircle(16, 16, 16);
    g.generateTexture('fx-puff', 32, 32);
    g.destroy();
  }
}
