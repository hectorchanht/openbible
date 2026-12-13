/* OpenBible — 拆解十問 (the ten dissection questions), seed content pack v1.
 * Rules (from the founding page's guardrails; test.js fails if any breaks):
 *  - Neutral scholarly stance: no card preaches, debunks for sport, presents a faith claim
 *    as verified fact, or presents scholarly consensus as faith.
 *  - Every card and every point inside it wears exactly one truth label:
 *    consensus 學界主流共識 / split 學者真係有分歧 / tradition 傳統所相信 / text 經文字面所講.
 *  - "tradition" points are worded as belief (attributed to who holds it).
 *  - "text" points carry a short quotation (one verse) from a public-domain or standard
 *    translation, with its reference and a link — summarise and link, never bulk-reproduce.
 *  - Every card links its sources.
 * Plain script, no build, no dependencies. Exposes window.OpenBibleCards and module.exports.
 */
(function (root) {
  'use strict';

  var LABELS = {
    consensus: { en: 'Mainstream scholarly consensus', zh: '學界主流共識', glyph: '●' },
    split:     { en: 'Scholars genuinely split',       zh: '學者真係有分歧', glyph: '◐' },
    tradition: { en: 'What the tradition believes',    zh: '傳統所相信',   glyph: '◆' },
    text:      { en: 'What the text literally says',   zh: '經文字面所講', glyph: '❝' }
  };

  // Translations a quotation may come from. KJV is public domain; CUVMPT is the standard
  // 和合本 (modern punctuation) — quoted one verse at a time, always linked.
  var TRANSLATIONS = {
    KJV:    { en: 'KJV', zh: 'KJV' },
    CUVMPT: { en: 'Chinese Union Version', zh: '和合本' }
  };

  function bg(ref, version) {
    return 'https://www.biblegateway.com/passage/?search=' + encodeURIComponent(ref).replace(/%20/g, '+') + '&version=' + version;
  }
  function wiki(slug) { return 'https://en.wikipedia.org/wiki/' + slug; }

  var CARDS = [
    {
      id: 'canon', label: 'consensus',
      q: { en: 'How was the canon chosen — did a council vote the Bible into existence?',
           zh: '正典是怎樣選出來的？是某個會議投票決定的嗎？' },
      a: { en: 'No single meeting picked the books. Both Testaments took shape over centuries through use in worship; church leaders and councils later recognised lists that were already largely in use — which is why churches still differ on the exact list.',
           zh: '沒有任何單一會議「選」出聖經。新舊約都是在幾百年間，透過崇拜中的使用逐漸成形；教會領袖與會議其後確認的，是早已大致通行的書目 —— 所以各教會至今對書目仍有差異。' },
      points: [
        { label: 'consensus',
          en: 'The Council of Nicaea (325 CE) did not decide which books belong in the Bible; that popular claim finds no support in what is known of the council.',
          zh: '尼西亞會議（公元 325 年）並沒有決定聖經收錄哪些書卷；這個流行說法，在已知的會議史料中找不到根據。' },
        { label: 'consensus',
          en: 'The earliest surviving list that matches today’s 27-book New Testament exactly is Athanasius’ Easter letter of 367 CE; regional councils at Hippo (393) and Carthage (397) endorsed similar lists.',
          zh: '現存最早、與今日 27 卷新約完全吻合的書目，是亞他那修於公元 367 年的復活節書信；其後希波（393）與迦太基（397）的地區會議亦認可相近書目。' },
        { label: 'split',
          en: 'When the Hebrew Bible’s list was settled is debated; the older idea that a “Council of Jamnia” closed it around 90 CE has been largely abandoned.',
          zh: '希伯來聖經的書目何時定案，學者仍有爭議；舊說「雅麥尼亞會議」約於公元 90 年封閉正典，現已大致被放棄。' },
        { label: 'consensus',
          en: 'Canons still differ today: most Protestant Bibles have 66 books, Catholic Bibles 73, and Eastern Orthodox and Ethiopian churches more.',
          zh: '今日各教會的正典仍不相同：大多數新教聖經 66 卷，天主教 73 卷，東正教與衣索比亞教會則更多。' },
        { label: 'tradition',
          en: 'Many churches hold that the books were recognised, not invented — that the community discerned writings it believed were already inspired.',
          zh: '許多教會相信，書卷是被「認出」而非被「發明」—— 信仰群體辨認的，是他們相信本已受默示的著作。' }
      ],
      sources: [
        { title: 'Biblical canon (Wikipedia)', url: wiki('Biblical_canon') },
        { title: 'Development of the New Testament canon (Wikipedia)', url: wiki('Development_of_the_New_Testament_canon') },
        { title: 'Council of Jamnia (Wikipedia)', url: wiki('Council_of_Jamnia') }
      ]
    },
    {
      id: 'moses', label: 'consensus',
      q: { en: 'Did Moses write the first five books?',
           zh: '摩西五經真是摩西寫的嗎？' },
      a: { en: 'Most critical scholars conclude the Torah is the work of many hands over several centuries, reaching roughly its final form in the Persian period (around the 5th century BCE). Moses’ authorship is a traditional attribution; the books themselves are largely anonymous.',
           zh: '多數批判學者認為，五經出自多人之手、歷經數百年，約於波斯時期（約公元前 5 世紀）大致定形。摩西作者身份是傳統歸屬；這五卷書本身大多沒有署名。' },
      points: [
        { label: 'consensus',
          en: 'The Torah combines different sources and styles; repeated stories, different names for God and different laws on the same subject are the evidence usually cited.',
          zh: '五經結合了不同來源與文風；重複的故事、對神的不同稱呼、同一題目的不同律例，是最常被引用的證據。' },
        { label: 'split',
          en: 'How it was assembled is debated: the classic Documentary Hypothesis (J, E, D, P) is now one model among several, and many scholars prefer supplementary or fragmentary models.',
          zh: '至於如何編成，學者仍有爭議：經典的「底本假說」（J、E、D、P）如今只是眾多模型之一，不少學者傾向「補充說」或「片段說」。' },
        { label: 'tradition',
          en: 'Jewish and Christian tradition has long held Moses to be the author, and many believers still hold this today.',
          zh: '猶太教與基督教傳統長久以來相信摩西是作者，今日仍有許多信徒持此看法。' },
        { label: 'text',
          en: 'Deuteronomy narrates Moses’ own death, in the third person:',
          zh: '申命記以第三人稱記述摩西自己的死：',
          quote: { ref: { en: 'Deuteronomy 34:5', zh: '申命記 34:5' }, refEn: 'Deuteronomy 34:5',
                   en: 'So Moses the servant of the LORD died there in the land of Moab, according to the word of the LORD.',
                   zh: '於是，耶和華的僕人摩西死在摩押地，正如耶和華所說的。' } }
      ],
      sources: [
        { title: 'Mosaic authorship (Wikipedia)', url: wiki('Mosaic_authorship') },
        { title: 'Composition of the Torah (Wikipedia)', url: wiki('Composition_of_the_Torah') },
        { title: 'Documentary hypothesis (Wikipedia)', url: wiki('Documentary_hypothesis') }
      ]
    },
    {
      id: 'exodus', label: 'consensus',
      q: { en: 'Is there archaeological evidence for the Exodus?',
           zh: '出埃及記有考古證據嗎？' },
      a: { en: 'No direct archaeological evidence has been found for a mass departure from Egypt, or a forty-year desert journey on the scale the text describes. Most archaeologists think early Israel emerged largely from within Canaan.',
           zh: '至今未有直接考古證據，支持經文所描述規模的大批人出埃及、在曠野漂流四十年。多數考古學者認為，早期以色列主要是在迦南本地興起。' },
      points: [
        { label: 'text',
          en: 'The text gives the number as about six hundred thousand men on foot, besides children:',
          zh: '經文記載的人數，是步行的男人約六十萬，婦孺不計在內：',
          quote: { ref: { en: 'Exodus 12:37', zh: '出埃及記 12:37' }, refEn: 'Exodus 12:37',
                   en: 'And the children of Israel journeyed from Rameses to Succoth, about six hundred thousand on foot that were men, beside children.',
                   zh: '以色列人從蘭塞起行，往疏割去，除了婦人孩子，步行的男人約有六十萬。' } },
        { label: 'consensus',
          en: 'Surveys in Sinai and at sites linked to the wandering have not produced remains of a population on that scale in the period.',
          zh: '在西奈半島及與曠野漂流相關的地點所做的考察，都沒有發現該時期有如此規模人口的遺跡。' },
        { label: 'consensus',
          en: 'The Merneptah Stele (about 1208 BCE) names “Israel” as a people in Canaan — the earliest known mention of Israel outside the Bible.',
          zh: '麥倫普塔石碑（約公元前 1208 年）提到迦南地有一個名為「以色列」的民族 —— 這是聖經以外已知最早提及以色列的文獻。' },
        { label: 'split',
          en: 'Whether a smaller group’s memory of leaving Egypt lies behind the story is debated: some scholars find that plausible, others read the story as a later national epic.',
          zh: '故事背後是否保留了一小群人離開埃及的記憶，學者仍有爭議：有人認為可信，也有人視之為後來形成的民族史詩。' },
        { label: 'tradition',
          en: 'In Jewish tradition the Exodus is the founding event, remembered every Passover; many Jews and Christians hold it to be historical.',
          zh: '在猶太傳統中，出埃及是立國事件，每年逾越節都會紀念；許多猶太人與基督徒相信它是真實歷史。' }
      ],
      sources: [
        { title: 'The Exodus (Wikipedia)', url: wiki('The_Exodus') },
        { title: 'Merneptah Stele (Wikipedia)', url: wiki('Merneptah_Stele') },
        { title: 'Historicity of the Bible (Wikipedia)', url: wiki('Historicity_of_the_Bible') }
      ]
    },
    {
      id: 'scrolls', label: 'consensus',
      q: { en: 'What did the Dead Sea Scrolls change?',
           zh: '死海古卷改變了甚麼？' },
      a: { en: 'Found in caves near Qumran between 1947 and 1956, the scrolls gave us Hebrew Bible manuscripts about a thousand years older than any known before. They show the text was largely stable — and that several versions of some books circulated before one was standardised.',
           zh: '這批古卷於 1947 至 1956 年間在昆蘭附近的洞穴出土，提供了比此前所知早約一千年的希伯來聖經抄本。它們顯示經文大致穩定 —— 同時亦顯示，某些書卷在定本出現前曾有多個版本流傳。' },
      points: [
        { label: 'consensus',
          en: 'Fragments of every book of the Hebrew Bible except Esther have been identified among them, dating from about the 3rd century BCE to the 1st century CE.',
          zh: '古卷中可辨認出希伯來聖經除以斯帖記以外每一卷書的殘片，年代約由公元前 3 世紀至公元 1 世紀。' },
        { label: 'consensus',
          en: 'The Great Isaiah Scroll is nearly complete and closely matches the medieval Masoretic text, with many small differences in spelling and wording.',
          zh: '「以賽亞大卷」近乎完整，與中世紀的馬所拉文本高度吻合，只在拼寫與用字上有許多細小差異。' },
        { label: 'consensus',
          en: 'Some books, such as Jeremiah, appear in both a longer and a shorter form, which supports the view that the text was still fluid before standardisation.',
          zh: '部分書卷（例如耶利米書）同時有較長與較短的版本，支持「定本之前經文仍在流動」的看法。' },
        { label: 'split',
          en: 'Who wrote and collected the scrolls is debated; the long-standing view links them to the Essenes, but other proposals have been made.',
          zh: '古卷由誰撰寫和收藏，學者仍有爭議；長久以來的主流看法將它們連於艾賽尼派，但亦有其他說法。' },
        { label: 'consensus',
          en: 'They contain no New Testament texts and do not mention Jesus.',
          zh: '古卷中沒有任何新約經文，也沒有提及耶穌。' }
      ],
      sources: [
        { title: 'Dead Sea Scrolls (Wikipedia)', url: wiki('Dead_Sea_Scrolls') },
        { title: 'Isaiah Scroll (Wikipedia)', url: wiki('Isaiah_Scroll') },
        { title: 'Leon Levy Dead Sea Scrolls Digital Library (Israel Antiquities Authority)', url: 'https://www.deadseascrolls.org.il/' }
      ]
    },
    {
      id: 'apocrypha', label: 'consensus',
      q: { en: 'Why were the “apocrypha” left out?',
           zh: '次經和「偽經」為何沒有收入正典？' },
      a: { en: '“Left out” depends on whose Bible. Books such as Tobit, Judith, 1–2 Maccabees, Wisdom and Sirach belong to the Greek Septuagint tradition but not to the Hebrew Bible; Catholic and Orthodox churches keep them, Protestant churches do not.',
           zh: '「沒有收入」要看是誰的聖經。多俾亞傳（多比傳）、友弟德傳（猶滴傳）、瑪加伯上下、智慧篇、德訓篇等書屬於希臘文七十士譯本傳統，卻不在希伯來聖經之內；天主教與東正教保留它們，新教則沒有。' },
      points: [
        { label: 'consensus',
          en: 'The Hebrew Bible transmitted by rabbinic Judaism does not include these books; the Greek Septuagint tradition used by early Christians does.',
          zh: '拉比猶太教傳下來的希伯來聖經不包括這些書；早期基督徒使用的希臘文七十士譯本傳統則包括。' },
        { label: 'consensus',
          en: 'Luther’s 1534 Bible printed them in a separate section between the Testaments; the Catholic Council of Trent (1546) affirmed them as Scripture.',
          zh: '路德 1534 年的聖經把它們另列一部分，置於新舊約之間；天主教的天特會議（1546）則確認它們為聖經。' },
        { label: 'tradition',
          en: 'Catholic and Orthodox churches regard these “deuterocanonical” books as Scripture; Protestant churches traditionally regard them as useful reading, not Scripture.',
          zh: '天主教與東正教相信這些「第二正典」書卷是聖經；新教傳統則視之為有益的讀物，而非聖經。' },
        { label: 'consensus',
          en: 'Later writings such as the Gospel of Thomas (found at Nag Hammadi in 1945) were never part of any major church’s canon.',
          zh: '較後期的作品，例如《多馬福音》（1945 年於拿戈瑪第出土），從未列入任何主要教會的正典。' },
        { label: 'split',
          en: 'How early the Gospel of Thomas is remains debated: many date it to the 2nd century, while some argue parts of it go back to the 1st.',
          zh: '《多馬福音》的成書年代仍有爭議：許多學者定於 2 世紀，亦有人認為其中部分可追溯至 1 世紀。' }
      ],
      sources: [
        { title: 'Deuterocanonical books (Wikipedia)', url: wiki('Deuterocanonical_books') },
        { title: 'Biblical apocrypha (Wikipedia)', url: wiki('Biblical_apocrypha') },
        { title: 'Septuagint (Wikipedia)', url: wiki('Septuagint') },
        { title: 'Gospel of Thomas (Wikipedia)', url: wiki('Gospel_of_Thomas') }
      ]
    },
    {
      id: 'gospels', label: 'consensus',
      q: { en: 'Why do the four Gospels differ?',
           zh: '四福音為何有出入？' },
      a: { en: 'They were written decades after Jesus’ death, by different authors for different communities, and three of them are related on the page. Most scholars think Mark came first and that Matthew and Luke used Mark; John follows a largely independent tradition.',
           zh: '四福音成書於耶穌死後數十年，由不同作者為不同群體而寫，其中三卷在文字上彼此相關。多數學者認為馬可最早，馬太與路加都採用了馬可；約翰則大致出於另一獨立傳統。' },
      points: [
        { label: 'consensus',
          en: 'Markan priority: Mark is usually dated around 66–70 CE, and Matthew and Luke reuse much of its wording and order.',
          zh: '「馬可優先說」：馬可福音一般定於約公元 66–70 年，馬太與路加大量沿用其字句與次序。' },
        { label: 'split',
          en: 'Matthew and Luke also share material missing from Mark; whether it comes from a lost source (“Q”) or from Luke using Matthew is still debated.',
          zh: '馬太與路加另有一些馬可沒有的共同材料；這是出自一份已失傳的來源（「Q 典」），還是路加採用了馬太，至今仍有爭議。' },
        { label: 'consensus',
          en: 'The Gospel texts themselves are anonymous; the names attached to them come from 2nd-century church tradition.',
          zh: '福音書正文本身沒有署名；書名所附的作者名字，來自 2 世紀的教會傳統。' },
        { label: 'tradition',
          en: 'Church tradition holds that the Gospels were written by the apostles Matthew and John, and by Mark and Luke, companions of Peter and Paul.',
          zh: '教會傳統相信，福音書由使徒馬太、約翰，以及彼得與保羅的同工馬可、路加所寫。' },
        { label: 'text',
          en: 'In the earliest manuscripts, Mark ends with the women fleeing the empty tomb:',
          zh: '在最早的抄本中，馬可福音以婦女從空墳逃跑作結：',
          quote: { ref: { en: 'Mark 16:8', zh: '馬可福音 16:8' }, refEn: 'Mark 16:8',
                   en: 'And they went out quickly, and fled from the sepulchre; for they trembled and were amazed: neither said they any thing to any man; for they were afraid.',
                   zh: '她們就出來，從墳墓那裡逃跑，又發抖又驚奇，什麼也不告訴人，因為她們害怕。' } },
        { label: 'consensus',
          en: 'Verses 16:9–20 are absent from the two oldest complete manuscripts, Codex Sinaiticus and Codex Vaticanus, and are widely regarded as a later addition.',
          zh: '16:9–20 節不見於兩份最古老的完整抄本（西乃抄本與梵蒂岡抄本），普遍被視為後來加上的。' }
      ],
      sources: [
        { title: 'Synoptic problem (Wikipedia)', url: wiki('Synoptic_problem') },
        { title: 'Markan priority (Wikipedia)', url: wiki('Markan_priority') },
        { title: 'Mark 16 (Wikipedia)', url: wiki('Mark_16') }
      ]
    },
    {
      id: 'revelation', label: 'split',
      q: { en: 'Who is Revelation about?',
           zh: '啟示錄講的是誰？' },
      a: { en: 'Readers have answered this very differently for two thousand years. Historical scholarship mostly reads the book against the Roman Empire of the late 1st century; many believers read it as prophecy of events still to come.',
           zh: '兩千年來，讀者的答案大相逕庭。歷史學術研究大多把它放回公元 1 世紀末的羅馬帝國背景來讀；許多信徒則把它讀作對未來事件的預言。' },
      points: [
        { label: 'consensus',
          en: 'Most historical scholars read it as a letter to seven churches in Asia Minor under Roman rule, written in the symbolic style of Jewish apocalyptic literature.',
          zh: '多數歷史學者把它讀作寫給羅馬統治下小亞細亞七間教會的書信，採用猶太啟示文學的象徵筆法。' },
        { label: 'split',
          en: 'Most date it to about 95 CE, under Domitian; a minority argue for about 68–70 CE, around the time of Nero.',
          zh: '多數學者定其成書於約公元 95 年（多米田在位時）；少數則主張約公元 68–70 年，即尼祿前後。' },
        { label: 'text',
          en: 'The text invites the reader to count the number of the beast:',
          zh: '經文邀請讀者計算獸的數目：',
          quote: { ref: { en: 'Revelation 13:18', zh: '啟示錄 13:18' }, refEn: 'Revelation 13:18',
                   en: 'Here is wisdom. Let him that hath understanding count the number of the beast: for it is the number of a man; and his number is Six hundred threescore and six.',
                   zh: '在這裡有智慧：凡有聰明的，可以算計獸的數目，因為這是人的數目，它的數目是六百六十六。' } },
        { label: 'split',
          en: 'A common scholarly reading takes 666 as the numerical value of “Nero Caesar” written in Hebrew letters; some early manuscripts, including Papyrus 115, read 616, which fits another spelling of the name. Other scholars reject the Nero identification.',
          zh: '一個常見的學術讀法，認為 666 是以希伯來字母拼寫「尼祿凱撒」的數值；包括第 115 號蒲草紙在內的部分早期抄本作 616，正好吻合該名字的另一拼法。亦有學者不接受「尼祿」之說。' },
        { label: 'tradition',
          en: 'Many Christian traditions read Revelation as foretelling the end of history; their schools of interpretation (futurist, historicist, preterist, idealist) differ on what it refers to.',
          zh: '許多基督教傳統相信啟示錄預言歷史的終結；其中不同的解經學派（未來派、歷史派、過去派、象徵派）對它所指何事看法各異。' }
      ],
      sources: [
        { title: 'Book of Revelation (Wikipedia)', url: wiki('Book_of_Revelation') },
        { title: 'Number of the beast (Wikipedia)', url: wiki('Number_of_the_beast') },
        { title: 'Papyrus 115 (Wikipedia)', url: wiki('Papyrus_115') }
      ]
    },
    {
      id: 'translation', label: 'consensus',
      q: { en: 'How does translation drift — and where did the Chinese Union Version come from?',
           zh: '翻譯怎樣走樣？和合本是怎樣來的？' },
      a: { en: 'The Bible was written in Hebrew, some Aramaic and Koine Greek, and every translation makes choices. The Chinese Union Version (和合本) was a joint Protestant missionary project agreed in 1890; the complete Mandarin Bible was published in 1919.',
           zh: '聖經原以希伯來文、部分亞蘭文及通用希臘文寫成，每個譯本都要作取捨。和合本是新教傳教士於 1890 年議定的合作翻譯計劃；官話和合本全本於 1919 年出版。' },
      points: [
        { label: 'consensus',
          en: 'Isaiah 7:14 shows one famous choice: most Hebrew scholars read the word ʿalmah as “a young woman” of marriageable age, not specifically a virgin; the Greek Septuagint rendered it parthenos (“virgin”), the form Matthew 1:23 quotes.',
          zh: '以賽亞書 7:14 是著名例子：多數希伯來文學者認為 ʿalmah 一字指適婚的「年輕女子」，並不特指童貞女；希臘文七十士譯本譯作 parthenos（「童女」），馬太福音 1:23 引用的正是這個譯法。' },
        { label: 'text',
          en: 'The King James Version, like the Chinese Union Version, says “virgin”:',
          zh: '和合本與英王欽定本一樣，譯作「童女」：',
          quote: { ref: { en: 'Isaiah 7:14', zh: '以賽亞書 7:14' }, refEn: 'Isaiah 7:14',
                   en: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
                   zh: '因此，主自己要給你們一個兆頭，必有童女懷孕生子，給他起名叫以馬內利。' } },
        { label: 'consensus',
          en: 'Many modern English translations, such as the RSV and NRSV, say “young woman” instead.',
          zh: '不少現代英文譯本，例如 RSV 與 NRSV，則譯作「年輕女子」。' },
        { label: 'tradition',
          en: 'Christian tradition reads the verse as a prophecy of Jesus’ virgin birth; Jewish tradition reads it as about a child born in Isaiah’s own time.',
          zh: '基督教傳統相信此節預言耶穌由童女所生；猶太傳統則認為它講的是以賽亞當時出生的一個孩子。' },
        { label: 'consensus',
          en: 'The 和合本 was printed in two editions, one using 「神」 and one using 「上帝」 for God, because the missionaries could not agree on the term (the “Term Question”).',
          zh: '和合本分為「神」版與「上帝」版兩種印行，因為傳教士對譯名始終未能達成共識（即「譯名之爭」）。' }
      ],
      sources: [
        { title: 'Chinese Union Version (Wikipedia)', url: wiki('Chinese_Union_Version') },
        { title: '和合本（維基百科）', url: 'https://zh.wikipedia.org/wiki/%E5%92%8C%E5%90%88%E6%9C%AC' },
        { title: 'Isaiah 7:14 (Wikipedia)', url: wiki('Isaiah_7:14') }
      ]
    },
    {
      id: 'jesus', label: 'consensus',
      q: { en: 'Did Jesus actually exist?',
           zh: '耶穌真的存在過嗎？' },
      a: { en: 'Virtually all historians of antiquity, religious or not, agree that Jesus of Nazareth was a real 1st-century Jewish teacher who was baptised by John and crucified under Pontius Pilate. His miracles, divinity and resurrection are matters of faith that the historical method can neither verify nor refute.',
           zh: '研究古代史的歷史學者，無論有沒有宗教信仰，幾乎一致同意拿撒勒人耶穌是公元 1 世紀真實存在的猶太教師，曾受約翰的洗，並在本丟彼拉多治下被釘十字架。至於他的神蹟、神性與復活，屬於信仰範疇，歷史方法既不能證實，也不能否定。' },
      points: [
        { label: 'consensus',
          en: 'The Roman historian Tacitus (about 116 CE) mentions “Christus”, executed under Pontius Pilate.',
          zh: '羅馬歷史學家塔西佗（約公元 116 年）提到「基督」在本丟彼拉多治下被處死。' },
        { label: 'consensus',
          en: 'The Jewish historian Josephus mentions “James, the brother of Jesus who was called Christ”; most scholars accept that passage as authentic.',
          zh: '猶太歷史學家約瑟夫提到「稱為基督的耶穌的兄弟雅各」；多數學者接受這段記載為原文。' },
        { label: 'split',
          en: 'Josephus’ longer passage on Jesus (the Testimonium Flavianum) was expanded by later Christian copyists; scholars disagree on how much of it is original.',
          zh: '約瑟夫另一段較長的耶穌記載（「約瑟夫見證」）曾被後世基督徒抄寫者增補；原文佔多少，學者意見分歧。' },
        { label: 'consensus',
          en: 'The view that Jesus never existed at all is held by very few specialists.',
          zh: '主張耶穌根本不存在的看法，在專業學者中極少人持有。' },
        { label: 'tradition',
          en: 'Christians believe Jesus rose from the dead and is the Son of God; this is reported here as belief, not as a historical finding.',
          zh: '基督徒相信耶穌從死裡復活，是神的兒子；此處作為信仰報告，而非歷史研究的結論。' }
      ],
      sources: [
        { title: 'Historicity of Jesus (Wikipedia)', url: wiki('Historicity_of_Jesus') },
        { title: 'Tacitus on Jesus (Wikipedia)', url: wiki('Tacitus_on_Jesus') },
        { title: 'Josephus on Jesus (Wikipedia)', url: wiki('Josephus_on_Jesus') }
      ]
    },
    {
      id: 'paul', label: 'split',
      q: { en: 'Did Paul write all the letters under his name?',
           zh: '保羅書信全部是保羅寫的嗎？' },
      a: { en: 'Thirteen New Testament letters bear Paul’s name. Scholars agree that he wrote seven; the other six range from genuinely disputed to widely doubted.',
           zh: '新約中有十三封書信冠以保羅之名。學者公認其中七封出自保羅；其餘六封，由確有爭議到普遍存疑不等。' },
      points: [
        { label: 'consensus',
          en: 'Seven are undisputed: Romans, 1 and 2 Corinthians, Galatians, Philippians, 1 Thessalonians and Philemon.',
          zh: '七封沒有爭議：羅馬書、哥林多前後書、加拉太書、腓立比書、帖撒羅尼迦前書與腓利門書。' },
        { label: 'split',
          en: 'Colossians, Ephesians and 2 Thessalonians are genuinely disputed.',
          zh: '歌羅西書、以弗所書與帖撒羅尼迦後書確實有爭議。' },
        { label: 'consensus',
          en: 'Most critical scholars consider the Pastoral Epistles (1 and 2 Timothy, Titus) to have been written later, in Paul’s name.',
          zh: '多數批判學者認為教牧書信（提摩太前後書、提多書）是後人以保羅之名所寫。' },
        { label: 'consensus',
          en: 'Hebrews never names its author and is not attributed to Paul by scholars today; already in the 3rd century, Origen wrote that only God knows who wrote it.',
          zh: '希伯來書從未署名作者，今日學者並不歸於保羅；早在 3 世紀，俄利根已說過「誰寫的，唯有神知道」。' },
        { label: 'tradition',
          en: 'Many churches hold the traditional view that all thirteen letters are Paul’s own, and older tradition often counted Hebrews as his too.',
          zh: '許多教會持守傳統看法，相信十三封書信全出自保羅；更早的傳統亦常把希伯來書歸於他。' }
      ],
      sources: [
        { title: 'Authorship of the Pauline epistles (Wikipedia)', url: wiki('Authorship_of_the_Pauline_epistles') },
        { title: 'Pastoral epistles (Wikipedia)', url: wiki('Pastoral_epistles') },
        { title: 'Authorship of the Epistle to the Hebrews (Wikipedia)', url: wiki('Authorship_of_the_Epistle_to_the_Hebrews') }
      ]
    }
  ];

  // ---------------------------------------------------------------- render (pure, string)
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function pill(key, lang) {
    var L = LABELS[key];
    return '<span class="lbl lbl-' + key + '" data-label="' + key + '"><span aria-hidden="true">' + L.glyph + '</span>' + esc(L[lang]) + '</span>';
  }
  function quoteHtml(q, lang) {
    var version = lang === 'zh' ? 'CUVMPT' : 'KJV';
    var url = bg(q.refEn, version);
    return '<blockquote class="verse" data-translation="' + version + '"><p>' + esc(q[lang]) + '</p>' +
      '<div class="cite"><a href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(q.ref[lang]) + ' · ' + esc(TRANSLATIONS[version][lang]) + '</a></div></blockquote>';
  }
  var UI = {
    en: { sources: 'Sources', link: 'Link to this question', count: 'question' },
    zh: { sources: '來源', link: '此問題的連結', count: '問' }
  };
  function renderCard(c, i, lang) {
    var n = i + 1;
    var pts = c.points.map(function (p) {
      return '<li class="pt">' + pill(p.label, lang) + '<p>' + esc(p[lang]) + '</p>' + (p.quote ? quoteHtml(p.quote, lang) : '') + '</li>';
    }).join('');
    var src = c.sources.map(function (s) {
      return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a></li>';
    }).join('');
    // T17 (conv-463) opt-out: the card is a closed <details> — only the summary (number, question, label)
    // is painted until opened, so the preview is already 2–3 lines with the full text behind open.
    // The lint counts text rects inside a closed <details>, hence the skip. test.js pins "closed by default".
    return '<article class="qcard" id="q-' + c.id + '" data-label="' + c.label + '" data-design-lint="skip">' +
      '<details><summary><span class="qn">' + (n < 10 ? '0' + n : n) + '</span><span class="qt">' + esc(c.q[lang]) + '</span>' + pill(c.label, lang) + '</summary>' +
      '<div class="qbody"><p class="ans">' + esc(c.a[lang]) + '</p><ul class="pts">' + pts + '</ul>' +
      '<div class="src"><h4>' + UI[lang].sources + '</h4><ul>' + src + '</ul></div>' +
      '<a class="qlink" href="#q-' + c.id + '" aria-label="' + esc(UI[lang].link) + '">#q-' + c.id + '</a></div></details></article>';
  }
  function render(lang) {
    lang = lang === 'zh' ? 'zh' : 'en';
    return CARDS.map(function (c, i) { return renderCard(c, i, lang); }).join('');
  }
  function legend(lang) {
    lang = lang === 'zh' ? 'zh' : 'en';
    return Object.keys(LABELS).map(function (k) { return pill(k, lang); }).join('');
  }

  var api = { LABELS: LABELS, TRANSLATIONS: TRANSLATIONS, CARDS: CARDS, render: render, legend: legend, bgUrl: bg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenBibleCards = api;
})(typeof window !== 'undefined' ? window : null);
