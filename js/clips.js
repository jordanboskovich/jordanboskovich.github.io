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
        description: "RadioHound: RF sensor network research, a Python client library, a key-fob dashboard, and a ray-tracing study.",
        short: "RadioHound: RF sensor network research.",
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
        description: "An impact tracker for 215+ projects, an Asana sync, and a team capacity report.",
        short: "An impact tracker for 215+ projects.",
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
        description: "Project lead on an AWS app and launch plan for Amazon Campus, after earlier Amazon, McKinsey, and Bosch projects.",
        short: "An AWS app and launch plan for Amazon.",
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
        description: "CTO of a startup: platform work, security hardening, and a job-matching algorithm in React and Supabase.",
        short: "CTO: platform, security, job matching.",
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
        description: "Robotic Football: mechanical redesigns, rewiring, and automated plays, finishing 2nd at nationals.",
        short: "Robotic Football: 2nd at nationals.",
      },
      {
        name: "Glass plasma sphere",
        src: "video/technical-plasma.mp4", webm: "video/technical-plasma.webm",
        description: "Caltech: plasma physics research intern, building probes and the circuits behind them.",
        short: "Caltech: plasma probes and circuits.",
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
      { name: "Iced coffee", src: "video/personal-coffee.mp4", webm: "video/personal-coffee.webm", description: "Iced coffee. Fuel, daily, not optional.", short: "Iced coffee. Fuel, daily." },
      { name: "Crochet bear", src: "video/personal-crochet.mp4", webm: "video/personal-crochet.webm", description: "A crochet bear. Handmade by me, not by a robot.", short: "A crochet bear, handmade by me." },
      { name: "Volleyball", src: "video/personal-volleyball.mp4", webm: "video/personal-volleyball.webm", description: "A volleyball, for when the workshop closes.", short: "For when the workshop closes." },
    ],
  },
];

// With no input, the machine runs through this order, skipping groups
// that have no finished clip yet.
window.HERO_AUTOPLAY = ["research", "kickstart", "sibc", "technical", "odl", "personal"];
