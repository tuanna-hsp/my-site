import { BuildingIcon } from "./types";

// ============================================================
// Everything you can read inside the buildings lives here.
// Edit freely: each entry becomes something to walk up to.
// ============================================================

export interface Exhibit {
  /** What it looks like in the room. */
  look: "cabinet" | "desk" | "shelf" | "jukebox" | "stool";
  title: string;
  text: string;
  linkUrl?: string;
  linkLabel?: string;
}

export interface InteriorContent {
  host: string;
  greeting: string;
  wall: string;
  floor: string;
  accent: string;
  exhibits: Exhibit[];
}

export const GITHUB_USER = "tuanna-hsp";

export const INTERIORS: Record<BuildingIcon, InteriorContent> = {
  // The cabinets here are filled with the latest public GitHub repositories.
  github: {
    host: "Server keeper",
    greeting: "Every cabinet runs one of Tuan's open-source projects. Pick one!",
    wall: "#1d2b4d",
    floor: "#2b3a63",
    accent: "#22d3ee",
    exhibits: [],
  },
  // Add your roles here, e.g.
  // { look: "desk", title: "2021-2024, Company", text: "What you built." }
  linkedin: {
    host: "Receptionist",
    greeting: "Welcome to HQ. The full career history is kept in the archive.",
    wall: "#2c4f86",
    floor: "#46689c",
    accent: "#a5dcff",
    exhibits: [
      {
        look: "desk",
        title: "Career archive",
        text: "Roles, teams and recommendations are all on LinkedIn.",
        linkUrl: "https://www.linkedin.com/in/tuanna-dev",
        linkLabel: "Open LinkedIn",
      },
    ],
  },
  x: {
    host: "Arcade attendant",
    greeting: "High scores on the left, hot takes on the right.",
    wall: "#3b1c5c",
    floor: "#4d2b70",
    accent: "#f472b6",
    exhibits: [
      { look: "cabinet", title: "TEMPLE RUN", text: "BEST_TIME" },
      {
        look: "cabinet",
        title: "THE TIMELINE",
        text: "Thoughts and tech threads, one coin at a time.",
        linkUrl: "https://x.com/tuanna_dev",
        linkLabel: "Open X",
      },
    ],
  },
  gmail: {
    host: "Postmaster",
    greeting: "Coffee is on. Letters to Tuan leave every minute.",
    wall: "#7a3b3a",
    floor: "#8f5a48",
    accent: "#ffd98a",
    exhibits: [
      {
        look: "desk",
        title: "Writing desk",
        text: "Paper, ink and a stamp are ready. Say hello at email@tuanna.dev.",
        linkUrl: "mailto:email@tuanna.dev",
        linkLabel: "Send Email",
      },
      { look: "jukebox", title: "Jukebox", text: "It only knows two songs, and you have heard both." },
    ],
  },
  ramen: {
    host: "Chef",
    greeting: "Sit, sit! You look like you came through a wormhole.",
    wall: "#7a3524",
    floor: "#8f5232",
    accent: "#fbbf24",
    exhibits: [
      {
        look: "stool",
        title: "The regular's stool",
        text: "Anh Tuan sits here: software engineer, day dreamer, and builder of playful corners on the web.",
      },
      { look: "shelf", title: "Relic shelf", text: "RELICS" },
    ],
  },
};
