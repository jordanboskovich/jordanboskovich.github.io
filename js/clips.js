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
//
// The words (label, engrave, monitor, description) come from content/site.json
// by way of js/text.js. Edit them there, then run tools/build_pages.py.

const siteText = window.SITE_TEXT;

window.HERO_GROUPS = [
  {
    id: "research",
    label: siteText.research.label,
    engrave: siteText.research.button,
    page: "work/research.html",
    items: [
      {
        name: "Single-board computer",
        src: "video/research.mp4",
        webm: "video/research.webm",
        monitor: siteText.research.screen,
        description: siteText.research.description,
      },
    ],
  },
  {
    id: "odl",
    label: siteText.odl.label,
    engrave: siteText.odl.button,
    page: "work/odl.html",
    items: [
      {
        name: "Clipboard with a sticky-note kanban",
        src: "video/odl.mp4", webm: "video/odl.webm",
        monitor: siteText.odl.screen,
        description: siteText.odl.description,
      },
    ],
  },
  {
    id: "sibc",
    label: siteText.sibc.label,
    engrave: siteText.sibc.button,
    page: "work/sibc.html",
    items: [
      {
        name: "Slide stack",
        src: "video/sibc.mp4", webm: "video/sibc.webm",
        monitor: siteText.sibc.screen,
        description: siteText.sibc.description,
      },
    ],
  },
  {
    id: "kickstart",
    label: siteText.kickstart.label,
    engrave: siteText.kickstart.button,
    page: "work/kickstart.html",
    items: [
      {
        name: "Laptop",
        src: "video/kickstart.mp4", webm: "video/kickstart.webm",
        monitor: siteText.kickstart.screen,
        description: siteText.kickstart.description,
      },
    ],
  },
  {
    id: "technical",
    label: siteText.technical.label,
    engrave: siteText.technical.button,
    page: "work/technical.html",
    items: [
      {
        name: "Four-wheeled robot",
        src: "video/technical-robot.mp4", webm: "video/technical-robot.webm",
        monitor: siteText.technical.football.screen,
        description: siteText.technical.football.description,
      },
      {
        name: "Glass plasma sphere",
        src: "video/technical-plasma.mp4", webm: "video/technical-plasma.webm",
        monitor: siteText.technical.plasma.screen,
        description: siteText.technical.plasma.description,
      },
    ],
  },
  {
    id: "personal",
    label: siteText.personal.label,
    engrave: siteText.personal.button,
    page: "about.html",
    linkText: "About me",
    items: [
      { name: "Iced coffee", src: "video/personal-coffee.mp4", webm: "video/personal-coffee.webm", monitor: siteText.personal.coffee.screen, description: siteText.personal.coffee.description },
      { name: "Crochet bear", src: "video/personal-crochet.mp4", webm: "video/personal-crochet.webm", monitor: siteText.personal.crochet.screen, description: siteText.personal.crochet.description },
      { name: "Volleyball", src: "video/personal-volleyball.mp4", webm: "video/personal-volleyball.webm", monitor: siteText.personal.volleyball.screen, description: siteText.personal.volleyball.description },
    ],
  },
];

// With no input, the machine runs through this order, skipping groups
// that have no finished clip yet.
window.HERO_AUTOPLAY = ["research", "kickstart", "sibc", "technical", "odl", "personal"];
