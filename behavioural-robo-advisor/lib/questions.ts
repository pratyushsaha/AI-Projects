/**
 * The questions. None asks for a private fact outright: they are small scenes, and the code reads them.
 * Code owns the topics and answers, because the answers feed the plan. The AI picks and words the last two.
 */
export type Option = { label: string; hint?: string };
type Question = { chapter: "you" | "goals" | "instincts"; about: string; question: string; options: readonly Option[] };

export const QUESTIONS = {
  phone: {
    chapter: "you", about: "how they earn", question: "Which phone looks most like yours?",
    options: [{ label: "The delivery phone" }, { label: "The shop phone" }, { label: "The salary phone" }, { label: "The office phone" }],
  },
  place: {
    chapter: "you", about: "the kind of place they live in", question: "It is Saturday evening. What can you hear?",
    options: [{ label: "The next metro train", hint: "Big city" }, { label: "Scooters and the market", hint: "Growing city" }, { label: "Birds, and one loudspeaker", hint: "Small town" }],
  },
  month_end: {
    chapter: "you", about: "how the money lasts through the month", question: "It is the 25th. If your wallet were a battery, where would it be?",
    options: [{ label: "Nearly full" }, { label: "Half" }, { label: "In the red" }, { label: "On a borrowed charger" }],
  },
  who_calls: {
    chapter: "you", about: "whether others rely on their income", question: "Someone at home needs ₹10,000 tonight. Whose phone rings?",
    options: [{ label: "Mine, always" }, { label: "Mine and one other" }, { label: "Not mine", hint: "Others handle it" }, { label: "I would be the one calling" }],
  },
  short_goal: {
    chapter: "goals", about: "the goal for the next few years", question: "A few years from now, there is a crowd outside your home. Why?",
    options: [{ label: "A wedding in the family", hint: "In 3 years" }, { label: "I rode home on a new two-wheeler", hint: "In 2 years" }, { label: "My shop is opening", hint: "In 3 years" }, { label: "Something else arrived", hint: "In 2 years" }],
  },
  wedding_guests: {
    chapter: "goals", about: "the size of the wedding", question: "Who gets a card?",
    options: [{ label: "Only close family", hint: "50 to 120 people" }, { label: "Family and good friends", hint: "150 to 250" }, { label: "The whole neighbourhood", hint: "300 to 450" }, { label: "Everyone, and their cousins", hint: "500 to 700" }],
  },
  wedding_evening: {
    chapter: "goals", about: "the style of the wedding", question: "Follow the music. Where does it lead?",
    options: [{ label: "Our street or a community hall", hint: "One day, home-style food" }, { label: "A decorated lawn", hint: "Two functions, big buffet" }, { label: "A hotel ballroom", hint: "Three functions, live counters" }],
  },
  wedding_share: {
    chapter: "goals", about: "how much of the wedding they pay for", question: "The bills arrive. Which one do you pick up?",
    options: [{ label: "A good gift", hint: "About a tenth" }, { label: "One big item, like the food", hint: "About a quarter" }, { label: "Half of everything" }, { label: "All of it" }],
  },
  bike_use: {
    chapter: "goals", about: "what the two-wheeler is for", question: "First ride. Where are you going?",
    options: [{ label: "To work, every day", hint: "100cc motorcycle" }, { label: "To the market with family", hint: "110cc scooter" }, { label: "Out on deliveries", hint: "125cc scooter" }, { label: "Nowhere. Just riding", hint: "350cc motorcycle" }],
  },
  bike_deal: {
    chapter: "goals", about: "how they would buy it", question: "At the showroom, what do you say?",
    options: [{ label: "“Full payment, please”" }, { label: "“Down payment now, rest on EMI”" }, { label: "“Show me a good second-hand one”" }],
  },
  shop_size: {
    chapter: "goals", about: "the size of the shop", question: "Pull up the shutter. What is inside?",
    options: [{ label: "A cart, or a counter at home" }, { label: "One small room, full of stock", hint: "150 to 250 sq ft" }, { label: "Two aisles and a helper", hint: "350 to 600 sq ft" }],
  },
  shop_money: {
    chapter: "goals", about: "how they would fund the shop", question: "The supplier wants payment. Who pays?",
    options: [{ label: "I do, all of it" }, { label: "Half me, half a business loan" }, { label: "Mostly a loan, I put in a quarter" }],
  },
  other_size: {
    chapter: "goals", about: "the size of the other goal", question: "How did it reach your door?",
    options: [{ label: "In a small box", hint: "Like a good phone" }, { label: "Two people carried it", hint: "Like a fridge and washing machine" }, { label: "In a locked bag", hint: "Like some gold jewellery" }, { label: "It drove itself here", hint: "Like a used car" }],
  },
  long_goal: {
    chapter: "goals", about: "the ten-year goal", question: "Ten years on, what makes you smile when you look around?",
    options: [{ label: "The door has my name on it", hint: "A home" }, { label: "A child in a college photo", hint: "Education" }, { label: "The business runs without me", hint: "A bigger business" }, { label: "No alarm clock", hint: "Work only by choice" }],
  },
  home_kind: {
    chapter: "goals", about: "the kind of home", question: "You turn the key. What do you see?",
    options: [{ label: "A flat of our own", hint: "2 bedrooms" }, { label: "A house on family land", hint: "Building cost only" }, { label: "My parents' house, fixed up" }],
  },
  home_money: {
    chapter: "goals", about: "how much of the home they would borrow", question: "How big a home loan can you sleep with?",
    options: [{ label: "The most a bank gives", hint: "I save about a fifth, plus charges" }, { label: "Half and half" }, { label: "None. I will wait and pay" }],
  },
  college_kind: {
    chapter: "goals", about: "the kind of college", question: "Which bus does your child take on the first day?",
    options: [{ label: "The local bus, home by evening", hint: "Government college, living at home" }, { label: "An overnight train, hard-won seat", hint: "Top government college, with hostel" }, { label: "The private college bus", hint: "With hostel" }],
  },
  college_money: {
    chapter: "goals", about: "how the college would be paid for", question: "The fee slip comes home. What happens?",
    options: [{ label: "I pay all of it" }, { label: "Half me, half an education loan" }, { label: "I pay living costs, a loan covers fees" }],
  },
  business_size: {
    chapter: "goals", about: "the size of the business", question: "Who opens up in the morning, now that you sleep in?",
    options: [{ label: "My cousin, at one good shop", hint: "350 to 600 sq ft" }, { label: "Two managers, at two shops" }, { label: "Drivers, for my two vehicles" }],
  },
  business_money: {
    chapter: "goals", about: "how they would fund the business", question: "How did you grow it?",
    options: [{ label: "Slowly, with my own money" }, { label: "Half savings, half loan" }, { label: "Mostly a loan" }],
  },
  freedom_life: {
    chapter: "goals", about: "the life they want without work", question: "No alarm. How does the day go?",
    options: [{ label: "Simple. Tea, walks, family" }, { label: "Much like today" }, { label: "Better. Trips and good food" }],
  },
  freedom_years: {
    chapter: "goals", about: "how long the money should last", question: "Your old boss calls. What do you say?",
    options: [{ label: "“I am free for two years, then let's talk”" }, { label: "“Call me in five years”" }, { label: "“Wrong number”", hint: "Never work again" }],
  },
  stated_risk: {
    chapter: "instincts", about: "how much risk they say they take", question: "Last over. Your team needs 12 to win, and you are batting. What is your plan?",
    options: [{ label: "Safe singles. Losing badly is worse" }, { label: "Wait for a bad ball, then swing" }, { label: "One big hit early" }, { label: "Swing at everything" }],
  },
  extra_money: {
    chapter: "instincts", about: "what they do with unexpected money", question: "You find ₹20,000 in an old jacket. By tomorrow, where is it?",
    options: [{ label: "In the bank" }, { label: "In gold" }, { label: "Half in the bank, half in the market" }, { label: "All in shares" }],
  },
  fall_before_goal: {
    chapter: "instincts", about: "what they would do if the money for the short-term goal fell just before they needed it", question: "Four months before the big day, the money you saved is down by a fifth. What next?",
    options: [{ label: "I could not accept that" }, { label: "Move the date" }, { label: "Top it up from my income" }, { label: "Leave it and hope" }],
  },
  experience: {
    chapter: "instincts", about: "what the share market means to them", question: "Someone says “share market” at dinner. What goes through your mind?",
    options: [{ label: "An uncle who lost money" }, { label: "Not for people like us" }, { label: "I tried it, and got out" }, { label: "It dipped, I waited, it came back" }],
  },
  deadline: {
    chapter: "instincts", about: "whether the short-term goal can move", question: "The big day has to wait. How long before someone shouts at you?",
    options: [{ label: "It cannot move at all" }, { label: "A few months" }, { label: "A year" }, { label: "No one would shout" }],
  },
} as const satisfies Record<string, Question>;

export type Topic = keyof typeof QUESTIONS;
export const TOPICS = Object.keys(QUESTIONS) as [Topic, ...Topic[]];
export const optionsOf = (topic: Topic): readonly Option[] => QUESTIONS[topic].options;

const SHORT_FOLLOW: Topic[][] = [["wedding_guests", "wedding_evening", "wedding_share"], ["bike_use", "bike_deal"], ["shop_size", "shop_money"], ["other_size"]];
const LONG_FOLLOW: Topic[][] = [["home_kind", "home_money"], ["college_kind", "college_money"], ["business_size", "business_money"], ["freedom_life", "freedom_years"]];
/** The questions that narrow a goal's cost. They depend on which goal was picked. */
export const followUps = (goal: "short" | "long", choice: number | undefined): Topic[] => (choice === undefined ? [] : ((goal === "short" ? SHORT_FOLLOW : LONG_FOLLOW)[choice] ?? []));

export const YOU: Topic[] = ["phone", "place", "month_end", "who_calls"];
/** The AI chooses two of these. */
export const POOL: Topic[] = ["extra_money", "fall_before_goal", "experience", "deadline"];
export const PICKS = 2;

/** Every question in order, for the answers so far. Follow-ups depend on the goals. */
export function pathFor(answers: readonly { topic: Topic; option: number }[], picked: readonly Topic[]): { you: Topic[]; short: Topic[]; long: Topic[]; instincts: Topic[] } {
  const answered = (topic: Topic) => answers.find((a) => a.topic === topic)?.option;
  return {
    you: YOU,
    short: ["short_goal", ...followUps("short", answered("short_goal"))],
    long: ["long_goal", ...followUps("long", answered("long_goal"))],
    instincts: ["stated_risk", ...picked],
  };
}

/** Topics the AI may ask next. Empty until the fixed questions are done, and once it has asked its two. */
export function allowedTopics(asked: readonly Topic[]): Topic[] {
  const picked = asked.filter((t) => POOL.includes(t)).length;
  return asked.includes("stated_risk") && picked < PICKS ? POOL.filter((t) => !asked.includes(t)) : [];
}

/** Asked after the result when words and actions disagree. */
export const REASONS = ["The game felt more real than the question", "I would act differently with real money", "I was protecting money I would need soon", "I am not sure"] as const;
export const REASON_QUESTION = "Your answers and your choices do not match. What do you think explains it?";
