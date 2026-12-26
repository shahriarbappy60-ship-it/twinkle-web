export type CareSlug =
  | "sleep"
  | "bath"
  | "diapering"
  | "dressing"
  | "play"
  | "outings";

export type CareIconName =
  | "moon"
  | "drop"
  | "layers"
  | "shirt"
  | "sparkles"
  | "backpack";

export type AgeFilterId = "all" | "0" | "1" | "2" | "3" | "5";

export interface CareStep {
  title: string;
  detail: string;
  tip?: string;
}

export interface CareTopic {
  slug: CareSlug;
  title: string;
  shortTitle: string;
  subtitle: string;
  icon: CareIconName;
  readTime: string;
  quickFacts: string[];
  ageNotes: Partial<Record<"0" | "1" | "2" | "3" | "5", string>>;
  steps: CareStep[];
  doList: string[];
  avoidList: string[];
  callDoctor: string;
  /** Real product IDs from src/data/products.ts */
  productIds: number[];
  /** Core starter IDs for 1-tap "Add basics" */
  starterIds: number[];
}

export const CARE_AGE_FILTERS: { id: AgeFilterId; label: string }[] = [
  { id: "all", label: "All ages" },
  { id: "0", label: "0–3 m" },
  { id: "1", label: "3–6 m" },
  { id: "2", label: "6–12 m" },
  { id: "3", label: "1–3 y" },
  { id: "5", label: "3–5 y" },
];

export const CARE_TOPICS: CareTopic[] = [
  {
    slug: "sleep",
    title: "Safer Sleep",
    shortTitle: "Sleep",
    subtitle: "Bare crib, back to sleep, calm nights.",
    icon: "moon",
    readTime: "2 min",
    quickFacts: ["Back only", "Firm flat surface", "Room-share 6m"],
    ageNotes: {
      "0": "Always place flat on their back. Stop swaddling at the first sign of rolling (often around 2 months).",
      "1": "Transition out of swaddles to arms-free sleep once your baby rolls or pushes up.",
      "2": "Keep the crib bare—lower the mattress once your baby can sit or pull up.",
      "3": "Consistent quiet wind-down (dim light, soft cotton pyjamas) helps toddlers settle.",
      "5": "A predictable bedtime routine and soft dim night light calm fear of the dark.",
    },
    steps: [
      {
        title: "Clear the sleep space",
        detail: "Use a firm, flat mattress with only a tight-fitting sheet—no pillows, bumpers, loose blankets, or soft toys.",
        tip: "Keep plush toys for supervised awake play only.",
      },
      {
        title: "Lay baby flat on their back",
        detail: "Every nap and every nighttime sleep, always start on the back.",
      },
      {
        title: "Keep layers light and breathable",
        detail: "Dress in one light layer more than an adult wears. Use an airy swaddle only before rolling begins.",
        tip: "In Dhaka AC rooms, choose light cotton rather than heavy quilts.",
      },
      {
        title: "Keep night feeds calm and dim",
        detail: "Use a warm, low night light instead of bright ceiling lights so baby settles right back to sleep.",
      },
    ],
    doList: [
      "Share the same room on a separate firm surface for at least 6 months",
      "Check chest or neck warmth instead of cool hands or feet",
      "Offer a clean pacifier at bedtime if your baby takes one",
    ],
    avoidList: [
      "Loose blankets, pillows, crib bumpers, or plush toys under 12 months",
      "Swaddling once baby starts attempting to roll over",
      "Sleeping on soft sofas, cushions, or tilted rockers",
    ],
    callDoctor: "Reach out promptly for noisy/labored breathing, fever in a baby under 3 months, or unusual drowsiness.",
    productIds: [22, 12, 13, 27],
    starterIds: [22, 13],
  },
  {
    slug: "bath",
    title: "Bath Time",
    shortTitle: "Bath",
    subtitle: "Gentle warmth, cord care, safe hold.",
    icon: "drop",
    readTime: "3 min",
    quickFacts: ["3× / week", "Wrist-warm water", "Hand always on"],
    ageNotes: {
      "0": "WHO recommends delaying the first bath 24 hours. Use sponge baths only until the cord stump falls off (1–3 weeks).",
      "1": "Short warm baths 3 times a week keep baby’s delicate skin soft without drying it out.",
      "2": "Babies may splash more—add a non-slip support and keep towels within arm’s reach.",
      "3": "Let toddlers play gently with cups while you stay right beside them.",
      "5": "Build independence with gentle washcloths while keeping adult supervision.",
    },
    steps: [
      {
        title: "Gather everything before starting",
        detail: "Place hooded towel, fresh diaper, washcloths, and cotton outfit within arm’s reach so you never step away.",
      },
      {
        title: "Test water with wrist or elbow",
        detail: "Water should feel neutral warm—never hot. Fill only a couple of inches for newborns.",
        tip: "Swirl water evenly before testing to avoid warm pockets.",
      },
      {
        title: "Sponge bath first (newborns)",
        detail: "Until the umbilical cord heals and falls off, wipe softly with a warm damp muslin cloth and keep the stump dry.",
      },
      {
        title: "Wash top to bottom",
        detail: "Start with face using plain water, then mild tear-free wash on hair, neck creases, and diaper folds last.",
      },
      {
        title: "Pat dry and wrap right away",
        detail: "Lift straight into a hooded towel, pat skin folds dry gently, and dress calmly to prevent chills.",
        tip: "Turn off the fan or AC briefly while drying newborns.",
      },
    ],
    doList: [
      "Keep at least one hand holding baby the entire time",
      "Use mild, fragrance-free wash sparingly and patch test first",
      "Pat skin folds gently dry—especially neck, thighs, and behind ears",
    ],
    avoidList: [
      "Leaving a baby or toddler alone near water even for one second",
      "Daily hot bubble baths that strip natural newborn skin oils",
      "Applying powders or oils directly onto the umbilical stump",
    ],
    callDoctor: "Contact a pediatrician if the cord area turns red, swollen, smells foul, or oozes pus.",
    productIds: [20, 8, 19, 7],
    starterIds: [7, 19, 8],
  },
  {
    slug: "diapering",
    title: "Diapering",
    shortTitle: "Diapers",
    subtitle: "Frequent changes, dry folds, rash care.",
    icon: "layers",
    readTime: "2 min",
    quickFacts: ["10–12 / day (NB)", "Front to back", "Brief air time"],
    ageNotes: {
      "0": "Newborns often need 10–12 changes daily. Fold the front waistband below the umbilical cord stump.",
      "1": "Change right after feeds or bowel movements to keep sensitive skin calm.",
      "2": "Switching to stretchy pull-up pants makes changes much easier for active crawlers.",
      "3": "Keep a wipe-clean mat handy for quick standing or potty-training transitions.",
      "5": "Focus on gentle wiping and washing hands together after bathroom breaks.",
    },
    steps: [
      {
        title: "Set up within one reach",
        detail: "Lay a padded changing mat flat and keep clean diaper, unscented wipes, and spare bodysuit ready.",
      },
      {
        title: "Wipe gently front to back",
        detail: "Use plain warm water with soft cloth or fragrance-free wipes, cleaning smoothly inside every skin crease.",
      },
      {
        title: "Dry fully before closing",
        detail: "Pat dry and give a few minutes of diaper-free air time whenever possible.",
        tip: "Warm Dhaka afternoons are great for short supervised air-time on a mat.",
      },
      {
        title: "Check fit and cord clearance",
        detail: "On newborns, fold the top edge down below the cord stump. Run two fingers around the waist to avoid tight marks.",
      },
      {
        title: "Seal wipes and wash hands",
        detail: "Snap the flip-lid shut right after use so wipes stay moist and fresh.",
      },
    ],
    doList: [
      "Change promptly after every bowel movement",
      "Use water-based, alcohol-free, fragrance-free wipes",
      "Let mild redness breathe before applying a thin plain barrier cream",
    ],
    avoidList: [
      "Scented wipes or harsh soaps on irritated skin",
      "Wiping back to front",
      "Ever leaving baby unattended on a raised changing surface",
    ],
    callDoctor: "See a doctor if diaper rash spreads, blisters, bleeds, causes fever, or does not improve after 3 days.",
    productIds: [5, 6, 17, 18],
    starterIds: [17, 18],
  },
  {
    slug: "dressing",
    title: "Dressing & Sizing",
    shortTitle: "Dressing",
    subtitle: "Weight-first sizing & breathable layers.",
    icon: "shirt",
    readTime: "2 min",
    quickFacts: ["Weight > age", "100% cotton", "Wash before wear"],
    ageNotes: {
      "0": "Newborns grow fast—keep a mix of 0–3 m and roomier 3–6 m cotton bodysuits ready.",
      "1": "Soft snaps at shoulders and legs make frequent outfit changes fuss-free.",
      "2": "Choose flexible, non-slip soft-sole booties or bare feet indoors while crawling.",
      "3": "Breathable tees and covered-waist pyjamas keep active toddlers comfortable day and night.",
      "5": "Simple pull-on layers build dressing confidence while keeping air flowing.",
    },
    steps: [
      {
        title: "Size by weight & length",
        detail: "Age tags are only rough guides. When between sizes, pick the roomier option so seams never pinch.",
      },
      {
        title: "Dress for Bangladesh weather",
        detail: "In humid heat, one airy cotton romper is enough. Add a light knit cardigan when moving into AC.",
        tip: "Skip thick knitted caps indoors unless the room feels genuinely cool.",
      },
      {
        title: "Check neck or chest warmth",
        detail: "Baby hands and feet often feel cool naturally—touch the upper chest or back of the neck to gauge comfort.",
      },
      {
        title: "Wash new clothes once first",
        detail: "A gentle pre-wash with mild baby detergent softens cotton and removes factory dust.",
      },
      {
        title: "Keep bibs handy for drool",
        detail: "Swap damp muslin bibs frequently to keep chin and neck folds dry and rash-free.",
      },
    ],
    doList: [
      "Favor breathable 100% combed cotton and organic muslin",
      "Dry washed clothes well in clean air or mild sun",
      "Remove loose ribbons, tags, or itchy seams before wearing",
    ],
    avoidList: [
      "Over-bundling babies indoors during warm weather",
      "Tight elastic ankles or wrists that leave red marks",
      "Synthetic non-breathable sleepwear in humid rooms",
    ],
    callDoctor: "Check in with your pediatrician if skin develops persistent itchy hives, oozing rashes, or signs of heat exhaustion.",
    productIds: [1, 16, 25, 2, 3, 26, 4, 24],
    starterIds: [1, 26],
  },
  {
    slug: "play",
    title: "Tummy Time & Play",
    shortTitle: "Play",
    subtitle: "Short supervised awake play every day.",
    icon: "sparkles",
    readTime: "2 min",
    quickFacts: ["Start Day 1", "3–5 min × 2–3", "Awake only"],
    ageNotes: {
      "0": "Begin Day 1 on your chest or a firm mat for 3–5 minutes, 2–3 times daily while wide awake.",
      "1": "Place a soft crinkle book just ahead to encourage lifting the head and tracking sounds.",
      "2": "Introduce chunky stacking rings for grasping, passing hand-to-hand, and sitting balance.",
      "3": "Heirloom plush friends and simple wooden puzzles spark early pretend play and focus.",
      "5": "Open-ended wooden puzzles support patience, color naming, and hand-eye control.",
    },
    steps: [
      {
        title: "Pick a calm awake window",
        detail: "Try tummy time after a diaper change or short nap—avoid pressing right after a big feed.",
      },
      {
        title: "Start small on a firm surface",
        detail: "Begin with 3–5 minutes on your chest or a clean flat mat, building up slowly as neck strength grows.",
      },
      {
        title: "Invite curiosity at eye level",
        detail: "Get down face-to-face and place a soft cloth crinkle book or gentle texture within view.",
      },
      {
        title: "Rotate simple toys as they grow",
        detail: "Keep 2–3 age-right toys out at a time—less clutter helps little minds stay calmly engaged.",
      },
      {
        title: "End safely before sleep",
        detail: "If baby grows drowsy during tummy time, gently roll them onto their back on a safe flat surface.",
      },
    ],
    doList: [
      "Always supervise tummy time and floor play directly",
      "Check plush stitching and wooden finishes regularly",
      "Wipe cloth and wooden toys clean after messy play",
    ],
    avoidList: [
      "Tummy time while baby is asleep",
      "Small detachable pieces, cords, magnets, or button batteries",
      "Overstimulating noisy screens in place of real touch",
    ],
    callDoctor: "Speak with your pediatrician if you ever notice one-sided head tilt, stiffness, or missed movement milestones.",
    productIds: [21, 10, 9, 11],
    starterIds: [21, 10],
  },
  {
    slug: "outings",
    title: "Safe Outings",
    shortTitle: "Outings",
    subtitle: "Fresh airflow, light packing, smooth trips.",
    icon: "backpack",
    readTime: "2 min",
    quickFacts: ["Open airflow", "Pack 2× spares", "5-point harness"],
    ageNotes: {
      "0": "Use a breathable cotton-linen carrier close to your chest or full-recline stroller for short calm outings.",
      "1": "Keep a spare muslin wrap for shade and a light layer if entering cold AC malls or cars.",
      "2": "Check harness straps snugly once baby starts leaning forward to look around.",
      "3": "Bring extra wipes, bib, and comfortable cotton spare tee for quick messes.",
      "5": "Let little explorers carry a small favorite toy while keeping essentials organized in one bag.",
    },
    steps: [
      {
        title: "Pack the calm backup kit",
        detail: "Always toss in 2× expected diapers, unscented wipes, folding mat, spare bodysuit, and a muslin cloth.",
        tip: "Keep one side pocket strictly for quick-grab wipes.",
      },
      {
        title: "Plan for heat and AC swings",
        detail: "Dress lightly for outdoor humidity and keep one airy cotton cardigan inside the backpack.",
      },
      {
        title: "Shade safely—never seal",
        detail: "Attach a breathable sun canopy loosely so fresh air flows across both sides of the stroller.",
        tip: "Drape only half the canopy in Dhaka heat to prevent trapped warmth.",
      },
      {
        title: "Double-check harness and hips",
        detail: "Fasten the 5-point stroller harness cleanly, or verify baby’s face is visible and kissable in a carrier.",
      },
      {
        title: "Refresh hands after public stops",
        detail: "Wipe little hands before snacks and snap the wipes lid shut tightly.",
      },
    ],
    doList: [
      "Keep baby’s face uncovered and clearly visible at all times",
      "Store soiled clothes in a separate pocket from clean cottons",
      "Avoid midday peak heat for newborn walks when possible",
    ],
    avoidList: [
      "Covering a stroller completely with a thick blanket or plastic sheet",
      "Hanging heavy shopping bags on the stroller handle (tip hazard)",
      "Leaving a baby inside a parked car even briefly",
    ],
    callDoctor: "Seek urgent care if a baby seems flushed, sweaty, lethargic, or refuses feeds after time in heat.",
    productIds: [15, 14, 23, 28],
    starterIds: [15, 23],
  },
];

export const QUICK_CHECKS = [
  {
    label: "Safe Sleep ABC",
    summary: "Alone · Back · Crib",
    detail: "Place baby alone, flat on their back, inside a bare crib with a firm mattress and fitted sheet.",
  },
  {
    label: "Bath Water Check",
    summary: "Wrist or elbow warm",
    detail: "Never rely only on your fingers. Water should feel neutrally warm on your inner wrist—never hot.",
  },
  {
    label: "When to Call Doctor",
    summary: "Fever, rash or breathing",
    detail: "Seek pediatric care promptly for fever in newborns under 3 months, breathing trouble, persistent vomiting, or worsening rashes.",
  },
] as const;

export function getCareTopic(slug: string): CareTopic | undefined {
  return CARE_TOPICS.find((t) => t.slug === slug);
}
