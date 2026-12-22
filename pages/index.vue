<template>
  <div class="game-shell">
    <canvas ref="gameCanvas" class="game-canvas" />

    <!-- Title screen, over a live view of Tokyo Bay -->
    <div v-if="hud.scene === 'title'" class="title-screen">
      <h1 class="title-name">ANH TUAN</h1>
      <p class="title-tag">Software engineer &amp; day dreamer</p>
      <div class="title-actions">
        <button type="button" class="title-btn primary" @click="startGame">
          {{ isTouch ? "TAP TO START" : "PRESS ANY KEY" }}
        </button>
        <button type="button" class="title-btn" @click="openQuickLinks">
          SKIP TO LINKS
        </button>
      </div>
      <p class="title-help">
        {{
          isTouch
            ? "Stick to move, button to dash and talk"
            : "WASD to move / Shift to dash / E to talk"
        }}
      </p>
    </div>

    <div v-else class="hud-minimal" :class="{ city: hud.scene === 'tokyo' }">
      <span v-if="hud.scene === 'temple'" class="run-timer">{{ clock }}</span>
      <button
        class="icon-btn"
        type="button"
        :title="muted ? 'Unmute music and sounds' : 'Mute music and sounds'"
        :aria-label="muted ? 'Unmute audio' : 'Mute audio'"
        @click="toggleMute"
      >
        {{ muted ? "✕" : "♪" }}
      </button>
      <button
        v-if="hud.scene === 'temple'"
        class="icon-btn accent-cyan"
        type="button"
        title="Skip to Tokyo"
        @click="warpToTokyo"
      >
        TOKYO
      </button>
      <button
        v-else-if="hud.scene === 'tokyo'"
        class="icon-btn accent-gold"
        type="button"
        title="Return to the temple"
        @click="replayTemple"
      >
        TEMPLE
      </button>
      <button
        v-if="hud.scene === 'tokyo' && hud.best !== null"
        class="icon-btn"
        type="button"
        title="Share your run"
        @click="openShare"
      >
        SHARE
      </button>
      <button
        class="icon-btn accent-pink"
        type="button"
        title="Links"
        @click="openQuickLinks"
      >
        LINKS
      </button>
    </div>

    <transition name="banner">
      <div v-if="hud.banner" class="banner" aria-live="polite">
        <strong>{{ hud.banner }}</strong>
        <span>{{ hud.bannerSub }}</span>
      </div>
    </transition>

    <!-- Touch controls -->
    <div
      v-if="hud.scene !== 'title' && hud.scene !== 'wormhole'"
      class="mobile-controls"
    >
      <div
        class="stick"
        aria-label="Movement stick"
        @pointerdown.prevent="stickStart"
        @pointermove.prevent="stickMove"
        @pointerup="stickEnd"
        @pointercancel="stickEnd"
      >
        <div class="stick-knob" :style="knobStyle" />
      </div>
      <button
        type="button"
        class="action-btn"
        :class="{ talk: hud.nearbyInteractive }"
        @pointerdown.prevent="act"
      >
        {{ hud.nearbyInteractive ? "E" : "DASH" }}
      </button>
    </div>

    <!-- Tokyo Building Dialog -->
    <div v-if="activeDialog" class="modal-backdrop" @click.self="closeDialog">
      <div
        class="rpg-modal"
        :style="{ borderColor: activeDialog.accentColor }"
      >
        <div class="modal-badge" :style="{ color: activeDialog.accentColor }">
          {{ activeDialog.badge }}
        </div>
        <h2 class="modal-title">{{ activeDialog.title }}</h2>
        <p class="modal-body">{{ activeDialog.text }}</p>
        <div class="modal-actions">
          <a
            v-if="activeDialog.linkUrl"
            :href="activeDialog.linkUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="icon-btn modal-cta"
            :style="{
              borderColor: activeDialog.accentColor,
              color: activeDialog.accentColor,
            }"
          >
            {{ activeDialog.linkLabel || "OPEN" }} ↗
          </a>
          <button
            v-if="activeDialog.enterId"
            type="button"
            class="icon-btn modal-cta"
            @click="stepInside"
          >
            STEP INSIDE
          </button>
          <button type="button" class="icon-btn" @click="closeDialog">
            CLOSE
          </button>
        </div>
      </div>
    </div>

    <!-- Quick Links Modal -->
    <div
      v-if="showQuickLinks"
      class="modal-backdrop"
      @click.self="closeQuickLinks"
    >
      <div class="rpg-modal">
        <div class="modal-badge" style="color: #22d3ee">ANH TUAN</div>
        <h2 class="modal-title">LINKS</h2>
        <div class="quick-links-grid">
          <a
            v-for="item in socialLinks"
            :key="item.name"
            :href="item.url"
            target="_blank"
            rel="noopener noreferrer"
            class="quick-link-card"
            :style="{ borderColor: item.color }"
          >
            <span class="ql-name" :style="{ color: item.color }">
              {{ item.name }}
            </span>
            <span class="ql-handle">{{ item.handle }}</span>
          </a>
        </div>
        <div class="modal-actions">
          <button type="button" class="icon-btn" @click="closeQuickLinks">
            CLOSE
          </button>
        </div>
      </div>
    </div>

    <!-- Share card -->
    <div v-if="shareUrl" class="modal-backdrop" @click.self="closeShare">
      <div class="rpg-modal share-modal">
        <img :src="shareUrl" alt="Postcard with your best time and relics" />
        <div class="modal-actions">
          <button
            v-if="canShare"
            type="button"
            class="icon-btn accent-cyan modal-cta"
            @click="shareCard"
          >
            SHARE
          </button>
          <a
            :href="shareUrl"
            download="temple-to-tokyo.png"
            class="icon-btn accent-gold modal-cta"
          >
            SAVE IMAGE
          </a>
          <button type="button" class="icon-btn" @click="closeShare">
            CLOSE
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script lang="ts">
import Vue from "vue";
import { PixelGameEngine } from "~/game/engine";
import { renderPostcard } from "~/game/share";
import { DialogPayload, HudState } from "~/game/types";

const STICK_REACH = 44;

export default Vue.extend({
  layout: "game",
  head() {
    return {
      title: "Anh Tuan",
      meta: [
        {
          hid: "description",
          name: "description",
          content:
            "Anh Tuan, software engineer and day dreamer. Escape a temple, fall into Tokyo, and find my work along the way.",
        },
        { hid: "og:title", property: "og:title", content: "Anh Tuan" },
        {
          hid: "og:description",
          property: "og:description",
          content: "Escape a temple, fall into Tokyo, and find my work along the way.",
        },
        { hid: "og:type", property: "og:type", content: "website" },
        {
          hid: "og:url",
          property: "og:url",
          content: "https://www.tuanna.dev/",
        },
        {
          hid: "og:image",
          property: "og:image",
          content: "https://www.tuanna.dev/og.png",
        },
        {
          hid: "twitter:card",
          name: "twitter:card",
          content: "summary_large_image",
        },
      ],
      link: [
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap",
        },
      ],
    };
  },
  data() {
    return {
      engine: null as PixelGameEngine | null,
      muted: false,
      hud: {
        scene: "title",
        relics: 0,
        relicsTotal: 4,
        relicsEver: 0,
        nearbyInteractive: false,
        runTime: 0,
        banner: "",
        bannerSub: "",
        best: null,
        catHome: false,
      } as HudState,
      isTouch: false,
      stickOrigin: null as { id: number; x: number; y: number } | null,
      knob: { x: 0, y: 0 },
      shareUrl: "",
      canShare: false,
      activeDialog: null as DialogPayload | null,
      showQuickLinks: false,
      socialLinks: [
        {
          name: "GITHUB",
          handle: "github.com/tuanna-hsp",
          url: "https://github.com/tuanna-hsp",
          color: "#22d3ee",
        },
        {
          name: "LINKEDIN",
          handle: "linkedin.com/in/tuanna-dev",
          url: "https://www.linkedin.com/in/tuanna-dev",
          color: "#38bdf8",
        },
        {
          name: "X",
          handle: "x.com/tuanna_dev",
          url: "https://x.com/tuanna_dev",
          color: "#f472b6",
        },
        {
          name: "GMAIL",
          handle: "email@tuanna.dev",
          url: "mailto:email@tuanna.dev",
          color: "#fb7185",
        },
      ],
    };
  },
  computed: {
    clock(): string {
      const s = this.hud.runTime;
      return `${Math.floor(s / 60)}:${s % 60 < 10 ? "0" : ""}${s % 60}`;
    },
    knobStyle(): Record<string, string> {
      return { transform: `translate(${this.knob.x}px, ${this.knob.y}px)` };
    },
  },
  mounted() {
    this.isTouch = window.matchMedia("(pointer: coarse)").matches;
    const canvas = this.$refs.gameCanvas as HTMLCanvasElement | undefined;
    if (!canvas) return;

    this.engine = new PixelGameEngine(canvas, {
      onHudUpdate: (hud: HudState) => {
        this.hud = hud;
      },
      onDialogOpen: (dialog: DialogPayload) => {
        this.activeDialog = dialog;
        this.engine?.setPaused(true);
      },
    });

    this.handleResize();
    window.addEventListener("resize", this.handleResize);
    window.addEventListener("keydown", this.handleGlobalKey);
    this.engine.start();
  },
  beforeDestroy() {
    window.removeEventListener("resize", this.handleResize);
    window.removeEventListener("keydown", this.handleGlobalKey);
    this.engine?.destroy();
    this.engine = null;
  },
  methods: {
    handleResize() {
      if (!this.engine) return;
      this.engine.resize(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    },
    handleGlobalKey(e: KeyboardEvent) {
      const open = this.activeDialog || this.showQuickLinks || this.shareUrl;
      if (!open || e.repeat) return;
      const key = e.key.toLowerCase();
      if (key !== "escape" && !(key === "e" && this.activeDialog)) return;
      // The engine listens too: keep this press from reopening the dialog
      e.stopImmediatePropagation();
      this.closeDialog();
      this.closeQuickLinks();
      this.closeShare();
    },
    startGame() {
      this.engine?.beginGame();
    },
    stepInside() {
      const id = this.activeDialog?.enterId;
      this.closeDialog();
      if (id) this.engine?.enterInterior(id);
    },
    openShare() {
      if (!this.engine) return;
      this.shareUrl = renderPostcard(this.engine.save).toDataURL("image/png");
      this.canShare = typeof (navigator as any).share === "function";
      this.engine.setPaused(true);
    },
    closeShare() {
      this.shareUrl = "";
      this.engine?.setPaused(false);
    },
    async shareCard() {
      const nav = navigator as any;
      const url = "https://www.tuanna.dev/";
      const text = "I made it from the temple to Tokyo. Can you beat my time?";
      try {
        const blob = await (await fetch(this.shareUrl)).blob();
        const files = [new File([blob], "temple-to-tokyo.png", { type: "image/png" })];
        const withImage = nav.canShare && nav.canShare({ files });
        await nav.share(withImage ? { files, text, url } : { text, url });
      } catch (err) {
        // Closing the share sheet rejects too; nothing to recover
      }
    },
    stickStart(e: PointerEvent) {
      const el = e.currentTarget as HTMLElement;
      el.setPointerCapture(e.pointerId);
      const box = el.getBoundingClientRect();
      this.stickOrigin = {
        id: e.pointerId,
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
      };
      this.stickMove(e);
    },
    stickMove(e: PointerEvent) {
      if (!this.stickOrigin || this.stickOrigin.id !== e.pointerId) return;
      const dx = e.clientX - this.stickOrigin.x;
      const dy = e.clientY - this.stickOrigin.y;
      const len = Math.hypot(dx, dy);
      const k = len > STICK_REACH ? STICK_REACH / len : 1;
      this.knob = { x: dx * k, y: dy * k };
      // A small dead zone, then full speed: corridors are narrow
      if (len < 10) this.engine?.setStick(0, 0);
      else this.engine?.setStick(dx / len, dy / len);
    },
    stickEnd() {
      this.stickOrigin = null;
      this.knob = { x: 0, y: 0 };
      this.engine?.setStick(0, 0);
    },
    act() {
      this.engine?.act();
    },
    toggleMute() {
      if (!this.engine) return;
      this.muted = this.engine.audio.toggleMute();
    },
    warpToTokyo() {
      this.closeDialog();
      this.closeQuickLinks();
      this.engine?.warpToTokyoNow();
    },
    replayTemple() {
      this.closeDialog();
      this.closeQuickLinks();
      this.engine?.replayTempleNow();
    },
    openQuickLinks() {
      this.activeDialog = null;
      this.showQuickLinks = true;
      this.engine?.setPaused(true);
    },
    closeQuickLinks() {
      this.showQuickLinks = false;
      this.engine?.setPaused(false);
    },
    closeDialog() {
      this.activeDialog = null;
      this.engine?.setPaused(false);
    },
  },
});
</script>

<style scoped>
.game-shell {
  position: relative;
  width: 100vw;
  height: 100%;
  overflow: hidden;
  background: #090618;
  font-family: "Press Start 2P", "Courier New", monospace;
  user-select: none;
  -webkit-user-select: none;
}

.game-canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  cursor: pointer;
  touch-action: none;
}

.hud-minimal {
  position: absolute;
  top: 12px;
  right: 12px;
  display: flex;
  align-items: center;
  gap: 6px;
  z-index: 10;
}

.icon-btn {
  background: rgba(8, 10, 22, 0.72);
  border: 2px solid rgba(148, 163, 184, 0.55);
  color: #f8fafc;
  padding: 6px 9px;
  font-family: inherit;
  font-size: 9px;
  cursor: pointer;
  text-decoration: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  backdrop-filter: blur(4px);
  transition: background 0.12s ease, border-color 0.12s ease;
}

.icon-btn:hover {
  background: rgba(18, 24, 48, 0.92);
  border-color: #f8fafc;
}

.icon-btn.accent-cyan {
  border-color: rgba(34, 211, 238, 0.65);
  color: #67e8f9;
}

.icon-btn.accent-gold {
  border-color: rgba(245, 158, 11, 0.65);
  color: #fde047;
}

.icon-btn.accent-pink {
  border-color: rgba(244, 114, 182, 0.65);
  color: #fbcfe8;
}

.run-timer {
  color: #fff4e0;
  font-size: 12px;
  padding: 0 6px;
  text-shadow: 2px 2px 0 #120a24;
}

.title-screen {
  position: absolute;
  inset: 0;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: clamp(24px, 7vh, 80px) clamp(20px, 6vw, 96px);
  color: #fff4e0;
  text-shadow: 3px 3px 0 #1a0f33;
  pointer-events: none;
}

.title-name {
  font-size: clamp(30px, 5vw, 60px);
  line-height: 1.1;
  font-weight: 400;
  margin: 0;
}

.title-tag {
  font-size: clamp(9px, 1.3vw, 14px);
  line-height: 1.8;
  margin: 16px 0 26px;
  color: #ffd9a8;
}

.title-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.title-btn {
  pointer-events: auto;
  font-family: inherit;
  font-size: 12px;
  min-height: 46px;
  padding: 0 18px;
  color: #fff4e0;
  background: #2a1b48;
  border: 0;
  box-shadow: 0 4px 0 #120a24;
  cursor: pointer;
}

.title-btn:hover {
  background: #43265f;
}

.title-btn.primary {
  color: #2a1030;
  background: #ffc27d;
}

.title-btn.primary:hover {
  background: #ffe0a8;
}

.title-btn:focus-visible,
.icon-btn:focus-visible {
  outline: 3px solid #fff4e0;
  outline-offset: 2px;
}

.title-help {
  margin: 18px 0 0;
  padding: 6px 10px;
  background: rgba(26, 15, 51, 0.72);
  font-size: 9px;
  line-height: 1.8;
}

.banner {
  position: absolute;
  bottom: 12%;
  left: 0;
  right: 0;
  z-index: 9;
  padding: 16px 20px;
  text-align: center;
  pointer-events: none;
  background: rgba(18, 10, 36, 0.78);
  color: #fff4e0;
}

.banner strong {
  display: block;
  font-size: clamp(12px, 2.2vw, 20px);
  font-weight: 400;
  color: #ffc27d;
}

.banner span {
  display: block;
  margin-top: 10px;
  font-size: 10px;
  line-height: 1.6;
}

.banner-enter-active,
.banner-leave-active {
  transition: opacity 0.35s ease;
}

.banner-enter,
.banner-leave-to {
  opacity: 0;
}

.share-modal {
  width: min(680px, 94vw);
}

.share-modal img {
  display: block;
  width: 100%;
  margin-bottom: 16px;
}

@media (max-aspect-ratio: 3/4) {
  .title-screen {
    padding-bottom: 15vh;
  }

  .title-tag {
    padding: 4px 10px;
    margin-left: -10px;
    background: rgba(26, 15, 51, 0.72);
  }

  .title-actions {
    margin-top: auto;
  }

  .hud-minimal.city {
    flex-wrap: wrap;
    justify-content: flex-end;
    max-width: calc(100vw - 210px);
  }
}

.mobile-controls {
  display: none;
  position: absolute;
  bottom: calc(22px + env(safe-area-inset-bottom));
  left: 22px;
  right: 22px;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
  z-index: 12;
}

.stick {
  width: 124px;
  height: 124px;
  border-radius: 50%;
  pointer-events: auto;
  touch-action: none;
  background: rgba(18, 10, 36, 0.45);
  border: 2px solid rgba(255, 244, 224, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
}

.stick-knob {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: rgba(255, 194, 125, 0.8);
}

.action-btn {
  pointer-events: auto;
  touch-action: none;
  width: 78px;
  height: 78px;
  margin-bottom: 10px;
  border-radius: 50%;
  background: rgba(18, 10, 36, 0.6);
  border: 2px solid rgba(255, 244, 224, 0.5);
  color: #fff4e0;
  font-family: inherit;
  font-size: 11px;
}

.action-btn.talk {
  background: #ffc27d;
  color: #2a1030;
  font-size: 18px;
}

@media (pointer: coarse) {
  .banner {
    top: 150px;
    bottom: auto;
  }

  .mobile-controls {
    display: flex;
  }
}

.modal-backdrop {
  position: absolute;
  inset: 0;
  background: rgba(4, 6, 14, 0.72);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  z-index: 30;
}

.rpg-modal {
  width: min(440px, 92vw);
  background: #0b1022;
  border: 2px solid #22d3ee;
  padding: 20px;
  color: #f8fafc;
  box-shadow: 6px 6px 0 rgba(0, 0, 0, 0.85);
}

.modal-badge {
  font-size: 9px;
  letter-spacing: 1px;
  margin-bottom: 10px;
}

.modal-title {
  font-size: 15px;
  line-height: 1.5;
  margin: 0 0 12px;
  color: #ffffff;
}

.modal-body {
  font-family: "Courier New", monospace;
  font-size: 14px;
  line-height: 1.65;
  color: #cbd5e1;
  margin: 0 0 18px;
  white-space: pre-line;
}

.modal-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: flex-end;
}

.modal-cta {
  padding: 9px 13px;
  font-size: 10px;
}

.quick-links-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 18px;
}

.quick-link-card {
  background: #121a33;
  border: 2px solid #475569;
  padding: 11px 10px;
  text-decoration: none;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.quick-link-card:hover {
  background: #1a2547;
}

.ql-name {
  font-size: 10px;
}

.ql-handle {
  font-family: "Courier New", monospace;
  font-size: 11px;
  color: #cbd5e1;
  word-break: break-all;
}

@media (max-width: 520px) {
  .quick-links-grid {
    grid-template-columns: 1fr;
  }
}
</style>
