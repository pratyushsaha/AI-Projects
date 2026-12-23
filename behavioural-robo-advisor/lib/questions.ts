/**
 * The questions. None asks for a private fact outright: they are small scenes, and the code reads them.
 * Code owns the topics and answers, because the answers feed the plan. The AI picks and words the last two.
 */
/** `reads` is what the code takes from an answer. It is shown only at the end of a section, so it never gives a question away. */
export type Option = { label: string; reads?: string };
type Question = { chapter: "you" | "goals" | "instincts"; about: string; question: string; options: readonly Option[] };

export const QUESTIONS = {
  phone: {
    chapter: "you", about: "how they earn", question: "Which phone looks most like yours?",
    options: [{ label: "The phone at 2:14", reads: "delivery work, with pay that goes up and down" }, { label: "The phone at 11:05", reads: "your own small shop, with pay that goes up and down" }, { label: "The phone at 6:32", reads: "a job with a fixed monthly salary" }, { label: "The phone at 10:20", reads: "an office job with a higher salary" }],
  },
  place: {
    chapter: "you", about: "the kind of place they live in", question: "It is Saturday evening. What can you hear?",
    options: [{ label: "The next metro train", reads: "a big city, where most things cost more" }, { label: "Scooters and the market", reads: "a mid-sized city" }, { label: "Birds, and one loudspeaker", reads: "a small town, where most things cost less" }],
  },
  month_end: {
    chapter: "you", about: "how the money lasts through the month", question: "It is the 25th. A friend says, “Movie tonight?” What do you say?",
    options: [{ label: "Booking now, my treat", reads: "several months of savings" }, { label: "Sure, but the cheap seats", reads: "some savings, but not a lot" }, { label: "After the 1st, pakka", reads: "money runs low before the month ends" }, { label: "You pay, I will settle later", reads: "almost no savings, and some borrowing" }],
  },
  who_calls: {
    chapter: "you", about: "whether others rely on their income", question: "The fridge at home dies tonight. What happens next?",
    options: [{ label: "Everyone looks at me", reads: "the family relies on your income" }, { label: "Two of us split it", reads: "you share family costs" }, { label: "It is fixed before I hear of it", reads: "others at home handle big costs" }, { label: "I hope someone else can", reads: "no one is relying on your income, and there is little to fall back on" }],
  },
  short_goal: {
    chapter: "goals", about: "the goal for the next few years", question: "A few years from now, there is a crowd outside your home. Why?",
    options: [{ label: "A wedding in the family", reads: "a family wedding" }, { label: "I rode home on a new two-wheeler", reads: "a two-wheeler" }, { label: "My shop is opening", reads: "your own shop" }, { label: "Something else arrived", reads: "a big purchase" }],
  },
  wedding_guests: {
    chapter: "goals", about: "the size of the wedding", question: "Who gets a card?",
    options: [{ label: "Only close family", reads: "50 to 120 guests" }, { label: "Family and good friends", reads: "150 to 250 guests" }, { label: "The whole neighbourhood", reads: "300 to 450 guests" }, { label: "Everyone, and their cousins", reads: "500 to 700 guests" }],
  },
  wedding_evening: {
    chapter: "goals", about: "the style of the wedding", question: "Follow the music. Where does it lead?",
    options: [{ label: "Our street, or a community hall", reads: "one function with simple food" }, { label: "A lawn full of lights", reads: "two functions with a big buffet" }, { label: "A hotel ballroom", reads: "three functions with live food counters" }],
  },
  wedding_share: {
    chapter: "goals", about: "how much of the wedding they pay for", question: "The bills arrive. Which one do you pick up?",
    options: [{ label: "A good gift is enough", reads: "you pay about a tenth" }, { label: "I am taking care of the food", reads: "you pay about a quarter" }, { label: "Half of everything", reads: "you pay half" }, { label: "Send them all to me", reads: "you pay for everything" }],
  },
  bike_use: {
    chapter: "goals", about: "what the two-wheeler is for", question: "First ride. Where are you going?",
    options: [{ label: "To work, like every day", reads: "a 100cc motorcycle" }, { label: "To the market, with family", reads: "a 110cc scooter" }, { label: "To drop off an order", reads: "a 125cc scooter" }, { label: "Nowhere. Just riding", reads: "a 350cc motorcycle" }],
  },
  bike_deal: {
    chapter: "goals", about: "how they would buy it", question: "At the showroom, what do you say?",
    options: [{ label: "“Full payment, please”", reads: "you pay the full price" }, { label: "“Down payment now, rest on EMI”", reads: "you save for a down payment of about a quarter" }, { label: "“Show me a good second-hand one”", reads: "a used one, at about half the price" }],
  },
  shop_size: {
    chapter: "goals", about: "the size of the shop", question: "Pull up the shutter. What is inside?",
    options: [{ label: "A cart, or a counter at home", reads: "a cart or a home counter" }, { label: "One small room, full of stock", reads: "a small shop of 150 to 250 sq ft" }, { label: "Two aisles and a helper", reads: "a bigger shop of 350 to 600 sq ft" }],
  },
  shop_money: {
    chapter: "goals", about: "how they would fund the shop", question: "The supplier wants payment. Who pays?",
    options: [{ label: "I do, all of it", reads: "you pay for all of it" }, { label: "Half me, half a business loan", reads: "you save half" }, { label: "Mostly a loan, a little from me", reads: "you save a quarter" }],
  },
  other_size: {
    chapter: "goals", about: "the size of the other goal", question: "How did it reach your door?",
    options: [{ label: "In a small box", reads: "something like a good phone" }, { label: "Two people carried it", reads: "something like a fridge and washing machine" }, { label: "In a locked bag", reads: "something like gold jewellery" }, { label: "It drove itself here", reads: "something like a used car" }],
  },
  long_goal: {
    chapter: "goals", about: "the ten-year goal", question: "Ten years on, what makes you smile when you look around?",
    options: [{ label: "The door has my name on it", reads: "a home of your own" }, { label: "A child in a college photo", reads: "a child's college" }, { label: "The business runs without me", reads: "a bigger business" }, { label: "No alarm clock", reads: "enough money to stop working" }],
  },
  home_kind: {
    chapter: "goals", about: "the kind of home", question: "You turn the key. What do you see?",
    options: [{ label: "Our own flat, high up", reads: "a 2-bedroom flat" }, { label: "A new house on family land", reads: "building costs, with no land to buy" }, { label: "My parents' house, fixed up", reads: "repairs and a new floor or rooms" }],
  },
  home_money: {
    chapter: "goals", about: "how much of the home they would borrow", question: "First night in the new home. How do you sleep?",
    options: [{ label: "Fine. I took the biggest loan", reads: "you save about a fifth of the price, plus charges" }, { label: "Fine. Half was mine", reads: "you save half" }, { label: "Like a baby. There is no loan", reads: "you save all of it" }],
  },
  college_kind: {
    chapter: "goals", about: "the kind of college", question: "Which bus does your child take on the first day?",
    options: [{ label: "The local bus, home by evening", reads: "a government college, living at home" }, { label: "An overnight train, hard-won seat", reads: "a top government college, with a hostel" }, { label: "The private college bus", reads: "a private college, with a hostel" }],
  },
  college_money: {
    chapter: "goals", about: "how the college would be paid for", question: "The fee slip comes home. What happens?",
    options: [{ label: "I pay all of it", reads: "you save all of it" }, { label: "Half me, half an education loan", reads: "you save half" }, { label: "A loan for fees, I send pocket money", reads: "you save for living costs, about a third" }],
  },
  business_size: {
    chapter: "goals", about: "the size of the business", question: "Who opens up in the morning, now that you sleep in?",
    options: [{ label: "My cousin, at one good shop", reads: "one shop of 350 to 600 sq ft" }, { label: "Two managers, at two shops", reads: "two shops" }, { label: "Drivers, for my two vehicles", reads: "two vehicles" }],
  },
  business_money: {
    chapter: "goals", about: "how they would fund the business", question: "How did you grow it?",
    options: [{ label: "Slowly, with my own money", reads: "you save all of it" }, { label: "Half savings, half loan", reads: "you save half" }, { label: "Mostly a loan", reads: "you save about a third" }],
  },
  freedom_life: {
    chapter: "goals", about: "the life they want without work", question: "No alarm. How does the day go?",
    options: [{ label: "Simple. Tea, walks, family", reads: "spending a fifth less than today" }, { label: "Much like today", reads: "spending the same as today" }, { label: "Better. Trips and good food", reads: "spending a third more than today" }],
  },
  freedom_years: {
    chapter: "goals", about: "how long the money should last", question: "Your old boss calls. What do you say?",
    options: [{ label: "“Give me two years, then let's talk”", reads: "two years without work" }, { label: "“Call me in five years”", reads: "five years without work" }, { label: "“Wrong number”", reads: "25 years without work" }],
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

/** The question about who pays, for goals that others or a loan often share. */
export const paysTopic = (which: "short" | "long", choice: number | undefined): Topic | undefined => followUps(which, choice).find((t) => t === "wedding_share" || t.endsWith("_money"));

/** What someone has already said about a goal's cost: their own part, or only the full price. */
export type Known = "part" | "price" | undefined;
/** Every question in order, for the answers so far. Follow-ups depend on the goals, and `known` drops the ones that an amount in their own words has already answered. */
export function pathFor(answers: readonly { topic: Topic; option: number }[], picked: readonly Topic[], known: { short?: Known; long?: Known } = {}): { you: Topic[]; short: Topic[]; long: Topic[]; instincts: Topic[] } {
  const answered = (topic: Topic) => answers.find((a) => a.topic === topic)?.option;
  const follow = (which: "short" | "long") => followUps(which, answered(`${which}_goal`)).filter((t) => !known[which] || answered(t) !== undefined || (known[which] === "price" && t === paysTopic(which, answered(`${which}_goal`))));
  return {
    you: YOU,
    short: ["short_goal", ...follow("short")],
    long: ["long_goal", ...follow("long")],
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
