/**
 * The casual chat. Each question is one a friend might ask, and code reads the money side of the answers.
 * No single answer decides anything on its own: `household.ts` combines them, and the player can correct every result.
 */
export type Option = { label: string; /** What we take from it. Shown only after the chat. */ reads: string; /** The friendly line that follows. */ back: string };
type Question = { ask: string; about: string; options: readonly Option[] };

export const CHAT = {
  city: {
    ask: "Hey! Good to meet you. Which city are you in these days?", about: "where they live, which sets local prices",
    options: [
      { label: "Mumbai", reads: "Mumbai prices", back: "Mumbai! Never a dull day." },
      { label: "Delhi NCR", reads: "Delhi NCR prices", back: "Delhi! The food alone is worth it." },
      { label: "Bengaluru", reads: "Bengaluru prices", back: "Bengaluru! Hope the traffic is kind today." },
      { label: "Hyderabad", reads: "Hyderabad prices", back: "Hyderabad! Biryani for lunch, then." },
      { label: "Pune", reads: "Pune prices", back: "Pune! Great weather and good company." },
      { label: "Chennai", reads: "Chennai prices", back: "Chennai! Filter coffee done right." },
      { label: "Kolkata", reads: "Kolkata prices", back: "Kolkata! Lucky you, with all those sweets." },
      { label: "Another big town", reads: "prices in a mid-sized city", back: "Nice. Things are a bit easier on the pocket there." },
      { label: "A small town or village", reads: "small-town prices", back: "Lovely. Quieter evenings, I imagine." },
    ],
  },
  work: {
    ask: "And what keeps you busy on weekdays?", about: "how they earn, and how steady the income is",
    options: [
      { label: "A job in an office or company", reads: "a regular salary", back: "Got it. Meetings and more meetings?" },
      { label: "My own business or shop", reads: "business income that can go up and down", back: "Your own boss. That takes some nerve." },
      { label: "Freelance, gig or shift work", reads: "income that can go up and down", back: "No two weeks the same, then." },
      { label: "Studying, or between jobs", reads: "a small income for now", back: "Good time to get a head start on this." },
    ],
  },
  home: {
    ask: "Who's at home with you?", about: "the size of the household",
    options: [
      { label: "Just me", reads: "one person's costs", back: "So the remote is always yours." },
      { label: "Flatmates", reads: "shared rent", back: "Hope they do the dishes." },
      { label: "My partner", reads: "a home for two", back: "Sweet." },
      { label: "Family, with parents or kids", reads: "a family's costs", back: "A full house. Never boring." },
    ],
  },
  friday: {
    ask: "It's Friday evening and work is done. What's your usual plan?", about: "how much goes on going out",
    options: [
      { label: "Dinner out, maybe a movie", reads: "you go out often", back: "A proper Friday." },
      { label: "Friends come over", reads: "you spend a little on company", back: "The best kind of evening." },
      { label: "Order in and watch something", reads: "you spend a little on treats", back: "Couch, food, show. Perfect." },
      { label: "Home food and an early night", reads: "you spend little on going out", back: "Honestly, very underrated." },
    ],
  },
  sale: {
    ask: "There's a big sale on, and you spot shoes you really like. Then?", about: "how planned their shopping is",
    options: [
      { label: "They're already on the way", reads: "you sometimes buy on the spot", back: "Good shoes don't wait." },
      { label: "I save them and decide later", reads: "you like to think before buying", back: "The wishlist never judges." },
      { label: "Only if my old pair is worn out", reads: "you mostly buy what you need", back: "Practical. I like it." },
      { label: "I don't really follow sales", reads: "shopping is not a big part of your month", back: "Peaceful life." },
    ],
  },
  weekend: {
    ask: "There's a long weekend next month. What would you like to do?", about: "how much goes on travel",
    options: [
      { label: "Fly somewhere new", reads: "you enjoy bigger trips", back: "Window seat, obviously." },
      { label: "A road trip or a train ride", reads: "you like short trips", back: "Good music and highway chai." },
      { label: "Visit family", reads: "you travel mostly to family", back: "They'll be happy to see you." },
      { label: "Stay home and rest", reads: "you travel little", back: "Rest is a plan too." },
    ],
  },
  phone: {
    ask: "Bad luck: your phone screen cracks on the 25th. What do you do?", about: "how much room there is at the end of a month",
    options: [
      { label: "Get it fixed today", reads: "you may have some money set aside", back: "Sorted by evening." },
      { label: "Get it fixed after payday", reads: "you may plan around payday", back: "Makes sense. A few days won't hurt." },
      { label: "Put it on EMI or a card", reads: "you may use credit for surprises", back: "Handy when it comes out of nowhere." },
      { label: "Use it as it is for now", reads: "you are fine to wait", back: "If it works, it works." },
    ],
  },
  bills: {
    ask: "Last one. When a big bill comes up at home, who usually handles it?", about: "whether others rely on their income",
    options: [
      { label: "Mostly me", reads: "your family relies on your income", back: "That's a big role. They're lucky." },
      { label: "We split it", reads: "you share the costs at home", back: "Teamwork." },
      { label: "Someone else at home", reads: "someone else covers the big costs", back: "Good to have that support." },
      { label: "There's only me to think about", reads: "no one else relies on your income", back: "Simple enough." },
    ],
  },
} as const satisfies Record<string, Question>;

export type Topic = keyof typeof CHAT;
export const TOPICS = Object.keys(CHAT) as [Topic, ...Topic[]];
export const optionsOf = (topic: Topic): readonly Option[] => CHAT[topic].options;

/** Asked before the games, so the answers are not coloured by them. */
export const SAY = ["I like to play it safe", "A little risk is fine", "Ups and downs don't bother me", "I'd go big"] as const;
/** Asked only when words and games disagree. */
export const TRUST = [["said", "What I said"], ["did", "How I played"], ["between", "Somewhere in between"]] as const;
/** Ways to describe a change to the risk level, from calmest to boldest. */
export const DIAL = ["Much calmer", "A little calmer", "Keep it as it is", "A little bolder", "As bold as I can afford"] as const;
/** What someone would do if money for a goal fell by a fifth, four months before they need it. */
export const FALL = ["Move what's left somewhere safe, like a bank deposit", "Keep it invested and wait for it to recover", "Add money from my income to fill the gap", "Spend less on the goal"] as const;

/** Light prompts for people who have no goal in mind. `kinds` is what code suggests when live AI is off. */
export const PROMPTS = [
  {
    ask: "If ₹10 lakh landed in your account tomorrow, what would you do first?",
    options: [
      { label: "Clear loans, or keep it safe", kinds: [] },
      { label: "Put it towards a home", kinds: ["home"] },
      { label: "Travel, or buy something nice", kinds: ["trip", "vehicle"] },
      { label: "Start something of my own", kinds: ["business"] },
    ],
  },
  {
    ask: "And what would you like to stop worrying about?",
    options: [
      { label: "Paying rent forever", kinds: ["home"] },
      { label: "Being stuck in a job", kinds: ["freedom"] },
      { label: "My family's future", kinds: ["child"] },
      { label: "A big event coming up", kinds: ["wedding"] },
    ],
  },
] as const;
