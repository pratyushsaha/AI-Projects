/**
 * The goal questions. Code owns the topics and the answers, because the answers feed the plan.
 * From the third question on, the AI picks which topic comes next and words the question.
 */
export const TOPICS = ["short_goal", "long_goal", "stated_risk", "fall_before_goal", "deadline", "priority", "dependents", "experience"] as const;
export type Topic = (typeof TOPICS)[number];

type Bank = Record<Topic, { about: string; question: string; options: readonly [string, string, string, string] }>;

export const QUESTIONS: Bank = {
  short_goal: {
    about: "the goal for the next few years",
    question: "What would you like to pay for in the next few years?",
    options: ["A big trip, in 2 years", "A two-wheeler, in 2 years", "A course, in 3 years", "A family wedding, in 3 years"],
  },
  long_goal: {
    about: "the ten-year goal",
    question: "And what are you building towards over 10 years?",
    options: ["A home of my own", "A child's education", "Support for my parents", "Working only if I want to"],
  },
  stated_risk: {
    about: "how much risk they say they can take",
    question: "How would you describe yourself as an investor?",
    options: ["Cautious: I hate losing money", "Balanced: some ups and downs are fine", "Adventurous: I accept big swings", "Aggressive: I want the highest growth"],
  },
  fall_before_goal: {
    about: "what they would do if the money for the short-term goal fell just before they needed it",
    question: "Your short-term money falls 20% a few months before you need it. What would you do?",
    options: ["I could not accept that", "Wait and delay the goal", "Top it up from my salary", "Leave it and hope it recovers"],
  },
  deadline: {
    about: "whether the short-term goal can move",
    question: "Could your short-term goal move by a year?",
    options: ["No, the date is fixed", "Only by a few months", "Yes, by a year", "The date does not matter much"],
  },
  priority: {
    about: "which goal wins if there is not enough money for both",
    question: "If there is not enough money for both goals, which one comes first?",
    options: ["The short-term goal", "Both equally", "The long-term goal", "I would work more to do both"],
  },
  dependents: {
    about: "whether other people rely on their income",
    question: "Does anyone else depend on your income?",
    options: ["No one", "My partner, who also earns", "Yes, one or two people", "Yes, three or more people"],
  },
  experience: {
    about: "whether they have been through a market fall before",
    question: "Have you been invested through a market fall before?",
    options: ["I have never invested", "I have invested, but not through a fall", "Yes, and I sold", "Yes, and I stayed invested"],
  },
};

export const QUESTION_COUNT = 5;
export const FIXED: readonly Topic[] = ["short_goal", "long_goal"];

/** Topics the AI may ask next. The plan cannot be made without stated_risk, so it is forced if it is still missing at the end. */
export function allowedTopics(asked: readonly Topic[]): Topic[] {
  if (asked.length >= QUESTION_COUNT) return [];
  if (asked.length < FIXED.length) return [FIXED[asked.length]];
  if (asked.length === QUESTION_COUNT - 1 && !asked.includes("stated_risk")) return ["stated_risk"];
  return TOPICS.filter((topic) => !asked.includes(topic) && !FIXED.includes(topic));
}

/** Asked after the result when words and actions disagree. */
export const REASONS = ["The game felt more real than the question", "I would act differently with real money", "I was protecting money I would need soon", "I am not sure"] as const;
export const REASON_QUESTION = "Your answers and your choices do not match. What do you think explains it?";
