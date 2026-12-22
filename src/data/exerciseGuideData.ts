import {
  EXERCISE_CATALOG,
  getPrimaryMuscleCategory,
  type CatalogExercise,
  type MuscleCategory,
} from '../components/workout/exerciseCatalog';

export interface ExerciseMediaFrames {
  start: string;
  pull: string;
}

export interface ExerciseGuideStep {
  title: string;
  body: string;
}

export type ExerciseMovementVisual =
  | 'row'
  | 'press'
  | 'fly'
  | 'pulldown'
  | 'squat'
  | 'hinge'
  | 'curl'
  | 'extension'
  | 'raise'
  | 'core';

export interface ExerciseGuideEntry {
  key: string;
  title: string;
  shortLabel: string;
  subtitle: string;
  category: MuscleCategory;
  male?: ExerciseMediaFrames;
  female?: ExerciseMediaFrames;
  phase1: string;
  phase2: string;
  muscles: string[];
  equipment: string;
  target: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  movementVisual: ExerciseMovementVisual;
  steps: ExerciseGuideStep[];
  cueDo: string;
  cueDont: string;
}

export const GUIDE_CATALOG: Record<string, ExerciseGuideEntry> = {
  'barbell bent-over row': {
    key: 'barbell bent-over row',
    title: 'Barbell bent-over row',
    shortLabel: 'Barbell row',
    subtitle: 'Mid back · Barbell · Compound',
    category: 'Back',
    male: {
      start: '/assets/workouts/barbell_bent_over_row_male_1.png',
      pull: '/assets/workouts/barbell_bent_over_row_male_2.png',
    },
    female: {
      start: '/assets/workouts/barbell_bent_over_row_female_1.png',
      pull: '/assets/workouts/barbell_bent_over_row_female_2.png',
    },
    phase1: 'Phase 1 · Hinge & Grip',
    phase2: 'Phase 2 · Pull & Squeeze',
    muscles: ['Mid Back', 'Lats', 'Traps', 'Rear Delts'],
    equipment: 'Barbell',
    target: '4 × 8',
    level: 'Intermediate',
    movementVisual: 'row',
    steps: [
      {
        title: 'Hinge & grip',
        body: 'Stand hip-width apart, hinge forward ~45° with a flat back, and grip the bar just outside shoulder width.',
      },
      {
        title: 'Pull to lower ribs',
        body: 'Drive your elbows back toward your hips, pulling the barbell to your lower chest while squeezing your shoulder blades.',
      },
      {
        title: 'Control the lower',
        body: 'Pause briefly at the top, then lower the bar under control until your arms are extended without rounding your spine.',
      },
    ],
    cueDo: 'Keep your neck neutral and core braced so your torso stays steady throughout every rep.',
    cueDont: 'Avoid jerking the weight up with your lower back or flaring your elbows out to 90°.',
  },
  'single-arm dumbbell row': {
    key: 'single-arm dumbbell row',
    title: 'Single-arm dumbbell row',
    shortLabel: 'Single-arm DB row',
    subtitle: 'Lats · Dumbbell · Unilateral',
    category: 'Back',
    male: {
      start: '/assets/workouts/single_arm_dumbbell_row_male_1.png',
      pull: '/assets/workouts/single_arm_dumbbell_row_male_2.png',
    },
    female: {
      start: '/assets/workouts/single_arm_dumbbell_row_female_1.png',
      pull: '/assets/workouts/single_arm_dumbbell_row_female_2.png',
    },
    phase1: 'Phase 1 · Brace & Extend',
    phase2: 'Phase 2 · Row to Hip',
    muscles: ['Lats', 'Mid Back', 'Rear Delts'],
    equipment: 'Dumbbell',
    target: '3 × 10',
    level: 'Beginner',
    movementVisual: 'row',
    steps: [
      {
        title: 'Brace on bench',
        body: 'Place one knee and hand firmly on a flat bench, keeping your spine parallel to the floor.',
      },
      {
        title: 'Arc toward hip',
        body: 'Pull the dumbbell up in a slight arc toward your hip pocket, keeping your elbow close to your ribs.',
      },
      {
        title: 'Full stretch',
        body: 'Lower the weight slowly to a full shoulder stretch without twisting your torso.',
      },
    ],
    cueDo: 'Keep your shoulders square to the floor and pull with your back, not your bicep.',
    cueDont: 'Avoid rotating your chest open at the top to heave heavier weight.',
  },
  'chest-supported machine row': {
    key: 'chest-supported machine row',
    title: 'Chest-supported machine row',
    shortLabel: 'Machine row',
    subtitle: 'Mid back · Machine · Guided',
    category: 'Back',
    male: {
      start: '/assets/workouts/chest_supported_machine_row_male_1.png',
      pull: '/assets/workouts/chest_supported_machine_row_male_2.png',
    },
    female: {
      start: '/assets/workouts/chest_supported_machine_row_female_1.png',
      pull: '/assets/workouts/chest_supported_machine_row_female_2.png',
    },
    phase1: 'Phase 1 · Chest on Pad',
    phase2: 'Phase 2 · Drive Elbows Back',
    muscles: ['Mid Back', 'Lats', 'Rhomboids'],
    equipment: 'Machine',
    target: '3 × 12',
    level: 'Beginner',
    movementVisual: 'row',
    steps: [
      {
        title: 'Set seat & chest pad',
        body: 'Adjust the seat so the handles align with your lower chest, and press your torso firmly into the pad.',
      },
      {
        title: 'Pull & squeeze',
        body: 'Draw the handles back toward your ribs, keeping your chest glued to the pad and squeezing your mid-back.',
      },
      {
        title: 'Controlled return',
        body: 'Extend your arms forward smoothly without letting your shoulders roll off the pad.',
      },
    ],
    cueDo: 'Keep your chest planted against the pad throughout the entire set to isolate your upper back.',
    cueDont: 'Avoid leaning back off the pad or shrugging your shoulders up during the pull.',
  },
  'chest-supported dumbbell row': {
    key: 'chest-supported dumbbell row',
    title: 'Chest-supported dumbbell row',
    shortLabel: 'Chest-supp. DB row',
    subtitle: 'Mid back · Dumbbell · Incline Bench',
    category: 'Back',
    male: {
      start: '/assets/workouts/chest_supported_dumbbell_row_male_1.png',
      pull: '/assets/workouts/chest_supported_dumbbell_row_male_2.png',
    },
    female: {
      start: '/assets/workouts/chest_supported_dumbbell_row_female_1.png',
      pull: '/assets/workouts/chest_supported_dumbbell_row_female_2.png',
    },
    phase1: 'Phase 1 · Hang & Brace',
    phase2: 'Phase 2 · Pull Both Dumbbells',
    muscles: ['Mid Back', 'Traps', 'Rear Delts'],
    equipment: 'Dumbbell',
    target: '3 × 12',
    level: 'Intermediate',
    movementVisual: 'row',
    steps: [
      {
        title: 'Lie on 45° incline',
        body: 'Set an incline bench to ~45°, lie chest-down with feet planted, and let the dumbbells hang straight down.',
      },
      {
        title: 'Row to ribs',
        body: 'Pull both dumbbells up beside your ribs, driving your elbows back at a 45° angle.',
      },
      {
        title: 'Lower with control',
        body: 'Pause at the top for 1 second, then lower the dumbbells smoothly to full arm extension.',
      },
    ],
    cueDo: 'Keep your ribcage pressed into the bench and focus on squeezing between your shoulder blades.',
    cueDont: 'Avoid swinging the dumbbells forward at the bottom or lifting your chest off the bench.',
  },
  'face pulls': {
    key: 'face pulls',
    title: 'Face pulls',
    shortLabel: 'Face pulls',
    subtitle: 'Rear delts · Traps · Cable',
    category: 'Shoulders',
    male: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrC6dQDlxMF84F_F5N6YLqZHeX3gURWTANitdmNkG9ZO851-29Xh7lUsKIV5giiHo0ZN1ctlvYRzt0I0RbkvyWzHoLtRYlZT0D4S7a530AHm-ORJ70JH_zg7f2Y5aVIE1xFbSv7klSIB01g8mIh8isp_NL3sOuU4cRq3Z8t5NlEf4nE0dF7pSijCQJxPiZyG5jzziOgDTLRKIemTf2oqmh8EvnmsNZBP-cB24SHLL8_BP54a1nq0JM12vbA',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrAF0d4NT_3qvTcy8x5qDXm1RtjhsYJjw61NYtju-xHoXZsydxuNhSoBWLmeRmGhPF2SjMRkoShL4WfTCIytN0Ek3zTfCg8M4AteaJmFBCdY1Nh5AU7Cq0yGBWus6Qd_41umF5GuVRXOQGMEv8CSyaTHjBKcg3ZEKdRE1uYVNTK_KiJ7LVGaYzgvaM1faER57Ckb_UhkEeC9mpTPU4h9--yAUxBL6WrpSk2LABxJPUQLXoz2Oxa4Yixbgw',
    },
    female: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrB4nJpPK8Ab8O709TcwWuXyseM1NArMomuBdXQn81TC7-F0TNmi-j-uTUqt4OtGvcpQj6qJhV8KRC8_9oMhbIF2bpEpPgcNKP1MdvFlHCCHVq1kCWE995WvXb9CmuNeF-eJZISjiw6EJfR6VSV9Aes1wbbuuIuYJ6GrbVMs2o__pYKIAB5LftnSoOJWChq7LN4gUxiYBHHddoRGm73COQjDs0lrK1pTv_2uOPKKKoO-fgvukoufz7m5U6BqzA',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrBAZtaxSgpq4dNkN0cpX3bNVg0TVvs2YKCqMX_9JhNv2AdIb_X5n-_dsAZk3c0fpd0qOOMk83gWE1sjS3S8G4YuamDKcq2ePwAFzfalGcVaNTq-lIiWvPnM3QH1zWX9uQ0Tid9P_fSGugAHTFULRv_wKQnKsDr188uvbvT1kA3nOi5unB_9PVQragKFW8WoY6XlR4dPshLUt-9g585WjmNA9OSa0hoNI2cYUGTgs777LUPjG1HS97MVAqY',
    },
    phase1: 'Phase 1 · High Rope Grip',
    phase2: 'Phase 2 · Pull to Temples',
    muscles: ['Rear Delts', 'Traps', 'Rotator Cuff'],
    equipment: 'Cable',
    target: '3 × 15',
    level: 'Beginner',
    movementVisual: 'row',
    steps: [
      {
        title: 'Set rope high',
        body: 'Set a cable pulley to upper-chest or eye height and grip the rope with thumbs pointing back.',
      },
      {
        title: 'Pull to forehead',
        body: 'Pull the rope handles toward your temples while externally rotating your hands and squeezing your upper back.',
      },
      {
        title: 'Return smoothly',
        body: 'Extend your arms back toward the pulley under control while keeping your ribs down.',
      },
    ],
    cueDo: 'Lead with your thumbs and wrists so your rear delts do the work.',
    cueDont: 'Avoid leaning back or shrugging your shoulders up toward your ears.',
  },
  'barbell bench press': {
    key: 'barbell bench press',
    title: 'Barbell bench press',
    shortLabel: 'Bench press',
    subtitle: 'Mid chest · Barbell · Compound',
    category: 'Chest',
    male: {
      start: '/assets/workouts/barbell_bench_press_male_1.jpeg',
      pull: '/assets/workouts/barbell_bench_press_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/barbell_bench_press_female_1.jpeg',
      pull: '/assets/workouts/barbell_bench_press_female_2.jpeg',
    },
    phase1: 'Phase 1 · Lockout & Brace',
    phase2: 'Phase 2 · Lower to Chest',
    muscles: ['Mid Chest', 'Front Delts', 'Triceps'],
    equipment: 'Barbell',
    target: '4 × 8',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Set arch & grip',
        body: 'Pin your shoulder blades back and down into the bench, plant your feet, and grip the bar slightly wider than shoulder width.',
      },
      {
        title: 'Lower to mid chest',
        body: 'Lower the barbell with control to your lower sternum while keeping elbows tucked ~45° from your torso.',
      },
      {
        title: 'Drive through feet',
        body: 'Press the bar smoothly back up and slightly toward your rack position until your elbows lock cleanly.',
      },
    ],
    cueDo: 'Keep wrists stacked directly over forearms and shoulder blades retracted throughout every rep.',
    cueDont: 'Avoid bouncing the bar off your chest or flaring elbows out to 90°.',
  },
  'incline dumbbell press': {
    key: 'incline dumbbell press',
    title: 'Incline dumbbell press',
    shortLabel: 'Incline DB press',
    subtitle: 'Upper chest · Dumbbell · Compound',
    category: 'Chest',
    male: {
      start: '/assets/workouts/incline_dumbbell_press_male_1.jpeg',
      pull: '/assets/workouts/incline_dumbbell_press_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/incline_dumbbell_press_female_1.jpeg',
      pull: '/assets/workouts/incline_dumbbell_press_female_2.jpeg',
    },
    phase1: 'Phase 1 · Top Lockout',
    phase2: 'Phase 2 · Lower to Upper Chest',
    muscles: ['Upper Chest', 'Front Delts', 'Triceps'],
    equipment: 'Dumbbell',
    target: '3 × 10',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Set 30° bench angle',
        body: 'Rest back firmly on a 30° incline bench with feet planted and press the dumbbells evenly over your upper chest.',
      },
      {
        title: 'Lower with deep stretch',
        body: 'Descend for 2 seconds until your elbows reach just below bench level beside your upper chest.',
      },
      {
        title: 'Press in slight arc',
        body: 'Drive the dumbbells upward until arms are extended cleanly over your upper chest without clanking weights.',
      },
    ],
    cueDo: 'Keep your chest lifted toward the ceiling to emphasize upper pec fibers.',
    cueDont: 'Avoid setting the bench too steep (over 45°), which shifts load onto front delts.',
  },
  'high cable fly': {
    key: 'high cable fly',
    title: 'High cable fly',
    shortLabel: 'High cable fly',
    subtitle: 'Lower chest · Cable · Isolation',
    category: 'Chest',
    male: {
      start: '/assets/workouts/high_cable_fly_male_1.jpeg',
      pull: '/assets/workouts/high_cable_fly_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/high_cable_fly_female_1.jpeg',
      pull: '/assets/workouts/high_cable_fly_female_2.jpeg',
    },
    phase1: 'Phase 1 · Wide Stretch',
    phase2: 'Phase 2 · Squeeze Downward',
    muscles: ['Lower Chest', 'Mid Chest', 'Front Delts'],
    equipment: 'Cable',
    target: '3 × 12',
    level: 'Beginner',
    movementVisual: 'fly',
    steps: [
      {
        title: 'Set pulleys high & stagger stance',
        body: 'Set both cable pulleys above head height, step forward into a staggered stance, and hold handles wide with soft elbows.',
      },
      {
        title: 'Sweep down and inward',
        body: 'Drive your arms downward and inward in a wide arc until your hands meet in front of your lower chest and waist.',
      },
      {
        title: 'Open smoothly',
        body: 'Resist the cables back up and wide until you feel a deep stretch across your lower pecs without bending elbows further.',
      },
    ],
    cueDo: 'Keep your chest proud and maintain a fixed soft elbow bend throughout the downward sweep.',
    cueDont: 'Avoid pressing straight forward or letting your shoulders round forward at the bottom.',
  },
  'low cable fly': {
    key: 'low cable fly',
    title: 'Low cable fly',
    shortLabel: 'Low cable fly',
    subtitle: 'Upper chest · Cable · Isolation',
    category: 'Chest',
    male: {
      start: '/assets/workouts/low_cable_fly_male_1.jpeg',
      pull: '/assets/workouts/low_cable_fly_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/low_cable_fly_female_1.jpeg',
      pull: '/assets/workouts/low_cable_fly_female_2.jpeg',
    },
    phase1: 'Phase 1 · Low Stretch',
    phase2: 'Phase 2 · Scoop Upward',
    muscles: ['Upper Chest', 'Inner Chest', 'Front Delts'],
    equipment: 'Cable',
    target: '3 × 12',
    level: 'Beginner',
    movementVisual: 'fly',
    steps: [
      {
        title: 'Set pulleys low & brace',
        body: 'Set both pulleys to the lowest setting, step forward slightly, and hold the handles near hip height with palms facing forward.',
      },
      {
        title: 'Scoop up to chest level',
        body: 'Arc both arms upward and inward until your hands meet in front of your upper chest and collarbone, squeezing your upper pecs.',
      },
      {
        title: 'Control back down',
        body: 'Lower the handles back along the same wide path until you reach a full upper-chest stretch.',
      },
    ],
    cueDo: 'Lead slightly with your pinkies at the top to maximize upper-chest contraction.',
    cueDont: 'Avoid shrugging your traps or swinging your torso backward to lift heavier weight.',
  },
  'pec deck': {
    key: 'pec deck',
    title: 'Pec deck',
    shortLabel: 'Pec deck',
    subtitle: 'Chest · Machine · Isolation',
    category: 'Chest',
    male: {
      start: '/assets/workouts/pec_deck_male_1.jpeg',
      pull: '/assets/workouts/pec_deck_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/pec_deck_female_1.jpeg',
      pull: '/assets/workouts/pec_deck_female_2.jpeg',
    },
    phase1: 'Phase 1 · Open Stretch',
    phase2: 'Phase 2 · Squeeze Center',
    muscles: ['Mid Chest', 'Inner Chest'],
    equipment: 'Machine',
    target: '3 × 12',
    level: 'Beginner',
    movementVisual: 'fly',
    steps: [
      {
        title: 'Align handles with chest',
        body: 'Set seat height so handles track at mid-chest level and press your upper back against the pad.',
      },
      {
        title: 'Squeeze pads together',
        body: 'Bring both arms forward in a smooth arc until handles nearly touch, holding the peak contraction briefly.',
      },
      {
        title: 'Control the eccentric',
        body: 'Return the handles out to a comfortable shoulder stretch without letting shoulders roll forward.',
      },
    ],
    cueDo: 'Keep shoulders pressed down and back into the seat pad throughout the movement.',
    cueDont: 'Avoid letting the stack slam down or extending too far behind your torso line.',
  },
  'incline barbell bench press': {
    key: 'incline barbell bench press',
    title: 'Incline barbell bench press',
    shortLabel: 'Incline BB press',
    subtitle: 'Upper chest · Barbell · Compound',
    category: 'Chest',
    male: {
      start: '/assets/workouts/incline_barbell_bench_press_male_1.jpeg',
      pull: '/assets/workouts/incline_barbell_bench_press_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/incline_barbell_bench_press_female_1.jpeg',
      pull: '/assets/workouts/incline_barbell_bench_press_female_2.jpeg',
    },
    phase1: 'Phase 1 · Unrack & Brace',
    phase2: 'Phase 2 · Lower to Upper Chest',
    muscles: ['Upper Chest', 'Front Delts', 'Triceps'],
    equipment: 'Barbell',
    target: '4 × 8',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Unrack & stabilize',
        body: 'Grip the barbell just outside shoulder width on an incline bench and bring it smoothly over your clavicle.',
      },
      {
        title: 'Lower to upper chest',
        body: 'Control the bar down to touch right below your collarbone while keeping elbows tucked slightly inward.',
      },
      {
        title: 'Press straight up',
        body: 'Drive evenly with both arms back over your shoulders without lifting your hips off the seat.',
      },
    ],
    cueDo: 'Pin your upper back to the bench and keep your forearms vertical from the side view.',
    cueDont: 'Avoid letting the bar drift forward toward your stomach or flaring elbows wide.',
  },
  'flat dumbbell press': {
    key: 'flat dumbbell press',
    title: 'Flat dumbbell press',
    shortLabel: 'Flat DB press',
    subtitle: 'Mid chest · Dumbbell · Compound',
    category: 'Chest',
    male: {
      start: '/assets/workouts/flat_dumbbell_press_male_1.jpeg',
      pull: '/assets/workouts/flat_dumbbell_press_male_2.jpeg',
    },
    female: {
      start: '/assets/workouts/flat_dumbbell_press_female_1.jpeg',
      pull: '/assets/workouts/flat_dumbbell_press_female_2.jpeg',
    },
    phase1: 'Phase 1 · Top Lockout',
    phase2: 'Phase 2 · Lower to Chest',
    muscles: ['Mid Chest', 'Triceps', 'Front Delts'],
    equipment: 'Dumbbell',
    target: '3 × 10',
    level: 'Beginner',
    movementVisual: 'press',
    steps: [
      {
        title: 'Set at chest level',
        body: 'Lie flat with feet planted and hold the dumbbells just outside chest level with palms facing forward.',
      },
      {
        title: 'Press evenly',
        body: 'Push both dumbbells straight up above your chest until elbows are nearly locked.',
      },
      {
        title: 'Control descent',
        body: 'Lower the dumbbells slowly to feel a steady stretch across your chest before the next rep.',
      },
    ],
    cueDo: 'Rotate knuckles slightly inward at a 30–45° angle so shoulders feel comfortable at the bottom.',
    cueDont: 'Avoid dropping your elbows rapidly or letting dumbbells drift unevenly side to side.',
  },
  'incline dumbbell fly': {
    key: 'incline dumbbell fly',
    title: 'Incline dumbbell fly',
    shortLabel: 'Incline DB fly',
    subtitle: 'Upper chest · Dumbbell · Isolation',
    category: 'Chest',
    male: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrAn_FIKqhcN-AU9LHEaZQ-P96Yo0YvuyejXdPfMc9OvO2g98B2ryCiygNUF2FbhnWfEBbv4QWEOBNNgX2XKi8DcieZHbvD7lqvD2wcwz0WwRG-EmOHArmw68XUh60hNH8ojRq1YBL1r-XHPPQO1JhpwkZAwDkTkGtq3vh1YUb6qK129nPu4tjBFReLb1avsA9alpxAheLqfXJ_UJ_g9Gz_MmwPVRYRwQ8AbacVvtfFZeHKAd6t9mSW2m_MXDaM',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrCGRqn67PJ_VmBR4_O3gHAzeiqRs3gBHZBMx16YkbYP5mDTRRVpkAU8Zbg4cZ61dHbvHGTEWHVJlsfbaDkKoIbVRaZzaRRphrb9v3k_kiUaHHmj7To0zA9IstNp-_IlNmxASsrEMQ4MohtpVqhVJIqobqpN1cx7X37ShBco5BRB1_5ARcxW7o4GGdYJYJxT2Te-fMhHmQoijlr__labNwNpqUtWSTSRbR-pr23JMW9DN4mqgK66i2h2cgLzhbg',
    },
    female: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrCzSFmyUQU6Qzh2V2_Y99eRdFsTp0WObt2gaO4Ny4qXlrGcmK3nipfdgZyCj04pNUdryujpmO3ZdPwn_pJFCS9NZfJTtcVO6mFgdzbnBJ0iraD4wEnz8qmmCpNPOyl3U9t2Nux7AwS4CsS5UmzPOSKCpFNJe8IqrP_Hl_GrfD7Ez-VQvoixs9Mcaqy0O4ltnoUV9-Kpgj5yY3arMKDhcd1fdo4MkwzVjJk9VVS9pYwgm05mDwajunk2BuK3C5oRO0E',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrCwtutZgyqrkJHoZwI9L6AHS0k-Eyqx_d0R9aJfKUrYwVQ6xrzcg8DUTlBeErgBh8ajmATcqEEU3TPl1m4Q35aaOGYplti5v-XmtjYryMwHkKbTezLY6EQ9yiSXQ3TmvXntr47Wle-Q2w-Vdj-5Ud8QbhDnKbyHtT8YJiaR4gfqh6wo64-CbZKULhIuXTj9xkYklM9IrksjX-tjmJw0zdDccI5M_twjYajmkTkkbRsj7bsHID1u80Tn8OtTnW_udQ',
    },
    phase1: 'Phase 1 · Wide Arc Stretch',
    phase2: 'Phase 2 · Sweep & Squeeze',
    muscles: ['Upper Chest', 'Inner Chest'],
    equipment: 'Dumbbell',
    target: '3 × 12',
    level: 'Intermediate',
    movementVisual: 'fly',
    steps: [
      {
        title: 'Set wide arc',
        body: 'Start on a 30° incline bench with dumbbells pressed over your upper chest, palms facing inward and elbows softly bent.',
      },
      {
        title: 'Open into stretch',
        body: 'Lower both dumbbells out to the sides in a wide arc until you feel a controlled upper-chest stretch.',
      },
      {
        title: 'Sweep together',
        body: 'Squeeze your pecs to bring the dumbbells back together above your chest along the same arc.',
      },
    ],
    cueDo: 'Stop lowering once your elbows align with the bench pad to protect your shoulder joints.',
    cueDont: 'Avoid going heavy enough that you have to bend your elbows into a press.',
  },
  'chest dips': {
    key: 'chest dips',
    title: 'Chest dips',
    shortLabel: 'Chest dips',
    subtitle: 'Lower chest · Bodyweight · Compound',
    category: 'Chest',
    male: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrCEci60MXGY0SLFJ1okDbLcn2zNQ_IdI5Fgxy3amb6xz1Tcg3EzUTAuIHtLAA4rqQx5gAdyjnXRmwM_ijnvDCz-5DQYx8OdzFsiSu6lHpbNaL0ah0kxE-bVn-YlCHDK_YuGCbf1YLSLIWai4dW18WrpGrk5TOEdJnQRdnugcrHroR6jKjMuoVdtybo_HJnqx4Q52msOjrrRFxrh92UnbtOIeJ8TAT3Uze_fQbGKe_Fads45HOvxhFodfho',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrBEC2B0t5yBx7BoZXuvBo6Spd0riHaCgTkfyppqPBTgZp4bQn8aWUReMt9sBy_2mwQ9NZYZhMPYLGbPKAuJr_ogPmUvR5yxzfGF0-hDRiDLn9Phh3TSrINSEMjOTP2t18gnOVXAz0gRUgTXazTkCGUmgtsV_bkIrwIeuYR_cXJOJpQvxm-jgkTkEafroepd8bMZW_dNZp7UXc3UQjnpUgpVd0dBQlFYxBCHkwrlTVvxRxxpdokQ8b-PZQ',
    },
    female: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrAOZ1FbJtDYMV8SX4DN0roQnjTvQaPg6KyDiFmQS2qN_GTJhDpc2XutcdIIaODNIJqkx37ovQpscHKW2dn3kNMgREBf--2O7R92IfoJCXu4xYUZL_IRe68fcO-Gv2CguHv6m2Unid8rd6iuvty2t2xX7prxY0VfBBYHpRq-mUXerkizAk6oMjyLiiwKqIIGPvpnq3_Fm6or5OAcsQ_KWSpH7Xf1jL0hU52IqsiuK482x5h6zkcRTE6tGtVnHg',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrBE8ighk9fm33kyKYuU3fyAeKpaTpujD3_xWSttEuItifqmt-TK-Lvf0rdqLfAOSumEPk6_1aHtp2jgOlvfnb86AO4yfsRNYwkc0A5ahSXFbWG04TTfRrWppJ64R9haH8fsGKy43JYdb8Xg9POJqoYwhH1SL2AqHR7yEgR-ebo_ms8R4_ExDVlQXuzvxztC1x-MAOfrSoOurFzdezg24-3qxm0cRqn-Us0aTMD4RT6XynbywMWch-76ZRzw',
    },
    phase1: 'Phase 1 · Support & Lean',
    phase2: 'Phase 2 · Lower to 90°',
    muscles: ['Lower Chest', 'Triceps', 'Front Delts'],
    equipment: 'Dip Bars',
    target: '3 × 10',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Support & lean forward',
        body: 'Grip parallel dip bars, lock your shoulders down away from your ears, and lean your torso ~20–30° forward.',
      },
      {
        title: 'Lower smoothly',
        body: 'Bend your elbows slightly outward and lower until upper arms are parallel to the bars.',
      },
      {
        title: 'Press to top',
        body: 'Drive straight back up through your palms while maintaining the slight forward chest lean.',
      },
    ],
    cueDo: 'Keep legs tucked slightly behind you to naturally encourage a chest-focused forward torso angle.',
    cueDont: 'Avoid dropping below 90° if your front shoulders roll forward at the bottom.',
  },
  'push-ups': {
    key: 'push-ups',
    title: 'Push-ups',
    shortLabel: 'Push-ups',
    subtitle: 'Chest · Bodyweight · Compound',
    category: 'Chest',
    male: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrDr1RAKV8cZCxZIsCu-Pb0gHQXnRUfl9awublaolqNGQkrqxIzbE4xO-G0u0sYtXG8wMBBjvWyf8n_52mtHwLbOCtmrOYFKYTXgdyxqGrqQt_8wtWi6uBl9doRvgXcJ6V_aPECfvz6sjmYZabsk7ozkMyAHQ2zELu_nyuoy88FbQljxOSAIoeH2ujV5niZd0mEaSgNvVLLdQxFb9mv33cVc7-LYy71ADLBeVt2tr7RY8nRSxz9Ham4',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrC0aSANeA3Ici8buHMvLpT5bAmYspmkoyGrd0UEA8P4CMzg20-GRlqM_fQxJOat3kwyrsph3yQBKE1ZwHIq4WILcvPqGJAoaqbFxzhNvB8Qc2mUfGyfTAwVWfsZcs8nbVPztudo_J-HwpfJQVSsUKwroBiK4-p6whfFoyt5hVCypTAVjPZdyxX9jU5_P8yrJYKgtcNXjQgQLQPCT09p_KYdwm4pzHQ5wjdLgO7VuMW22bgMzpY-',
    },
    female: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrD0PGBVQSrASyEbY01L4rvcWgGfFBSNR9LKVMMvD_7F2wAuIjsyrw0fic7EQcvsGfftlhSjDW8d8YmmImSJ6olp784g7gIVHdoIe8NLIuSGSqBfjBM84RQR4YuuA0qxHekGImL5Zi1qTF7qpVQzU9NI-gl0_GgHUs4yHhmlTZsfDK_Qak2fdoA558DHz433ngyjJwNW6Wjlk3sHLu4Z3KdYKve7RMon0VgDbDZqoKs6awmynzjzJ1rO3d0',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrDpqOq-srxXNO-4bfoepKB9eHU6CdSmTAp9ztJrBpK9LQpS2QiKjhJy85Psp0hr5GBNcpNWjiHuAlFDvioHaPsJjCDp-BBSmb7lyvJSUI1vaDxfSrmQmRJZaLSnckbFZCC_Fr42RsW23aVzqhYxIKJ-qDozuop_PDbt2H4psj6Po-cPQKh1MOjNl-aRTwF0aR4O-T0FJmLIZJX5kdgC3eXLxSmUVadK5vvS1Up3J16l9hPU2RFGYds1jQ',
    },
    phase1: 'Phase 1 · High Plank',
    phase2: 'Phase 2 · Lower Chest',
    muscles: ['Mid Chest', 'Triceps', 'Core'],
    equipment: 'Bodyweight',
    target: '3 × 15',
    level: 'Beginner',
    movementVisual: 'press',
    steps: [
      {
        title: 'Lock high plank',
        body: 'Place hands slightly wider than shoulder width, brace abs and glutes, and align ears with heels.',
      },
      {
        title: 'Lower chest cleanly',
        body: 'Descend as one rigid unit with elbows angled ~45° back until chest hovers just above the floor.',
      },
      {
        title: 'Push through floor',
        body: 'Press firmly into the floor and protract your shoulder blades slightly at the top.',
      },
    ],
    cueDo: 'Keep your ribs tucked and glutes squeezed so your hips move at the same speed as your chest.',
    cueDont: 'Avoid letting your lower back sag or flaring elbows out into a wide T-shape.',
  },
  'decline push-ups': {
    key: 'decline push-ups',
    title: 'Decline push-ups',
    shortLabel: 'Decline push-ups',
    subtitle: 'Upper chest · Bodyweight · Compound',
    category: 'Chest',
    male: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrCaIZd0BXAMoYb35RSzMGigTEoxGxW-Qp7hlDsbzeCoywfTFwxAOl2bfVHBfjOHQBlgxtcsraTXlwcAKQqTcnZ7g6XrW_0HdERKf1lN78WrptLDtAyouwn4J-V0H_VQ5R2efDZvhntGTKY7ZYy-IFkt6YQH0zOAZbD75iuoyLVzghi1Wn4lo4BuIpl2hhri9ixQtNhDjZmAz6ouwtkm1EO5S6iMAGZ_xxlSlDI1gZgK6MVEWVTf1KuSMjW3JzUgxek',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrAfb1IfJyeewYc-EdnXCN6T3uTamolyHL5bQc2buBDrsUxq44wcqEfbsUjubOj1oK2GfOr1r9ezS1LVL8qXaSmlFYysgYPhWGDnQlUVMW6OUeTmlWTyfl96FO80yJWtrqOEu72nf6hcI1dZ9qZdDsjf6ruHzd1Qior1OBvS-2rii_M-HuhawTdzRyUsEkdRGB-k2bJ0pAafqHrYIlJqHBBzOar57ebiYLZb895QZCdYiXvDSBQXjdEdaK0ZrqsU',
    },
    female: {
      start:
        'https://lh3.googleusercontent.com/aida/ALJJyrB2_WEn4lCoAdiyWaJaHi3DsxMXhMfdsBq7wnOVGAONHTpDxsrk6eNfz4gIK2BPmhnbwMAQPwuIHlaDbI1Ae3bf336N6W9ck_Ab8gMcomU6NdQleopF-e6J60WrUrL1uTcGgjbyg7cusvxRD1AVcoNJmM6x85kqxS_YFPn8_gVVw_sQTmVyven3kPb2Ra_1IJUWJVVlgFwx5PG1dJpLR3t94M-NaOGU4l5LfAC7-fjS9NIbNv9_8Jvr5oQ3MyIixapK',
      pull:
        'https://lh3.googleusercontent.com/aida/ALJJyrAa_2KVkLFi0ydl9BZovpFUrafPYNCksRQ-uKM6eymrGxZHZQWlj1-2QQiVOM9-KsTIctyBana3LWWvTPz_6-RBC0gIuN7wywTjTCXsVAWltzYpjDAlJm1Tv6ntIkHrIVPCSyd26XZKCV83BUnODHXeBd9PmXOOUl7_E567dULoWZl6u_JZ475CrIKPVkXXqNQK76Zti_rTM-Kj-5ZgU1HWcYNZYfFkE21xZSaWUFvEPCHULpC0tMflALNyWLig9qQ',
    },
    phase1: 'Phase 1 · Feet Elevated',
    phase2: 'Phase 2 · Lower to Floor',
    muscles: ['Upper Chest', 'Front Delts', 'Triceps'],
    equipment: 'Bench',
    target: '3 × 12',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Elevate feet evenly',
        body: 'Place your toes on a sturdy bench or box and set hands shoulder-width apart directly under upper chest.',
      },
      {
        title: 'Lower upper chest',
        body: 'Keep a tight core plank as you bend elbows back ~45° and lower your chin and upper chest toward the floor.',
      },
      {
        title: 'Press smoothly up',
        body: 'Drive evenly back to full lockout while keeping hips level with your shoulders.',
      },
    ],
    cueDo: 'Brace your abs hard before every rep so gravity doesn’t pull your lower back into an arch.',
    cueDont: 'Avoid letting your head jut forward to touch the floor before your chest gets close.',
  },
};

const ALIAS_KEYS: Record<string, string> = {
  'bench press': 'barbell bench press',
  'barbell row': 'barbell bent-over row',
  'db bench': 'flat dumbbell press',
  'incline press': 'incline dumbbell press',
  'incline bench': 'incline barbell bench press',
  'incline barbell press': 'incline barbell bench press',
  'incline bench press': 'incline barbell bench press',
  'incline bb press': 'incline barbell bench press',
  'cable fly': 'high cable fly',
  'high-to-low cable fly': 'high cable fly',
  'low-to-high cable fly': 'low cable fly',
  'pec deck machine fly': 'pec deck',
  'db fly': 'incline dumbbell fly',
  'db row': 'single-arm dumbbell row',
  'machine row': 'chest-supported machine row',
  'db chest row': 'chest-supported dumbbell row',
};

function inferMovementVisual(nameLower: string, category: MuscleCategory): ExerciseMovementVisual {
  if (nameLower.includes('fly') || nameLower.includes('pec deck') || nameLower.includes('pullover')) {
    return 'fly';
  }
  if (nameLower.includes('pulldown') || nameLower.includes('pull-up') || nameLower.includes('chin-up')) {
    return 'pulldown';
  }
  if (nameLower.includes('row') || nameLower.includes('face pull')) {
    return 'row';
  }
  if (nameLower.includes('squat') || nameLower.includes('lunge') || nameLower.includes('leg press') || nameLower.includes('step-up')) {
    return 'squat';
  }
  if (nameLower.includes('deadlift') || nameLower.includes('rdl') || nameLower.includes('thrust') || nameLower.includes('bridge') || nameLower.includes('extension') && category === 'Back') {
    return 'hinge';
  }
  if (nameLower.includes('curl')) {
    return 'curl';
  }
  if (nameLower.includes('pushdown') || nameLower.includes('skull') || nameLower.includes('extension')) {
    return 'extension';
  }
  if (nameLower.includes('raise') || nameLower.includes('shrug')) {
    return 'raise';
  }
  if (category === 'Core' || nameLower.includes('plank') || nameLower.includes('crunch') || nameLower.includes('twist')) {
    return 'core';
  }
  if (category === 'Chest' || category === 'Shoulders' || nameLower.includes('press') || nameLower.includes('push-up') || nameLower.includes('dip')) {
    return 'press';
  }
  return 'row';
}

function inferLevel(equipment: string, nameLower: string): 'Beginner' | 'Intermediate' | 'Advanced' {
  if (nameLower.includes('deadlift') || nameLower.includes('bulgarian') || nameLower.includes('weighted pull-up')) {
    return 'Advanced';
  }
  if (equipment === 'Machine' || equipment === 'Cable') return 'Beginner';
  if (equipment === 'Barbell') return 'Intermediate';
  return 'Beginner';
}

function buildFallbackDetails(
  title: string,
  category: MuscleCategory,
  subMuscle: string,
  equipment: string,
  target: string
): ExerciseGuideEntry {
  const lower = title.toLowerCase();
  const visual = inferMovementVisual(lower, category);
  const musclesByCat: Record<MuscleCategory, string[]> = {
    Chest: [subMuscle, 'Front Delts', 'Triceps'],
    Back: [subMuscle, 'Lats', 'Rhomboids', 'Biceps'],
    Shoulders: [subMuscle, 'Delts', 'Upper Traps'],
    Biceps: ['Biceps', 'Brachialis', 'Forearms'],
    Triceps: ['Triceps Long Head', 'Lateral Head'],
    Legs: [subMuscle, 'Quads', 'Glutes'],
    Glutes: ['Glutes', 'Hamstrings', 'Core'],
    Core: [subMuscle, 'Transverse Abs', 'Obliques'],
  };

  const uniqueMuscles = Array.from(new Set(musclesByCat[category])).slice(0, 4);

  const phaseMap: Record<ExerciseMovementVisual, { phase1: string; phase2: string; steps: ExerciseGuideStep[]; cueDo: string; cueDont: string }> = {
    row: {
      phase1: 'Phase 1 · Set & Extend',
      phase2: 'Phase 2 · Drive Elbows Back',
      steps: [
        { title: 'Brace posture', body: `Set a tall chest and neutral spine while gripping the ${equipment.toLowerCase()} securely with arms extended.` },
        { title: 'Pull toward ribs', body: 'Draw your shoulder blades back first, pulling your elbows smoothly behind your torso line.' },
        { title: 'Controlled stretch', body: 'Pause briefly at peak contraction, then return slowly without rounding your upper back.' },
      ],
      cueDo: 'Think about driving your elbows back rather than curling with your forearms.',
      cueDont: 'Avoid using torso momentum or shrugging your shoulders up toward your ears.',
    },
    pulldown: {
      phase1: 'Phase 1 · Overhead Stretch',
      phase2: 'Phase 2 · Pull to Upper Chest',
      steps: [
        { title: 'Grip & depress', body: 'Take a balanced grip overhead and gently pull your shoulder blades down before bending your elbows.' },
        { title: 'Drive elbows down', body: 'Pull vertically toward your upper collarbone until elbows reach beside your ribs.' },
        { title: 'Full extension', body: 'Control the ascent slowly until your lats reach a full, stable overhead stretch.' },
      ],
      cueDo: 'Keep your chest proud and ribs stacked over your hips as you pull.',
      cueDont: 'Avoid swinging excessively backward or pulling behind your neck.',
    },
    press: {
      phase1: 'Phase 1 · Set & Brace',
      phase2: 'Phase 2 · Press Smoothly',
      steps: [
        { title: 'Anchor stance', body: 'Set your shoulder blades securely, brace your core, and align wrists directly above forearms.' },
        { title: 'Lower under control', body: 'Track elbows ~45° to your torso and descend steadily to your comfortable bottom position.' },
        { title: 'Press cleanly up', body: 'Drive smoothly back to full extension without locking aggressively or shifting balance.' },
      ],
      cueDo: 'Maintain full-body tension from feet to grip on every single rep.',
      cueDont: 'Avoid bouncing out of the bottom or letting elbows flare wide.',
    },
    fly: {
      phase1: 'Phase 1 · Open Stretch',
      phase2: 'Phase 2 · Arc & Squeeze',
      steps: [
        { title: 'Set elbow angle', body: 'Establish a gentle bend in your elbows and keep it fixed throughout the entire set.' },
        { title: 'Stretch outward', body: 'Open your arms wide in a smooth arc until you feel deep chest or shoulder tension.' },
        { title: 'Squeeze center', body: 'Sweep your hands back together along the same arc and hold for 1 full beat.' },
      ],
      cueDo: 'Keep your ribcage tall so the working muscle absorbs all of the tension.',
      cueDont: 'Avoid bending elbows deeper at the bottom and turning the movement into a press.',
    },
    squat: {
      phase1: 'Phase 1 · Stand & Brace',
      phase2: 'Phase 2 · Descend & Drive',
      steps: [
        { title: 'Root feet down', body: 'Grip the floor evenly through heel, big toe, and pinky toe with chest tall and core braced.' },
        { title: 'Sit between hips', body: 'Track your knees in line with your toes as you lower to full controlled depth.' },
        { title: 'Drive floor away', body: 'Push evenly through mid-foot back to a tall standing lockout.' },
      ],
      cueDo: 'Keep your torso angle steady as you rise out of the bottom.',
      cueDont: 'Avoid letting knees cave inward or heels lift off the ground.',
    },
    hinge: {
      phase1: 'Phase 1 · Tall & Braced',
      phase2: 'Phase 2 · Hinge & Lockout',
      steps: [
        { title: 'Set neutral spine', body: 'Brace your abs, pack your lats, and keep a slight soft bend in your knees.' },
        { title: 'Push hips back', body: 'Hinge cleanly from your hips until you feel a strong stretch across glutes and hamstrings.' },
        { title: 'Snap hips through', body: 'Drive your hips forward to stand tall and squeeze your glutes without over-arching.' },
      ],
      cueDo: 'Keep the load close to your center of mass along the front of your legs.',
      cueDont: 'Avoid rounding your lower back at the bottom or hyperextending at lockout.',
    },
    curl: {
      phase1: 'Phase 1 · Full Hang',
      phase2: 'Phase 2 · Peak Supination',
      steps: [
        { title: 'Pin elbows still', body: 'Anchor your upper arms just beside your ribs with palms facing forward or neutral.' },
        { title: 'Curl smoothly', body: 'Flex cleanly at the elbow to bring weight up toward your front shoulders without rocking.' },
        { title: 'Lower for 2 seconds', body: 'Extend all the way down under tension without dropping the weight.' },
      ],
      cueDo: 'Keep your shoulders back and wrists neutral from start to finish.',
      cueDont: 'Avoid swinging your torso backward to initiate the curl.',
    },
    extension: {
      phase1: 'Phase 1 · Stretch Loaded',
      phase2: 'Phase 2 · Lock & Squeeze',
      steps: [
        { title: 'Lock upper arm', body: 'Keep elbows tucked in a fixed line beside your ribs or overhead depending on the setup.' },
        { title: 'Extend fully', body: 'Press or straighten through your triceps until your arms reach full contraction.' },
        { title: 'Control bend', body: 'Return slowly under resistance so your elbows bend deeply without drifting outward.' },
      ],
      cueDo: 'Pause for a split second at lockout to maximize tricep engagement.',
      cueDont: 'Avoid letting shoulders roll forward or elbows flare wide as weight gets heavy.',
    },
    raise: {
      phase1: 'Phase 1 · Arms Long',
      phase2: 'Phase 2 · Sweep to Parallel',
      steps: [
        { title: 'Stand tall', body: 'Depress your shoulder blades and hold weight lightly with long arms.' },
        { title: 'Sweep outward', body: 'Lead slightly with your elbows in the scapular plane until arms reach shoulder height.' },
        { title: 'Resist downward', body: 'Lower smoothly back beside your hips while maintaining continuous tension.' },
      ],
      cueDo: 'Keep traps relaxed and sweep weights slightly outward, not straight up.',
      cueDont: 'Avoid shrugging your shoulders toward your ears or swinging through your hips.',
    },
    core: {
      phase1: 'Phase 1 · Rib-Hip Brace',
      phase2: 'Phase 2 · Contract & Hold',
      steps: [
        { title: 'Align pelvis & ribs', body: 'Exhale gently to pull your ribcage down toward your pelvis and engage deep abs.' },
        { title: 'Execute cleanly', body: 'Move smoothly through the core range without letting your lower back peel or sag.' },
        { title: 'Reset tension', body: 'Pause briefly under peak control before starting the next controlled rep.' },
      ],
      cueDo: 'Keep slow, steady nasal or pursed-lip breathing while maintaining abdominal brace.',
      cueDont: 'Avoid pulling on your neck or swinging your legs with hip flexors.',
    },
  };

  const template = phaseMap[visual];
  const shortLabel =
    EXERCISE_CATALOG.find((c) => c.name.toLowerCase() === lower)?.shortName ?? title;

  return {
    key: lower,
    title,
    shortLabel,
    subtitle: `${subMuscle} · ${equipment} · ${visual === 'fly' || visual === 'curl' || visual === 'extension' || visual === 'raise' ? 'Isolation' : 'Compound'}`,
    category,
    phase1: template.phase1,
    phase2: template.phase2,
    muscles: uniqueMuscles,
    equipment,
    target,
    level: inferLevel(equipment, lower),
    movementVisual: visual,
    steps: template.steps,
    cueDo: template.cueDo,
    cueDont: template.cueDont,
  };
}

export function resolveExerciseGuide(
  rawName: string,
  overrides?: { setsReps?: string; muscleGroup?: string }
): ExerciseGuideEntry {
  const cleanName = rawName.trim() || 'Barbell bent-over row';
  const normalized = cleanName.toLowerCase();
  const aliased = ALIAS_KEYS[normalized] ?? normalized;

  const exact = GUIDE_CATALOG[aliased];
  const catMatch: CatalogExercise | undefined = EXERCISE_CATALOG.find(
    (c) => c.name.toLowerCase() === aliased || c.shortName.toLowerCase() === aliased
  );

  let base: ExerciseGuideEntry;
  if (exact) {
    base = exact;
  } else if (catMatch) {
    base = buildFallbackDetails(
      catMatch.name,
      catMatch.category,
      catMatch.subMuscle,
      catMatch.equipment,
      catMatch.defaultSetsReps
    );
  } else {
    const category = getPrimaryMuscleCategory(cleanName, overrides?.muscleGroup);
    const equipment =
      normalized.includes('barbell')
        ? 'Barbell'
        : normalized.includes('dumbbell') || normalized.includes('db')
        ? 'Dumbbell'
        : normalized.includes('cable') || normalized.includes('pulldown')
        ? 'Cable'
        : normalized.includes('machine') || normalized.includes('pec deck') || normalized.includes('leg press')
        ? 'Machine'
        : 'Bodyweight';
    base = buildFallbackDetails(
      cleanName,
      category,
      overrides?.muscleGroup || category,
      equipment,
      overrides?.setsReps || '3 × 10'
    );
  }

  return {
    ...base,
    target: overrides?.setsReps ? overrides.setsReps.replace(/\s*sets?\s*×\s*/i, ' × ').trim() : base.target,
  };
}

export interface AlternativeExerciseItem {
  key: string;
  title: string;
  subtitle: string;
  thumbMale?: string;
  thumbFemale?: string;
  category: MuscleCategory;
  movementVisual: ExerciseMovementVisual;
}

export function getAlternativeExercises(
  currentKeyOrName: string,
  limit = 3
): AlternativeExerciseItem[] {
  const current = resolveExerciseGuide(currentKeyOrName);
  const currentNorm = current.title.toLowerCase();

  // Build candidate list from GUIDE_CATALOG + EXERCISE_CATALOG (same category first)
  const seen = new Set<string>([currentNorm]);
  const sameCategoryWithMedia: ExerciseGuideEntry[] = [];
  const sameCategoryFallback: ExerciseGuideEntry[] = [];
  const otherWithMedia: ExerciseGuideEntry[] = [];

  Object.values(GUIDE_CATALOG).forEach((entry) => {
    const n = entry.title.toLowerCase();
    if (seen.has(n)) return;
    seen.add(n);
    if (entry.category === current.category) {
      sameCategoryWithMedia.push(entry);
    } else {
      otherWithMedia.push(entry);
    }
  });

  EXERCISE_CATALOG.forEach((cat) => {
    const n = cat.name.toLowerCase();
    if (seen.has(n)) return;
    if (cat.category === current.category) {
      seen.add(n);
      sameCategoryFallback.push(resolveExerciseGuide(cat.name));
    }
  });

  const hasLocalPhoto = (entry: ExerciseGuideEntry) =>
    Boolean(entry.male?.start.startsWith('/assets/workouts/') || entry.female?.start.startsWith('/assets/workouts/'));

  sameCategoryWithMedia.sort((a, b) => Number(hasLocalPhoto(b)) - Number(hasLocalPhoto(a)));

  const combined = [...sameCategoryWithMedia, ...sameCategoryFallback, ...otherWithMedia].slice(
    0,
    limit
  );

  return combined.map((item) => ({
    key: item.key,
    title: item.title,
    subtitle: `${item.muscles[0] || item.category} · ${item.equipment} · ${item.target}`,
    thumbMale: item.male?.start,
    thumbFemale: item.female?.start,
    category: item.category,
    movementVisual: item.movementVisual,
  }));
}

export const FEATURED_SWITCHER_EXERCISES: Array<{ name: string; label: string }> = [
  { name: 'Barbell bent-over row', label: 'Barbell row' },
  { name: 'Single-arm dumbbell row', label: 'Single-arm DB row' },
  { name: 'Chest-supported machine row', label: 'Machine row' },
  { name: 'Chest-supported dumbbell row', label: 'Chest-supp. DB row' },
  { name: 'Face pulls', label: 'Face pulls' },
  { name: 'Barbell bench press', label: 'Bench press' },
  { name: 'Incline dumbbell press', label: 'Incline DB press' },
  { name: 'High cable fly', label: 'High cable fly' },
  { name: 'Low cable fly', label: 'Low cable fly' },
  { name: 'Pec deck', label: 'Pec deck' },
  { name: 'Incline barbell bench press', label: 'Incline BB press' },
  { name: 'Flat dumbbell press', label: 'Flat DB press' },
  { name: 'Incline dumbbell fly', label: 'Incline DB fly' },
  { name: 'Chest dips', label: 'Chest dips' },
  { name: 'Push-ups', label: 'Push-ups' },
  { name: 'Decline push-ups', label: 'Decline push-ups' },
];
