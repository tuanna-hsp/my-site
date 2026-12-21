<template>
  <div class="game-shell">
    <canvas ref="gameCanvas" class="game-canvas" />

    <!-- Ultra-Minimal Floating Corner Controls -->
    <div class="hud-minimal">
      <button
        class="icon-btn"
        type="button"
        :title="muted ? 'Unmute Music & SFX' : 'Mute Music & SFX'"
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
        title="Return to Maze"
        @click="replayTemple"
      >
        MAZE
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

    <!-- Mobile Touch D-Pad (touch screens only) -->
    <div class="mobile-controls" aria-label="Touch controls">
      <div class="dpad">
        <button
          type="button"
          class="dpad-btn up"
          aria-label="Move up"
          @pointerdown.prevent="setDir('up')"
          @pointerup="setDir(null)"
          @pointerleave="setDir(null)"
          @pointercancel="setDir(null)"
        >
          ▲
        </button>
        <button
          type="button"
          class="dpad-btn left"
          aria-label="Move left"
          @pointerdown.prevent="setDir('left')"
          @pointerup="setDir(null)"
          @pointerleave="setDir(null)"
          @pointercancel="setDir(null)"
        >
          ◀
        </button>
        <button
          type="button"
          class="dpad-btn right"
          aria-label="Move right"
          @pointerdown.prevent="setDir('right')"
          @pointerup="setDir(null)"
          @pointerleave="setDir(null)"
          @pointercancel="setDir(null)"
        >
          ▶
        </button>
        <button
          type="button"
          class="dpad-btn down"
          aria-label="Move down"
          @pointerdown.prevent="setDir('down')"
          @pointerup="setDir(null)"
          @pointerleave="setDir(null)"
          @pointercancel="setDir(null)"
        >
          ▼
        </button>
      </div>

      <button
        v-if="hud.scene === 'tokyo' && hud.nearbyInteractive"
        type="button"
        class="action-btn"
        aria-label="Interact"
        @click="interactNow"
      >
        E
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
  </div>
</template>

<script lang="ts">
import Vue from "vue";
import { PixelGameEngine } from "~/game/engine";
import { DialogPayload, Direction, HudState } from "~/game/types";

export default Vue.extend({
  layout: "game",
  head() {
    return {
      title: "Anh Tuan",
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
        scene: "temple",
        idolsFound: 0,
        idolsTotal: 4,
        nearbyInteractive: false,
      } as HudState,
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
  mounted() {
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
      this.engine.resize(window.innerWidth, window.innerHeight);
    },
    handleGlobalKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (this.activeDialog) {
          this.closeDialog();
        } else if (this.showQuickLinks) {
          this.closeQuickLinks();
        }
      }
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
    setDir(dir: Direction | null) {
      this.engine?.setVirtualDirection(dir);
    },
    interactNow() {
      this.engine?.triggerInteract();
    },
  },
});
</script>

<style scoped>
.game-shell {
  position: relative;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: #040305;
  font-family: "Press Start 2P", "Courier New", monospace;
  user-select: none;
  -webkit-user-select: none;
}

.game-canvas {
  display: block;
  width: 100%;
  height: 100%;
  image-rendering: pixelated;
  cursor: crosshair;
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

.mobile-controls {
  display: none;
  position: absolute;
  bottom: 18px;
  left: 16px;
  right: 16px;
  justify-content: space-between;
  align-items: flex-end;
  pointer-events: none;
  z-index: 12;
}

.dpad {
  position: relative;
  width: 116px;
  height: 116px;
  pointer-events: auto;
}

.dpad-btn {
  position: absolute;
  width: 36px;
  height: 36px;
  background: rgba(10, 14, 28, 0.65);
  border: 2px solid rgba(148, 163, 184, 0.55);
  color: #f8fafc;
  font-size: 13px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.dpad-btn.up {
  top: 0;
  left: 40px;
}
.dpad-btn.down {
  bottom: 0;
  left: 40px;
}
.dpad-btn.left {
  top: 40px;
  left: 0;
}
.dpad-btn.right {
  top: 40px;
  right: 0;
}

.action-btn {
  pointer-events: auto;
  width: 52px;
  height: 52px;
  background: rgba(34, 211, 238, 0.22);
  border: 2px solid #22d3ee;
  color: #a5f3fc;
  font-family: inherit;
  font-size: 14px;
}

@media (max-width: 768px), (pointer: coarse) {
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
