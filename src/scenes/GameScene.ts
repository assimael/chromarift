import Phaser from "phaser";
import { Iris, type IrisInput } from "../entities/Iris";
import { GrayCreature } from "../entities/GrayCreature";
import { ColorSystem } from "../mechanics/ColorSystem";
import { ProjectionSystem } from "../mechanics/ProjectionSystem";
import { RefractionSystem } from "../mechanics/RefractionSystem";
import { GrayContamination } from "../mechanics/GrayContamination";
import { loadDomain, spawnVine, type WorldRefs } from "../world/DomainLoader";
import { StoryManager } from "../narrative/StoryManager";
import { Hud } from "../ui/Hud";
import { ParticlePool } from "../utils/ParticlePool";
import { COLORS, cssColor, type ColorKey } from "../utils/ColorMath";
import { DesaturatePostFX, GlowPostFX, isWebGL } from "../shaders/pipelines";
import { audio } from "../utils/AudioEngine";

interface GameSceneData {
  domain?: string;
}

/** Scène principale : un domaine chromatique jouable. */
export class GameScene extends Phaser.Scene {
  private domainId = "scarlet";
  private refs!: WorldRefs;
  private iris!: Iris;
  private colors!: ColorSystem;
  private particles!: ParticlePool;
  private projection!: ProjectionSystem;
  private refraction!: RefractionSystem;
  private gray!: GrayContamination;
  private story!: StoryManager;
  private hud!: Hud;
  private desaturate: DesaturatePostFX | null = null;
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: Record<string, Phaser.Input.Keyboard.Key>;
  private over = false;

  constructor() {
    super("GameScene");
  }

  create(data: GameSceneData): void {
    this.domainId = data.domain ?? "scarlet";
    this.over = false;

    this.refs = loadDomain(this, this.domainId);
    const domain = this.refs.domain;

    this.physics.world.setBounds(0, 0, domain.width, domain.height);
    this.particles = new ParticlePool(this);
    this.colors = new ColorSystem();
    this.colors.timer.pressure = domain.gray.pressure;
    this.projection = new ProjectionSystem(this, this.particles);
    this.refraction = new RefractionSystem(this, this.particles, isWebGL(this));
    for (const def of this.refs.prismDefs) {
      this.refraction.addPrism(def.x, def.y, def.spin);
    }
    this.iris = new Iris(this, domain.spawn.x, domain.spawn.y);
    this.gray = new GrayContamination(
      this,
      domain.gray,
      domain.width,
      domain.height,
    );
    this.story = new StoryManager(this);
    this.hud = new Hud(this);
    this.hud.setObjective(
      this.refs.guardian
        ? `${domain.name} — réveille ${this.refs.guardian.label}`
        : `${domain.name} — rejoins la faille`,
    );

    this.setupCamera();
    this.setupColliders();
    this.setupInput();
    this.setupEvents();

    audio.startDomain(domain.tonic, domain.musicMode);
    this.cameras.main.fadeIn(500, 0, 0, 0);
  }

  // ────────────────────────────────── setup

  private setupCamera(): void {
    const domain = this.refs.domain;
    const camera = this.cameras.main;
    camera.setBounds(0, 0, domain.width, domain.height);
    camera.startFollow(this.iris, true, 0.09, 0.09);
    camera.setDeadzone(280, 160);

    if (!isWebGL(this)) return;
    camera.setPostPipeline([DesaturatePostFX, GlowPostFX]);
    const found = camera.getPostPipeline(DesaturatePostFX) as
      | DesaturatePostFX
      | DesaturatePostFX[];
    this.desaturate = Array.isArray(found) ? (found[0] ?? null) : found;
    if (this.desaturate) {
      this.desaturate.globalFade = 0;
      this.desaturate.feather = 240;
    }
  }

  private setupColliders(): void {
    const { solids, lifts, membranes, sources, creatures, locks } = this.refs;

    this.physics.add.collider(this.iris, solids);
    this.physics.add.collider(this.iris, lifts);
    this.physics.add.collider(this.iris, creatures);
    // les membranes grises ne laissent passer que ce qui n'a plus de couleur
    this.physics.add.collider(
      this.iris,
      membranes,
      undefined,
      () => !this.iris.grayMode,
    );

    this.physics.add.overlap(this.iris, sources, (_iris, sourceObj) =>
      this.absorbFrom(sourceObj as Phaser.Physics.Arcade.Image),
    );

    this.physics.add.collider(
      this.projection.beams,
      solids,
      (beamObj, solidObj) =>
        this.onBeamHitSolid(
          beamObj as Phaser.Physics.Arcade.Image,
          solidObj as Phaser.Physics.Arcade.Image,
        ),
    );
    this.physics.add.overlap(this.projection.beams, lifts, (beamObj, liftObj) =>
      this.onBeamHitLift(
        beamObj as Phaser.Physics.Arcade.Image,
        liftObj as Phaser.Physics.Arcade.Image,
      ),
    );
    this.physics.add.overlap(
      this.projection.beams,
      this.refraction.prisms,
      (beamObj, prismObj) =>
        this.refraction.deflect(
          beamObj as Phaser.Physics.Arcade.Image,
          prismObj as Phaser.Physics.Arcade.Image,
        ),
    );
    this.physics.add.overlap(this.projection.beams, locks, (beamObj, lockObj) =>
      this.onBeamHitLock(
        beamObj as Phaser.Physics.Arcade.Image,
        lockObj as Phaser.Physics.Arcade.Image,
      ),
    );
    this.physics.add.overlap(
      this.projection.beams,
      creatures,
      (beamObj, creatureObj) =>
        this.onBeamHitCreature(
          beamObj as Phaser.Physics.Arcade.Image,
          creatureObj as GrayCreature,
        ),
    );

    const guardian = this.refs.guardian;
    if (guardian) {
      this.physics.add.overlap(this.projection.beams, guardian, (beamObj) =>
        this.onBeamHitGuardian(beamObj as Phaser.Physics.Arcade.Image),
      );
      this.physics.add.overlap(this.iris, guardian.pulses, (_iris, pulseObj) => {
        (pulseObj as Phaser.Physics.Arcade.Image).destroy();
        this.particles.burst(this.iris.x, this.iris.y, COLORS.gray.hex, 12, 160);
        this.hitByGray();
      });
    }
  }

  private setupInput(): void {
    const keyboard = this.input.keyboard;
    if (!keyboard) return;
    this.cursors = keyboard.createCursorKeys();
    this.keys = keyboard.addKeys(
      "W,A,D,E,Q,R,M,ONE,TWO,THREE",
    ) as Record<string, Phaser.Input.Keyboard.Key>;

    const jump = () => {
      audio.unlock();
      this.iris.queueJump();
    };
    keyboard.on("keydown-SPACE", jump);
    keyboard.on("keydown-W", jump);
    keyboard.on("keydown-UP", jump);

    keyboard.on("keydown-Q", () => this.mix());
    keyboard.on("keydown-R", () => this.becomeGray());
    keyboard.on("keydown-E", () => this.absorbNearest());
    keyboard.on("keydown-M", () => {
      const muted = audio.toggleMute();
      this.hud.toast(muted ? "Son coupé" : "Son rétabli", "#b9b6c4");
    });
    keyboard.on("keydown-ONE", () => this.colors.select(0));
    keyboard.on("keydown-TWO", () => this.colors.select(1));
    keyboard.on("keydown-THREE", () => this.colors.select(2));

    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      audio.unlock();
      const point = this.cameras.main.getWorldPoint(pointer.x, pointer.y);
      const prism = this.refraction.prismAt(point.x, point.y);
      if (prism) {
        this.refraction.rotate(prism);
        return;
      }
      this.project(point.x, point.y);
    });
  }

  private setupEvents(): void {
    this.gray.on("touch", () => this.hitByGray());
    this.colors.on("fade", (key: ColorKey) =>
      this.hud.toast(
        `${COLORS[key].label} s'est estompée`,
        cssColor(COLORS[key].hex),
      ),
    );
    this.colors.on("drain", (key: ColorKey) =>
      this.hud.toast(`Le Gris arrache le ${COLORS[key].label}`, "#b9b6c4"),
    );
    this.events.once("shutdown", () => {
      this.gray.removeAllListeners();
      this.colors.removeAllListeners();
    });
  }

  // ────────────────────────────────── mécaniques

  private absorbFrom(source: Phaser.Physics.Arcade.Image): void {
    if (!source.getData("ready")) return;
    const color = source.getData("color") as ColorKey;
    source.setData("ready", false);
    this.colors.absorb(color);
    this.particles.burst(source.x, source.y - 20, COLORS[color].hex, 20, 200);
    source.setTint(COLORS.gray.hex);
    source.setAlpha(0.4);
    this.time.delayedCall(4200, () => {
      if (!source.active) return;
      source.setData("ready", true);
      source.setTint(COLORS[color].hex);
      source.setAlpha(1);
    });
  }

  private absorbNearest(): void {
    let nearest: Phaser.Physics.Arcade.Image | null = null;
    let bestDistance = 140;
    for (const child of this.refs.sources.getChildren()) {
      const source = child as Phaser.Physics.Arcade.Image;
      if (!source.getData("ready")) continue;
      const distance = Phaser.Math.Distance.Between(
        this.iris.x,
        this.iris.y,
        source.x,
        source.y,
      );
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = source;
      }
    }
    if (nearest) this.absorbFrom(nearest);
    else this.hud.toast("Aucune couleur à portée", "#8f89a3");
  }

  private mix(): void {
    if (this.colors.all.length < 2) {
      this.hud.toast("Il faut deux couleurs pour tisser", "#8f89a3");
      return;
    }
    const before = this.colors.all.map((slot) => slot.key);
    const result = this.colors.mix();
    if (!result) {
      this.hud.toast("Ces couleurs refusent de se tisser", "#8f89a3");
      return;
    }
    this.hud.toast(
      `${before.map((key) => COLORS[key].label).join(" + ")} → ${COLORS[result].label}`,
      cssColor(COLORS[result].hex),
    );
    this.particles.ring(this.iris.x, this.iris.y, COLORS[result].hex, 190);
  }

  private becomeGray(): void {
    const released = this.colors.releaseAll();
    if (released.length === 0) {
      this.hud.toast("Iris est déjà Gris", "#8f89a3");
      return;
    }
    for (const slot of released) {
      this.particles.burst(
        this.iris.x,
        this.iris.y,
        COLORS[slot.key].hex,
        16,
        260,
      );
    }
    this.hud.toast("Iris devient Gris — invisible, sans défense", "#b9b6c4");
  }

  private project(targetX: number, targetY: number): void {
    const slot = this.colors.activeSlot;
    if (!slot) {
      this.hud.toast("Iris est vide — absorbe une couleur", "#b9b6c4");
      return;
    }
    const consumed = this.colors.consumeActive();
    if (!consumed) return;

    const angle = Phaser.Math.Angle.Between(
      this.iris.x,
      this.iris.y,
      targetX,
      targetY,
    );
    if (consumed.key === "white") {
      this.iris.grantInvincibility(5000);
      this.hud.toast("Flash blanc — le Gris ne te touche plus", "#ffffff");
      this.particles.ring(this.iris.x, this.iris.y, COLORS.white.hex, 320);
    }
    this.projection.fire(this.iris.x, this.iris.y, angle, consumed.key);
    audio.playColor(consumed.key);
  }

  private onBeamHitSolid(
    beam: Phaser.Physics.Arcade.Image,
    solid: Phaser.Physics.Arcade.Image,
  ): void {
    const color = ProjectionSystem.colorOf(beam);
    const accepts = solid.getData("accepts") as ColorKey | undefined;
    const effect = solid.getData("effect") as string | undefined;

    if (accepts === color && !solid.getData("activated")) {
      solid.setData("activated", true);
      if (effect === "vine") {
        solid.setTint(COLORS.green.hex);
        spawnVine(this, this.refs, solid);
        this.hud.toast(
          "La paroi se souvient de la forêt",
          cssColor(COLORS.green.hex),
        );
      } else if (effect === "shatter") {
        this.shatter(solid);
      }
    }

    this.resolveBeamEffect(beam);
    this.projection.extinguish(beam);
  }

  private onBeamHitLift(
    beam: Phaser.Physics.Arcade.Image,
    lift: Phaser.Physics.Arcade.Image,
  ): void {
    const color = ProjectionSystem.colorOf(beam);
    if (lift.getData("activated") || lift.getData("accepts") !== color) {
      this.resolveBeamEffect(beam);
      this.projection.extinguish(beam);
      return;
    }
    lift.setData("activated", true);
    lift.setData("targetY", lift.y - (lift.getData("rise") as number));
    lift.setTint(COLORS[color].hex);
    lift.setBlendMode(Phaser.BlendModes.ADD);
    this.particles.ring(lift.x + 60, lift.y, COLORS[color].hex, 220);
    this.hud.toast(
      "La plateforme se souvient du feu",
      cssColor(COLORS[color].hex),
    );
    this.projection.extinguish(beam);
  }

  private onBeamHitLock(
    beam: Phaser.Physics.Arcade.Image,
    lock: Phaser.Physics.Arcade.Image,
  ): void {
    const color = ProjectionSystem.colorOf(beam);
    if (lock.getData("active")) return;
    if (lock.getData("color") !== color) {
      this.particles.burst(lock.x, lock.y, COLORS.gray.hex, 10, 140);
      this.projection.extinguish(beam);
      return;
    }
    lock.setData("active", true);
    lock.setTint(COLORS[color].hex);
    lock.setBlendMode(Phaser.BlendModes.ADD);
    this.particles.ring(lock.x, lock.y, COLORS[color].hex, 200);
    this.projection.extinguish(beam);
    this.tryOpenGates(lock.getData("group") as string);
  }

  private onBeamHitCreature(
    beam: Phaser.Physics.Arcade.Image,
    creature: GrayCreature,
  ): void {
    const color = ProjectionSystem.colorOf(beam);
    const awakened = creature.hit(color, this.particles);
    if (awakened) {
      this.hud.toast(
        `${creature.label} se liquéfie`,
        cssColor(COLORS[color].hex),
      );
    }
    this.projection.extinguish(beam);
  }

  private onBeamHitGuardian(beam: Phaser.Physics.Arcade.Image): void {
    const guardian = this.refs.guardian;
    if (!guardian) return;
    const color = ProjectionSystem.colorOf(beam);
    const outcome = guardian.hit(color, this.particles);
    this.projection.extinguish(beam);
    if (outcome === "wrong") {
      this.hud.toast("Mauvaise couleur — la séquence se brise", "#b9b6c4");
    } else if (outcome === "done") {
      this.onGuardianAwake();
    } else {
      this.hud.toast(
        `${COLORS[color].label} rendu·e`,
        cssColor(COLORS[color].hex),
      );
    }
  }

  private resolveBeamEffect(beam: Phaser.Physics.Arcade.Image): void {
    const effect = ProjectionSystem.effectOf(beam);
    if (effect === "blast") {
      this.blastAt(beam.x, beam.y);
    } else if (effect === "teleport" && ProjectionSystem.bouncesOf(beam) === 0) {
      this.particles.burst(this.iris.x, this.iris.y, COLORS.violet.hex, 18, 240);
      this.iris.teleportTo(beam.x, beam.y - 12);
      this.particles.ring(beam.x, beam.y, COLORS.violet.hex, 200);
      this.hud.toast("Faille — Iris se replie", cssColor(COLORS.violet.hex));
    }
  }

  /** Souffle d'Ambre : brise les cristaux fissurés et repousse le Gris. */
  private blastAt(x: number, y: number): void {
    this.particles.ring(x, y, COLORS.orange.hex, 320);
    this.particles.burst(x, y, COLORS.orange.hex, 40, 420);
    this.cameras.main.shake(220, 0.008);
    this.gray.pushBack(260);
    this.hud.toast("Le Gris recule", cssColor(COLORS.orange.hex));

    for (const child of this.refs.solids.getChildren()) {
      const solid = child as Phaser.Physics.Arcade.Image;
      if (solid.getData("effect") !== "shatter") continue;
      const bounds = solid.getBounds();
      if (
        Phaser.Geom.Intersects.CircleToRectangle(
          new Phaser.Geom.Circle(x, y, 220),
          bounds,
        )
      ) {
        this.shatter(solid);
      }
    }
  }

  private shatter(solid: Phaser.Physics.Arcade.Image): void {
    const bounds = solid.getBounds();
    for (let i = 0; i < 12; i++) {
      const shard = this.add
        .image(
          Phaser.Math.Between(bounds.left, bounds.right),
          Phaser.Math.Between(bounds.top, bounds.bottom),
          "shard",
        )
        .setTint(0xdfe9f5)
        .setDepth(20);
      this.tweens.add({
        targets: shard,
        x: shard.x + Phaser.Math.Between(-160, 160),
        y: shard.y + Phaser.Math.Between(-40, 180),
        angle: Phaser.Math.Between(-240, 240),
        alpha: 0,
        duration: 900,
        onComplete: () => shard.destroy(),
      });
    }
    this.particles.burst(bounds.centerX, bounds.centerY, 0xdfe9f5, 26, 300);
    solid.destroy();
    this.hud.toast("Le cristal éclate", "#dfe9f5");
  }

  private tryOpenGates(group: string): void {
    const locks = this.refs.locks
      .getChildren()
      .map((child) => child as Phaser.Physics.Arcade.Image)
      .filter((lock) => lock.getData("group") === group);
    if (!locks.every((lock) => lock.getData("active"))) return;

    for (const gate of this.refs.gates) {
      if (gate.getData("group") !== group || gate.getData("open")) continue;
      gate.setData("open", true);
      const body = gate.body as Phaser.Physics.Arcade.StaticBody;
      body.enable = false;
      this.physics.world.disableBody(body);
      this.particles.burst(
        gate.x + 20,
        gate.y + 100,
        COLORS.white.hex,
        30,
        320,
      );
      this.tweens.add({
        targets: gate,
        alpha: 0,
        scaleX: 0.1,
        duration: 700,
        ease: "Quad.easeOut",
      });
    }
    this.hud.toast("Le portail s'efface", "#ffffff");
  }

  private onGuardianAwake(): void {
    const guardian = this.refs.guardian;
    if (!guardian) return;
    this.story.guardianAwake(this.domainId);
    this.hud.setObjective(
      `${guardian.label} est réveillé·e — rejoins la faille`,
    );
    this.gray.pushBack(800);
    this.cameras.main.flash(600, 255, 255, 255);
    if (this.desaturate) {
      this.tweens.addCounter({
        from: 0.6,
        to: 0,
        duration: 1200,
        onUpdate: (tween) => {
          if (this.desaturate) this.desaturate.globalFade = tween.getValue() ?? 0;
        },
      });
    }
  }

  private hitByGray(): void {
    if (this.over || this.iris.isInvincible) return;
    this.cameras.main.shake(200, 0.006);
    audio.playGrayHit();
    if (!this.colors.drain()) {
      this.gameOver();
      return;
    }
    if (Math.random() < 0.5) this.story.grayVoice();
  }

  private gameOver(): void {
    if (this.over) return;
    this.over = true;
    this.physics.pause();
    this.hud.toast("Iris se fond dans le Gris", "#b9b6c4");
    if (this.desaturate) {
      const pipeline = this.desaturate;
      this.tweens.addCounter({
        from: 0,
        to: 1,
        duration: 1600,
        onUpdate: (tween) => {
          pipeline.globalFade = tween.getValue() ?? 0;
        },
      });
    }
    this.cameras.main.fadeOut(1800, 12, 11, 16);
    this.time.delayedCall(1900, () => {
      audio.stopDomain();
      this.scene.start("TransitionScene", {
        outcome: "gameover",
        deadDomain: this.domainId,
      });
    });
  }

  private completeDomain(): void {
    if (this.over) return;
    this.over = true;
    this.hud.toast("La faille s'ouvre", "#ffffff");
    this.cameras.main.fadeOut(900, 255, 255, 255);
    this.time.delayedCall(1000, () => {
      audio.stopDomain();
      const next = this.refs.domain.next;
      this.scene.start(
        "TransitionScene",
        next ? { domain: next } : { outcome: "ending" },
      );
    });
  }

  // ────────────────────────────────── boucle

  override update(time: number, delta: number): void {
    if (this.over) return;

    const input: IrisInput = {
      left: this.cursors.left.isDown || this.keys.A.isDown,
      right: this.cursors.right.isDown || this.keys.D.isDown,
      jump:
        this.cursors.up.isDown ||
        this.cursors.space.isDown ||
        this.keys.W.isDown,
    };

    this.colors.update(delta);
    this.iris.grayMode = this.colors.isEmpty;
    this.iris.tick(
      delta,
      input,
      this.colors.auraColor(),
      this.colors.saturation(),
    );

    this.gray.update(delta, this.iris.x, time, this.iris.isInvincible);
    if (this.desaturate) {
      this.gray.applyToShader(this.desaturate, this.cameras.main);
    }

    this.updateLifts();
    this.refs.guardian?.tick(
      time,
      new Phaser.Math.Vector2(this.iris.x, this.iris.y),
    );
    this.updateStory();
    this.updateExit();
    this.hud.update(this.colors, this.gray.progress);
  }

  private updateLifts(): void {
    for (const child of this.refs.lifts.getChildren()) {
      const lift = child as Phaser.Physics.Arcade.Image;
      if (!lift.getData("activated")) continue;
      const body = lift.body as Phaser.Physics.Arcade.Body;
      const targetY = lift.getData("targetY") as number;
      if (lift.y > targetY) {
        body.setVelocityY(-80);
      } else {
        body.setVelocityY(0);
      }
    }
  }

  private updateStory(): void {
    for (const trigger of this.refs.storyTriggers) {
      if (trigger.fired) continue;
      if (Math.abs(this.iris.x - trigger.x) < 100) {
        trigger.fired = true;
        this.story.trigger(trigger.id);
      }
    }

    const guardian = this.refs.guardian;
    if (guardian && !guardian.isAwake) {
      const distance = Phaser.Math.Distance.Between(
        this.iris.x,
        this.iris.y,
        guardian.x,
        guardian.y,
      );
      if (distance < 620) {
        const expected = guardian.expected;
        this.hud.setObjective(
          `${guardian.label} — ${guardian.sequence
            .map((key, index) =>
              index === guardian.sequence.indexOf(expected ?? key) &&
              key === expected
                ? `[${COLORS[key].label}]`
                : COLORS[key].label,
            )
            .join(" → ")}`,
        );
      }
    }
  }

  private updateExit(): void {
    const exit = this.refs.exit;
    if (!exit) return;
    const guardian = this.refs.guardian;
    const unlocked = !guardian || guardian.isAwake;
    exit.setTint(unlocked ? COLORS.white.hex : COLORS.gray.hex);
    if (!unlocked) return;
    if (
      Phaser.Math.Distance.Between(this.iris.x, this.iris.y, exit.x, exit.y) < 80
    ) {
      this.completeDomain();
    }
  }
}
