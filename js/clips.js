// Hero data: one entry per control-panel button, in panel order.
//
// Each group has one or more items. An item with `src` has a finished clip;
// an item without one is shown as a readout over the rest image only.
// When a group has several clips, one is picked at random each time.
//
// monitor: up to two short lines for the CRT. Lines over 10 characters
//   shrink the readout to fit, so shorter reads larger.
// description: the one line shown under the panel buttons.
// timing (optional, seconds into the clip): when the readout changes.
//   Defaults: scan 4.5 ("SCANNING..."), name 5.6, clear 7.0.

window.HERO_GROUPS = [
  {
    id: "research",
    label: "Wireless Institute Research",
    page: "work/research.html",
    items: [
      {
        name: "Single-board computer",
        src: "video/research.mp4",
        monitor: ["WIRELESS", "RESEARCH"],
        description: "RadioHound: RF sensor network research, a Python client library, a key-fob dashboard, and a ray-tracing study.",
      },
    ],
  },
  {
    id: "odl",
    label: "Project Management @ ODL",
    page: "work/odl.html",
    items: [
      {
        name: "Clipboard with a sticky-note kanban",
        src: "video/odl.mp4",
        monitor: ["ODL", "PROJECT MGMT"],
        description: "An impact tracker for 215+ projects, an Asana sync, and a team capacity report.",
      },
    ],
  },
  {
    id: "sibc",
    label: "Student International Business Council",
    page: "work/sibc.html",
    items: [
      {
        name: "Slide stack",
        src: "video/sibc.mp4",
        monitor: ["SIBC", "CONSULTING"],
        description: "Project lead on an AWS app and launch plan for Amazon Campus, after earlier Amazon, McKinsey, and Bosch projects.",
      },
    ],
  },
  {
    id: "kickstart",
    label: "Kickstart Careers",
    page: "work/kickstart.html",
    items: [
      {
        name: "Laptop",
        src: "video/kickstart.mp4",
        monitor: ["KICKSTART", "CTO"],
        description: "CTO of a startup: platform work, security hardening, and a job-matching algorithm in React and Supabase.",
      },
    ],
  },
  {
    id: "technical",
    label: "Technical Projects",
    page: "work/technical.html",
    items: [
      {
        name: "Four-wheeled robot",
        src: "video/technical-robot.mp4",
        monitor: ["ROBOTIC", "FOOTBALL"],
        description: "Robotic Football: mechanical redesigns, rewiring, and automated plays, finishing 2nd at nationals.",
      },
      {
        name: "Glass plasma sphere",
        src: "video/technical-plasma.mp4",
        monitor: ["TECHNICAL", "PLASMA RESEARCH"],
        description: "Caltech: plasma physics research intern, building probes and the circuits behind them.",
      },
    ],
  },
  {
    id: "personal",
    label: "Personal",
    page: "about.html",
    linkText: "About me",
    items: [
      { name: "Iced coffee", src: "video/personal-coffee.mp4", monitor: ["OFF THE CLOCK", "COFFEE"], description: "Iced coffee. Fuel, daily, not optional." },
      { name: "Crochet bear", src: "video/personal-crochet.mp4", monitor: ["OFF THE CLOCK", "CROCHET"], description: "A crochet bear. Handmade by me, not by a robot." },
      { name: "Volleyball", src: "video/personal-volleyball.mp4", monitor: ["OFF THE CLOCK", "VOLLEYBALL"], description: "A volleyball, for when the workshop closes." },
    ],
  },
];

// With no input, the machine runs through this order, skipping groups
// that have no finished clip yet.
window.HERO_AUTOPLAY = ["research", "kickstart", "sibc", "technical", "odl", "personal"];
