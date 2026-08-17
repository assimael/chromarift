import Phaser from "phaser";
import { COLORS, cssColor, findMix } from "../utils/ColorMath";
import { MAX_SLOTS, type ColorSystem } from "../mechanics/ColorSystem";

/** Interface : slots chromatiques, saturation, avancée du Gris, objectif. */
export class Hud {
  private readonly scene: Phaser.Scene;
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly mixHint: Phaser.GameObjects.Text;
  private readonly objective: Phaser.GameObjects.Text;
  private readonly grayLabel: Phaser.GameObjects.Text;
  private readonly toastText: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const width = scene.scale.width;

    this.graphics = scene.add.graphics().setScrollFactor(0).setDepth(910);

    for (let i = 0; i < MAX_SLOTS; i++) {
      this.labels.push(
        scene.add
          .text(34 + i * 128, 62, "", {
            fontFamily: "Georgia, serif",
            fontSize: "15px",
            color: "#cfc9de",
          })
          .setScrollFactor(0)
          .setDepth(911),
      );
    }

    this.mixHint = scene.add
      .text(34, 96, "", {
        fontFamily: "Georgia, serif",
        fontSize: "16px",
        color: "#ffffff",
      })
      .setScrollFactor(0)
      .setDepth(911);

    this.objective = scene.add
      .text(width / 2, 26, "", {
        fontFamily: "Georgia, serif",
        fontSize: "19px",
        color: "#efeaf9",
      })
      .setOrigin(0.5, 0)
      .setScrollFactor(0)
      .setDepth(911);

    this.grayLabel = scene.add
      .text(width - 34, 24, "LE GRIS", {
        fontFamily: "Georgia, serif",
        fontSize: "15px",
        color: "#b9b6c4",
      })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(911);

    this.toastText = scene.add
      .text(width / 2, 84, "", {
        fontFamily: "Georgia, serif",
        fontSize: "22px",
        color: "#ffffff",
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(912)
      .setAlpha(0);
  }

  toast(message: string, color = "#ffffff"): void {
    this.toastText.setText(message).setColor(color).setAlpha(1);
    this.scene.tweens.killTweensOf(this.toastText);
    this.scene.tweens.add({
      targets: this.toastText,
      alpha: 0,
      delay: 1200,
      duration: 700,
    });
  }

  setObjective(text: string): void {
    this.objective.setText(text);
  }

  update(colors: ColorSystem, grayProgress: number): void {
    const g = this.graphics;
    g.clear();

    for (let i = 0; i < MAX_SLOTS; i++) {
      const x = 34 + i * 128;
      const slot = colors.all[i];
      g.lineStyle(2, slot ? COLORS[slot.key].hex : 0x4b4757, 0.9);
      g.strokeRoundedRect(x, 30, 112, 26, 6);
      if (slot) {
        g.fillStyle(COLORS[slot.key].hex, 0.85);
        g.fillRoundedRect(x + 2, 32, 108 * slot.charge, 22, 5);
        this.labels[i].setText(
          `${i + 1} · ${COLORS[slot.key].label}${slot.mixed ? " (instable)" : ""}`,
        );
        this.labels[i].setColor(cssColor(COLORS[slot.key].hex));
      } else {
        this.labels[i].setText(`${i + 1} · —`);
        this.labels[i].setColor("#5d5870");
      }
      if (slot && i === colors.activeIndex) {
        g.lineStyle(2, 0xffffff, 0.95);
        g.strokeRoundedRect(x - 4, 26, 120, 34, 8);
      }
    }

    const rule =
      colors.all.length >= 2 ? findMix(colors.all.map((slot) => slot.key)) : null;
    if (rule) {
      this.mixHint.setText(`Q → ${rule.description}`);
      this.mixHint.setColor(cssColor(COLORS[rule.result].hex));
    } else if (colors.all.length >= 2) {
      this.mixHint.setText("Q → ce mélange ne tisse rien");
      this.mixHint.setColor("#7d7791");
    } else {
      this.mixHint.setText("");
    }

    const width = this.scene.scale.width;
    g.lineStyle(2, 0x6d6a78, 0.9);
    g.strokeRoundedRect(width - 234, 46, 200, 14, 4);
    g.fillStyle(0xb9b6c4, 0.9);
    g.fillRoundedRect(width - 232, 48, 196 * grayProgress, 10, 3);
    this.grayLabel.setAlpha(0.6 + grayProgress * 0.4);
  }
}
