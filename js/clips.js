// Hero data: one entry per control-panel button, in panel order.
//
// Clips are 1920x1080, upscaled from the 480p Kling drafts in video/source/
// (Real-ESRGAN realesr-animevideov3), each as MP4 and WebM.
//
// Each group has one or more items. An item with `src` has a finished clip;
// an item without one is shown as a readout over the rest image only.
// When a group has several clips, one is picked at random each time.
//
// monitor: up to two short lines for the amber LCD under the screen.
// webm (optional): a VP9 copy of src, preferred by browsers that play it.
// engrave: the short name printed under the group's button on the deck.
// description: the one line shown under the control deck.
// timing (optional, seconds into the clip): when the readout changes.
//   Defaults: scan 4.5 ("SCANNING..."), name 5.6, clear 7.0.

window.HERO_GROUPS = [
  {
    id: "research",
    label: "Wireless Institute Research",
    engrave: "Wireless Research",
    page: "work/research.html",
    items: [
      {
        name: "Single-board computer",
        src: "video/research.mp4",
        webm: "video/research.webm",
        monitor: ["WIRELESS", "RESEARCH"],
        description: "RadioHound: RF sensor network research, a Python client library, a key-fob dashboard, and a ray-tracing study.",
      },
    ],
  },
  {
    id: "odl",
    label: "Project Management @ ODL",
    engrave: "ODL Proj. Mgmt",
    page: "work/odl.html",
    items: [
      {
        name: "Clipboard with a sticky-note kanban",
        src: "video/odl.mp4", webm: "video/odl.webm",
        monitor: ["ODL", "PROJECT MGMT"],
        description: "An impact tracker for 215+ projects, an Asana sync, and a team capacity report.",
      },
    ],
  },
  {
    id: "sibc",
    label: "Student International Business Council",
    engrave: "SIBC",
    page: "work/sibc.html",
    items: [
      {
        name: "Slide stack",
        src: "video/sibc.mp4", webm: "video/sibc.webm",
        monitor: ["SIBC", "CONSULTING"],
        description: "Project lead on an AWS app and launch plan for Amazon Campus, after earlier Amazon, McKinsey, and Bosch projects.",
      },
    ],
  },
  {
    id: "kickstart",
    label: "Kickstart Careers",
    engrave: "Kickstart Careers",
    page: "work/kickstart.html",
    items: [
      {
        name: "Laptop",
        src: "video/kickstart.mp4", webm: "video/kickstart.webm",
        monitor: ["KICKSTART", "CTO"],
        description: "CTO of a startup: platform work, security hardening, and a job-matching algorithm in React and Supabase.",
      },
    ],
  },
  {
    id: "technical",
    label: "Technical Projects",
    engrave: "Technical Projects",
    page: "work/technical.html",
    items: [
      {
        name: "Four-wheeled robot",
        src: "video/technical-robot.mp4", webm: "video/technical-robot.webm",
        monitor: ["ROBOTIC", "FOOTBALL"],
        description: "Robotic Football: mechanical redesigns, rewiring, and automated plays, finishing 2nd at nationals.",
      },
      {
        name: "Glass plasma sphere",
        src: "video/technical-plasma.mp4", webm: "video/technical-plasma.webm",
        monitor: ["TECHNICAL", "PLASMA RESEARCH"],
        description: "Caltech: plasma physics research intern, building probes and the circuits behind them.",
      },
    ],
  },
  {
    id: "personal",
    label: "Personal",
    engrave: "Personal",
    page: "about.html",
    linkText: "About me",
    items: [
      { name: "Iced coffee", src: "video/personal-coffee.mp4", webm: "video/personal-coffee.webm", monitor: ["OFF THE CLOCK", "COFFEE"], description: "Iced coffee. Fuel, daily, not optional." },
      { name: "Crochet bear", src: "video/personal-crochet.mp4", webm: "video/personal-crochet.webm", monitor: ["OFF THE CLOCK", "CROCHET"], description: "A crochet bear. Handmade by me, not by a robot." },
      { name: "Volleyball", src: "video/personal-volleyball.mp4", webm: "video/personal-volleyball.webm", monitor: ["OFF THE CLOCK", "VOLLEYBALL"], description: "A volleyball, for when the workshop closes." },
    ],
  },
];

// With no input, the machine runs through this order, skipping groups
// that have no finished clip yet.
window.HERO_AUTOPLAY = ["research", "kickstart", "sibc", "technical", "odl", "personal"];
