/**
 * The ministry's vision and core values, in the ministry's own words.
 * Every page that names them reads them from here. Ask the ministry before changing the wording.
 */
export const visionStatement = {
  purpose: "Building Believers through the Word of Faith (The Gospel) and the Release of the Supernatural.",
  mission:
    "Solving the Problems of Distress, Discontent, Debt, and Decimation through the Instrument of The Gospel, Growth, Gold and Generations.",
};

export type PillarName = "Gospel" | "Growth" | "Gold" | "Generations";

export interface Pillar {
  name: PillarName;
  /** The problem in the vision statement that this pillar solves. */
  problem: string;
  text: string;
  scripture: string;
}

export const pillars: Pillar[] = [
  {
    name: "Gospel",
    problem: "Distress",
    text: "Building believers through the Word of Faith and the release of the supernatural.",
    scripture: "Romans 1:16-17",
  },
  {
    name: "Growth",
    problem: "Discontent",
    text: "Growing a community of strong men and women in every aspect and walk of life.",
    scripture: "1 Samuel 22:2",
  },
  {
    name: "Gold",
    problem: "Debt",
    text: "Prosperity is God's will for every believer. We are raising a joyful and prosperous family.",
    scripture: "3 John 1:2",
  },
  {
    name: "Generations",
    problem: "Decimation",
    text: "Changing a generation through the teaching of the Word of Faith and the release of the supernatural.",
    scripture: "Psalm 145:4",
  },
];

export interface CoreValue {
  name: string;
  text: string;
}

export const coreValues: CoreValue[] = [
  {
    name: "Love",
    text: "We love God and We Love His people. We are a Kind of His First-fruit birthed by Love and Faith. Our Love for God is seen and reflected in our Love for His People.",
  },
  {
    name: "Faith",
    text: "We are strong on God's word. Faith is the Knowledge of the Possibilities of God. Faith birthed by the Preaching of the Gospel and God's word. We Take God at His word, and at the Same time drop every Preconceived Notion once God's word says otherwise.",
  },
  {
    name: "Excellence",
    text: "Excellence is the ability to Reproduce Superior results again and again. Excellence is not Efizzy, it is the product of the Touch of the Spirit of God. Excellence is Lifting Power that shoots us up in the midst of opposition Consistently. This is why we do the best we can at the level we find ourselves in and continually Strive for greater levels of Excellence consistently.",
  },
  {
    name: "Honour",
    text: "We have Honour for God and His word; we have Honour for God's Anointed; we Have Honour for God's People; we have Honour for God's vessels and Equipment. We don't treat anything that God has given us with Levity.",
  },
  {
    name: "Service",
    text: "We are Ambassadors of God To the earth. We are those with beautiful feet, shod with the Gospel of Peace first to the Church and then to the Nations of the Earth. We are wells in dry places and Rivers in the Deserts. We are persons given to Service of God and to bless Humanity through our God Given Talents and Gifts.",
  },
];
