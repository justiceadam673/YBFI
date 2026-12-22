import type { PillarName } from "@/lib/vision";

export interface Devotional {
  /** The part of the vision this entry belongs to. */
  theme: PillarName;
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
    theme: "Gospel",
    title: "Not ashamed",
    reference: "Romans 1:16",
    verse: "For I am not ashamed of the gospel of Christ: for it is the power of God unto salvation to every one that believeth; to the Jew first, and also to the Greek.",
    reflection: "The gospel is the power of God, and it works for everyone who believes. You do not have to win an argument with anyone. Tell them how much God loves them.",
    confession: "I am not ashamed of the gospel of Christ. God's power is at work in me.",
    action: "Tell one person today that God loves them, and what Jesus has done for you."
  },
  {
    theme: "Growth",
    title: "A firm grip on the Word",
    reference: "Joshua 1:8",
    verse: "This book of the law shall not depart out of thy mouth; but thou shalt meditate therein day and night, that thou mayest observe to do according to all that is written therein: for then thou shalt make thy way prosperous, and then thou shalt have good success.",
    reflection: "Meditation is how the Word moves from the page into your heart. Say it, think on it, and hold it until you find yourself doing it.",
    confession: "God's Word does not depart from my mouth. I meditate on it day and night, and I do it.",
    action: "Choose one verse and repeat it quietly at three points in your day."
  },
  {
    theme: "Gold",
    title: "Prosper as your soul prospers",
    reference: "3 John 1:2",
    verse: "Beloved, I wish above all things that thou mayest prosper and be in health, even as thy soul prospereth.",
    reflection: "John's prayer holds health, provision and the soul together. God wants the whole of your life to do well, and it begins on the inside.",
    confession: "My soul prospers in God, and every part of my life follows.",
    action: "Name one area where you want to see growth, and bring it to God."
  },
  {
    theme: "Gospel",
    title: "Born again",
    reference: "1 Peter 1:23",
    verse: "Being born again, not of corruptible seed, but of incorruptible, by the word of God, which liveth and abideth for ever.",
    reflection: "New birth is not a better version of the old life. It comes from the seed of God's Word, and that seed cannot decay.",
    confession: "I am born again of incorruptible seed. The life of God is in me.",
    action: "Thank God aloud for the day you received His life. If you have not yet, ask Him today."
  },
  {
    theme: "Growth",
    title: "Faith comes by hearing",
    reference: "Romans 10:17",
    verse: "So then faith cometh by hearing, and hearing by the word of God.",
    reflection: "Faith is our positive answer to what God has said. It grows as you keep hearing His Word. When the Word and your opinion disagree, let the opinion go.",
    confession: "I hear God's Word and I believe it. His Word has the final say over my opinions.",
    action: "Listen to one message today, and write down one thing that you will act on."
  },
  {
    theme: "Gold",
    title: "Power to get wealth",
    reference: "Deuteronomy 8:18",
    verse: "But thou shalt remember the LORD thy God: for it is he that giveth thee power to get wealth, that he may establish his covenant which he sware unto thy fathers, as it is this day.",
    reflection: "God gives His people the ability to build and to gain. When it works, remember who gave it and why: so that His covenant is established.",
    confession: "The Lord my God gives me power to get wealth, and I use it for His purpose.",
    action: "Write down one skill God has given you and one way to put it to work this week."
  },
  {
    theme: "Gospel",
    title: "Who am I?",
    reference: "2 Corinthians 5:17",
    verse: "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.",
    reflection: "Do not judge who you are by one bad result, one hard year or what people called you. Judge it by God's Word. In Christ you are a new creature.",
    confession: "I am in Christ. I am a new creature. Old things have passed away.",
    action: "Write down one old label and cross it out. Write \"new creature\" beside it."
  },
  {
    theme: "Growth",
    title: "Led by the Spirit",
    reference: "Acts 8:29",
    verse: "Then the Spirit said unto Philip, Go near, and join thyself to this chariot.",
    reflection: "The Spirit gave Philip one simple instruction, and a man heard the gospel because he obeyed. Being led by God is not a high point for a few people. It is for every day.",
    confession: "I am led by the Spirit of God, and I am quick to obey.",
    action: "Sit quietly for five minutes, ask the Lord what He wants you to do, and do it."
  },
  {
    theme: "Gold",
    title: "From wilderness to Eden",
    reference: "Isaiah 51:3",
    verse: "For the LORD shall comfort Zion: he will comfort all her waste places; and he will make her wilderness like Eden, and her desert like the garden of the LORD; joy and gladness shall be found therein, thanksgiving, and the voice of melody.",
    reflection: "God does not only help His people survive dry places. He can turn the dry place itself into a garden, with joy and thanksgiving in it.",
    confession: "The Lord comforts me. He makes my wilderness like Eden.",
    action: "Thank God in advance for one dry area that He is turning around."
  },
  {
    theme: "Gospel",
    title: "This is love",
    reference: "1 John 4:10",
    verse: "Herein is love, not that we loved God, but that he loved us, and sent his Son to be the propitiation for our sins.",
    reflection: "Love does not begin with how much you love God. It begins with how much He loves you. Your love for Him is your answer to His.",
    confession: "God loved me first. He gave His Son for me, and I am loved today.",
    action: "Before you ask God for anything today, spend five minutes thanking Him for His love."
  },
  {
    theme: "Growth",
    title: "Always to pray",
    reference: "Luke 18:1",
    verse: "And he spake a parable unto them to this end, that men ought always to pray, and not to faint;",
    reflection: "Jesus said we ought always to pray. Prayer releases the power of God's Spirit already at work within us. Some days it feels ordinary. Pray anyway.",
    confession: "I pray always, and I do not faint. God's Spirit is at work within me.",
    action: "Set a time to pray today, and keep it even if it feels ordinary."
  },
  {
    theme: "Generations",
    title: "Honour everyone",
    reference: "1 Peter 2:17",
    verse: "Honour all men. Love the brotherhood. Fear God. Honour the king.",
    reflection: "Honour begins when you see what a person is worth: the child, the cleaner and the leader. We do not honour people because they are perfect. We do it because God's Word says so.",
    confession: "I see the worth that God has put in people. I honour them with my words and my actions.",
    action: "Use these words on purpose today: please, thank you, sorry and excuse me."
  },
  {
    theme: "Gospel",
    title: "Christ is risen",
    reference: "1 Corinthians 15:20",
    verse: "But now is Christ risen from the dead, and become the firstfruits of them that slept.",
    reflection: "Jesus died, was buried and rose again. He is the firstfruits, which means His resurrection is the beginning of ours.",
    confession: "Christ is risen, and because He lives, death does not have the last word over me.",
    action: "Tell someone today why the resurrection matters to you."
  },
  {
    theme: "Growth",
    title: "Fear and anxiety have no hold",
    reference: "Philippians 4:6",
    verse: "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.",
    reflection: "God does not ask you to pretend that you have no worries. He asks you to turn each one into a prayer, and to add thanksgiving.",
    confession: "I am careful for nothing. I bring everything to God with thanksgiving.",
    action: "Write down what worries you, pray over each line, then thank God for hearing you."
  },
  {
    theme: "Gold",
    title: "Taught to profit",
    reference: "Isaiah 48:17",
    verse: "Thus saith the LORD, thy Redeemer, the Holy One of Israel; I am the LORD thy God which teacheth thee to profit, which leadeth thee by the way that thou shouldest go.",
    reflection: "The Lord calls Himself your teacher, even in the matter of profit. Before you decide which way to go, ask Him.",
    confession: "The Lord my God teaches me to profit, and leads me by the way I should go.",
    action: "Ask God about one money or work decision before you make it."
  },
  {
    theme: "Gospel",
    title: "Conscious of righteousness",
    reference: "2 Corinthians 5:21",
    verse: "For he hath made him to be sin for us, who knew no sin; that we might be made the righteousness of God in him.",
    reflection: "Jesus took our sin, and we were made the righteousness of God in Him. When you know your sins are forgiven, you pray differently and you live differently.",
    confession: "I am the righteousness of God in Christ Jesus. My sins are forgiven.",
    action: "Begin your prayer today by thanking God that He has made you righteous."
  },
  {
    theme: "Growth",
    title: "The deep things of God",
    reference: "1 Corinthians 2:10",
    verse: "But God hath revealed them unto us by his Spirit: for the Spirit searcheth all things, yea, the deep things of God.",
    reflection: "There are things your eyes and ears cannot tell you. The Spirit of God knows them, and as we pray in the Spirit He gives us understanding and direction.",
    confession: "The Spirit of God reveals the deep things of God to me. I have the mind of Christ.",
    action: "Spend extra time praying in the Spirit, then write down what comes to your heart."
  },
  {
    theme: "Gold",
    title: "Nothing left behind",
    reference: "Exodus 10:26",
    verse: "Our cattle also shall go with us; there shall not an hoof be left behind; for thereof must we take to serve the LORD our God; and we know not with what we must serve the LORD, until we come thither.",
    reflection: "Pharaoh told Israel to go and worship, but to leave their livestock. Moses refused. Serve God with everything: your heart, your family and your money.",
    confession: "All that I have belongs to God. I hold nothing back from Him.",
    action: "Name one thing you have been keeping back from God, and give it to Him."
  },
  {
    theme: "Gospel",
    title: "Love is already in you",
    reference: "Romans 5:5",
    verse: "And hope maketh not ashamed; because the love of God is shed abroad in our hearts by the Holy Ghost which is given unto us.",
    reflection: "You do not have to manufacture love for difficult people. When you were born again, the Holy Ghost poured God's own love into your heart. Let it out.",
    confession: "The love of God is shed abroad in my heart by the Holy Ghost. Loving people is my nature.",
    action: "Think of someone you find hard to love, and do one kind thing for them."
  },
  {
    theme: "Growth",
    title: "Back to first love",
    reference: "Revelation 2:4",
    verse: "Nevertheless I have somewhat against thee, because thou hast left thy first love.",
    reflection: "The church at Ephesus was still working hard when Jesus said this. It is possible to stay busy for God and lose sight of His love. Go back to where it began.",
    confession: "I have not forgotten how Jesus loves me. His love is the reason for everything I do.",
    action: "Remember the day the love of Jesus first became real to you, and thank Him for it."
  },
  {
    theme: "Gold",
    title: "Room at last",
    reference: "Genesis 26:22",
    verse: "And he removed from thence, and digged another well; and for that they strove not: and he called the name of it Rehoboth; and he said, For now the LORD hath made room for us, and we shall be fruitful in the land.",
    reflection: "Isaac kept digging even when others fought him for his wells. Then he found one without a quarrel and called it Rehoboth, which means room. Keep digging.",
    confession: "The Lord has made room for me, and I shall be fruitful in the land.",
    action: "Go back to one good thing you gave up on, and try again."
  },
  {
    theme: "Gospel",
    title: "You are valuable",
    reference: "Romans 5:8",
    verse: "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.",
    reflection: "The price paid for something shows what it is worth. Christ died for you while you were still a sinner. You do not have to prove your value to God.",
    confession: "I am loved and I am valuable. Christ died for me.",
    action: "Tell someone today that they matter to God."
  },
  {
    theme: "Growth",
    title: "Forgive when you pray",
    reference: "Mark 11:25",
    verse: "And when ye stand praying, forgive, if ye have ought against any: that your Father also which is in heaven may forgive you your trespasses.",
    reflection: "Jesus taught about faith that moves mountains, and then He spoke about forgiving. A heart that holds on to an offence finds it hard to receive. See how much you have been forgiven, and let it go.",
    confession: "God has forgiven me in Christ, and I forgive. My heart is free to receive.",
    action: "Name the person before God, and tell Him that you forgive them."
  },
  {
    theme: "Generations",
    title: "The commandment with a promise",
    reference: "Ephesians 6:2",
    verse: "Honour thy father and mother; (which is the first commandment with promise;)",
    reflection: "God tied a promise to the way we treat our parents. You can disagree with them and still speak with respect. Honour can be as simple as a sincere thank you.",
    confession: "I honour my father and my mother in my words, my tone and my giving.",
    action: "Call or visit a parent, or someone who has cared for you like one, and thank them for something specific."
  },
  {
    theme: "Gospel",
    title: "Mercy for the unqualified",
    reference: "Titus 3:5",
    verse: "Not by works of righteousness which we have done, but according to his mercy he saved us, by the washing of regeneration, and renewing of the Holy Ghost;",
    reflection: "Nobody qualifies for salvation by good works. God saved us because He is merciful, and the Holy Ghost makes us new.",
    confession: "I am saved by God's mercy. The Holy Ghost renews me.",
    action: "Tell God about something you feel unqualified for, and receive His mercy."
  },
  {
    theme: "Growth",
    title: "The response of David",
    reference: "1 Samuel 17:45",
    verse: "Then said David to the Philistine, Thou comest to me with a sword, and with a spear, and with a shield: but I come to thee in the name of the LORD of hosts, the God of the armies of Israel, whom thou hast defied.",
    reflection: "David was young, and Goliath had better weapons. David answered with the name of the Lord. Your age does not stop God from using you.",
    confession: "I come in the name of the Lord of hosts. I do not run from giants.",
    action: "Face one giant today: a hard talk, a hard subject or a hard habit."
  },
  {
    theme: "Gold",
    title: "Bountiful harvest",
    reference: "Psalm 126:5",
    verse: "They that sow in tears shall reap in joy.",
    reflection: "Some seeds are sown with tears: prayers, giving, study, service. God promises that the ones who sow this way will reap in joy.",
    confession: "I have sown, and I will reap in joy.",
    action: "Sow one seed today towards the harvest you are asking God for."
  },
  {
    theme: "Gospel",
    title: "Heirs with Christ",
    reference: "Romans 8:17",
    verse: "And if children, then heirs; heirs of God, and joint-heirs with Christ; if so be that we suffer with him, that we may be also glorified together.",
    reflection: "God did not only forgive you. He made you His child, and a child is an heir. What belongs to Christ is shared with you, even when the road includes suffering.",
    confession: "I am a child of God, an heir of God and a joint heir with Christ.",
    action: "Pray today as a child in the Father's house, not as a stranger at the gate."
  },
  {
    theme: "Growth",
    title: "Faith in what you cannot see",
    reference: "Hebrews 11:1",
    verse: "Now faith is the substance of things hoped for, the evidence of things not seen.",
    reflection: "Faith deals with what your senses cannot reach yet. It is not guessing. It is being sure, because God has spoken.",
    confession: "I walk by faith. God's Word is my evidence, even before I see it.",
    action: "Write down one promise of God that you are holding, and thank Him for it now."
  },
  {
    theme: "Gold",
    title: "Labour of love",
    reference: "Hebrews 6:10",
    verse: "For God is not unrighteous to forget your work and labour of love, which ye have shewed toward his name, in that ye have ministered to the saints, and do minister.",
    reflection: "Love works. It gives up time, sleep and comfort for people. Some of it nobody will ever see, but God sees it, and He does not forget.",
    confession: "I serve people because I love God. My labour of love is not forgotten.",
    action: "Do one helpful thing for someone today, and tell nobody about it."
  }
];
