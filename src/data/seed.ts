import type {
  ActivityCheckpointRow,
  ActivityRow,
  CheckpointQuestionRow,
  VideoRow,
} from '@/types/database';
import { TRUE_FALSE_OPTIONS } from '@/types/database';

export interface SeedPayload {
  videos: VideoRow[];
  activities: ActivityRow[];
  checkpoints: ActivityCheckpointRow[];
  questions: CheckpointQuestionRow[];
}

export const INITIAL_SEED: SeedPayload = {
  videos: [
    {
      id: 'vid-cafe-conversation',
      title: 'Afternoon Coffee & Small Talk',
      storage_provider: 'yandex',
      bucket_name: 'demo-placeholder',
      object_key: 'videos/english/afternoon-coffee-b1.mp4',
      thumbnail_key: null,
      video_url: 'https://storage.yandexcloud.net/demo-placeholder/videos/english/afternoon-coffee-b1.mp4',
      duration_seconds: 96,
      thumbnail_url: null,
      language: 'English',
      level: 'B1',
      created_at: '2026-02-14T10:30:00.000Z',
    },
    {
      id: 'vid-station-directions',
      title: 'Asking for Directions at the Station',
      storage_provider: 'yandex',
      bucket_name: 'demo-placeholder',
      object_key: 'videos/english/station-directions-a2.mp4',
      thumbnail_key: null,
      video_url: 'https://storage.yandexcloud.net/demo-placeholder/videos/english/station-directions-a2.mp4',
      duration_seconds: 84,
      thumbnail_url: null,
      language: 'English',
      level: 'A2',
      created_at: '2026-02-20T14:15:00.000Z',
    },
    {
      id: 'vid-bakery-morning',
      title: 'At the Neighborhood Bakery',
      storage_provider: 'yandex',
      bucket_name: 'demo-placeholder',
      object_key: 'videos/english/neighborhood-bakery-b2.mp4',
      thumbnail_key: null,
      video_url: 'https://storage.yandexcloud.net/demo-placeholder/videos/english/neighborhood-bakery-b2.mp4',
      duration_seconds: 90,
      thumbnail_url: null,
      language: 'English',
      level: 'B2',
      created_at: '2026-03-02T09:00:00.000Z',
    },
  ],
  activities: [
    {
      id: 'act-cafe-polite-orders',
      short_id: 'c7f2k9',
      slug: 'cafe-polite-requests-b1-c7f2k9',
      video_id: 'vid-cafe-conversation',
      title: 'Making Polite Requests at a Café',
      is_published: true,
      description:
        'Practice polite ordering phrases, café vocabulary, and natural small talk as two friends catch up over afternoon coffee.',
      language: 'English',
      level: 'B1',
      created_at: '2026-02-15T11:00:00.000Z',
    },
    {
      id: 'act-station-platforms',
      short_id: 's4t8m2',
      slug: 'train-station-directions-a2-s4t8m2',
      video_id: 'vid-station-directions',
      title: 'Navigating a Busy Train Station',
      is_published: true,
      description:
        'Listen for platform numbers, ticket gate directions, and polite confirmation expressions during a travel exchange.',
      language: 'English',
      level: 'A2',
      created_at: '2026-02-21T16:40:00.000Z',
    },
    {
      id: 'act-bakery-idioms',
      short_id: 'b9k3p5',
      slug: 'morning-bakery-checkout-b2-b9k3p5',
      video_id: 'vid-bakery-morning',
      title: 'Morning Bakery Small Talk & Idioms',
      is_published: true,
      description:
        'Pick up polite conditionals, everyday customer idioms, and checkout totals in a brisk morning bakery dialogue.',
      language: 'English',
      level: 'B2',
      created_at: '2026-03-03T12:20:00.000Z',
    },
    {
      id: 'act-cafe-follow-up',
      short_id: 'p2v6x8',
      slug: 'cafe-phrasal-verbs-practice-b1-p2v6x8',
      video_id: 'vid-cafe-conversation',
      title: 'Phrasal Verbs & Making Plans (Draft)',
      is_published: false,
      description:
        'A second lesson reusing the same café video, focused on everyday phrasal verbs like "catch up," "drop by," and "head out."',
      language: 'English',
      level: 'B1',
      created_at: '2026-03-08T08:45:00.000Z',
    },
  ],
  checkpoints: [
    // Activity 1: Café
    {
      id: 'cp-cafe-1',
      activity_id: 'act-cafe-polite-orders',
      timestamp_seconds: 12,
      order_index: 0,
    },
    {
      id: 'cp-cafe-2',
      activity_id: 'act-cafe-polite-orders',
      timestamp_seconds: 38,
      order_index: 1,
    },
    {
      id: 'cp-cafe-3',
      activity_id: 'act-cafe-polite-orders',
      timestamp_seconds: 72,
      order_index: 2,
    },
    // Activity 2: Train Station
    {
      id: 'cp-st-1',
      activity_id: 'act-station-platforms',
      timestamp_seconds: 22,
      order_index: 0,
    },
    {
      id: 'cp-st-2',
      activity_id: 'act-station-platforms',
      timestamp_seconds: 56,
      order_index: 1,
    },
    // Activity 3: Bakery
    {
      id: 'cp-bak-1',
      activity_id: 'act-bakery-idioms',
      timestamp_seconds: 24,
      order_index: 0,
    },
    {
      id: 'cp-bak-2',
      activity_id: 'act-bakery-idioms',
      timestamp_seconds: 58,
      order_index: 1,
    },
    {
      id: 'cp-bak-3',
      activity_id: 'act-bakery-idioms',
      timestamp_seconds: 78,
      order_index: 2,
    },
    // Activity 4: Reused Café Video (draft)
    {
      id: 'cp-cafe-rep-1',
      activity_id: 'act-cafe-follow-up',
      timestamp_seconds: 30,
      order_index: 0,
    },
  ],
  questions: [
    {
      id: 'q-cafe-1',
      checkpoint_id: 'cp-cafe-1',
      question_type: 'true_false',
      prompt: 'Elena suggests sitting inside because it is too windy outside.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'Actually, Elena points out how sunny the afternoon is and asks if they want to sit out on the terrace.',
    },
    {
      id: 'q-cafe-2',
      checkpoint_id: 'cp-cafe-2',
      question_type: 'single_choice',
      prompt: 'Which polite phrase does Elena use to place her order with the server?',
      options_json: [
        { id: 'opt-1', label: 'Give me a coffee right now.' },
        { id: 'opt-2', label: 'Could I have a cortado and a croissant, please?' },
        { id: 'opt-3', label: 'You must bring me two cups of tea.' },
      ],
      correct_answer_json: { optionId: 'opt-2' },
      explanation:
        '"Could I have... please?" is polite, natural, and much more common in English cafés than direct imperatives.',
    },
    {
      id: 'q-cafe-3',
      checkpoint_id: 'cp-cafe-3',
      question_type: 'multiple_choice',
      prompt: 'Select the two true statements based on the end of the conversation.',
      options_json: [
        { id: 'opt-1', label: 'They agree to meet again next week to practice.' },
        { id: 'opt-2', label: 'Mateo asks for the check because his bus leaves in ten minutes.' },
        { id: 'opt-3', label: 'The café is closing immediately for repairs.' },
        { id: 'opt-4', label: 'They invite a third classmate to join them right away.' },
      ],
      correct_answer_json: { optionIds: ['opt-1', 'opt-2'] },
      explanation:
        'Notice the natural phrases "Shall we meet up next week?" and "Could we get the check?" when someone is on a schedule.',
    },
    {
      id: 'q-st-1',
      checkpoint_id: 'cp-st-1',
      question_type: 'single_choice',
      prompt: 'After going straight through the ticket gate, which way should the traveler turn?',
      options_json: [
        { id: 'opt-1', label: 'Take the escalator on the right' },
        { id: 'opt-2', label: 'Walk up the stairs on the left' },
        { id: 'opt-3', label: 'Exit the station to catch a bus' },
      ],
      correct_answer_json: { optionId: 'opt-2' },
      explanation:
        'The attendant clearly says, "Go straight through the gate, then head up the stairs on your left."',
    },
    {
      id: 'q-st-2',
      checkpoint_id: 'cp-st-2',
      question_type: 'true_false',
      prompt: 'The traveler needs to transfer trains before reaching the final stop.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'The attendant reassures them: "It is a direct train—no transfer needed from platform five."',
    },
    {
      id: 'q-bak-1',
      checkpoint_id: 'cp-bak-1',
      question_type: 'single_choice',
      prompt: 'What kind of loaf does the customer ask for first?',
      options_json: [
        { id: 'opt-1', label: 'A well-baked artisan baguette' },
        { id: 'opt-2', label: 'A lightly toasted white sandwich loaf' },
        { id: 'opt-3', label: 'A sliced walnut rye loaf' },
      ],
      correct_answer_json: { optionId: 'opt-1' },
      explanation:
        'In English bakeries, "well-baked" or "extra crusty" helps describe how dark you prefer the crust.',
    },
    {
      id: 'q-bak-2',
      checkpoint_id: 'cp-bak-2',
      question_type: 'multiple_choice',
      prompt: 'Check the two extra items the customer adds after the baker mentions warm pastries.',
      options_json: [
        { id: 'opt-1', label: 'Two croissants fresh out of the oven' },
        { id: 'opt-2', label: 'A loaf of sourdough bread' },
        { id: 'opt-3', label: 'An apple tart' },
      ],
      correct_answer_json: { optionIds: ['opt-1', 'opt-2'] },
      explanation:
        'She replies, "I cannot resist—please add two croissants and a sourdough loaf."',
    },
    {
      id: 'q-bak-3',
      checkpoint_id: 'cp-bak-3',
      question_type: 'true_false',
      prompt: 'The phrase "Anything else for you today?" is a polite way to continue taking an order.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'true' },
      explanation:
        'Shopkeepers commonly use "Anything else?" or "Will that be all?" before giving the total price.',
    },
    {
      id: 'q-cafe-rep-1',
      checkpoint_id: 'cp-cafe-rep-1',
      question_type: 'true_false',
      prompt: 'The phrasal verb "catch up" means to run faster than someone else in this dialogue.',
      options_json: TRUE_FALSE_OPTIONS,
      correct_answer_json: { optionId: 'false' },
      explanation:
        'When talking with friends, "catch up" means sharing news about what has happened since you last spoke.',
    },
  ],
};
