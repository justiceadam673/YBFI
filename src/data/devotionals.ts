export type DevotionalTheme = "GOSPEL" | "GROWTH" | "GOLD";

export interface Devotional {
  theme: DevotionalTheme;
  title: string;
  reference: string;
  /** King James Version text. */
  verse: string;
  reflection: string;
  confession: string;
  action: string;
}

// One entry is shown per day, in order, and the list repeats.
// Add new entries at the end so that the order of the others does not change.
export const devotionals: Devotional[] = [
  {
    theme: "GOSPEL",
    title: "Not ashamed",
    reference: "Romans 1:16",
    verse: "For I am not ashamed of the gospel of Christ: for it is the power of God unto salvation to every one that believeth; to the Jew first, and also to the Greek.",
    reflection: "The gospel is more than good advice. Paul calls it the power of God, and it works for everyone who believes, whatever their background.",
    confession: "I am not ashamed of the gospel of Christ. God's power is at work in me.",
    action: "Tell one person today what Jesus has done for you."
  },
  {
    theme: "GROWTH",
    title: "Planted by the water",
    reference: "Psalm 1:3",
    verse: "And he shall be like a tree planted by the rivers of water, that bringeth forth his fruit in his season; his leaf also shall not wither; and whatsoever he doeth shall prosper.",
    reflection: "A tree does not strain to bear fruit. It stays near the water. Time in the Word keeps your roots wet, and fruit comes in its season.",
    confession: "I am planted by rivers of water. I bring forth fruit in my season.",
    action: "Read all of Psalm 1 slowly, twice."
  },
  {
    theme: "GOLD",
    title: "Prosper in every way",
    reference: "3 John 1:2",
    verse: "Beloved, I wish above all things that thou mayest prosper and be in health, even as thy soul prospereth.",
    reflection: "John's prayer holds health, provision and the soul together. God cares about the whole of your life, and a healthy soul comes first.",
    confession: "My soul prospers in God, and He cares for every part of my life.",
    action: "Name one area where you need God's help, and bring it to Him."
  },
  {
    theme: "GOSPEL",
    title: "So loved",
    reference: "John 3:16",
    verse: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
    reflection: "Before you did anything to deserve it, God loved you and gave His Son. Everything else in the Christian life grows from this love.",
    confession: "I am loved by God. I believe in His Son and I have everlasting life.",
    action: "Thank God out loud for three things about His love."
  },
  {
    theme: "GROWTH",
    title: "A renewed mind",
    reference: "Romans 12:2",
    verse: "And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God.",
    reflection: "Change begins with how you think. When God's Word replaces old patterns of thought, your choices start to follow.",
    confession: "My mind is being renewed by the Word of God, and I am being transformed.",
    action: "Replace one negative thought today with a scripture."
  },
  {
    theme: "GOLD",
    title: "Seek first",
    reference: "Matthew 6:33",
    verse: "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.",
    reflection: "Jesus did not say our needs do not matter. He said to put the kingdom first, and trust the Father with the rest.",
    confession: "I seek God's kingdom first, and I trust Him to supply what I need.",
    action: "Before you plan your day, give God the first ten minutes."
  },
  {
    theme: "GOSPEL",
    title: "A new creature",
    reference: "2 Corinthians 5:17",
    verse: "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.",
    reflection: "In Christ you are not a repaired version of your old self. You are new. Your past can teach you, but it no longer names you.",
    confession: "I am in Christ. I am a new creature. The old has passed away.",
    action: "Write down one old label you are letting go of."
  },
  {
    theme: "GROWTH",
    title: "Let no one despise your youth",
    reference: "1 Timothy 4:12",
    verse: "Let no man despise thy youth; but be thou an example of the believers, in word, in conversation, in charity, in spirit, in faith, in purity.",
    reflection: "Timothy was young, and Paul still told him to lead by example. Your age does not disqualify you. Your life can teach others now.",
    confession: "I am an example in word, in love, in faith and in purity.",
    action: "Choose one area from this verse to work on today."
  },
  {
    theme: "GOLD",
    title: "Work with your heart",
    reference: "Colossians 3:23",
    verse: "And whatsoever ye do, do it heartily, as to the Lord, and not unto men;",
    reflection: "School, trade, office or home: all of it can be worship when it is done for the Lord. He sees the effort others miss.",
    confession: "Whatever I do, I do it heartily, as to the Lord.",
    action: "Take one task you usually rush and do it with excellence."
  },
  {
    theme: "GOSPEL",
    title: "Saved by grace",
    reference: "Ephesians 2:8",
    verse: "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:",
    reflection: "Salvation is a gift. You cannot earn it, and you do not have to keep paying for it. Receive it with thanks.",
    confession: "I am saved by grace through faith. It is the gift of God.",
    action: "Rest from striving. Sit quietly and thank God for His grace."
  },
  {
    theme: "GROWTH",
    title: "A lamp for the next step",
    reference: "Psalm 119:105",
    verse: "Thy word is a lamp unto my feet, and a light unto my path.",
    reflection: "A lamp does not light the whole road. It shows the next step. Obey what you can see today, and more light will come.",
    confession: "God's Word is a lamp to my feet. I will not walk in darkness.",
    action: "Ask God for the next step, and take it."
  },
  {
    theme: "GOLD",
    title: "Faithful in little",
    reference: "Luke 16:10",
    verse: "He that is faithful in that which is least is faithful also in much: and he that is unjust in the least is unjust also in much.",
    reflection: "God watches how we handle small things. The way you treat little money, little time and little tasks prepares you for more.",
    confession: "I am faithful in little things, and God can trust me with more.",
    action: "Write down what you spend today."
  },
  {
    theme: "GOSPEL",
    title: "Christ died for us",
    reference: "Romans 5:8",
    verse: "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.",
    reflection: "God did not wait for us to improve. He showed His love while we were still sinners. You can come to Him just as you are.",
    confession: "God proved His love for me at the cross. I come to Him boldly.",
    action: "Reach out to someone who feels far from God."
  },
  {
    theme: "GROWTH",
    title: "Iron sharpens iron",
    reference: "Proverbs 27:17",
    verse: "Iron sharpeneth iron; so a man sharpeneth the countenance of his friend.",
    reflection: "Nobody grows alone. The right friends challenge you, correct you and make you sharper.",
    confession: "God gives me godly friends, and I help others to grow.",
    action: "Send an encouraging message to a friend in the faith."
  },
  {
    theme: "GOLD",
    title: "Diligent hands",
    reference: "Proverbs 10:4",
    verse: "He becometh poor that dealeth with a slack hand: but the hand of the diligent maketh rich.",
    reflection: "Faith and diligence belong together. God blesses the work of our hands, so give Him hands that are working.",
    confession: "My hands are diligent, and God blesses the work I do.",
    action: "Finish one thing you have been putting off."
  },
  {
    theme: "GOSPEL",
    title: "Freed from condemnation",
    reference: "Romans 8:1",
    verse: "There is therefore now no condemnation to them which are in Christ Jesus, who walk not after the flesh, but after the Spirit.",
    reflection: "Guilt says you are finished. The Word says there is no condemnation for those in Christ Jesus. Believe the Word.",
    confession: "There is no condemnation for me, because I am in Christ Jesus.",
    action: "Confess what troubles you to God, then leave it with Him."
  },
  {
    theme: "GROWTH",
    title: "Strength for the weary",
    reference: "Isaiah 40:31",
    verse: "But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.",
    reflection: "Waiting on the Lord is not wasting time. It is where strength is renewed, so that you can run again.",
    confession: "I wait upon the Lord, and He renews my strength.",
    action: "Spend five quiet minutes waiting on God without your phone."
  },
  {
    theme: "GOLD",
    title: "God supplies",
    reference: "Philippians 4:19",
    verse: "But my God shall supply all your need according to his riches in glory by Christ Jesus.",
    reflection: "Paul wrote this to people who gave generously out of what they had. The God who sees your giving also sees your need.",
    confession: "My God supplies all my need according to His riches in glory.",
    action: "Give something today, however small."
  },
  {
    theme: "GOSPEL",
    title: "Go and tell",
    reference: "Mark 16:15",
    verse: "And he said unto them, Go ye into all the world, and preach the gospel to every creature.",
    reflection: "The good news was never meant to stop with us. Your street, class and workplace are part of all the world.",
    confession: "I am sent. I carry the good news wherever I go.",
    action: "Share today's verse with someone."
  },
  {
    theme: "GROWTH",
    title: "He finishes what He starts",
    reference: "Philippians 1:6",
    verse: "Being confident of this very thing, that he which hath begun a good work in you will perform it until the day of Jesus Christ:",
    reflection: "You may feel unfinished, and you are. But the One who began the work in you has promised to complete it.",
    confession: "God began a good work in me, and He will complete it.",
    action: "List one way you have grown this year, and thank God for it."
  },
  {
    theme: "GOLD",
    title: "Commit your work",
    reference: "Proverbs 16:3",
    verse: "Commit thy works unto the LORD, and thy thoughts shall be established.",
    reflection: "Bring God your plans before you begin, not only after they go wrong. Committed work steadies our thoughts.",
    confession: "I commit my works to the Lord, and my thoughts are established.",
    action: "Pray over your plans for this week by name."
  },
  {
    theme: "GOSPEL",
    title: "The way",
    reference: "John 14:6",
    verse: "Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.",
    reflection: "Jesus does not only point to the way. He is the way. When you are confused about direction, come close to Him.",
    confession: "Jesus is my way, my truth and my life.",
    action: "Talk to Jesus about one decision you are facing."
  },
  {
    theme: "GROWTH",
    title: "Strong and courageous",
    reference: "Joshua 1:9",
    verse: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.",
    reflection: "Joshua had a big task and a great leader to follow. God's answer to his fear was His own presence.",
    confession: "I am strong and of good courage, for God is with me.",
    action: "Do one thing today that fear has been delaying."
  },
  {
    theme: "GOLD",
    title: "A cheerful giver",
    reference: "2 Corinthians 9:7",
    verse: "Every man according as he purposeth in his heart, so let him give; not grudgingly, or of necessity: for God loveth a cheerful giver.",
    reflection: "God looks at the heart behind the gift. Give because you want to, not because you are pressured.",
    confession: "I am a cheerful giver. I give freely and with joy.",
    action: "Bless someone who cannot pay you back."
  },
  {
    theme: "GOSPEL",
    title: "Come and rest",
    reference: "Matthew 11:28",
    verse: "Come unto me, all ye that labour and are heavy laden, and I will give you rest.",
    reflection: "Jesus invites the tired, not only the strong. You do not need to pretend with Him.",
    confession: "I come to Jesus, and He gives me rest.",
    action: "Tell God honestly what is weighing on you."
  },
  {
    theme: "GROWTH",
    title: "Doers of the Word",
    reference: "James 1:22",
    verse: "But be ye doers of the word, and not hearers only, deceiving your own selves.",
    reflection: "Hearing the Word feels good. Doing it changes us. One truth obeyed is worth more than ten admired.",
    confession: "I am a doer of the Word, and not a hearer only.",
    action: "Pick one thing you have heard recently and do it today."
  },
  {
    theme: "GOLD",
    title: "Power to get wealth",
    reference: "Deuteronomy 8:18",
    verse: "But thou shalt remember the LORD thy God: for it is he that giveth thee power to get wealth, that he may establish his covenant which he sware unto thy fathers, as it is this day.",
    reflection: "Skill, ideas and opportunity come from God. When He blesses you, remember Him and His purpose.",
    confession: "I remember the Lord my God. He gives me ability for His purpose.",
    action: "Thank God for one skill He has given you, and use it."
  },
  {
    theme: "GOSPEL",
    title: "Children of God",
    reference: "John 1:12",
    verse: "But as many as received him, to them gave he power to become the sons of God, even to them that believe on his name:",
    reflection: "Receiving Jesus gives you a new family. You are not a visitor in God's house. You belong.",
    confession: "I have received Jesus. I am a child of God.",
    action: "Pray today and begin with the word Father."
  },
  {
    theme: "GROWTH",
    title: "Power, love and a sound mind",
    reference: "2 Timothy 1:7",
    verse: "For God hath not given us the spirit of fear; but of power, and of love, and of a sound mind.",
    reflection: "Fear is loud, but it did not come from God. He has given you power, love and a sound mind.",
    confession: "God has not given me fear. I have power, love and a sound mind.",
    action: "Say this verse aloud three times when worry comes."
  },
  {
    theme: "GOLD",
    title: "Do not grow weary",
    reference: "Galatians 6:9",
    verse: "And let us not be weary in well doing: for in due season we shall reap, if we faint not.",
    reflection: "Seed takes time. If you cannot see results yet, it does not mean nothing is growing. Keep doing good.",
    confession: "I will not be weary in well doing. In due season I will reap.",
    action: "Encourage someone who is close to giving up."
  }
];
