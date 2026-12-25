import {
  EXERCISE_CATALOG,
  getPrimaryMuscleCategory,
  type CatalogExercise,
  type MuscleCategory,
} from '../components/workout/exerciseCatalog';
import { getWorkoutMediaUrl, isWorkoutPhotoUrl } from '../utils/workoutMedia';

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
      start: getWorkoutMediaUrl('barbell_bent_over_row_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('barbell_bent_over_row_frame_2_top_pull.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('barbell_bent_over_row_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('barbell_bent_over_row_female_frame_2_top_pull.jpeg'),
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
      start: getWorkoutMediaUrl('single_arm_dumbbell_row_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('single_arm_dumbbell_row_frame_2_row_to_hip.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('single_arm_dumbbell_row_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('single_arm_dumbbell_row_female_frame_2_row_to_hip.jpeg'),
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
      start: getWorkoutMediaUrl('chest_supported_machine_row_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('chest_supported_machine_row_frame_2_pull_back.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('chest_supported_machine_row_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('chest_supported_machine_row_female_frame_2_pull_back.jpeg'),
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
      start: getWorkoutMediaUrl('chest_supported_dumbbell_row_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('chest_supported_dumbbell_row_frame_2_pull_both.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('chest_supported_dumbbell_row_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('chest_supported_dumbbell_row_female_frame_2_pull_both.jpeg'),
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
      start: getWorkoutMediaUrl('face_pulls_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('face_pulls_frame_2_pull_to_temples.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('face_pulls_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('face_pulls_female_frame_2_pull_to_temples.jpeg'),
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
      start: getWorkoutMediaUrl('barbell_bench_press_men_1_top.jpeg'),
      pull: getWorkoutMediaUrl('barbell_bench_press_men_2_bottom.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('barbell_bench_press_women_1_top.jpeg'),
      pull: getWorkoutMediaUrl('barbell_bench_press_women_2_bottom.jpeg'),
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
      start: getWorkoutMediaUrl('incline_dumbbell_press_men_1_top.jpeg'),
      pull: getWorkoutMediaUrl('incline_dumbbell_press_men_2_bottom.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('incline_dumbbell_press_women_1_top.jpeg'),
      pull: getWorkoutMediaUrl('incline_dumbbell_press_women_2_bottom.jpeg'),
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
      start: getWorkoutMediaUrl('high_cable_fly_men_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('high_cable_fly_men_2_squeeze.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('high_cable_fly_women_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('high_cable_fly_women_2_squeeze.jpeg'),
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
      start: getWorkoutMediaUrl('low_cable_fly_men_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('low_cable_fly_men_2_squeeze.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('low_cable_fly_women_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('low_cable_fly_women_2_squeeze.jpeg'),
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
      start: getWorkoutMediaUrl('pec_deck_machine_fly_men_1_open.jpeg'),
      pull: getWorkoutMediaUrl('pec_deck_machine_fly_men_2_squeeze.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('pec_deck_machine_fly_women_1_open.jpeg'),
      pull: getWorkoutMediaUrl('pec_deck_machine_fly_women_2_squeeze.jpeg'),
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
      start: getWorkoutMediaUrl('incline_barbell_bench_press_men_1_top.jpeg'),
      pull: getWorkoutMediaUrl('incline_barbell_bench_press_men_2_bottom.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('incline_barbell_bench_press_women_1_top.jpeg'),
      pull: getWorkoutMediaUrl('incline_barbell_bench_press_women_2_bottom.jpeg'),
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
      start: getWorkoutMediaUrl('flat_dumbbell_press_men_1_top.jpeg'),
      pull: getWorkoutMediaUrl('flat_dumbbell_press_men_2_bottom.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('flat_dumbbell_press_women_1_top.jpeg'),
      pull: getWorkoutMediaUrl('flat_dumbbell_press_women_2_bottom.jpeg'),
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
      start: getWorkoutMediaUrl('incline_dumbbell_fly_men_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('incline_dumbbell_fly_men_2_squeeze.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('incline_dumbbell_fly_women_1_stretch.jpeg'),
      pull: getWorkoutMediaUrl('incline_dumbbell_fly_women_2_squeeze.jpeg'),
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
      start: getWorkoutMediaUrl('chest_dips_frame_1_support_lean.jpeg'),
      pull: getWorkoutMediaUrl('chest_dips_frame_2_lower_to_90.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('chest_dips_female_frame_1_support_lean.jpeg'),
      pull: getWorkoutMediaUrl('chest_dips_female_frame_2_lower_to_90.jpeg'),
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
      start: getWorkoutMediaUrl('push_ups_frame_1_high_plank.jpeg'),
      pull: getWorkoutMediaUrl('push_ups_frame_2_lower_chest.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('push_ups_female_frame_1_high_plank.jpeg'),
      pull: getWorkoutMediaUrl('push_ups_female_frame_2_lower_chest.jpeg'),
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
      start: getWorkoutMediaUrl('decline_push_ups_frame_1_feet_elevated.jpeg'),
      pull: getWorkoutMediaUrl('decline_push_ups_frame_2_lower_to_floor.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('decline_push_ups_female_frame_1_feet_elevated.jpeg'),
      pull: getWorkoutMediaUrl('decline_push_ups_female_frame_2_lower_to_floor.jpeg'),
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
  'machine chest press': {
    key: 'machine chest press',
    title: 'Machine chest press',
    shortLabel: 'Machine press',
    subtitle: 'Mid chest · Machine · Guided',
    category: 'Chest',
    male: {
      start: getWorkoutMediaUrl('machine_chest_press_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('machine_chest_press_frame_2_press_extended.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('machine_chest_press_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('machine_chest_press_female_frame_2_press_extended.jpeg'),
    },
    phase1: 'Phase 1 · Set & Brace',
    phase2: 'Phase 2 · Press Extended',
    muscles: ['Mid Chest', 'Front Delts', 'Triceps'],
    equipment: 'Machine',
    target: '3 × 10',
    level: 'Beginner',
    movementVisual: 'press',
    steps: [
      {
        title: 'Set seat height',
        body: 'Adjust the seat so the handles align with mid-chest level and press your upper back flat into the pad.',
      },
      {
        title: 'Press smoothly forward',
        body: 'Drive the handles straight forward until your arms are extended without locking your elbows aggressively.',
      },
      {
        title: 'Control the return',
        body: 'Lower the handles back slowly until you feel a comfortable stretch across your chest.',
      },
    ],
    cueDo: 'Keep your shoulder blades pinned to the pad and chest lifted throughout every rep.',
    cueDont: 'Avoid letting the weight stack slam down or rounding your shoulders forward at extension.',
  },
  'machine incline press': {
    key: 'machine incline press',
    title: 'Machine incline press',
    shortLabel: 'Machine incline',
    subtitle: 'Upper chest · Machine · Guided',
    category: 'Chest',
    male: {
      start: getWorkoutMediaUrl('machine_incline_press_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('machine_incline_press_frame_2_press_extended.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('machine_incline_press_female_frame_1_start_position.jpeg'),
      pull: getWorkoutMediaUrl('machine_incline_press_female_frame_2_press_extended.jpeg'),
    },
    phase1: 'Phase 1 · Set & Brace',
    phase2: 'Phase 2 · Press Extended',
    muscles: ['Upper Chest', 'Front Delts', 'Triceps'],
    equipment: 'Machine',
    target: '3 × 10',
    level: 'Beginner',
    movementVisual: 'press',
    steps: [
      {
        title: 'Align handles to upper chest',
        body: 'Set the seat height so the handles start beside your upper chest and plant your feet firmly on the floor.',
      },
      {
        title: 'Press upward & forward',
        body: 'Drive both handles cleanly along the incline path until your arms reach near-lockout.',
      },
      {
        title: 'Lower with tension',
        body: 'Return slowly under control to keep steady tension across your upper pecs.',
      },
    ],
    cueDo: 'Keep your head, upper back, and hips firmly anchored against the seat pad.',
    cueDont: 'Avoid shrugging your shoulders up toward your ears as you press to the top.',
  },
  'smith machine incline press': {
    key: 'smith machine incline press',
    title: 'Smith machine incline press',
    shortLabel: 'Smith incline',
    subtitle: 'Upper chest · Smith Machine · Compound',
    category: 'Chest',
    male: {
      start: getWorkoutMediaUrl('smith_machine_incline_press_frame_1_arms_extended.jpeg'),
      pull: getWorkoutMediaUrl('smith_machine_incline_press_frame_2_lower_to_chest.jpeg'),
    },
    female: {
      start: getWorkoutMediaUrl('smith_machine_incline_press_female_frame_1_arms_extended.jpeg'),
      pull: getWorkoutMediaUrl('smith_machine_incline_press_female_frame_2_lower_to_chest.jpeg'),
    },
    phase1: 'Phase 1 · Arms Extended',
    phase2: 'Phase 2 · Lower to Chest',
    muscles: ['Upper Chest', 'Front Delts', 'Triceps'],
    equipment: 'Machine',
    target: '3 × 10',
    level: 'Intermediate',
    movementVisual: 'press',
    steps: [
      {
        title: 'Position bench under bar',
        body: 'Set an incline bench to ~30° so the bar path descends right below your collarbone with elbows tucked ~45°.',
      },
      {
        title: 'Lower with control',
        body: 'Unrack with a firm grip and lower the bar smoothly for 2 seconds until it hovers just above your upper chest.',
      },
      {
        title: 'Press cleanly to lockout',
        body: 'Drive evenly back up along the fixed track until your arms are extended cleanly.',
      },
    ],
    cueDo: 'Keep your wrists stacked directly over your forearms and upper back pinched into the bench.',
    cueDont: 'Avoid bouncing the bar off your chest or flaring your elbows out wide to 90°.',
  },
};

const ALIAS_KEYS: Record<string, string> = {
  'bench press': 'barbell bench press',
  'flat barbell bench press': 'barbell bench press',
  'barbell row': 'barbell bent-over row',
  'bent-over row': 'barbell bent-over row',
  'bent over row': 'barbell bent-over row',
  'bent-over barbell row': 'barbell bent-over row',
  'barbell bent over row': 'barbell bent-over row',
  'db bench': 'flat dumbbell press',
  'db bench press': 'flat dumbbell press',
  'dumbbell bench press': 'flat dumbbell press',
  'flat db press': 'flat dumbbell press',
  'flat dumbbell bench press': 'flat dumbbell press',
  'incline press': 'incline dumbbell press',
  'incline db press': 'incline dumbbell press',
  'incline dumbbell bench press': 'incline dumbbell press',
  'incline bench': 'incline barbell bench press',
  'incline barbell press': 'incline barbell bench press',
  'incline bench press': 'incline barbell bench press',
  'incline bb press': 'incline barbell bench press',
  'cable fly': 'high cable fly',
  'high-to-low cable fly': 'high cable fly',
  'low-to-high cable fly': 'low cable fly',
  'pec deck machine fly': 'pec deck',
  'db fly': 'incline dumbbell fly',
  'incline db fly': 'incline dumbbell fly',
  'incline chest fly': 'incline dumbbell fly',
  'dumbbell fly': 'incline dumbbell fly',
  'flat dumbbell fly': 'incline dumbbell fly',
  'db row': 'single-arm dumbbell row',
  'one-arm dumbbell row': 'single-arm dumbbell row',
  '1-arm dumbbell row': 'single-arm dumbbell row',
  'single arm dumbbell row': 'single-arm dumbbell row',
  'one arm db row': 'single-arm dumbbell row',
  'machine row': 'chest-supported machine row',
  'machine chest-supported row': 'chest-supported machine row',
  'chest supported machine row': 'chest-supported machine row',
  'db chest row': 'chest-supported dumbbell row',
  'chest supported dumbbell row': 'chest-supported dumbbell row',
  'incline dumbbell row': 'chest-supported dumbbell row',
  'face pull': 'face pulls',
  'cable face pull': 'face pulls',
  'cable face pulls': 'face pulls',
  'rope face pull': 'face pulls',
  'rope face pulls': 'face pulls',
  dips: 'chest dips',
  'parallel bar dips': 'chest dips',
  'weighted dips': 'chest dips',
  'chest dip': 'chest dips',
  pushups: 'push-ups',
  'push up': 'push-ups',
  pushup: 'push-ups',
  'push ups': 'push-ups',
  'decline pushups': 'decline push-ups',
  'decline push up': 'decline push-ups',
  'decline pushup': 'decline push-ups',
  'decline push ups': 'decline push-ups',
  'chest press machine': 'machine chest press',
  'seated chest press': 'machine chest press',
  'seated chest press machine': 'machine chest press',
  'incline machine press': 'machine incline press',
  'incline chest press machine': 'machine incline press',
  'smith incline press': 'smith machine incline press',
  'smith incline bench press': 'smith machine incline press',
  'smith machine incline bench press': 'smith machine incline press',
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

  const hasPhoto = (entry: ExerciseGuideEntry) =>
    isWorkoutPhotoUrl(entry.male?.start) || isWorkoutPhotoUrl(entry.female?.start);

  sameCategoryWithMedia.sort((a, b) => Number(hasPhoto(b)) - Number(hasPhoto(a)));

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
  { name: 'Machine chest press', label: 'Machine press' },
  { name: 'Machine incline press', label: 'Machine incline' },
  { name: 'Smith machine incline press', label: 'Smith incline' },
];
