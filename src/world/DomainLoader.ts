import Phaser from "phaser";
import scarlet from "./domains/scarlet.json";
import amber from "./domains/amber.json";
import sapphire from "./domains/sapphire.json";
import type { DomainDef, WorldObjectDef } from "./types";
import { COLORS, shade, type ColorKey } from "../utils/ColorMath";
import { GrayCreature } from "../entities/GrayCreature";
import { ColorGuardian } from "../entities/ColorGuardian";

export const DOMAINS: Record<string, DomainDef> = {
  scarlet: scarlet as unknown as DomainDef,
  amber: amber as unknown as DomainDef,
  sapphire: sapphire as unknown as DomainDef,
};

export interface StoryTrigger {
  x: number;
  y: number;
  id: string;
  fired: boolean;
}

export interface WorldRefs {
  domain: DomainDef;
  solids: Phaser.Physics.Arcade.StaticGroup;
  lifts: Phaser.Physics.Arcade.Group;
  membranes: Phaser.Physics.Arcade.StaticGroup;
  sources: Phaser.Physics.Arcade.StaticGroup;
  creatures: Phaser.Physics.Arcade.StaticGroup;
  locks: Phaser.Physics.Arcade.StaticGroup;
  gates: Phaser.Physics.Arcade.Image[];
  guardian: ColorGuardian | null;
  exit: Phaser.GameObjects.Sprite | null;
  storyTriggers: StoryTrigger[];
  prismDefs: Array<{ x: number; y: number; spin: 1 | -1 }>;
}

function hexNumber(css: string): number {
  return Phaser.Display.Color.HexStringToColor(css).color;
}

/** Ciel dégradé + montagnes en parallaxe, générés par le code. */
function buildBackground(scene: Phaser.Scene, domain: DomainDef): void {
  const key = `sky-${domain.id}`;
  if (!scene.textures.exists(key)) {
    const canvas = scene.textures.createCanvas(key, 8, 512);
    if (canvas) {
      const ctx = canvas.getContext();
      const gradient = ctx.createLinearGradient(0, 0, 0, 512);
      gradient.addColorStop(0, domain.sky[0]);
      gradient.addColorStop(1, domain.sky[1]);
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, 8, 512);
      canvas.refresh();
    }
  }

  scene.add
    .image(0, 0, key)
    .setOrigin(0)
    .setDisplaySize(scene.scale.width, scene.scale.height)
    .setScrollFactor(0)
    .setDepth(-40);

  const accent = hexNumber(domain.accent);
  const layers: Array<{ factor: number; height: number; alpha: number; tint: number }> = [
    { factor: 0.15, height: 300, alpha: 0.5, tint: shade(accent, -0.72) },
    { factor: 0.35, height: 220, alpha: 0.55, tint: shade(accent, -0.55) },
    { factor: 0.6, height: 150, alpha: 0.6, tint: shade(accent, -0.35) },
  ];

  layers.forEach((layer, index) => {
    const g = scene.add.graphics();
    g.fillStyle(layer.tint, layer.alpha);
    const base = domain.height - 20;
    const step = 260 - index * 60;
    g.beginPath();
    g.moveTo(-400, base);
    for (let x = -400; x <= domain.width + 600; x += step) {
      const peak =
        base -
        layer.height *
          (0.55 + 0.45 * Math.abs(Math.sin((x + index * 137) * 0.0031)));
      g.lineTo(x + step / 2, peak);
      g.lineTo(x + step, base);
    }
    g.closePath();
    g.fillPath();
    g.setScrollFactor(layer.factor);
    g.setDepth(-30 + index);
  });

  // brume additive flottante
  for (let i = 0; i < 8; i++) {
    scene.add
      .sprite(
        Phaser.Math.Between(0, domain.width),
        Phaser.Math.Between(200, domain.height - 200),
        "haze",
      )
      .setTint(accent)
      .setAlpha(0.13)
      .setScale(Phaser.Math.FloatBetween(1.2, 2.8))
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScrollFactor(0.75)
      .setDepth(-20);
  }
}

function addRect(
  group: Phaser.Physics.Arcade.StaticGroup,
  def: WorldObjectDef,
  tint: number,
  depth: number,
): Phaser.Physics.Arcade.Image {
  const image = group.create(def.x, def.y, "pixel") as Phaser.Physics.Arcade.Image;
  image.setOrigin(0, 0);
  image.setDisplaySize(def.w ?? 40, def.h ?? 40);
  image.setTint(tint);
  image.setDepth(depth);
  image.refreshBody();
  return image;
}

export function loadDomain(
  scene: Phaser.Scene,
  domainId: string,
): WorldRefs {
  const domain = DOMAINS[domainId];
  if (!domain) throw new Error(`Domaine inconnu : ${domainId}`);

  buildBackground(scene, domain);

  const accent = hexNumber(domain.accent);
  const refs: WorldRefs = {
    domain,
    solids: scene.physics.add.staticGroup(),
    lifts: scene.physics.add.group({ allowGravity: false, immovable: true }),
    membranes: scene.physics.add.staticGroup(),
    sources: scene.physics.add.staticGroup(),
    creatures: scene.physics.add.staticGroup(),
    locks: scene.physics.add.staticGroup(),
    gates: [],
    guardian: null,
    exit: null,
    storyTriggers: [],
    prismDefs: [],
  };

  for (const def of domain.objects) {
    switch (def.type) {
      case "platform": {
        if (def.accepts) {
          // plateforme éteinte : ascenseur dormant
          const lift = refs.lifts.create(
            def.x,
            def.y,
            "pixel",
          ) as Phaser.Physics.Arcade.Image;
          lift.setOrigin(0, 0);
          lift.setDisplaySize(def.w ?? 120, def.h ?? 22);
          lift.setTint(COLORS.gray.hex);
          lift.setDepth(12);
          lift.setData("accepts", def.accepts);
          lift.setData("effect", def.effect ?? "rise");
          lift.setData("rise", def.rise ?? 220);
          lift.setData("label", def.label ?? "Plateforme éteinte");
          lift.setData("activated", false);
          const body = lift.body as Phaser.Physics.Arcade.Body;
          body.setAllowGravity(false);
          body.setImmovable(true);
          body.setSize(def.w ?? 120, def.h ?? 22);
          body.setOffset(0, 0);
        } else {
          addRect(refs.solids, def, shade(accent, -0.62), 10);
        }
        break;
      }
      case "wall": {
        const tint = def.accepts ? COLORS.gray.hex : shade(accent, -0.5);
        const wall = addRect(refs.solids, def, tint, 11);
        if (def.accepts) {
          wall.setData("accepts", def.accepts);
          wall.setData("effect", def.effect ?? "vine");
          wall.setData("label", def.label ?? "Paroi");
          wall.setData("activated", false);
        }
        break;
      }
      case "brittle": {
        const brittle = addRect(refs.solids, def, 0xb9c6d6, 11);
        brittle.setData("accepts", def.accepts ?? "orange");
        brittle.setData("effect", "shatter");
        brittle.setData("label", def.label ?? "Cristal fissuré");
        brittle.setAlpha(0.75);
        break;
      }
      case "membrane": {
        const membrane = addRect(refs.membranes, def, 0x9c99a8, 13);
        membrane.setAlpha(0.4);
        membrane.setBlendMode(Phaser.BlendModes.SCREEN);
        scene.tweens.add({
          targets: membrane,
          alpha: 0.62,
          duration: 1400,
          yoyo: true,
          repeat: -1,
        });
        break;
      }
      case "gate": {
        const gate = addRect(refs.solids, def, shade(accent, 0.25), 12);
        gate.setData("group", def.group ?? "gate");
        gate.setData("open", false);
        gate.setAlpha(0.85);
        refs.gates.push(gate);
        break;
      }
      case "source": {
        const color = (def.color ?? "red") as ColorKey;
        const source = refs.sources.create(
          def.x,
          def.y,
          "crystal",
        ) as Phaser.Physics.Arcade.Image;
        source.setOrigin(0.5, 1);
        source.setScale(0.5);
        source.setTint(COLORS[color].hex);
        source.setDepth(14);
        source.setBlendMode(Phaser.BlendModes.ADD);
        source.setData("color", color);
        source.setData("ready", true);
        source.refreshBody();
        // halo d'absorption généreux : Iris absorbe par simple contact
        (source.body as Phaser.Physics.Arcade.StaticBody).setSize(64, 120);
        scene.tweens.add({
          targets: source,
          scaleY: 1.08,
          duration: 1100 + Math.random() * 500,
          yoyo: true,
          repeat: -1,
          ease: "Sine.easeInOut",
        });
        break;
      }
      case "creature": {
        const creature = new GrayCreature(
          scene,
          def.x,
          def.y,
          (def.accepts ?? "blue") as ColorKey,
          def.label ?? "Créature figée",
        );
        refs.creatures.add(creature);
        break;
      }
      case "prism": {
        refs.prismDefs.push({
          x: def.x,
          y: def.y,
          spin: (def.spin ?? 1) as 1 | -1,
        });
        break;
      }
      case "lock": {
        const color = (def.color ?? "violet") as ColorKey;
        const lock = refs.locks.create(
          def.x,
          def.y,
          "lock",
        ) as Phaser.Physics.Arcade.Image;
        lock.setTint(COLORS.gray.hex);
        lock.setDepth(15);
        lock.setData("color", color);
        lock.setData("group", def.group ?? "gate");
        lock.setData("active", false);
        lock.refreshBody();
        break;
      }
      case "guardian": {
        refs.guardian = new ColorGuardian(
          scene,
          def.x,
          def.y,
          (def.sequence ?? ["red"]) as ColorKey[],
          def.label ?? "Gardien",
        );
        break;
      }
      case "story": {
        refs.storyTriggers.push({
          x: def.x,
          y: def.y,
          id: def.id ?? "",
          fired: false,
        });
        break;
      }
      case "exit": {
        const exit = scene.add
          .sprite(def.x, def.y, "aura")
          .setDepth(16)
          .setScale(0.9)
          .setTint(COLORS.white.hex)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setAlpha(0.25);
        scene.tweens.add({
          targets: exit,
          alpha: 0.6,
          scale: 1.1,
          duration: 1500,
          yoyo: true,
          repeat: -1,
        });
        refs.exit = exit;
        break;
      }
    }
  }

  return refs;
}

/** Effet Émeraude : fait pousser un escalier de lianes le long d'une paroi. */
export function spawnVine(
  scene: Phaser.Scene,
  refs: WorldRefs,
  wall: Phaser.Physics.Arcade.Image,
): void {
  const steps = 5;
  const wallTop = wall.y;
  const baseX = wall.x - 160;
  for (let i = 0; i < steps; i++) {
    const y = 800 - i * ((800 - (wallTop - 60)) / (steps - 1));
    const step = refs.solids.create(
      baseX + i * 32,
      y,
      "pixel",
    ) as Phaser.Physics.Arcade.Image;
    step.setOrigin(0, 0);
    step.setTint(COLORS.green.hex);
    step.setDepth(12);
    step.setScale(0.02, 18 / 8);
    step.refreshBody();

    scene.tweens.add({
      targets: step,
      scaleX: 110 / 8,
      duration: 320,
      delay: i * 140,
      ease: "Back.easeOut",
      onComplete: () => step.refreshBody(),
    });

    for (let leafIndex = 0; leafIndex < 3; leafIndex++) {
      scene.add
        .image(baseX + i * 34 + 20 + leafIndex * 34, y - 8, "leaf")
        .setTint(COLORS.green.hex)
        .setDepth(13)
        .setAngle(Phaser.Math.Between(-25, 25))
        .setAlpha(0.9);
    }
  }
}
