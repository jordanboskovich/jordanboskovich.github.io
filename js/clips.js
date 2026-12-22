// Hero data: one entry per control-panel button, in panel order.
//
// Clips are 1920x1080, upscaled from the 480p Kling drafts in video/source/
// (Real-ESRGAN realesr-animevideov3), each as MP4 and WebM.
//
// Each group has one or more items. An item with `src` has a finished clip;
// an item without one is shown as a readout over the rest image only.
// When a group has several clips, one is picked at random each time.
//
// webm (optional): a VP9 copy of src, preferred by browsers that play it.
// engrave: the short name printed under the group's button on the deck.
// label: the full group name, shown in capitals on the LCD.
// description: the item's sentence on the LCD (wide cabinets).
// short: about one line, used instead whenever the cabinet is narrower
//   than about 670px (phones, and laptop screens under about 870px tall).
//
// The words (label, engrave, description, short) come from content/site.json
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
        description: siteText.research.description,
        short: siteText.research.short,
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
        description: siteText.odl.description,
        short: siteText.odl.short,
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
        description: siteText.sibc.description,
        short: siteText.sibc.short,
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
        description: siteText.kickstart.description,
        short: siteText.kickstart.short,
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
        description: siteText.technical.football.description,
        short: siteText.technical.football.short,
      },
      {
        name: "Glass plasma sphere",
        src: "video/technical-plasma.mp4", webm: "video/technical-plasma.webm",
        description: siteText.technical.plasma.description,
        short: siteText.technical.plasma.short,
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
      { name: "Iced coffee", src: "video/personal-coffee.mp4", webm: "video/personal-coffee.webm", description: siteText.personal.coffee.description, short: siteText.personal.coffee.short },
      { name: "Crochet bear", src: "video/personal-crochet.mp4", webm: "video/personal-crochet.webm", description: siteText.personal.crochet.description, short: siteText.personal.crochet.short },
      { name: "Volleyball", src: "video/personal-volleyball.mp4", webm: "video/personal-volleyball.webm", description: siteText.personal.volleyball.description, short: siteText.personal.volleyball.short },
    ],
  },
];

// With no input, the machine runs through this order, skipping groups
// that have no finished clip yet.
window.HERO_AUTOPLAY = ["research", "kickstart", "sibc", "technical", "odl", "personal"];
