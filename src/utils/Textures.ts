import Phaser from "phaser";

/**
 * Tout l'art du prototype est généré par le code : aucune image externe.
 * Les textures sont blanches afin d'être teintées par le système de couleurs.
 */

function radialTexture(
  scene: Phaser.Scene,
  key: string,
  size: number,
  stops: Array<[number, string]>,
): void {
  if (scene.textures.exists(key)) return;
  const canvasTexture = scene.textures.createCanvas(key, size, size);
  if (!canvasTexture) return;
  const ctx = canvasTexture.getContext();
  const gradient = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2,
  );
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  canvasTexture.refresh();
}

function shapeTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (g: Phaser.GameObjects.Graphics) => void,
): void {
  if (scene.textures.exists(key)) return;
  const g = scene.make.graphics({ x: 0, y: 0 }, false);
  draw(g);
  g.generateTexture(key, width, height);
  g.destroy();
}

export function buildTextures(scene: Phaser.Scene): void {
  // Bloc blanc universel : plateformes, murs, barres d'UI (étiré + teinté).
  shapeTexture(scene, "pixel", 8, 8, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, 0, 8, 8);
  });

  // Auras et particules
  radialTexture(scene, "aura", 256, [
    [0, "rgba(255,255,255,0.95)"],
    [0.35, "rgba(255,255,255,0.35)"],
    [0.7, "rgba(255,255,255,0.10)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  radialTexture(scene, "spark", 32, [
    [0, "rgba(255,255,255,1)"],
    [0.45, "rgba(255,255,255,0.6)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  radialTexture(scene, "haze", 512, [
    [0, "rgba(255,255,255,0.5)"],
    [0.6, "rgba(255,255,255,0.14)"],
    [1, "rgba(255,255,255,0)"],
  ]);

  // Iris : silhouette translucide en goutte de lumière
  shapeTexture(scene, "iris-body", 30, 44, (g) => {
    g.fillStyle(0xffffff, 0.92);
    g.beginPath();
    g.moveTo(15, 0);
    g.lineTo(28, 20);
    g.lineTo(22, 40);
    g.lineTo(8, 40);
    g.lineTo(2, 20);
    g.closePath();
    g.fillPath();
    g.fillStyle(0xffffff, 1);
    g.fillCircle(15, 16, 7);
  });

  // Cristal / fleur : source de couleur
  shapeTexture(scene, "crystal", 34, 46, (g) => {
    g.fillStyle(0xffffff, 1);
    g.beginPath();
    g.moveTo(17, 0);
    g.lineTo(32, 18);
    g.lineTo(17, 45);
    g.lineTo(2, 18);
    g.closePath();
    g.fillPath();
  });

  // Prisme réfracteur
  shapeTexture(scene, "prism", 46, 46, (g) => {
    g.fillStyle(0xffffff, 0.85);
    g.beginPath();
    g.moveTo(23, 1);
    g.lineTo(45, 42);
    g.lineTo(1, 42);
    g.closePath();
    g.fillPath();
    g.lineStyle(2, 0xffffff, 1);
    g.strokePath();
  });

  // Serrure chromatique
  shapeTexture(scene, "lock", 48, 48, (g) => {
    g.lineStyle(5, 0xffffff, 1);
    g.strokeCircle(24, 24, 18);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(24, 24, 6);
  });

  // Créature figée par le Gris (salamandre stylisée)
  shapeTexture(scene, "creature", 60, 40, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(30, 24, 46, 20);
    g.fillCircle(50, 18, 9);
    g.fillTriangle(6, 22, 0, 6, 16, 18);
    g.fillRect(14, 30, 5, 10);
    g.fillRect(40, 30, 5, 10);
  });

  // Gardien de couleur : mandala
  shapeTexture(scene, "guardian", 140, 140, (g) => {
    g.lineStyle(4, 0xffffff, 0.9);
    g.strokeCircle(70, 70, 62);
    g.strokeCircle(70, 70, 44);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(70, 70, 22);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.fillCircle(70 + Math.cos(a) * 52, 70 + Math.sin(a) * 52, 7);
    }
  });

  // Feuille de liane (effet vert)
  shapeTexture(scene, "leaf", 26, 26, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillEllipse(13, 13, 24, 12);
  });

  // Faisceau projeté
  shapeTexture(scene, "beam", 22, 22, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillCircle(11, 11, 8);
  });

  // Éclat de cristal fissuré
  shapeTexture(scene, "shard", 24, 24, (g) => {
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(12, 0, 24, 20, 0, 16);
  });
}
