export interface TopicReadingGuide {
  introduction: string[];
  passages: { chapter: number; heading: string; quote: string; explanation: string }[];
  practice: string;
  questions: [string, string][];
  relatedTopics: string[];
}

// ReadTao editorial readings of the linked chapters, not quotations from a translator.
export const topicReadingGuides: Record<string, TopicReadingGuide> = {
  desire: {
    introduction: [
      'Desire in the Tao Te Ching is closely tied to attention, rivalry and the difficulty of knowing when to stop. The text asks what happens when rare possessions, reputation or sensory excitement begin to direct a life. Chapters 12, 19, 44 and 46 approach that question from different angles.',
      'It helps to distinguish caring for ordinary needs from being driven by accumulation or comparison. Chapter 12 contrasts the belly with the eye; Chapter 19 calls for fewer self-centered desires. Read together, these passages invite a simpler relationship with wanting. They do not provide a modern checklist of acceptable and unacceptable ambitions.',
    ],
    passages: [
      { chapter: 12, heading: 'Attention: what are you feeding?', quote: '是以聖人為腹不為目，故去彼取此。', explanation: 'Chapter 12 moves through intense colors, sounds, flavors, hunting and rare goods before contrasting the belly with the eye. One way to read that contrast is as a choice between nourishment and the chase for stimulation. Ask whether an object meets a need or keeps attention reaching for the next thing.' },
      { chapter: 19, heading: 'Simplicity: fewer desires, less display', quote: '見素抱樸，少私寡欲。', explanation: 'The closing line of Chapter 19 brings plainness and the uncarved block together with less self-interest and fewer desires. The wording suggests a reduction, rather than a competition to achieve perfect desirelessness. Its wider setting also questions clever display and artificial profit.' },
      { chapter: 44, heading: 'A stopping point: what is the cost?', quote: '知足不辱，知止不殆，可以長久。', explanation: 'Chapter 44 compares reputation, possessions and one’s own life. It then links excessive attachment and hoarding with loss. Knowing enough and knowing when to stop answer the earlier comparisons: a gain may cease to be worthwhile when protecting it consumes what matters more.' },
      { chapter: 46, heading: 'Contentment: when does enough become enough?', quote: '故知足之足，常足矣。', explanation: 'Chapter 46 begins with images of horses used for farming and for war, then turns to wanting, discontent and acquisition. Its movement places desire beside the ordering of a whole society, as well as an individual’s habits. The closing line locates lasting sufficiency in knowing enough, rather than endlessly increasing what is held.' },
    ],
    practice: 'Before one optional purchase or new commitment, write down the need you hope it will meet. Then name a stopping point: what would count as enough? Compare the answer with Chapters 12 and 44. This is a reading exercise, not a requirement to reject pleasure or give up necessary resources.',
    questions: [
      ['Does the Tao Te Ching ask us to eliminate every desire?', 'The passages emphasize different things. Chapter 19 explicitly speaks of fewer desires, while Chapters 44 and 46 emphasize knowing enough. These lines support examining and reducing restless wanting; turning them into a single rule against every human wish overlooks their different contexts.'],
      ['How are desire and contentment connected?', 'Desire can keep moving the threshold of enough. Chapters 44 and 46 ask whether knowing sufficiency can interrupt that movement. Contentment here can be read as recognizing a limit, without assuming that every existing circumstance is good or that no action is needed.'],
      ['Which chapter should I read first?', 'Start with Chapter 12 for its concrete images, then read Chapter 19 on simplicity, Chapter 44 on the cost of attachment, and Chapter 46 on contentment. Return to Chapter 1 afterward to consider the contrast between observing with and without desire.'],
    ],
    relatedTopics: ['contentment', 'simplicity', 'wu-wei'],
  },
};
