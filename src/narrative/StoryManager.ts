import Phaser from "phaser";
import storyData from "./story_data.json";

interface StoryData {
  fragments: Record<string, string[]>;
  guardianAwake: Record<string, string[]>;
  grayVoices: string[];
  gameOver: string[];
  ending: string[];
}

const DATA = storyData as StoryData;

/**
 * Fragments d'histoire atmosphériques : panneau manuscrit en bas d'écran,
 * effet machine à écrire, file d'attente non bloquante.
 */
export class StoryManager {
  private readonly scene: Phaser.Scene;
  private readonly panel: Phaser.GameObjects.Container;
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly text: Phaser.GameObjects.Text;
  private readonly seen = new Set<string>();
  private queue: string[] = [];
  private typing = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    const width = scene.scale.width;
    const height = scene.scale.height;

    this.bg = scene.add
      .rectangle(0, 0, Math.min(880, width - 80), 96, 0x0a0710, 0.72)
      .setStrokeStyle(1, 0xffffff, 0.16);
    this.text = scene.add
      .text(0, 0, "", {
        fontFamily: "Georgia, 'Iowan Old Style', serif",
        fontSize: "21px",
        color: "#f6f2ff",
        align: "center",
        wordWrap: { width: Math.min(820, width - 140) },
      })
      .setOrigin(0.5);

    this.panel = scene.add
      .container(width / 2, height - 92, [this.bg, this.text])
      .setDepth(900)
      .setScrollFactor(0)
      .setAlpha(0);
  }

  get element(): Phaser.GameObjects.Container {
    return this.panel;
  }

  hasSeen(id: string): boolean {
    return this.seen.has(id);
  }

  /** Joue un fragment identifié (une seule fois). */
  trigger(id: string): boolean {
    if (this.seen.has(id)) return false;
    const lines = DATA.fragments[id];
    if (!lines) return false;
    this.seen.add(id);
    this.say(lines);
    return true;
  }

  guardianAwake(domainId: string): void {
    this.say(DATA.guardianAwake[domainId] ?? []);
  }

  grayVoice(): void {
    const voices = DATA.grayVoices;
    this.say([Phaser.Utils.Array.GetRandom(voices)]);
  }

  static gameOverLines(): string[] {
    return DATA.gameOver;
  }

  static endingLines(): string[] {
    return DATA.ending;
  }

  say(lines: string[]): void {
    if (lines.length === 0) return;
    this.queue.push(...lines);
    if (!this.typing) this.next();
  }

  private next(): void {
    const line = this.queue.shift();
    if (line === undefined) {
      this.typing = false;
      this.scene.tweens.add({
        targets: this.panel,
        alpha: 0,
        duration: 420,
      });
      return;
    }
    this.typing = true;
    this.scene.tweens.add({ targets: this.panel, alpha: 1, duration: 220 });
    this.text.setText("");
    let index = 0;
    const timer = this.scene.time.addEvent({
      delay: 22,
      repeat: line.length - 1,
      callback: () => {
        index += 1;
        this.text.setText(line.slice(0, index));
        this.bg.setSize(this.bg.width, Math.max(96, this.text.height + 44));
        if (index >= line.length) {
          timer.remove();
          this.scene.time.delayedCall(
            1400 + line.length * 26,
            () => this.next(),
          );
        }
      },
    });
  }
}
