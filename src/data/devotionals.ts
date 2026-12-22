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
    title: "A firm grip on the Word",
    reference: "Joshua 1:8",
    verse: "This book of the law shall not depart out of thy mouth; but thou shalt meditate therein day and night, that thou mayest observe to do according to all that is written therein: for then thou shalt make thy way prosperous, and then thou shalt have good success.",
    reflection: "Meditation is how the Word moves from the page into your heart. Say it, think on it, and hold it until you find yourself doing it.",
    confession: "God's Word does not depart from my mouth. I meditate on it day and night, and I do it.",
    action: "Choose one verse and repeat it quietly at three points in your day."
  },
  {
    theme: "GOLD",
    title: "Prosper as your soul prospers",
    reference: "3 John 1:2",
    verse: "Beloved, I wish above all things that thou mayest prosper and be in health, even as thy soul prospereth.",
    reflection: "John's prayer holds health, provision and the soul together. God wants the whole of your life to do well, and it begins on the inside.",
    confession: "My soul prospers in God, and every part of my life follows.",
    action: "Name one area where you want to see growth, and bring it to God."
  },
  {
    theme: "GOSPEL",
    title: "Born again",
    reference: "1 Peter 1:23",
    verse: "Being born again, not of corruptible seed, but of incorruptible, by the word of God, which liveth and abideth for ever.",
    reflection: "New birth is not a better version of the old life. It comes from the seed of God's Word, and that seed cannot decay.",
    confession: "I am born again of incorruptible seed. The life of God is in me.",
    action: "Thank God aloud for the day you received His life. If you have not yet, ask Him today."
  },
  {
    theme: "GROWTH",
    title: "Filled with the knowledge of His will",
    reference: "Colossians 1:9",
    verse: "For this cause we also, since the day we heard it, do not cease to pray for you, and to desire that ye might be filled with the knowledge of his will in all wisdom and spiritual understanding;",
    reflection: "Paul prayed this for believers he loved. God wants you to know His will, and to know it with wisdom and spiritual understanding.",
    confession: "I am filled with the knowledge of God's will, in all wisdom and spiritual understanding.",
    action: "Pray Colossians 1:9-11 for yourself and for one friend by name."
  },
  {
    theme: "GOLD",
    title: "Power to get wealth",
    reference: "Deuteronomy 8:18",
    verse: "But thou shalt remember the LORD thy God: for it is he that giveth thee power to get wealth, that he may establish his covenant which he sware unto thy fathers, as it is this day.",
    reflection: "God gives His people the ability to build and to gain. When it works, remember who gave it and why: so that His covenant is established.",
    confession: "The Lord my God gives me power to get wealth, and I use it for His purpose.",
    action: "Write down one skill God has given you and one way to put it to work this week."
  },
  {
    theme: "GOSPEL",
    title: "Who am I?",
    reference: "2 Corinthians 5:17",
    verse: "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.",
    reflection: "Your identity does not come from your past, your family's story or what people call you. In Christ you are a new creature.",
    confession: "I am in Christ. I am a new creature. Old things have passed away.",
    action: "Write down one old label and cross it out. Write \"new creature\" beside it."
  },
  {
    theme: "GROWTH",
    title: "Led by the Spirit",
    reference: "Acts 8:29",
    verse: "Then the Spirit said unto Philip, Go near, and join thyself to this chariot.",
    reflection: "The Spirit gave Philip one simple instruction, and a man heard the gospel because he obeyed. Being led by God is not a high point for a few people. It is for every day.",
    confession: "I am led by the Spirit of God, and I am quick to obey.",
    action: "Sit quietly for five minutes, ask the Lord what He wants you to do, and do it."
  },
  {
    theme: "GOLD",
    title: "From wilderness to Eden",
    reference: "Isaiah 51:3",
    verse: "For the LORD shall comfort Zion: he will comfort all her waste places; and he will make her wilderness like Eden, and her desert like the garden of the LORD; joy and gladness shall be found therein, thanksgiving, and the voice of melody.",
    reflection: "God does not only help His people survive dry places. He can turn the dry place itself into a garden, with joy and thanksgiving in it.",
    confession: "The Lord comforts me. He makes my wilderness like Eden.",
    action: "Thank God in advance for one dry area that He is turning around."
  },
  {
    theme: "GOSPEL",
    title: "Complete in Him",
    reference: "Colossians 2:10",
    verse: "And ye are complete in him, which is the head of all principality and power:",
    reflection: "You are not waiting for one more thing to make you whole. In Christ, who is above every power, you are already complete.",
    confession: "I am complete in Christ, the head of all principality and power.",
    action: "Each time you feel \"not enough\" today, say this verse."
  },
  {
    theme: "GROWTH",
    title: "Always to pray",
    reference: "Luke 18:1",
    verse: "And he spake a parable unto them to this end, that men ought always to pray, and not to faint;",
    reflection: "Jesus said we ought always to pray. Prayer releases the power of God's Spirit already at work within us. Some days it feels ordinary. Pray anyway.",
    confession: "I pray always, and I do not faint. God's Spirit is at work within me.",
    action: "Set a time to pray today, and keep it even if it feels ordinary."
  },
  {
    theme: "GOLD",
    title: "Enlarge my coast",
    reference: "1 Chronicles 4:10",
    verse: "And Jabez called on the God of Israel, saying, Oh that thou wouldest bless me indeed, and enlarge my coast, and that thine hand might be with me, and that thou wouldest keep me from evil, that it may not grieve me! And God granted him that which he requested.",
    reflection: "Jabez began with a painful name, and he took it to God. He asked for blessing, for more room and for God's hand to stay with him. God granted it.",
    confession: "God blesses me indeed. He enlarges my coast, and His hand is with me.",
    action: "Pray the prayer of Jabez, and be specific about the room you are asking for."
  },
  {
    theme: "GOSPEL",
    title: "Christ is risen",
    reference: "1 Corinthians 15:20",
    verse: "But now is Christ risen from the dead, and become the firstfruits of them that slept.",
    reflection: "Jesus died, was buried and rose again. He is the firstfruits, which means His resurrection is the beginning of ours.",
    confession: "Christ is risen, and because He lives, death does not have the last word over me.",
    action: "Tell someone today why the resurrection matters to you."
  },
  {
    theme: "GROWTH",
    title: "Fear and anxiety have no hold",
    reference: "Philippians 4:6",
    verse: "Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.",
    reflection: "God does not ask you to pretend that you have no worries. He asks you to turn each one into a prayer, and to add thanksgiving.",
    confession: "I am careful for nothing. I bring everything to God with thanksgiving.",
    action: "Write down what worries you, pray over each line, then thank God for hearing you."
  },
  {
    theme: "GOLD",
    title: "Taught to profit",
    reference: "Isaiah 48:17",
    verse: "Thus saith the LORD, thy Redeemer, the Holy One of Israel; I am the LORD thy God which teacheth thee to profit, which leadeth thee by the way that thou shouldest go.",
    reflection: "The Lord calls Himself your teacher, even in the matter of profit. Before you decide which way to go, ask Him.",
    confession: "The Lord my God teaches me to profit, and leads me by the way I should go.",
    action: "Ask God about one money or work decision before you make it."
  },
  {
    theme: "GOSPEL",
    title: "Conscious of righteousness",
    reference: "2 Corinthians 5:21",
    verse: "For he hath made him to be sin for us, who knew no sin; that we might be made the righteousness of God in him.",
    reflection: "Jesus took our sin, and we were made the righteousness of God in Him. When you know your sins are forgiven, you pray differently and you live differently.",
    confession: "I am the righteousness of God in Christ Jesus. My sins are forgiven.",
    action: "Begin your prayer today by thanking God that He has made you righteous."
  },
  {
    theme: "GROWTH",
    title: "The deep things of God",
    reference: "1 Corinthians 2:10",
    verse: "But God hath revealed them unto us by his Spirit: for the Spirit searcheth all things, yea, the deep things of God.",
    reflection: "There are things your eyes and ears cannot tell you. The Spirit of God knows them, and as we pray in the Spirit He gives us understanding and direction.",
    confession: "The Spirit of God reveals the deep things of God to me. I have the mind of Christ.",
    action: "Spend extra time praying in the Spirit, then write down what comes to your heart."
  },
  {
    theme: "GOLD",
    title: "Nothing left behind",
    reference: "Exodus 10:26",
    verse: "Our cattle also shall go with us; there shall not an hoof be left behind; for thereof must we take to serve the LORD our God; and we know not with what we must serve the LORD, until we come thither.",
    reflection: "Pharaoh told Israel to go and worship, but to leave their livestock. Moses refused. Serve God with everything: your heart, your family and your money.",
    confession: "All that I have belongs to God. I hold nothing back from Him.",
    action: "Name one thing you have been keeping back from God, and give it to Him."
  },
  {
    theme: "GOSPEL",
    title: "Peace with God",
    reference: "Romans 5:1",
    verse: "Therefore being justified by faith, we have peace with God through our Lord Jesus Christ:",
    reflection: "Because of Jesus, the matter between you and God is settled. You are not on trial. You have peace with Him.",
    confession: "I am justified by faith. I have peace with God through my Lord Jesus Christ.",
    action: "Take a slow breath and thank God that He is not against you."
  },
  {
    theme: "GROWTH",
    title: "Until the Spirit is poured out",
    reference: "Isaiah 32:15",
    verse: "Until the spirit be poured upon us from on high, and the wilderness be a fruitful field, and the fruitful field be counted for a forest.",
    reflection: "What changes a wilderness into a fruitful field is the Spirit poured out from on high. We make room for Him by asking and by waiting.",
    confession: "The Spirit of God is poured out on me, and my life is a fruitful field.",
    action: "Spend ten extra minutes in prayer, asking for a fresh work of the Spirit."
  },
  {
    theme: "GOLD",
    title: "Room at last",
    reference: "Genesis 26:22",
    verse: "And he removed from thence, and digged another well; and for that they strove not: and he called the name of it Rehoboth; and he said, For now the LORD hath made room for us, and we shall be fruitful in the land.",
    reflection: "Isaac kept digging even when others fought him for his wells. Then he found one without a quarrel and called it Rehoboth, which means room. Keep digging.",
    confession: "The Lord has made room for me, and I shall be fruitful in the land.",
    action: "Go back to one good thing you gave up on, and try again."
  },
  {
    theme: "GOSPEL",
    title: "You are valuable",
    reference: "Romans 5:8",
    verse: "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.",
    reflection: "The price paid for something shows what it is worth. Christ died for you while you were still a sinner. You do not have to prove your value to God.",
    confession: "I am loved and I am valuable. Christ died for me.",
    action: "Tell someone today that they matter to God."
  },
  {
    theme: "GROWTH",
    title: "He lights my candle",
    reference: "Psalm 18:28",
    verse: "For thou wilt light my candle: the LORD my God will enlighten my darkness.",
    reflection: "When God wants to change a life, He sends light. Look for it in His Word and in prayer. The next verse shows what follows: David runs through a troop and leaps over a wall.",
    confession: "The Lord lights my candle. He turns my darkness into light.",
    action: "Read Psalm 18:28-29 aloud, and ask God for light on one question."
  },
  {
    theme: "GOLD",
    title: "Fresh oil",
    reference: "Psalm 92:10",
    verse: "But my horn shalt thou exalt like the horn of an unicorn: I shall be anointed with fresh oil.",
    reflection: "Yesterday's strength was for yesterday. God lifts the heads of His people and gives them fresh oil for today.",
    confession: "My horn is exalted. I am anointed with fresh oil.",
    action: "Ask God for fresh strength for the work in front of you, then begin it."
  },
  {
    theme: "GOSPEL",
    title: "Mercy for the unqualified",
    reference: "Titus 3:5",
    verse: "Not by works of righteousness which we have done, but according to his mercy he saved us, by the washing of regeneration, and renewing of the Holy Ghost;",
    reflection: "Nobody qualifies for salvation by good works. God saved us because He is merciful, and the Holy Ghost makes us new.",
    confession: "I am saved by God's mercy. The Holy Ghost renews me.",
    action: "Tell God about something you feel unqualified for, and receive His mercy."
  },
  {
    theme: "GROWTH",
    title: "The response of David",
    reference: "1 Samuel 17:45",
    verse: "Then said David to the Philistine, Thou comest to me with a sword, and with a spear, and with a shield: but I come to thee in the name of the LORD of hosts, the God of the armies of Israel, whom thou hast defied.",
    reflection: "David was young, and Goliath had better weapons. David answered with the name of the Lord. Your age does not stop God from using you.",
    confession: "I come in the name of the Lord of hosts. I do not run from giants.",
    action: "Face one giant today: a hard talk, a hard subject or a hard habit."
  },
  {
    theme: "GOLD",
    title: "Bountiful harvest",
    reference: "Psalm 126:5",
    verse: "They that sow in tears shall reap in joy.",
    reflection: "Some seeds are sown with tears: prayers, giving, study, service. God promises that the ones who sow this way will reap in joy.",
    confession: "I have sown, and I will reap in joy.",
    action: "Sow one seed today towards the harvest you are asking God for."
  },
  {
    theme: "GOSPEL",
    title: "Heirs with Christ",
    reference: "Romans 8:17",
    verse: "And if children, then heirs; heirs of God, and joint-heirs with Christ; if so be that we suffer with him, that we may be also glorified together.",
    reflection: "God did not only forgive you. He made you His child, and a child is an heir. What belongs to Christ is shared with you, even when the road includes suffering.",
    confession: "I am a child of God, an heir of God and a joint heir with Christ.",
    action: "Pray today as a child in the Father's house, not as a stranger at the gate."
  },
  {
    theme: "GROWTH",
    title: "Faith in what you cannot see",
    reference: "Hebrews 11:1",
    verse: "Now faith is the substance of things hoped for, the evidence of things not seen.",
    reflection: "Faith deals with what your senses cannot reach yet. It is not guessing. It is being sure, because God has spoken.",
    confession: "I walk by faith. God's Word is my evidence, even before I see it.",
    action: "Write down one promise of God that you are holding, and thank Him for it now."
  },
  {
    theme: "GOLD",
    title: "Fruit that remains",
    reference: "John 15:16",
    verse: "Ye have not chosen me, but I have chosen you, and ordained you, that ye should go and bring forth fruit, and that your fruit should remain: that whatsoever ye shall ask of the Father in my name, he may give it you.",
    reflection: "You did not choose yourself for this. Jesus chose you, and He wants your life to bear fruit that lasts after the moment has passed.",
    confession: "I am chosen and ordained to bring forth fruit, and my fruit remains.",
    action: "Do one thing today that will still matter in a year."
  }
];
