export type TelegramTeaching = {
  post: number;
  title: string;
  speaker: string | null;
  /** What the ministry's own post says about it. Null when only the title is known. */
  about: string | null;
  /** Written in the channel instead of recorded. */
  written?: true;
};

const VISIONARY = "The Visionary (Prophet Moyo Akin-Ojo)";
const PHILIP = "The leading of the Spirit is one of our privileges as sons of God. Through it the Lord delivers us from evil and brings us into purpose, power and plenty. It is a daily experience, not a high point to attain.";
const INHERITANCE = "Hustling and striving are not kingdom routes to success. One major way we rise in this kingdom is through inheritance, which reduces labour and cuts time short in righteousness.";
const PATRIARCHS = "Prayer is a mighty weapon for changing lives, communities, circumstances and nations. Through prayer the patriarchs subdued nations, birthed the impossible and established God's purposes. We serve the same unchanging God.";
const INFRASTRUCTURE = "The Lord leads us to raise infrastructure in furtherance of His will for our lives and our generation. It bears His power and glory for generations unborn.";
const SPIRITUALS = "The outcome of men's decisions is determined by tangible spiritual forces. Life does not happen haphazardly.";

/**
 * Recordings and written posts in the public channel (https://t.me/YoungBuildersFoundation), from its own
 * descriptions. The recordings themselves have not been written out, so nothing here goes beyond the posts.
 */
export const telegramTeachings: TelegramTeaching[] = [
  { post: 5, title: "The Beauty of the New Creation", speaker: VISIONARY, about: "When we got born again we became new creations with a new nature (2 Corinthians 5:17). Teaches the process, the product and the power of the new creature." },
  { post: 7, title: "The 3 Pillars of Redemption", speaker: VISIONARY, about: "Redemption is the complete work of Jesus: spirit, soul and body were completely paid for. The three pillars are remission, righteousness and eternal life." },
  { post: 9, title: "Ancient Infrastructure of Destiny 1: Altars of Power", speaker: VISIONARY, about: `${INFRASTRUCTURE} Part 1 is on the altars of power and how to use them to rearrange things in the realm of the spirit.` },
  { post: 11, title: "Ancient Infrastructure of Destiny 2: Wells of Transformation", speaker: VISIONARY, about: `${INFRASTRUCTURE} Part 2 is on the wells of transformation, which beautify our lives and empower the move of God in our day.` },
  { post: 15, title: "Ancient Infrastructure of Destiny 3: Cities of Influence", speaker: VISIONARY, about: `${INFRASTRUCTURE} Part 3 is on the cities of influence and how they further God's plans and purposes on the earth.` },
  { post: 12, title: "You Are Valuable", speaker: "Pastor Tara Akinkuade", about: "Our purpose is found in God. Many people stumble into purpose simply by understanding their value from God's word. You are worth more than you think: Christ died for you, so you are valuable." },
  { post: 18, title: "Engaging the Spirit of Faith", speaker: "Pastor Tara Akinkuade", about: "God needs men in every sphere of the world who will change culture and bring people to the saving power of Jesus. Grace and faith are the tools given to us for this and for a beautiful life here on earth. Teaches how to engage the spirit of faith." },
  { post: 23, title: "The Stairway of Success", speaker: VISIONARY, about: "Success is built. There is a stairway that brings those who take it to their destination, and we can climb it into new levels of victory." },
  { post: 25, title: "God's Spectrum of Righteousness", speaker: VISIONARY, about: "The believer is the righteousness of God in Christ. Why then do we not see the Old Testament description of the righteous man in many Christians' lives, and is there more to know or do? Answers from Scripture." },
  { post: 27, title: "The Dynamites of Righteousness", speaker: VISIONARY, about: "The world will not see God's almightiness until believers arise with the righteousness of faith, a force that works miracles and subdues nations. How to bring the redemptive power of Christ to bear on daily life." },
  { post: 29, title: "Utterance of the Mighty", speaker: VISIONARY, about: "Utterance is more than eloquence. It is a divine endowment through which heaven's resources meet human needs. How to bring it to bear on life's circumstances." },
  { post: 33, title: "Reinforcing the Pillars of Your Destiny", speaker: VISIONARY, about: "God has a destiny for everyone, yet the believer needs strength and stamina to walk it. Experiences and disappointments can weaken the heart. How to stand strong again and enjoy God's goodness." },
  { post: 35, title: "Angelic Encounters", speaker: VISIONARY, about: "Angels are God's messengers sent to minister to us, the heirs of salvation, in times of need. The ministry of angels in everyday life." },
  { post: 37, title: "Rising to Greatness", speaker: VISIONARY, about: "God's grace abounds and His right hand is omnipotent, but many believers live below God's best because they have not learned to engage these forces. Keys to engaging the forces of God's Spirit." },
  { post: 42, title: "The Harbingers of the Kingdom", speaker: VISIONARY, about: "The kingdom of God is the sphere of His dominion. The Church is at its core, but it extends into the secular sectors of life. The character of the kingdom and how to bring it into our spheres." },
  { post: 44, title: "Possessing Your Inheritance", speaker: VISIONARY, about: "The Lord has abundance mapped out for us. We possess it not by hard work alone but most importantly by inheritance: the favour, honour and strength to lay hold on the promise." },
  { post: 46, title: "The Speakings of the Prophet", speaker: VISIONARY, about: "God's word is the primary resource for the miraculous. He sends His word for salvation, healing and transformation, and prophets often carry it. The power in prophetic words." },
  { post: 47, title: "Forcefields of the Spirit", speaker: VISIONARY, about: "Everyone bears an atmosphere in the spirit, which affects what happens around us. The same events are recreated until that atmosphere changes. How to alter it." },
  { post: 49, title: "The Footprints of Baal Perazim", speaker: VISIONARY, about: "Many people live with long-standing problems that stand like mountains before them. The way of the Lord of the Breaks, who brings sudden turnarounds and restorations." },
  { post: 53, title: "The Power of Mountain Dwellers", speaker: VISIONARY, about: "Christianity is an upward and forward life. Scripture says we have come to Mount Zion; we are not on our way. The high placement of the believer in Christ and how to make the most of it." },
  { post: 56, title: "Joint Heirs With Christ", speaker: VISIONARY, about: "The greatest honour of believers is to be called sons of God, which makes us heirs of God and joint heirs with Christ. The dimensions of this joint heirship and how to live up to it." },
  { post: 81, title: "Philip's Sojourn 1", speaker: VISIONARY, about: `${PHILIP} Part 1 uses the life of Philip the Evangelist to show how the Lord leads us in everyday life.` },
  { post: 83, title: "Philip's Sojourn 2", speaker: VISIONARY, about: `${PHILIP} Part 2: how to be proactive in following God's sequencing in our lives.` },
  { post: 85, title: "Philip's Sojourn 3", speaker: VISIONARY, about: `${PHILIP} Part 3: the essence of spiritual perception and how to develop it.` },
  { post: 87, title: "Philip's Sojourn 4", speaker: VISIONARY, about: `${PHILIP} Part 4: how God leads us through the ministry of angels.` },
  { post: 89, title: "Philip's Sojourn 5", speaker: VISIONARY, about: `${PHILIP} Part 5: how to recognise God's leading through the still small voice of His Spirit.` },
  { post: 91, title: "Philip's Sojourn 6", speaker: VISIONARY, about: `${PHILIP} Part 6: the role of ministry gifts in how God leads us.` },
  { post: 93, title: "Philip's Sojourn 7", speaker: VISIONARY, about: `${PHILIP} Part 7: how the power of God transports us into divine destiny.` },
  { post: 100, title: "Inheritance of Faith", speaker: VISIONARY, about: `${INHERITANCE} Part 1: how the spirit of faith is caught, and the benefits of this God-ordained path.` },
  { post: 102, title: "Inheritance of Graces", speaker: VISIONARY, about: `${INHERITANCE} Part 2: how to lay hold on graces and walk in the fullness of such anointings.` },
  { post: 104, title: "Inheritance of Cities", speaker: VISIONARY, about: `${INHERITANCE} Part 3: how to take over cities and sectors by inheritance and fulfil God's purposes in your generation.` },
  { post: 106, title: "The Prayers of the Patriarchs 1", speaker: VISIONARY, about: `${PATRIARCHS} Part 1 examines their prayer lives.` },
  { post: 108, title: "The Prayers of the Patriarchs 2", speaker: VISIONARY, about: `${PATRIARCHS} Part 2 concludes the study of their prayer lives.` },
  { post: 118, title: "Riding on Prophetic Wings", speaker: VISIONARY, about: "The Church is the prophetic Zion, so believers need a prophetic edge to fulfil destiny. How to enter God's provisions by taking advantage of the prophetic." },
  { post: 120, title: "Made Righteous 1: Forgiven Sins", speaker: null, about: "The believer has been made like Christ, a new creature whose sins have been forgiven. Understanding righteousness is key to unlocking this new creature's potential. Covers the character, the consciousness and the consequence of forgiveness." },
  { post: 122, title: "The Lights of Destiny", speaker: VISIONARY, about: "God's first work on earth in Genesis was light. He still uses light to lead, heal, lift, transform, deliver and turn our pains into praise. The lights from heaven that empower our destiny." },
  { post: 124, title: "The Shouts of Destiny", speaker: VISIONARY, about: "The shouting side is the winning side. The Lord has gone up with a shout and we have gone up with Him. The power of the shout and how to ascend in the spirit by it." },
  { post: 125, title: "Go for light", speaker: null, written: true, about: "Psalm 46:5: God shall help her, and that right early. Light is not a product of brain work: you can know something mentally and not profit from it, as when you say \"my sins are forgiven\" without seeing the light in it. God's help is tied to the dawning of light: Scripture, encounters, God's anointed. Seek light in God's word, in prayer and from those God has anointed. Do not struggle for years before you learn a vital lesson." },
  { post: 126, title: "Maximizing Lifting Power", speaker: "Pastor Paul", about: "First message of the Academic Success Seminar. God has made provision for the lifting of the saints, and one provision is light: revelation knowledge is heaven's most treasured resource. How to maximise lifting power in academics and everyday affairs." },
  { post: 130, title: "The Light of the Anointed", speaker: "Prophet Moyo Akin-Ojo", about: "When God wants to change lives He sends light. Unless light comes into a person's life not much can happen, so whatever spiritual activities we engage in, our main target should be light." },
  { post: 131, title: "Miracle and Impartation Service", speaker: "Prophet Moyo Akin-Ojo", about: "Christianity is not between you and God only, it is between you, God and His people. You should know God for yourself, but it is impossible to know God by yourself. There are many things we cannot achieve spiritually on our own." },
  { post: 132, title: "Four Irrefutable Laws of Increase", speaker: "Rev. Davies", about: "There is something that makes increase, as God Himself increases. Everything God made in creation He made one time. You need to be energised to receive; there is no power problem in the inner man, because the Holy Ghost is already there." },
  { post: 140, title: "Shields of Lifting (meditation)", speaker: null, written: true, about: "Psalms to speak in the first person, for protection, lifting and help: Psalm 3:3-7 (the Lord is a shield for me, my glory and the lifter of my head), Psalm 5:11-12 (favour as a shield), Psalm 18:1-6 and 28-50 (He lights my candle, girds me with strength), Psalm 28:6-9 (the Lord is my strength and my shield), Psalm 120:1-2." },
  { post: 141, title: "Meditation on the Songs of Ascent", speaker: null, written: true, about: "Psalms to speak in the first person: Psalm 121:2-8 (my help comes from the Lord), 122 (peace within my walls), 124:6-8 (my soul is escaped as a bird), 125:1-3 (I am as mount Zion, which cannot be removed), 126 (I who sowed in tears reap in joy), 127 (the Lord is my house builder, He gives me sleep), 128 (I am the blessed one that fears the Lord), 130 (my hope is in the Lord, with Him is mercy). Ends with Isaiah 54 for abundance and enlargement." },
  { post: 143, title: "The Portfolio of Great Wealth (meditation)", speaker: null, written: true, about: "Verses to speak in the first person about provision: Deuteronomy 8:18 (God gives me power to get wealth, to establish His covenant), Isaiah 48:17 (He teaches me to profit and leads me by the way I should go), Psalm 35:27, Zechariah 1:17, 3 John 1:2. Begins with the end of Isaiah 54: no weapon formed against me shall prosper." },
  { post: 153, title: "Echoes of Wisdom 1: Pursuit of Spirituals", speaker: "Bro Paul", about: `${SPIRITUALS} Episode 1: by pursuing spirituals we stand out of the crowd.` },
  { post: 156, title: "Echoes of Wisdom 2: Prayers", speaker: "Bro Paul", about: `${SPIRITUALS} Episode 2: by prayer we can cause the forces of time and chance to favour us consistently.` },
  { post: 157, title: "Echoes of Wisdom 3: The Help of God", speaker: "Bro Paul", about: `${SPIRITUALS} Episode 3: by trusting in the help and mercy of God we can maximise the forces of the Spirit made available to us.` },
  { post: 159, title: "Echoes of Wisdom 4: Inquire of the Lord", speaker: "Bro Paul", about: `${SPIRITUALS} Episode 4: by inquiring of the Lord we enter the joy and peace of God, which leads and guides us in life.` },

  // Only the titles of these are known.
  { post: 36, title: "Prospering Through Partnership", speaker: VISIONARY, about: null },
  { post: 51, title: "Power Through Prayer", speaker: VISIONARY, about: null },
  { post: 71, title: "Power to Get Wealth: Pray and Grow Rich", speaker: "Reigner Davies", about: null },
  { post: 79, title: "Exercising Yourself Unto Prosperity", speaker: "Pastor Tara Akinkuade", about: null },
  { post: 95, title: "Sabbath Wisdom for Prosperity", speaker: VISIONARY, about: null },
  { post: 161, title: "Echoes of Wisdom 5: Emotions", speaker: null, about: null },
  { post: 162, title: "Echoes of Wisdom 6: Wisdom", speaker: null, about: null },
  { post: 163, title: "Echoes of Wisdom 7: The Givings of a Man", speaker: null, about: null },
  { post: 164, title: "Expectations of the Righteous: Established Righteousness", speaker: null, about: null },
  { post: 165, title: "Expectations of the Righteous: Peace with God", speaker: null, about: null },
  { post: 166, title: "Expectations of the Righteous: Loved", speaker: null, about: null },
  { post: 168, title: "Faith for the Takeover", speaker: "Bro Paul", about: null },
  { post: 169, title: "Time and Chance", speaker: "Bro Paul", about: null },
  { post: 170, title: "The Supernatural Student: Exploits", speaker: null, about: null },
  { post: 171, title: "Miracles of His Mercy: The Unqualified", speaker: null, about: null },
  { post: 174, title: "God's Word is Enough", speaker: "Queen Rotmwa", about: null },
  { post: 175, title: "Thought and Study: Virtue and Knowledge", speaker: "Pastor Paul", about: null },
  { post: 177, title: "Ever Increasing Faith, Ever Increasing Glory", speaker: null, about: null },
  { post: 178, title: "Power Gifts 1", speaker: "Pastor Paul", about: null },
  { post: 180, title: "Power Gifts 2", speaker: null, about: null },
  { post: 184, title: "Identity: Who Am I", speaker: null, about: null },
  { post: 185, title: "Strength and Enlargement: Prayer", speaker: null, about: null },
  { post: 189, title: "Fullness of Joy", speaker: null, about: null },
  { post: 191, title: "The Response of David: Rise of Teenagers", speaker: null, about: null },
  { post: 193, title: "Born Again 2", speaker: null, about: null },
  { post: 196, title: "Complete in Him", speaker: null, about: null },
  { post: 225, title: "Devotional Life", speaker: null, about: null },
  { post: 273, title: "Laying on of Hands: Integrity", speaker: null, about: null },
  { post: 282, title: "Laying on of Hands: Spirit Filled", speaker: null, about: null },
  { post: 317, title: "The Death, Burial and Resurrection of Jesus", speaker: null, about: null },
  { post: 319, title: "Resurrection of the Dead", speaker: null, about: null },
  { post: 333, title: "Help in Prayers", speaker: null, about: null },
  { post: 349, title: "Resources from Impossible Places 1", speaker: null, about: null },
  { post: 370, title: "Resources from Impossible Places: Prayer", speaker: null, about: null },
  { post: 390, title: "Prayers: Stability of Heart", speaker: null, about: null },
  { post: 398, title: "Prayers: Get Used to Boring Prayers", speaker: null, about: null },
  { post: 407, title: "Prayers: Enlargement and Deliverance", speaker: null, about: null },
  { post: 421, title: "Righteousness Consciousness", speaker: null, about: null },
  { post: 422, title: "Prayers: Fear and Anxiety", speaker: null, about: null },
  { post: 428, title: "Prayers: Firm Grip in Meditation", speaker: null, about: null },
  { post: 450, title: "Faith Seminar: Faith in the Intangible", speaker: null, about: null },
  { post: 452, title: "Prayer Conference: Men Must Pray", speaker: null, about: null },
  { post: 453, title: "Following God's Plan for Your Life: How to Fulfil Destiny", speaker: null, about: null },
  { post: 454, title: "Prosperity Seminar: From Wilderness to Eden", speaker: null, about: null },
];
