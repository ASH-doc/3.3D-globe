/*
 * Terra 3D — Bilateral Historical Events & Peoples Chronicle Engine
 * Multi-tier historical knowledge graph covering any pair of 217 world capitals & wonders:
 *  Tier 1: ~90 curated landmark bilateral historical chronicles (keyed by sorted ISO pair)
 *  Tier 2: Historical empire / colonial encounter & sovereign independence chronicle resolver
 *  Tier 3: 20 shared civilizational, maritime & overland trade corridor chronicles
 *  Tier 4: Parallel world-history, oceanic contact & modern diplomatic synthesis
 */
(function () {
  'use strict';

  var FAMOUS_PAIRS = [
    { a: 'athens', b: 'tehran', label: 'Athens ↔ Tehran' },
    { a: 'rome', b: 'cairo', label: 'Rome ↔ Cairo' },
    { a: 'madrid', b: 'mexico-city', label: 'Madrid ↔ Mexico City' },
    { a: 'london', b: 'washington-dc', label: 'London ↔ Washington' },
    { a: 'beijing', b: 'rome', label: 'Beijing ↔ Rome' },
    { a: 'paris', b: 'berlin', label: 'Paris ↔ Berlin' },
    { a: 'istanbul-bosphorus', b: 'vienna', label: 'Istanbul ↔ Vienna' },
    { a: 'lisbon', b: 'brasilia', label: 'Lisbon ↔ Brasília' },
    { a: 'london', b: 'new-delhi', label: 'London ↔ New Delhi' },
    { a: 'tokyo', b: 'washington-dc', label: 'Tokyo ↔ Washington' }
  ];

  // Key format: sorted ISO codes "AA-BB"
  var CURATED_PAIRS = {
    'GR-IR': {
      era: '499 – 330 BCE · Classical Antiquity',
      badge: 'Civilizational Encounter',
      title: 'The Greco-Persian Wars & Hellenistic-Persian Synthesis',
      summary: 'One of antiquity’s defining clashes unfolded between the Achaemenid Persian Empire and the Greek city-states across Marathon, Thermopylae, and Salamis, followed 150 years later by Alexander the Great’s campaign to Persepolis.',
      peoples: 'Beyond battlefields, Greek and Persian peoples forged centuries of diplomatic, artistic, and scientific exchange—from Herodotus’s Histories and Ionian scholars at Susa to Greco-Bactrian and Parthian cities blending Hellenic theater with Persian royal patronage.',
      milestones: [
        { year: '490 BCE', event: 'Battle of Marathon halts the first Persian expedition on the Attic plain.' },
        { year: '480 BCE', event: 'Defense at Thermopylae and Greek naval victory at Salamis shape Mediterranean politics.' },
        { year: '330 BCE', event: 'Alexander enters Persepolis, initiating the cross-cultural Hellenistic and Parthian eras.' }
      ]
    },
    'EG-IT': {
      era: '48 – 30 BCE · Roman Republic & Ptolemaic Egypt',
      badge: 'Mediterranean Empires',
      title: 'Caesar, Cleopatra & the Roman-Egyptian Grain Lifeline',
      summary: 'Rome and Egypt became deeply intertwined when Julius Caesar and later Mark Antony allied with Queen Cleopatra VII of Alexandria, culminating in the naval Battle of Actium and Egypt’s incorporation into the Roman world.',
      peoples: 'Egyptian grain ships fed Rome’s million residents for centuries, while Roman builders brought Egyptian obelisks to Rome’s piazzas and Alexandrian astronomers helped reform the Julian calendar still shaping modern timekeeping.',
      milestones: [
        { year: '48 BCE', event: 'Julius Caesar arrives in Alexandria and supports Cleopatra VII.' },
        { year: '46 BCE', event: 'Alexandrian astronomer Sosigenes advises Caesar on creating the 365-day Julian calendar.' },
        { year: '30 BCE', event: 'Egypt becomes Rome’s wealthiest province, linking Nile and Tiber trade for 600 years.' }
      ]
    },
    'IT-TN': {
      era: '264 – 146 BCE · Punic Wars',
      badge: 'Maritime Rivalry',
      title: 'The Punic Wars: Rome vs. Carthage',
      summary: 'Across three monumental wars for mastery of the western Mediterranean, Carthaginian general Hannibal Barca led war elephants over the Alps into Italy before Scipio Africanus turned the tide at Zama.',
      peoples: 'Both maritime civilizations left indelible marks across the central Mediterranean—Carthaginian agricultural treatises were translated into Latin, and Roman Carthage later rose as one of North Africa’s grandest centers of learning.',
      milestones: [
        { year: '218 BCE', event: 'Hannibal Barca crosses the Pyrenees and Alps into northern Italy.' },
        { year: '202 BCE', event: 'Battle of Zama in Tunisia ends the Second Punic War.' },
        { year: '146 BCE', event: 'Carthage falls and is later rebuilt into a thriving Roman-African metropolis.' }
      ]
    },
    'CN-IT': {
      era: '130 BCE – 1295 CE · The Silk Road',
      badge: 'Silk Road Bridge',
      title: 'The Silk Road, Han–Roman Embassies & Marco Polo',
      summary: 'At opposite anchors of Eurasia, Han China and Imperial Rome traded silk, glass, spices, and embassies across Central Asia—a bridge famously rekindled in the 13th century by Venetian merchant Marco Polo at Kublai Khan’s court.',
      peoples: 'Caravans, astronomers, and later Jesuit scholars like Matteo Ricci carried papermaking, printing, pasta traditions, cartography, and celestial globes between Chinese and Italian communities.',
      milestones: [
        { year: '166 CE', event: 'First recorded Roman diplomatic envoy reaches Han Dynasty China by sea.' },
        { year: '1271–1295', event: 'Marco Polo journeys from Venice to Beijing, introducing Chinese innovations to Europe.' },
        { year: '1601', event: 'Matteo Ricci collaborates with Xu Guangqi in Beijing to translate Euclid and star maps.' }
      ]
    },
    'EG-GR': {
      era: '331 BCE – 19th c. · Hellenistic & Mediterranean Era',
      badge: 'Scholarly Heritage',
      title: 'Alexandria, the Great Library & Greco-Egyptian Heritage',
      summary: 'Founded on Egypt’s Mediterranean shore in 331 BCE, Alexandria became the supreme intellectual crossroads of antiquity, where Greek and Egyptian scholarship fused under the Ptolemies.',
      peoples: 'Scholars measured Earth’s circumference at Alexandria’s Library, the Rosetta Stone linked Greek and Egyptian scripts, and vibrant Greek-Egyptian communities thrived in Alexandria and Cairo into the 20th century.',
      milestones: [
        { year: '331 BCE', event: 'Foundation of Alexandria creates a lasting Greek-Egyptian Mediterranean metropolis.' },
        { year: 'c. 240 BCE', event: 'Eratosthenes calculates Earth’s circumference using shadows in Syene and Alexandria.' },
        { year: '196 BCE', event: 'The bilingual Rosetta Stone is inscribed, later unlocking Egyptian hieroglyphs.' }
      ]
    },
    'IQ-MN': {
      era: '1258 – 1335 CE · Pax Mongolica',
      badge: 'Eurasian Upheaval',
      title: 'The 1258 Siege of Baghdad & Eurasian Crossroads',
      summary: 'Hulagu Khan’s Mongol armies captured Abbasid Baghdad in 1258, ending five centuries of the Baghdad Caliphate while absorbing Mesopotamia into the transcontinental Mongol Ilkhanate.',
      peoples: 'Although the siege devastated Baghdad’s libraries, the subsequent Pax Mongolica connected Mesopotamian, Persian, and East Asian astronomers, physicians, and merchants from the Tigris to Karakorum.',
      milestones: [
        { year: '1258', event: 'Siege of Baghdad marks the fall of the Abbasid Caliphate.' },
        { year: '1259', event: 'Ilkhanate patronage funds the Maragheh Observatory, advancing planetary mathematics.' },
        { year: '1295', event: 'Ghazan Khan embraces local scholarly traditions, stabilizing Ilkhanate trade routes.' }
      ]
    },
    'CN-IN': {
      era: '1st – 8th c. CE · Himalayan & Silk Road Exchange',
      badge: 'Philosophical Bridge',
      title: 'Xuanzang, Nalanda & the Trans-Himalayan Scholarly Exchange',
      summary: 'Over two millennia, monks, traders, and scholars braved deserts and Himalayan passes between India and China, transmitting Buddhism, astronomy, mathematics, tea, silk, and papermaking.',
      peoples: 'Pilgrims Faxian and Xuanzang studied for years at India’s Nalanda University before translating hundreds of Sanskrit manuscripts in Chang’an, forever shaping East Asian philosophy, art, and literature.',
      milestones: [
        { year: '67 CE', event: 'White Horse Temple founded in Luoyang by Indian monks Kasyapa Matanga and Dharmaratna.' },
        { year: '629–645', event: 'Xuanzang journeys across India, documenting Nalanda and inspiring Journey to the West.' },
        { year: '1405–1433', event: 'Admiral Zheng He’s treasure fleets call peacefully at Calicut and Cochin ports.' }
      ]
    },
    'IN-IR': {
      era: '6th c. BCE – 18th c. · Indo-Persian World',
      badge: 'Cultural Synthesis',
      title: 'The Indo-Persian Golden Age: Poetry, Gardens & Architecture',
      summary: 'Connected since the Achaemenid Indus provinces and the ancient Rigveda-Avesta linguistic roots, Iran and India reached a dazzling artistic pinnacle during the Mughal era when Persian served as a shared court and literary language.',
      peoples: 'Persian architects, miniaturists, and poets migrated to Delhi and Agra while Indian music, mathematics, and textiles enriched Isfahan—producing timeless masterpieces from the Taj Mahal to Urdu-Persian ghazal verse.',
      milestones: [
        { year: 'c. 515 BCE', event: 'Achaemenid Persia and Indus kingdoms open overland trade across the Khyber Pass.' },
        { year: '1555–1658', event: 'Safavid-Mughal patronage blends Persian domes and gardens with Indian marble craft.' },
        { year: '1739', event: 'Nader Shah’s campaign reshapes late Mughal politics and regional diplomacy.' }
      ]
    },
    'IQ-IR': {
      era: '539 BCE – 1988 CE · Tigris & Zagros Corridor',
      badge: 'Millennia of Neighbors',
      title: 'From Cyrus at Babylon & Ctesiphon to Modern Neighbors',
      summary: 'Sharing the Zagros frontier and Mesopotamian river valleys for over 2,500 years, Persian and Iraqi civilizations co-created Ctesiphon, the Abbasid House of Wisdom, and later endured the tragic 1980–1988 Iran–Iraq War.',
      peoples: 'Pilgrims, poets, and scholars moved continuously between Najaf, Karbala, Baghdad, Shiraz, and Tehran; medieval Persian polymaths like Al-Khwarizmi and Al-Razi worked in Baghdad to launch algebra and clinical medicine.',
      milestones: [
        { year: '539 BCE', event: 'Cyrus the Great enters Babylon, issuing the famed Cyrus Cylinder proclamation.' },
        { year: '762–1050', event: 'Abbasid Baghdad unites Arab and Persian scholars in the Golden Age House of Wisdom.' },
        { year: '1980–1988', event: 'Eight-year war reshapes the modern Gulf before diplomatic and pilgrimage ties resume.' }
      ]
    },
    'ES-MX': {
      era: '1519 – 1821 · Transatlantic Encounter',
      badge: 'Clash & Mestizaje',
      title: 'Tenochtitlán (1519–1521) to Mexican Independence (1821)',
      summary: 'When Hernán Cortés met Emperor Moctezuma II at the island capital of Tenochtitlán in 1519, the ensuing conquest of the Aztec Empire launched three centuries of New Spain before Mexico won independence in 1821.',
      peoples: 'The encounter fused Indigenous Mesoamerican and Spanish worlds—spreading chocolate, tomatoes, and maize across Europe while birthing Mexican mestizo cuisine, baroque architecture, and a vibrant shared Spanish literary realm.',
      milestones: [
        { year: '1519–1521', event: 'Siege and fall of Tenochtitlán transforms Mesoamerica into the Viceroyalty of New Spain.' },
        { year: '1810', event: 'Father Miguel Hidalgo’s Grito de Dolores sparks the Mexican War of Independence.' },
        { year: '1821', event: 'Treaty of Córdoba recognizes Mexican sovereignty; Mexico later welcomes Spanish Civil War exiles (1939).' }
      ]
    },
    'ES-PE': {
      era: '1532 – 1824 · Andes & Atlantic World',
      badge: 'Imperial Transformation',
      title: 'Cajamarca, the Inca Empire & the Battle of Ayacucho',
      summary: 'Francisco Pizarro’s 1532 arrival in the Andes triggered the fall of the Inca Empire and founded the Viceroyalty of Peru in Lima, until South American liberation armies ended Spanish rule at Ayacucho in 1824.',
      peoples: 'Quechua and Spanish traditions wove together across Andean textiles, Cusco School painting, and potatoes that transformed European agriculture, alongside enduring Indigenous resistance led by Túpac Amaru II.',
      milestones: [
        { year: '1532–1535', event: 'Capture of Atahualpa at Cajamarca and founding of Lima along the Pacific coast.' },
        { year: '1780', event: 'Túpac Amaru II leads the largest Indigenous anti-colonial uprising in the Andes.' },
        { year: '1824', event: 'Battle of Ayacucho secures Peruvian and continental South American independence.' }
      ]
    },
    'BR-PT': {
      era: '1500 – 1822 · Lusophone Atlantic',
      badge: 'Transatlantic Kingdom',
      title: 'Cabral’s Landing & the 1808 Transfer of the Royal Court to Brazil',
      summary: 'Following Pedro Álvares Cabral’s 1500 voyage, Brazil became unique in colonial history in 1808 when the entire Portuguese royal court fled Napoleon to Rio de Janeiro—elevating Brazil into a co-equal kingdom before 1822 independence.',
      peoples: 'Portuguese, Indigenous Tupi, and African peoples created the vast Lusophone cultural sphere linked by language, architecture, maritime commerce, and music from Fado to Bossa Nova.',
      milestones: [
        { year: '1500', event: 'Pedro Álvares Cabral’s fleet reaches Porto Seguro on the Brazilian coast.' },
        { year: '1808', event: 'King João VI moves Portugal’s imperial capital to Rio de Janeiro, opening ports and libraries.' },
        { year: '1822', event: 'Pedro I proclaims Brazilian Independence along the Ipiranga River.' }
      ]
    },
    'GB-US': {
      era: '1776 – Present · Transatlantic Arc',
      badge: 'Revolution to Alliance',
      title: 'The American Revolution & the Transatlantic Special Relationship',
      summary: 'From the 1776 Declaration of Independence and the War of 1812, Britain and the United States transformed from revolutionary adversaries into decisive 20th-century allies across two World Wars and the Atlantic Charter.',
      peoples: 'Shared common-law institutions, literature, scientific collaborations, and cultural waves—from Shakespeare and abolitionist networks to jazz and rock music—bind London and Washington closely.',
      milestones: [
        { year: '1776–1783', event: 'American Revolutionary War ends with the Treaty of Paris recognizing U.S. sovereignty.' },
        { year: '1814', event: 'Treaty of Ghent concludes the War of 1812, inaugurating over two centuries of peace.' },
        { year: '1941–1945', event: 'Atlantic Charter and D-Day alliance forge the modern international order.' }
      ]
    },
    'FR-US': {
      era: '1778 – 1886 · Sister Republics',
      badge: 'Revolutionary Alliance',
      title: 'The 1778 Alliance, Lafayette & the Statue of Liberty',
      summary: 'France became the young United States’ crucial military ally in 1778, sending the Marquis de Lafayette and Admiral de Grasse’s fleet to seal victory at Yorktown—and later gifting the Statue of Liberty in 1886.',
      peoples: 'Enlightenment thinkers Thomas Jefferson and Benjamin Franklin were celebrated in Paris salons, while American troops fought alongside France in 1917 and Normandy 1944, cementing a deep cultural bond.',
      milestones: [
        { year: '1778–1781', event: 'Franco-American Treaty of Alliance and joint victory at the Siege of Yorktown.' },
        { year: '1803', event: 'Louisiana Purchase doubles the territory of the United States peacefully.' },
        { year: '1886', event: 'France presents the Statue of Liberty to New York Harbor as an emblem of freedom.' }
      ]
    },
    'FR-GB': {
      era: '1066 – 1904 · Across the English Channel',
      badge: 'Rivals to Entente',
      title: 'From the Norman Conquest & Hundred Years’ War to the Entente Cordiale',
      summary: 'Separated by just 34 km of water, France and Britain shaped European history through the 1066 Norman Conquest, the Hundred Years’ War, Waterloo, and their historic 1904 Entente Cordiale alliance.',
      peoples: 'Centuries of interaction infused English with thousands of French words, linked railway and tunnel engineering via the 1994 Channel Tunnel, and fostered deep exchanges in painting, cinema, and science.',
      milestones: [
        { year: '1066', event: 'Norman Conquest links English and French crowns, transforming language and law.' },
        { year: '1337–1453', event: 'Hundred Years’ War inspires Joan of Arc and solidifies both national identities.' },
        { year: '1904', event: 'Entente Cordiale ends centuries of rivalry, uniting Paris and London for the modern era.' }
      ]
    },
    'DE-FR': {
      era: '1870 – 1963 · European Reconciliation',
      badge: 'Heart of Europe',
      title: 'From World Wars to the 1963 Élysée Treaty & European Union',
      summary: 'After three devastating wars between 1870 and 1945, France and Germany achieved one of history’s most remarkable reconciliations—launching the 1950 Schuman Plan and 1963 Élysée Treaty to build a united Europe.',
      peoples: 'Youth exchanges, twin cities, open Rhine borders, and joint aerospace ventures turned the historic Alsace-Lorraine frontier from a battlefield into the engine of European peace.',
      milestones: [
        { year: '1870–1945', event: 'Franco-Prussian War and two World Wars scar Europe and reshape global geopolitics.' },
        { year: '1950', event: 'Schuman Declaration pools French and German coal and steel to make war impossible.' },
        { year: '1963', event: 'Charles de Gaulle and Konrad Adenauer sign the Élysée Treaty of Friendship.' }
      ]
    },
    'DE-RU': {
      era: '1941 – 1990 · 20th-Century Turning Point',
      badge: 'Eastern Front & Cold War',
      title: 'World War II Eastern Front & the 1989 Fall of the Berlin Wall',
      summary: 'Germany and Russia experienced history’s largest military conflict along the 1941–1945 Eastern Front, followed by four decades of a divided Berlin until peaceful 1989–1990 diplomacy enabled German reunification.',
      peoples: 'Before and after the tragedy of war, German and Russian peoples shared centuries of philosophical, musical, and scientific dialogue—from Leonhard Euler in St. Petersburg to Ostpolitik reconciliation.',
      milestones: [
        { year: '1941–1945', event: 'Battles of Stalingrad and Berlin decide the European theater of World War II.' },
        { year: '1961–1989', event: 'Berlin Wall symbolizes Cold War division until citizens bring it down in November 1989.' },
        { year: '1990', event: 'Two Plus Four Treaty restores full sovereignty to a peacefully reunited Germany.' }
      ]
    },
    'FR-RU': {
      era: '1812 – 1894 · Continental Diplomacy',
      badge: 'Napoleon to Alliance',
      title: 'Napoleon’s 1812 Campaign, War & Peace, and Cultural Golden Age',
      summary: 'Napoleon’s ill-fated 1812 march to Moscow marked the turning point of the Napoleonic Wars—yet Russian nobility spoke French, Tolstoy immortalized the era in War and Peace, and both nations forged the 1894 Alliance.',
      peoples: 'The Ballets Russes dazzled Paris with Stravinsky and Diaghilev, while French painting and architecture shaped St. Petersburg and Moscow’s Pushkin and Hermitage collections.',
      milestones: [
        { year: '1812', event: 'Battle of Borodino and retreat from Moscow shift Europe’s balance of power.' },
        { year: '1894', event: 'Franco-Russian Alliance inaugurates the Pont Alexandre III bridge in Paris.' },
        { year: '1909', event: 'Diaghilev’s Ballets Russes premieres in Paris, revolutionizing 20th-century arts.' }
      ]
    },
    'RU-US': {
      era: '1945 – 1975 · Superpower Era',
      badge: 'Cold War & Space Race',
      title: 'WWII Elbe Linkup, the Cold War & the Apollo–Soyuz Handshake',
      summary: 'Allies against fascism who met at the Elbe River in 1945, the United States and the Soviet Union then competed across the Cold War Space Race before shaking hands in Earth orbit during Apollo–Soyuz (1975).',
      peoples: 'Despite geopolitical rivalry, astronauts and cosmonauts built the International Space Station together, while American and Russian musicians, chess masters, and novelists captivated each other’s publics.',
      milestones: [
        { year: '1867', event: 'Peaceful Alaska Treaty connects Pacific neighbors across the Bering Strait.' },
        { year: '1945', event: 'U.S. and Soviet soldiers meet on the Elbe River as WWII ends in Europe.' },
        { year: '1975', event: 'Apollo and Soyuz spacecraft dock in orbit, pioneering joint human spaceflight.' }
      ]
    },
    'JP-US': {
      era: '1853 – Present · Across the Pacific',
      badge: 'Pacific Transformation',
      title: 'Perry’s Black Ships, the Pacific War & Postwar Alliance',
      summary: 'Commodore Perry’s 1853 arrival in Edo Bay helped spark Japan’s Meiji modernization; after the devastation of World War II, Japan and the United States built one of the world’s closest economic, scientific, and cultural partnerships.',
      peoples: 'From the 1912 gift of Tokyo’s cherry blossoms to Washington’s Tidal Basin to baseball, jazz, cinema, robotics, and anime, Japanese and American popular cultures deeply inspire one another.',
      milestones: [
        { year: '1853–1854', event: 'Treaty of Kanagawa opens diplomatic relations across the Pacific.' },
        { year: '1912', event: 'Tokyo gifts 3,000 cherry trees to Washington, D.C. as a symbol of friendship.' },
        { year: '1941–1951', event: 'Pacific War ends with postwar reconstruction and the San Francisco Peace Treaty.' }
      ]
    },
    'CN-JP': {
      era: '600 CE – Present · East Asian Seas',
      badge: 'Ancient Ties & Modern History',
      title: 'Tang Dynasty Cultural Missions to Modern East Asia',
      summary: 'Across the East China Sea, Japan’s Kentōshi envoys studied architecture, calligraphy, tea, and Zen Buddhism in Tang China’s capital—a millennium before turbulent 20th-century wars gave way to 1972 normalization.',
      peoples: 'Shared kanji writing systems, garden aesthetics, ceramic artistry, and deep regional trade tie Chinese and Japanese societies across centuries of cultural dialogue.',
      milestones: [
        { year: '630–894', event: 'Japanese imperial missions to Tang China inspire the urban grid of Nara and Kyoto.' },
        { year: '1894–1945', event: 'Sino-Japanese conflicts deeply reshape modern East Asian borders and history.' },
        { year: '1972', event: 'Joint Communiqué normalizes diplomatic ties and opens vast regional trade.' }
      ]
    },
    'JP-KR': {
      era: '4th c. CE – Present · Korea Strait',
      badge: 'Peninsula & Archipelago',
      title: 'Baekje Artisans, Admiral Yi Sun-sin & Modern Cultural Wave',
      summary: 'Ancient Korean kingdoms transmitted Buddhism and ceramic mastery to Japan; centuries later came the 1592 Imjin War and 1910–1945 colonial period, followed since 1965 by intense technology and pop-culture exchange.',
      peoples: 'Despite painful historical memories that still call for empathy, Korean and Japanese youth today share thriving exchanges in cinema, music, design, and culinary innovation.',
      milestones: [
        { year: '538 CE', event: 'Baekje envoys introduce Buddhist scriptures and temple crafts to Japan.' },
        { year: '1592–1598', event: 'Admiral Yi Sun-sin’s turtle ships defend Korea’s southern coast during the Imjin War.' },
        { year: '1965', event: 'Treaty on Basic Relations establishes modern Seoul–Tokyo diplomatic ties.' }
      ]
    },
    'KP-KR': {
      era: '1945 – Present · Korean Peninsula',
      badge: 'Divided Nation',
      title: 'A Millennium of Unity, the 1950–1953 Korean War & Panmunjom',
      summary: 'United as one kingdom from Goryeo and Joseon for over a thousand years, the Korean peninsula was divided along the 38th parallel in 1945, endured the devastating 1950–1953 Korean War, and remains separated at the DMZ.',
      peoples: 'Millions of families share the same Hangul language, ancestral hometowns, and Arirang folk heritage, with historic inter-Korean summits and family reunions symbolizing enduring hopes for peace.',
      milestones: [
        { year: '1392–1910', event: 'Five centuries of the unified Joseon Dynasty forge shared Hangul and scholarly culture.' },
        { year: '1950–1953', event: 'Korean War ends in the Panmunjom Armistice along the Demilitarized Zone.' },
        { year: '2000 & 2018', event: 'Inter-Korean summits in Pyongyang and Panmunjom advance dialogue and family reunions.' }
      ]
    },
    'GB-IN': {
      era: '1600 – 1947 · Colonial Era & Independence',
      badge: 'Nonviolent Liberation',
      title: 'East India Company, Gandhi’s Satyagraha & 1947 Independence',
      summary: 'Beginning with the 1600 East India Company charter and Crown Rule after 1857, Britain governed the Indian subcontinent until Mahatma Gandhi’s mass nonviolent movement achieved Indian independence in August 1947.',
      peoples: 'Millions of Indian soldiers served in both World Wars, while Indian cuisine, textiles, yoga, and a dynamic British-Indian diaspora transformed modern British society alongside shared cricket and legal traditions.',
      milestones: [
        { year: '1857', event: 'Indian Uprising marks a major turning point in anti-colonial consciousness.' },
        { year: '1930', event: 'Mahatma Gandhi’s Salt March galvanizes global support for nonviolent freedom.' },
        { year: '1947', event: 'India attains independence at midnight on August 15, becoming the world’s largest democracy.' }
      ]
    },
    'IN-PK': {
      era: '2600 BCE – 1947 · Subcontinent Heritage',
      badge: 'Shared Cradle & Partition',
      title: 'Indus Valley Heritage & the 1947 Partition of the Subcontinent',
      summary: 'Linked by the 4,500-year-old Indus Valley Civilization, Mughal heritage, and shared languages, India and Pakistan emerged as two sovereign states during the traumatic 1947 Partition.',
      peoples: 'Across borders, peoples share Hindustani music, Qawwali devotion, poetry, cricket passion, and historic pilgrimage corridors such as Kartarpur Sahib.',
      milestones: [
        { year: 'c. 2600 BCE', event: 'Harappa, Mohenjo-daro, and Lothal flourish across the shared Indus basin.' },
        { year: '1947', event: 'Partition creates independent India and Pakistan amid one of history’s largest migrations.' },
        { year: '1960', event: 'Indus Waters Treaty establishes an enduring water-sharing framework across river basins.' }
      ]
    },
    'AT-TR': {
      era: '1529 – 1683 · Danube Frontier',
      badge: 'Imperial Crossroads',
      title: 'The 1529 & 1683 Sieges of Vienna & Coffeehouse Culture',
      summary: 'For two centuries, the Ottoman Empire and the Habsburg Monarchy met along the Danube, culminating in Suleiman’s 1529 campaign and the decisive 1683 Battle of Vienna.',
      peoples: 'Out of rivalry blossomed remarkable cultural diffusion: Ottoman coffee beans and janissary percussion inspired Vienna’s UNESCO coffeehouse culture and Mozart’s "Turkish March" (Alla Turca).',
      milestones: [
        { year: '1529', event: 'Sultan Suleiman the Magnificent’s campaign reaches the walls of Vienna.' },
        { year: '1683', event: 'Battle of Vienna shifts Central European history; coffeehouses flourish soon after.' },
        { year: '1783', event: 'Mozart composes his iconic Rondo Alla Turca inspired by Ottoman mehter music.' }
      ]
    },
    'GR-TR': {
      era: '330 CE – 1923 · Aegean & Anatolian Sea',
      badge: 'Aegean Neighbors',
      title: 'Byzantine-Ottoman Centuries & the 1923 Treaty of Lausanne',
      summary: 'For over a millennium, Greek and Turkish communities lived intertwined across Constantinople, Smyrna, and the Aegean islands, through Byzantine and Ottoman eras until the 1923 Treaty of Lausanne.',
      peoples: 'Shared rebetiko and Anatolian folk melodies, coffee rituals, meze cuisine, and earthquake-relief solidarity ("earthquake diplomacy" in 1999) highlight deep human closeness across the Aegean.',
      milestones: [
        { year: '1453', event: 'Ottoman conquest of Constantinople opens a new Mediterranean imperial era.' },
        { year: '1821–1830', event: 'Greek War of Independence establishes the modern Hellenic state.' },
        { year: '1923', event: 'Treaty of Lausanne defines modern borders and launches Venizelos–Atatürk diplomacy.' }
      ]
    },
    'AU-TR': {
      era: '1915 – Present · Gallipoli & Reconciliation',
      badge: 'Remembrance & Peace',
      title: 'The 1915 Gallipoli Campaign & Atatürk’s Tribute to Fallen Sons',
      summary: 'During World War I in 1915, Australian and New Zealand (ANZAC) troops fought Ottoman defenders across the rugged Gallipoli peninsula—a crucible that forged both Australian and modern Turkish national identity.',
      peoples: 'In 1934, Mustafa Kemal Atatürk penned an extraordinary message welcoming grieving Australian mothers and honoring their fallen sons as resting in a friendly land, inspiring annual ANZAC Dawn Services together.',
      milestones: [
        { year: '1915', event: 'ANZAC landing at Gallipoli Cove and fierce defense led by Mustafa Kemal.' },
        { year: '1934', event: 'Atatürk’s famous reconciliation tribute is later inscribed at Anzac Cove and Canberra.' },
        { year: 'Present', event: 'Thousands of Australians and Turks gather peacefully at Gallipoli every April 25.' }
      ]
    },
    'ES-MA': {
      era: '711 – 1492 · Across the Strait of Gibraltar',
      badge: 'Al-Andalus Golden Age',
      title: 'Al-Andalus: Eight Centuries of Shared Iberian–Maghreb Civilization',
      summary: 'Separated by just 14 kilometers at the Strait of Gibraltar, Morocco and Spain shared the brilliant civilization of Al-Andalus—where Córdoba, Granada, Fez, and Marrakech led the medieval world in optics, algebra, and architecture.',
      peoples: 'Scholars like Ibn Rushd (Averroes) and Maimonides bridged Islamic, Jewish, and Christian learning, leaving the Alhambra, Andalusian music, saffron gastronomy, and thousands of Arabic loanwords in Spanish.',
      milestones: [
        { year: '711', event: 'Tariq ibn Ziyad crosses the Strait of Gibraltar, initiating the Al-Andalus era.' },
        { year: '10th–12th c.', event: 'Córdoba, Seville, and Marrakech share Almoravid and Almohad architectural golden ages.' },
        { year: '1492', event: 'Andalusian artisans and musicians settle in Rabat, Tetouan, and Fez, preserving shared heritage.' }
      ]
    },
    'ET-IT': {
      era: '1896 – 1941 · Horn of Africa & Rome',
      badge: 'Symbol of Sovereignty',
      title: 'The 1896 Battle of Adwa & Ethiopia’s Unbroken Sovereignty',
      summary: 'In March 1896, Emperor Menelik II and Empress Taytu Betul led a united Ethiopian army to victory over Italian forces at Adwa—becoming a global beacon of African independence during the Scramble for Africa.',
      peoples: 'After WWII liberation in 1941, reconciliation grew steadily, symbolized in 2005 by Italy’s historic return of the 1,700-year-old Obelisk of Axum to Ethiopia.',
      milestones: [
        { year: '1896', event: 'Ethiopian victory at Adwa secures international recognition of Ethiopian sovereignty.' },
        { year: '1935–1941', event: 'Ethiopian patriots resist occupation and restore independence during WWII.' },
        { year: '2005', event: 'Italy returns the ancient Axum Obelisk to Ethiopia in a landmark cultural gesture.' }
      ]
    },
    'EG-ET': {
      era: '4th c. CE – Present · The Blue Nile Bond',
      badge: 'River & Faith',
      title: 'The Blue Nile Lifeline & 1,600 Years of Alexandrian–Ethiopian Ties',
      summary: 'Linked physically by the Blue Nile flowing from Lake Tana to the Mediterranean and spiritually since the 4th century when Alexandria consecrated Ethiopia’s first bishop Frumentius, Egypt and Ethiopia share deep ancient bonds.',
      peoples: 'For 1,600 years, the Ethiopian Orthodox Tewahedo Church and Coptic Church of Alexandria maintained an unbroken institutional bond, while both nations collaborate today on Nile basin diplomacy.',
      milestones: [
        { year: 'c. 330 CE', event: 'Patriarch Athanasius of Alexandria ordains Frumentius, linking Egyptian and Axumite Christianity.' },
        { year: '1959', event: 'Ethiopian Church attains autocephaly peacefully with the blessing of Alexandria.' },
        { year: 'Present', event: 'Cairo and Addis Ababa share ancient river heritage and African Union leadership.' }
      ]
    },
    'EG-IL': {
      era: 'Antiquity – 1979 · Sinai & Levant',
      badge: 'Historic Peace Accord',
      title: 'Ancient Sinai Crossroads & the 1978–1979 Camp David Peace Treaty',
      summary: 'Connected across the Sinai peninsula since Bronze Age Amarna diplomacy and biblical accounts, Egypt and Israel fought major 20th-century wars before achieving the landmark 1979 Peace Treaty.',
      peoples: 'Anwar Sadat’s historic 1977 address to the Knesset in Jerusalem and Menachem Begin’s partnership earned both leaders the Nobel Peace Prize, establishing the first modern Arab-Israeli peace.',
      milestones: [
        { year: 'c. 1350 BCE', event: 'Amarna clay tablets record Bronze Age diplomatic correspondence between Egypt and Canaan.' },
        { year: '1977', event: 'President Anwar Sadat makes a historic peace visit to Jerusalem.' },
        { year: '1979', event: 'Egypt–Israel Peace Treaty establishes full diplomatic relations and Sinai return.' }
      ]
    },
    'MX-PH': {
      era: '1565 – 1815 · The Pacific Highway',
      badge: 'First Global Trade Route',
      title: 'The Manila–Acapulco Galleon: 250 Years Linking Asia & the Americas',
      summary: 'For 250 years, Spanish-built Filipino galleons sailed annually across the vast Pacific between Manila and Acapulco, carrying Asian silk, porcelain, and spices in exchange for Mexican silver—creating the first truly global economy.',
      peoples: 'Filipino sailors settled along Mexico’s Pacific coast introducing coconut palms and tuba beverages, while Mexican silver pesos circulated across Asia and Nahuatl words entered Tagalog (such as kamote, tsokolate, and tiangge).',
      milestones: [
        { year: '1565', event: 'Andrés de Urdaneta discovers the eastbound North Pacific return wind (Tornaviaje).' },
        { year: '1571–1815', event: 'Annual Manila Galleons fuse Asian craftsmanship with Mesoamerican silver and crops.' },
        { year: '1945', event: 'Mexico’s Aztec Eagles (Escuadrón 201) fly alongside Filipino and Allied forces in Luzon.' }
      ]
    },
    'ES-PT': {
      era: '1494 · Age of Exploration',
      badge: 'Iberian Voyagers',
      title: 'The 1494 Treaty of Tordesillas & Iberian Maritime Age',
      summary: 'Sharing the Iberian Peninsula, Spain and Portugal launched the oceanic Age of Exploration, signing the 1494 Treaty of Tordesillas to divide newly charted Atlantic and Pacific trade horizons.',
      peoples: 'Portuguese navigator Ferdinand Magellan sailed under Spain’s flag to begin the first circumnavigation of Earth (1519–1522), and both peoples share deep linguistic, musical, and EU cross-border kinship.',
      milestones: [
        { year: '1494', event: 'Treaty of Tordesillas charts Atlantic spheres of exploration, shaping South America’s languages.' },
        { year: '1519–1522', event: 'Magellan–Elcano expedition completes humanity’s first circumnavigation of the globe.' },
        { year: '1986', event: 'Spain and Portugal join the European Community together on the same day.' }
      ]
    },
    'HT-FR': {
      era: '1791 – 1804 · Age of Revolutions',
      badge: 'Birth of Liberty',
      title: 'The Haitian Revolution: World’s First Independent Black Republic',
      summary: 'Inspired by universal human rights during the French Revolution, enslaved people in Saint-Domingue rose under Toussaint Louverture and Jean-Jacques Dessalines, defeating Napoleon’s expedition to proclaim independent Haiti in 1804.',
      peoples: 'Haiti’s triumph reshaped the entire Western Hemisphere—prompting France’s 1803 Louisiana Purchase and later aiding Simón Bolívar’s liberation of South America—while leaving enduring Creole-French literary ties.',
      milestones: [
        { year: '1791', event: 'Bois Caïman ceremony ignites the only successful slave revolution creating a sovereign state.' },
        { year: '1794', event: 'France’s National Convention abolishes slavery across its colonies.' },
        { year: '1804', event: 'Haiti declares independence on January 1, becoming the second republic in the Americas.' }
      ]
    },
    'OM-TZ': {
      era: '1698 – 1861 · Indian Ocean Monsoons',
      badge: 'Maritime Sultanate',
      title: 'The Muscat–Zanzibar Monsoon Sultanate & Swahili Sea',
      summary: 'Carried back and forth by predictable Indian Ocean monsoon winds, Omani dhows connected Muscat and Zanzibar so closely that Sultan Said bin Sultan actually moved his royal court from Muscat to Zanzibar in 1840.',
      peoples: 'Zanzibar’s UNESCO Stone Town, carved wooden doors, clove plantations, and Swahili-Arabic vocabulary stand as living monuments to centuries of Afro-Arabian Indian Ocean kinship.',
      milestones: [
        { year: '1698', event: 'Omani fleets aid coastal Swahili cities in ending Portuguese control of Fort Jesus.' },
        { year: '1840', event: 'Sultan Said bin Sultan makes Zanzibar a gleaming capital of Indian Ocean spice trade.' },
        { year: '1861', event: 'Muscat and Zanzibar separate amicably into twin maritime realms.' }
      ]
    },
    'ID-NL': {
      era: '1602 – 1949 · Spice Islands & Sovereignty',
      badge: 'Maritime Trade to Independence',
      title: 'The Spice Trade (VOC) & the 1945–1949 Indonesian Revolution',
      summary: 'Drawn to the nutmeg and clove islands of the Moluccas in 1602, the Dutch East India Company (VOC) built Batavia (Jakarta) before Indonesian nationalists under Sukarno and Hatta won independence in 1945–1949.',
      peoples: 'Over 350 years of contact transformed both societies—bringing Indonesian rijsttafel cuisine and gamelan music to Amsterdam while shaping Indonesia’s botanical gardens and historic Kota Tua quarters.',
      milestones: [
        { year: '1602', event: 'Dutch East India Company (VOC) launches global spice trade across the Indonesian archipelago.' },
        { year: '1945', event: 'Sukarno and Mohammad Hatta proclaim Indonesian Independence on August 17.' },
        { year: '1949', event: 'Dutch–Indonesian Round Table Conference formally transfers sovereignty.' }
      ]
    },
    'PL-LT': {
      era: '1386 – 1795 · Central-Northern Europe',
      badge: 'Historic Union',
      title: 'The Polish–Lithuanian Commonwealth & Europe’s First Constitution',
      summary: 'United through the 1386 royal marriage of Jadwiga and Jogaila and the 1569 Union of Lublin, Poland and Lithuania formed Europe’s largest multi-ethnic constitutional republic, adopting Europe’s first written constitution in 1791.',
      peoples: 'Poet Adam Mickiewicz—beloved hero of both nations—captured their intertwined spirit, while both countries stood shoulder to shoulder in regaining freedom in 1989–1991.',
      milestones: [
        { year: '1410', event: 'Joint Polish–Lithuanian victory at the Battle of Grunwald cements their alliance.' },
        { year: '1569', event: 'Union of Lublin creates the federated Polish–Lithuanian Commonwealth.' },
        { year: '1791', event: 'Constitution of May 3 becomes Europe’s first modern codified national constitution.' }
      ]
    },
    'AR-CL': {
      era: '1817 – 1818 · South American Liberation',
      badge: 'Andean Brotherhood',
      title: 'José de San Martín & Bernardo O’Higgins Crossing the Andes',
      summary: 'In one of military history’s greatest feats, Argentine liberator José de San Martín and Chilean patriot Bernardo O’Higgins led the Army of the Andes over 4,000-meter snowy passes in 1817 to win Chilean independence.',
      peoples: 'Shared Patagonian glaciers, cueca folk rhythms, and the Christ the Redeemer of the Andes statue (1904) symbolize eternal peace between neighbors along the world’s longest mountain range.',
      milestones: [
        { year: '1817', event: 'Army of the Andes crosses the high Cordillera and triumphs at the Battle of Chacabuco.' },
        { year: '1818', event: 'Battle of Maipú seals Chilean independence and launches the sea campaign to Peru.' },
        { year: '1904', event: 'Christ the Redeemer of the Andes erected on the border pass to celebrate peace.' }
      ]
    },
    'CU-US': {
      era: '1898 – 1962 · Straits of Florida',
      badge: 'Cold War Crossroads',
      title: '1898 Independence Era & the 1962 Cuban Missile Crisis',
      summary: 'Just 145 km apart, Cuba and the United States shared intertwined sugar, baseball, and literary histories (Ernest Hemingway’s Havana years) before the 1959 Revolution and the dramatic 13-day 1962 Cuban Missile Crisis.',
      peoples: 'Cuban jazz pioneers like Chano Pozo and Celia Cruz transformed American music in New York and Miami, while baseball and shared coastal culture remain deep people-to-people links.',
      milestones: [
        { year: '1898–1902', event: 'End of Spanish rule leads to the Republic of Cuba.' },
        { year: '1959', event: 'Cuban Revolution transforms Caribbean and Cold War geopolitics.' },
        { year: '1962', event: 'Cuban Missile Crisis brings the world to the brink before diplomatic resolution.' }
      ]
    },
    'CU-RU': {
      era: '1960 – 1991 · Cold War Bridge',
      badge: 'Transatlantic Cold War',
      title: 'The 1962 Missile Crisis & Three Decades of Soviet–Cuban Ties',
      summary: 'During the height of the Cold War, Moscow and Havana formed an extraordinary transoceanic alliance that peaked during the 1962 Cuban Missile Crisis and sent the first Latin American cosmonaut, Arnaldo Tamayo Méndez, into space in 1980.',
      peoples: 'Thousands of Cuban students studied engineering and medicine in Moscow while Soviet classical ballet training merged with Cuban dance to elevate the National Ballet of Cuba worldwide.',
      milestones: [
        { year: '1962', event: 'October Crisis in Cuba prompts the Moscow–Washington nuclear hotline.' },
        { year: '1980', event: 'Arnaldo Tamayo Méndez flies aboard Soyuz 38 as the first Latin American in space.' }
      ]
    },
    'FR-VN': {
      era: '1887 – 1954 · Indochina & Independence',
      badge: 'Colonial Era & Liberation',
      title: 'French Indochina, Điện Biên Phủ (1954) & Cultural Legacy',
      summary: 'France ruled Vietnam as part of French Indochina until Hồ Chí Minh’s 1945 independence proclamation and General Võ Nguyên Giáp’s decisive 1954 victory at Điện Biên Phủ ended colonial rule.',
      peoples: 'Despite war, everyday Vietnamese and French cultures exchanged enduring gifts—from bánh mì and Vietnamese drip coffee to Hanoi’s yellow-ochre boulevards and a vibrant Vietnamese-French community.',
      milestones: [
        { year: '1945', event: 'Hồ Chí Minh declares Vietnamese independence in Hanoi’s Ba Đình Square.' },
        { year: '1954', event: 'Battle of Điện Biên Phủ and Geneva Accords end French colonial rule.' },
        { year: '1973', event: 'Paris and Hanoi establish modern diplomatic and cultural cooperation.' }
      ]
    },
    'US-VN': {
      era: '1955 – Present · Conflict to Reconciliation',
      badge: 'Reconciliation Arc',
      title: 'The Vietnam War & Remarkable Modern Reconciliation',
      summary: 'Following the long and painful Vietnam War (1955–1975), the United States and Vietnam normalized relations in 1995 and built one of the late 20th century’s most striking diplomatic and economic reconciliations.',
      peoples: 'Over two million Vietnamese Americans enrich U.S. cities, while veterans, educators, and students from both nations collaborate closely on heritage preservation and clean technology.',
      milestones: [
        { year: '1973–1975', event: 'Paris Peace Accords and reunification of Vietnam bring the war to a close.' },
        { year: '1995', event: 'Full diplomatic normalization opens trade, education, and tourism ties.' },
        { year: '2023', event: 'Hanoi and Washington elevate relations to a Comprehensive Strategic Partnership.' }
      ]
    },
    'DZ-FR': {
      era: '1830 – 1962 · Across the Mediterranean',
      badge: 'Decolonization Milestone',
      title: 'Emir Abdelkader, the Algerian War & 1962 Évian Accords',
      summary: 'From Emir Abdelkader’s 1830s resistance to the 1954–1962 War of Independence, Algeria’s struggle for freedom became a watershed moment of global decolonization, culminating in the 1962 Évian Accords.',
      peoples: 'Deep human ties connect Algiers and Paris through millions of Franco-Algerian families, Raï music, literature (Albert Camus, Assia Djebar), and shared Mediterranean daily life.',
      milestones: [
        { year: '1832–1847', event: 'Emir Abdelkader unites resistance and earns global respect for humanitarian conduct.' },
        { year: '1954–1962', event: 'Algerian War of Independence reshapes both North Africa and France’s Fifth Republic.' },
        { year: '1962', event: 'Évian Accords recognize Algerian independence on July 5.' }
      ]
    },
    'CA-US': {
      era: '1812 – Present · North American Neighbors',
      badge: 'Peaceful Neighbors',
      title: 'From the War of 1812 to the World’s Longest Undefended Border',
      summary: 'After clashes along the Great Lakes during the War of 1812, Canada and the United States signed the 1817 Rush–Bagot Treaty demilitarizing the lakes and creating an 8,891-km peaceful border.',
      peoples: 'Shared waterways like the St. Lawrence Seaway, joint space robotics (Canadarm on NASA shuttles and the ISS), hockey, and interwoven families bind Ottawa and Washington daily.',
      milestones: [
        { year: '1817', event: 'Rush–Bagot Pact initiates disarmament across the Great Lakes.' },
        { year: '1959', event: 'St. Lawrence Seaway opens jointly, linking the Atlantic to the continental interior.' },
        { year: '1981', event: 'Canada’s Canadarm debuts aboard NASA’s Space Shuttle Columbia.' }
      ]
    },
    'IE-GB': {
      era: '1916 – 1998 · Across the Irish Sea',
      badge: 'Path to Peace',
      title: '1916 Easter Rising, Irish Sovereignty & the 1998 Good Friday Agreement',
      summary: 'After centuries of union and the 1916 Easter Rising, Ireland won independence in 1922, and decades later both nations achieved historic peace in Northern Ireland with the 1998 Good Friday Agreement.',
      peoples: 'Irish writers (Joyce, Yeats, Wilde), musicians, and generations of families across London, Liverpool, and Dublin weave an inseparable literary and human tapestry across the Irish Sea.',
      milestones: [
        { year: '1916–1922', event: 'Easter Rising and Anglo-Irish Treaty establish the Irish Free State.' },
        { year: '1998', event: 'Good Friday Agreement establishes democratic peace across Northern Ireland.' },
        { year: '2011', event: 'First British state visit to independent Ireland celebrates mutual reconciliation.' }
      ]
    },
    'CN-MN': {
      era: '220 BCE – 1368 CE · Steppe & Wall',
      badge: 'Steppe & Empire',
      title: 'The Great Wall Frontier & Kublai Khan’s Yuan Dynasty',
      summary: 'For over two millennia, pastoral Mongol steppe confederations and agrarian Chinese dynasties traded horses, silk, and tea along the Great Wall—uniting under Kublai Khan’s Yuan Dynasty (1271–1368) with Beijing as capital.',
      peoples: 'Shared tea-caravan routes across the Gobi Desert, Buddhist monastic scholarship, and cross-border kinship continue to link Ulaanbaatar and Beijing.',
      milestones: [
        { year: 'c. 214 BCE', event: 'Qin Shi Huang links northern ramparts along the steppe-farmland frontier.' },
        { year: '1271', event: 'Kublai Khan establishes the Yuan Dynasty with Dadu (modern Beijing) as his winter capital.' },
        { year: '1949', event: 'Mongolia and the People’s Republic of China establish modern diplomatic relations.' }
      ]
    },
    'RU-SE': {
      era: '9th c. – 1721 · Baltic & Varangians',
      badge: 'Northern Power Shift',
      title: 'Varangian River Routes & the Great Northern War (1700–1721)',
      summary: 'Norse Varangian traders navigated Russia’s rivers to Byzantium in the 9th century; centuries later, Tsar Peter the Great and King Charles XII fought the epic Great Northern War culminating at Poltava (1709).',
      peoples: 'The conflict sparked the founding of St. Petersburg on the Baltic coast, and later Nobel industrialists in Russia helped create the wealth that endowed Stockholm’s Nobel Prizes.',
      milestones: [
        { year: '9th–10th c.', event: 'Scandinavian Varangians pioneer the river trade route from the Baltic to the Black Sea.' },
        { year: '1709', event: 'Battle of Poltava reshapes Northern European power and opens Russia’s Baltic window.' },
        { year: '1721', event: 'Treaty of Nystad ends the Great Northern War.' }
      ]
    },
    'DK-SE': {
      era: '1397 – 1523 · Nordic Crowns',
      badge: 'Kalmar Union to Bridge',
      title: 'The Kalmar Union & the Øresund Nordic Friendship',
      summary: 'United with Norway under Queen Margrethe I in the 1397 Kalmar Union before Gustav Vasa’s 1523 Swedish independence, Denmark and Sweden fought more historic wars than almost any two neighbors—yet now share one of the world’s closest friendships.',
      peoples: 'In 2000, the dramatic Øresund Bridge-Tunnel physically linked Copenhagen and Malmö into a single borderless Nordic cultural and commuter region.',
      milestones: [
        { year: '1397', event: 'Queen Margrethe I unites Denmark, Sweden, and Norway in the Kalmar Union.' },
        { year: '1658', event: 'Treaty of Roskilde sets the enduring Øresund Strait frontier.' },
        { year: '2000', event: 'Øresund Bridge links Denmark and Sweden by rail and road.' }
      ]
    },
    'NO-SE': {
      era: '1814 – 1905 · Scandinavian Peninsula',
      badge: 'Peaceful Separation',
      title: 'The 1814–1905 Union & Model Peaceful Independence',
      summary: 'Joined in a personal union from 1814 after the Napoleonic Wars, Norway and Sweden dissolved their union peacefully in 1905 through a democratic referendum and the Karlstad negotiations—without a single shot fired.',
      peoples: 'Today Oslo and Stockholm jointly host the Nobel Prizes (Peace in Oslo; Sciences & Literature in Stockholm) and enjoy seamless passport-free Nordic movement.',
      milestones: [
        { year: '1814', event: 'Norway adopts its Eidsvoll Constitution and enters a union with Sweden.' },
        { year: '1905', event: 'Karlstad Treaty peacefully recognizes full Norwegian independence.' }
      ]
    },
    'RU-UA': {
      era: '9th c. – Present · Eastern Europe',
      badge: 'Kyivan Rus to Modernity',
      title: 'Shared Kyivan Rus Origins to Modern Sovereignty Struggle',
      summary: 'Both nations trace early roots to medieval Kyivan Rus centered in Kyiv; centuries of Tsarist and Soviet integration gave way to Ukraine’s 1991 independence vote and the profound 21st-century conflict over Ukrainian sovereignty.',
      peoples: 'Centuries of intertwined literature, Orthodox heritage, and family bonds stand in stark contrast to the devastating post-2014 and 2022 war reshaping European security.',
      milestones: [
        { year: '988', event: 'Medieval Kyivan Rus flourishes along the Dnipro trade corridor.' },
        { year: '1991', event: 'Over 90% of Ukrainian voters affirm independence as the Soviet Union dissolves.' },
        { year: '2022', event: 'Full-scale war becomes Europe’s defining 21st-century geopolitical crisis.' }
      ]
    },
    'DE-PL': {
      era: '1939 – 1990 · Central Europe',
      badge: 'Tragedy & Reconciliation',
      title: 'World War II, Willy Brandt’s Warsaw Genuflection & EU Partnership',
      summary: 'After the 1939 invasion of Poland unleashed World War II, West German Chancellor Willy Brandt knelt spontaneously at the Warsaw Ghetto Memorial in 1970—opening a path toward reconciliation and shared European Union membership.',
      peoples: 'Open Oder–Neisse border towns, student exchanges, and deep industrial integration turned one of history’s deepest wounds into close Central European cooperation.',
      milestones: [
        { year: '1939–1945', event: 'World War II brings immense devastation to Warsaw and across Poland.' },
        { year: '1970', event: 'Willy Brandt’s Warschauer Kniefall becomes a timeless gesture of historical atonement.' },
        { year: '1990–2004', event: 'Border Treaty confirms the Oder–Neisse line; Poland joins the EU alongside Germany.' }
      ]
    },
    'GH-GB': {
      era: '1874 – 1957 · Dawn of African Freedom',
      badge: 'Pioneering Independence',
      title: 'Ashanti Resistance & Ghana’s 1957 Pan-African Independence',
      summary: 'Following Yaa Asantewaa’s 1900 defense of the Golden Stool against British rule, Kwame Nkrumah led the Gold Coast in 1957 to become the first sub-Saharan African nation to win independence from European colonialism.',
      peoples: 'Accra’s 1957 celebration inspired liberation movements across the entire continent, while Ghanaian scholars, artists, and healthcare professionals form a celebrated community in Britain.',
      milestones: [
        { year: '1900', event: 'Queen Mother Yaa Asantewaa leads the Ashanti War of the Golden Stool.' },
        { year: '1957', event: 'Kwame Nkrumah proclaims Ghana independent on March 6, sparking Africa’s freedom wave.' }
      ]
    },
    'EG-SD': {
      era: 'c. 2500 BCE – Present · The Nile Valley',
      badge: 'Twin Nile Civilizations',
      title: 'Ancient Egypt & Nubian Kush: Pharaohs of the Two Lands',
      summary: 'Connected along the Nile for five millennia, Egypt and ancient Nubian Kush traded gold, incense, and art—with Kushite kings like Taharqa ruling all of Egypt as the celebrated 25th Dynasty.',
      peoples: 'Shared Nubian heritage, Nile songs, coffee traditions, and warm familial ties stretch unbroken from Aswan and Cairo down to Khartoum and Meroë.',
      milestones: [
        { year: 'c. 744–656 BCE', event: 'Kushite 25th Dynasty pharaohs unite the entire Nile from Khartoum to the Mediterranean.' },
        { year: '1956', event: 'Sudan achieves independence from the Anglo-Egyptian Condominium.' }
      ]
    },
    'AR-GB': {
      era: '1806 – 1982 · South Atlantic',
      badge: 'Railways, Football & 1982',
      title: 'British-Argentine Railways, Football Heritage & the 1982 Conflict',
      summary: 'In the 19th century, British engineers helped build Argentina’s vast railway network and introduced football—which Argentines turned into a national art—before the 1982 Falklands/Malvinas conflict tested relations.',
      peoples: 'Welsh settlers even established Y Wladfa towns in Patagonia where Welsh is still spoken today, while legendary football icons and literary ties keep Buenos Aires and London culturally fascinated with each other.',
      milestones: [
        { year: '1865', event: 'Welsh colonists establish peaceful settlements in Chubut, Patagonia.' },
        { year: '1893', event: 'Argentine Football Association founded—launching one of the world’s great sporting cultures.' },
        { year: '1982', event: 'South Atlantic conflict over the Falklands/Malvinas precedes Argentina’s return to democracy.' }
      ]
    },
    'NL-ZA': {
      era: '1652 – Present · Cape of Good Hope',
      badge: 'Maritime Waystation',
      title: 'The 1652 Cape Station, Afrikaans Roots & Anti-Apartheid Solidarity',
      summary: 'Founded in 1652 by Jan van Riebeeck’s Dutch East India Company as a supply post for ships sailing to Asia, the Cape gave rise to Dutch-Cape architecture and the Afrikaans language; in the late 20th century, Dutch civil society championed Nelson Mandela’s freedom.',
      peoples: 'Shared Cape Malay and Dutch culinary roots, linguistic kinship, and university partnerships link Pretoria, Cape Town, and Amsterdam.',
      milestones: [
        { year: '1652', event: 'VOC establishes a refreshment station beneath Table Mountain.' },
        { year: '1990', event: 'Nelson Mandela visits Amsterdam to an ecstatic crowd shortly after his release.' }
      ]
    },
    'GB-ZA': {
      era: '1806 – 1994 · Cape to Commonwealth',
      badge: 'Struggle for Democracy',
      title: 'From the Cape Colony & Anglo-Boer War to Democratic South Africa',
      summary: 'British rule at the Cape triggered the 19th-century Zulu and Anglo-Boer wars before the 1910 Union of South Africa; decades later, global anti-apartheid solidarity led to Nelson Mandela’s 1994 election and South Africa’s return to the Commonwealth.',
      peoples: 'Shared parliamentary traditions, rugby and cricket rivalries, and London’s Anti-Apartheid Movement created enduring cultural and civic ties.',
      milestones: [
        { year: '1879', event: 'Anglo-Zulu War highlights Zulu military mastery at Isandlwana.' },
        { year: '1994', event: 'South Africa holds its first non-racial democratic election and rejoins the Commonwealth.' }
      ]
    },
    'CO-VE': {
      era: '1819 – 1831 · Gran Colombia',
      badge: 'Bolivarian Republic',
      title: 'Simón Bolívar & the Republic of Gran Colombia',
      summary: 'Caracas-born Liberator Simón Bolívar crossed the freezing Páramo de Pisba to win the 1819 Battle of Boyacá near Bogotá, uniting Venezuela, Colombia, Ecuador, and Panama into the visionary Republic of Gran Colombia.',
      peoples: 'Bound by Llanero harp music, Andean cordilleras, shared revolutionary heroes, and intertwined border communities, Bogotá and Caracas share a single foundational epic.',
      milestones: [
        { year: '1819', event: 'Congress of Angostura and Battle of Boyacá found the Republic of Gran Colombia.' },
        { year: '1830–1831', event: 'Gran Colombia peacefully separates into sovereign sister republics.' }
      ]
    },
    'CO-EC': {
      era: '1822 – 1830 · Andean Liberation',
      badge: 'Gran Colombia Sisters',
      title: 'The Battle of Pichincha & the Gran Colombia Union',
      summary: 'Following Antonio José de Sucre’s 1822 victory on the slopes of Pichincha volcano above Quito, Ecuador joined Colombia and Venezuela in Simón Bolívar’s Republic of Gran Colombia.',
      peoples: 'Andean Quechua heritage, coffee highlands, shared tricolor flags, and bustling highland trade link Bogotá and Quito closely.',
      milestones: [
        { year: '1822', event: 'Battle of Pichincha liberates Quito and unites Ecuador with Gran Colombia.' },
        { year: '1830', event: 'Ecuador becomes an independent republic while preserving deep Andean kinship.' }
      ]
    },
    'AU-GB': {
      era: '1788 – 1986 · Across the Oceans',
      badge: 'Commonwealth Bond',
      title: 'From 1788 Settlement & 1901 Federation to the Australia Act',
      summary: 'Following Captain Cook’s 1770 east-coast charting and 1788 settlement, Australia federated into a self-governing Commonwealth in 1901, fought beside Britain in both World Wars, and finalized full constitutional independence in 1986.',
      peoples: 'The Ashes cricket rivalry, millions of family ties, literature, and scientific exchanges keep Canberra and London tightly connected.',
      milestones: [
        { year: '1901', event: 'Six colonies federate as the Commonwealth of Australia.' },
        { year: '1986', event: 'Australia Act formally completes full judicial and constitutional sovereignty.' }
      ]
    },
    'ES-NL': {
      era: '1568 – 1648 · Birth of the Dutch Republic',
      badge: 'Eighty Years’ War',
      title: 'The Eighty Years’ War & the 1648 Peace of Münster',
      summary: 'Led by William of Orange against Habsburg Spain, the Dutch provinces fought an 80-year struggle for religious tolerance and self-rule, culminating in the 1648 Peace of Münster and the Dutch Golden Age.',
      peoples: 'Out of conflict emerged modern international law (Hugo Grotius), master paintings exchanged between Madrid’s Prado and Amsterdam’s Rijksmuseum, and close European Union ties.',
      milestones: [
        { year: '1581', event: 'Act of Abjuration declares Dutch independence, inspiring later republican charters.' },
        { year: '1648', event: 'Peace of Westphalia (Münster) formally recognizes the Dutch Republic.' }
      ]
    },
    'ES-PH': {
      era: '1521 – 1898 · Pacific Crossroads',
      badge: 'Three Centuries of Contact',
      title: 'Magellan at Mactan (1521), José Rizal & the 1898 Republic',
      summary: 'Following Ferdinand Magellan’s 1521 landing and Chief Lapu-Lapu’s victory at Mactan, Spain governed the archipelago for 333 years until novelist-hero José Rizal and the Katipunan inspired Asia’s first constitutional republic in 1898.',
      peoples: 'Shared baroque stone churches, fiestas, surnames, and literary heritage weave Spain into the Philippines’ rich Austronesian tapestry.',
      milestones: [
        { year: '1521', event: 'Battle of Mactan makes Datu Lapu-Lapu the Philippines’ first national hero.' },
        { year: '1896–1898', event: 'José Rizal’s writings spark the Philippine Revolution and Malolos Republic.' }
      ]
    },
    'PH-US': {
      era: '1898 – 1946 · Pacific Ties',
      badge: 'Pacific Alliance',
      title: 'From 1898 & World War II Defense to 1946 Philippine Independence',
      summary: 'After the 1898 Spanish–American War and Philippine–American War, Filipino and American soldiers fought side by side at Bataan and Leyte Gulf during WWII before full Philippine independence on July 4, 1946.',
      peoples: 'Over four million Filipino Americans form a vibrant cultural bridge across healthcare, music, and education between Manila and Washington.',
      milestones: [
        { year: '1942–1945', event: 'Heroic joint defense and liberation of Manila during World War II.' },
        { year: '1946', event: 'Treaty of Manila recognizes full Philippine sovereignty.' }
      ]
    }
  };

  // Tier 2 metadata for former imperial powers
  var EMPIRE_LABELS = {
    GB: { name: 'the British Empire', trait: 'parliamentary institutions, maritime commerce, and global English-language exchange' },
    FR: { name: 'the French colonial era', trait: 'Francophone literature, architecture, civil law, and global cultural networks' },
    ES: { name: 'the Spanish Viceregal era', trait: 'shared Spanish language, urban plaza traditions, and transatlantic literary heritage' },
    PT: { name: 'the Portuguese maritime empire', trait: 'Lusophone seafaring routes, music, architecture, and shared language across four continents' },
    NL: { name: 'Dutch maritime administration', trait: 'oceanic spice-trade networks, urban canal engineering, and historical archives' },
    RU: { name: 'the Russian Imperial & Soviet eras', trait: 'trans-Eurasian railways, scientific institutions, and 1991 sovereign renewal' },
    TR: { name: 'the Ottoman Empire', trait: 'shared culinary arts, architectural domes, bridge engineering, and bazaar commerce' },
    BE: { name: 'Belgian colonial administration', trait: 'painful colonial history followed by modern diplomatic reckoning and cultural restitution' },
    IT: { name: 'Italian colonial campaigns', trait: 'Mediterranean and Horn of Africa encounters, modernist architecture, and post-war diplomacy' },
    JP: { name: 'early 20th-century Imperial Japan', trait: 'wartime occupation memories followed by post-1945 East Asian economic and cultural ties' },
    US: { name: 'U.S. Pacific Trust & Compact ties', trait: 'WWII Pacific history and Compact of Free Association partnerships' },
    AU: { name: 'Australian territorial administration', trait: 'Pacific neighborliness, WWII Kokoda solidarity, and modern regional partnership' },
    NZ: { name: 'New Zealand Pacific trusteeship', trait: 'Mau independence leadership, Polynesian kinship, and the 1962 Treaty of Friendship' },
    DE: { name: 'late-19th-century German colonial rule', trait: 'early colonial resistance and modern historical dialogue' }
  };

  // Tier 3: Civilizational & Trade Corridor Chronicles
  var CORRIDORS = {
    'silk-road': {
      era: '2nd c. BCE – 15th c. CE · Overland Eurasia',
      badge: 'Silk Road Corridor',
      title: 'Caravans of the Silk Road: Trade, Astronomy & Ideas',
      summary: 'Both cities stood along or fed into the vast Silk Road network linking East Asia, Central Asia, Persia, and the Mediterranean through caravanserais, oases, and mountain passes.',
      peoples: 'Merchants, papermakers, mathematicians, and pilgrims exchanged silk, horses, cobalt pigments, spices, compasses, and astronomical tables across generations of peaceful commerce.',
      milestones: [
        { year: 'c. 130 BCE', event: 'Opening of trans-Eurasian Silk Road caravan routes connects oasis kingdoms.' },
        { year: '8th–13th c.', event: 'Golden Age scholars translate medicine, optics, and mathematics along the corridor.' },
        { year: 'Present', event: 'Modern rail, digital, and cultural corridors revive historic Eurasian connectivity.' }
      ]
    },
    'mediterranean': {
      era: '1000 BCE – Present · Mare Nostrum',
      badge: 'Mediterranean Basin',
      title: 'Three Millennia Across the Mediterranean Maritime Crossroads',
      summary: 'Facing the same inland sea, both societies were shaped by Phoenician navigators, classical Greek and Roman ports, medieval merchant galleys, and vibrant coastal trade.',
      peoples: 'Olive oil, amphora wine, alphabets, maritime law, and sunlit stone architecture traveled effortlessly across Mediterranean harbors, weaving shared coastal rhythms.',
      milestones: [
        { year: 'c. 800 BCE', event: 'Phoenician and Greek ships spread alphabetical writing and harbor trade across the sea.' },
        { year: '1st–15th c.', event: 'Roman, Byzantine, Islamic, and Venetian maritime routes connect Mediterranean ports.' },
        { year: 'Present', event: 'Shared Mediterranean diet, archaeology, and coastal diplomacy unite rim nations.' }
      ]
    },
    'indian-ocean': {
      era: '1st c. – 18th c. · Monsoon Sea',
      badge: 'Indian Ocean Monsoon Network',
      title: 'The Monsoon Dhow Trade: Spices, Textiles & Celestial Navigation',
      summary: 'Long before European ships rounded the Cape, Arab, Swahili, Persian, Indian, and Malay mariners harnessed reversing seasonal monsoon winds to sail peacefully between both regions.',
      peoples: 'Port communities exchanged textiles, frankincense, spices, coffee, porcelain, and star-navigation charts, creating cosmopolitan coastal cities where diverse peoples intermarried and traded.',
      milestones: [
        { year: '1st c. CE', event: 'Periplus of the Erythraean Sea documents bustling Indian Ocean monsoon voyages.' },
        { year: '14th c.', event: 'Traveler Ibn Battuta sails this thriving oceanic world from East Africa to India and Asia.' },
        { year: 'Present', event: 'Indian Ocean Rim cooperation links maritime ports, fisheries, and cultural heritage.' }
      ]
    },
    'persianate': {
      era: '6th c. BCE – 18th c. · Persianate World',
      badge: 'Persianate Heritage',
      title: 'Shared Nowruz, Classical Poetry & Silk-Road Architecture',
      summary: 'Both nations share deep roots in the historical Persianate cultural world—stretching from the Caucasus and Mesopotamia through Central Asia to South Asia.',
      peoples: 'Poets like Ferdowsi, Rumi, Nizami, and Hafez, turquoise-tiled madrasas, geometric gardens, and the spring equinox festival of Nowruz forged an enduring aesthetic and literary brotherhood.',
      milestones: [
        { year: 'c. 500 BCE', event: 'Royal roads and postal networks link highlands and river basins across West and Central Asia.' },
        { year: '10th–16th c.', event: 'Persian language becomes a shared medium of poetry, history, and astronomy across the region.' },
        { year: '2009', event: 'UNESCO inscribes Nowruz as shared Intangible Cultural Heritage of Humanity.' }
      ]
    },
    'arab-islamic': {
      era: '7th – 15th c. · Golden Age & Caravan Routes',
      badge: 'Shared Heritage & Scholarship',
      title: 'The Golden Age of Learning, Calligraphy & Caravan Networks',
      summary: 'Connected through classical Arabic scholarship, pilgrimage routes, and centuries of trade, both cities participated in a shared intellectual world that preserved and expanded medicine, algebra, and architecture.',
      peoples: 'Travelers like Ibn Battuta and scholars from Córdoba to Baghdad, Cairo, and Damascus moved freely between universities and libraries, sharing music, hospitality, and poetic verse.',
      milestones: [
        { year: '8th–13th c.', event: 'Universities from Al-Qarawiyyin and Al-Azhar to Baghdad advance optics, algebra, and medicine.' },
        { year: '14th c.', event: 'Ibn Khaldun pioneers sociology and historiography across North Africa and the Levant.' },
        { year: '1945', event: 'Modern regional diplomacy fosters linguistic, literary, and artistic exchange.' }
      ]
    },
    'hispanic': {
      era: '16th c. – 1820s · Hispanic World',
      badge: 'Shared Language & Liberation',
      title: 'Shared Iberian Heritage & the 1810s–1820s Wars of Independence',
      summary: 'Bound by a common Spanish literary heritage and parallel independence struggles led by Simón Bolívar, José de San Martín, and regional liberators, both nations shaped the modern Americas together.',
      peoples: 'From Nobel literature (García Márquez, Neruda, Borges, Mistral, Asturias) to music, cinema, and mutual solidarity during political exiles, citizens move across a vibrant shared cultural sphere.',
      milestones: [
        { year: '1810–1825', event: 'Continental liberation movements forge independent sister republics across the Americas.' },
        { year: '20th c.', event: 'Latin American literary Boom and cinema unite readers and artists across Spanish-speaking capitals.' }
      ]
    },
    'andean': {
      era: '1438 – 1824 · The Qhapaq Ñan Highway',
      badge: 'Andean Civilization',
      title: 'The Inca Royal Road (Qhapaq Ñan) & Andean Liberation',
      summary: 'Spanning 30,000 kilometers of stone-paved mountain highways and suspension bridges, the ancient Qhapaq Ñan linked both highland nations long before the 19th-century liberation campaigns united them anew.',
      peoples: 'Quechua and Aymara agricultural terracing, alpaca textiles, panpipe melodies, and mountain resilience bind the peoples of the Andean Cordillera across modern borders.',
      milestones: [
        { year: '1438–1532', event: 'Tawantinsuyu connects the high Andes through the 30,000-km Qhapaq Ñan road system.' },
        { year: '1819–1824', event: 'Joint Andean armies secure continental independence at Boyacá, Pichincha, and Ayacucho.' }
      ]
    },
    'african-union': {
      era: '1957 – Present · Pan-African Solidarity',
      badge: 'Pan-African Movement',
      title: 'African Decolonization & the 1963 Addis Ababa Unity Charter',
      summary: 'As independence swept across Africa in the 1950s and 1960s, visionary leaders like Kwame Nkrumah, Haile Selassie, Julius Nyerere, and Léopold Senghor united sovereign nations in 1963 to form the Organization of African Unity.',
      peoples: 'Cross-continental solidarity supported liberation struggles across Southern Africa and today powers the African Continental Free Trade Area, cinema (FESPACO), and global Afrobeats & literary waves.',
      milestones: [
        { year: '1957–1963', event: 'Wave of African independence culminates in the May 25, 1963 OAU Charter in Addis Ababa.' },
        { year: '2002', event: 'Launch of the African Union deepens regional peacekeeping and cultural unity.' },
        { year: '2021', event: 'African Continental Free Trade Area connects over 1.3 billion people across the continent.' }
      ]
    },
    'nordic': {
      era: '800 CE – Present · Northern Seas',
      badge: 'Nordic & Baltic Kinship',
      title: 'Viking Maritime Links, Hanseatic Trade & Nordic Cooperation',
      summary: 'Across the North and Baltic seas, medieval longships and Hanseatic merchant cogs connected both nations’ harbors before modern democratic cooperation forged one of the world’s most peaceful regions.',
      peoples: 'Shared design minimalism, choral festivals, maritime safety, and passport-free travel (Nordic Passport Union since 1954) knit Northern European communities tightly together.',
      milestones: [
        { year: '13th–16th c.', event: 'Hanseatic and Nordic sea lanes exchange amber, timber, fish, and ideas across northern ports.' },
        { year: '1952–1954', event: 'Nordic Council and common labor market establish borderless regional cooperation.' }
      ]
    },
    'slavic': {
      era: '9th c. – Present · Slavic Heritage',
      badge: 'Linguistic & Cultural Roots',
      title: 'Saints Cyril & Methodius, Literary Awakenings & European History',
      summary: 'Sharing deep Slavic linguistic roots and the 9th-century literary revolution sparked by Saints Cyril and Methodius, both peoples navigated empires, 19th-century cultural revivals, and 1989–1991 democratic transformations.',
      peoples: 'Folk embroidery, choral traditions, symphonic masterpieces, and intertwined scientific heritage connect cities across Central and Eastern Europe.',
      milestones: [
        { year: '863 CE', event: 'Mission of Saints Cyril and Methodius gives rise to written Slavic literary traditions.' },
        { year: '1989–1991', event: 'Peaceful civic movements reshape Central and Eastern Europe into sovereign democracies.' }
      ]
    },
    'pacific-voyagers': {
      era: 'c. 1500 BCE – Present · Austronesian Ocean',
      badge: 'Celestial Wayfinding',
      title: 'The Great Austronesian & Polynesian Star-Navigation Voyages',
      summary: 'Using double-hulled voyaging canoes, wave-swell patterns, bird flight, and rising stars—without compasses—ancestral Pacific navigators carried families, taro, and breadfruit across one-third of Earth’s surface.',
      peoples: 'Connected by what Samoan scholar Epeli Hau’ofa called "Our Sea of Islands," Pacific peoples share navigational revival voyages (like Hōkūleʻa), coral stewardship, and united global climate leadership.',
      milestones: [
        { year: 'c. 1500 BCE – 1200 CE', event: 'Lapita and Polynesian master navigators settle vast archipelagos by star and swell charts.' },
        { year: '1976', event: 'Master navigator Mau Piailug guides Hōkūleʻa from Hawaii to Tahiti, reviving traditional wayfinding.' },
        { year: 'Present', event: 'Pacific Islands Forum unites oceanic nations in marine and climate conservation.' }
      ]
    },
    'caribbean': {
      era: '15th c. – Present · Caribbean Sea',
      badge: 'Antillean Kinship',
      title: 'Indigenous Roots, Emancipation & Caribbean Cultural Renaissance',
      summary: 'Ringed by the same warm sea, both Caribbean societies share Taíno/Kalinago ancestry, historic struggles against plantation slavery for emancipation, and an extraordinary 20th-century explosion of world music and literature.',
      peoples: 'Carnival, calypso, reggae, salsa, steelpan, cricket (West Indies unity), and Nobel laureates like Derek Walcott and V. S. Naipaul connect island and coastal peoples deeply.',
      milestones: [
        { year: '1804–1838', event: 'Haitian independence and Caribbean emancipation transform the Atlantic world.' },
        { year: '1973', event: 'Treaty of Chaguaramas launches CARICOM for shared regional integration and education.' }
      ]
    },
    'asean': {
      era: '7th c. – Present · Maritime & Mekong SE Asia',
      badge: 'Southeast Asian Crossroads',
      title: 'From Srivijaya & Mekong Kingdoms to ASEAN Unity',
      summary: 'Linked for over a millennium through Srivijaya, Khmer, and Majapahit spice-and-rice trading networks, both Southeast Asian nations cooperate closely today within ASEAN.',
      peoples: 'Shared rice-harvest festivals, shadow puppetry, silk ikat weaving, and bustling maritime corridors tie Southeast Asia’s diverse cultures into a dynamic regional community.',
      milestones: [
        { year: '7th–14th c.', event: 'Maritime kingdoms across the Malacca Strait and Mekong foster thriving artistic exchange.' },
        { year: '1967–1999', event: 'ASEAN unites Southeast Asian nations in regional peace and economic partnership.' }
      ]
    },
    'european': {
      era: 'Renaissance – Present · European Integration',
      badge: 'European Heritage',
      title: 'Enlightenment Letters, Scientific Societies & European Integration',
      summary: 'Connected through medieval universities, Renaissance printing presses, classical music circuits, and post-1945 European integration, both capitals helped shape modern European science, arts, and diplomacy.',
      peoples: 'Scholars, composers, and architects traveled freely from university to court—and today Erasmus student exchanges and rail networks continue that lively people-to-people tradition.',
      milestones: [
        { year: '15th–18th c.', event: 'Printing presses and Enlightenment academies link scholars across European capitals.' },
        { year: '1957–1992', event: 'Treaties of Rome and Maastricht build an era of continental peace and open travel.' }
      ]
    },
    'ottoman-sphere': {
      era: '14th – 20th c. · Eastern Mediterranean & Balkans',
      badge: 'Shared Ottoman Era',
      title: 'Centuries of Shared Bazaars, Stone Bridges & Musical Modes',
      summary: 'For centuries, both cities belonged to an interconnected Eastern Mediterranean and Balkan world spanning stone arch bridges, guild bazaars, and multi-faith neighborhoods.',
      peoples: 'Shared coffee rituals, baklava and stuffed-vegetable dishes, makam musical scales, and hundreds of shared everyday words survive warmly between both peoples today.',
      milestones: [
        { year: '15th–17th c.', event: 'Master builders like Mimar Sinan erect bridges, baths, and domes across the region.' },
        { year: '19th–20th c.', event: 'National awakenings establish modern sovereign republics while preserving shared folklore.' }
      ]
    },
    'lusophone': {
      era: '15th c. – Present · CPLP Atlantic & Indian Ocean',
      badge: 'Lusophone World',
      title: 'Transoceanic Caravels, Liberation Solidarity & Lusophone Arts',
      summary: 'Linked by Portuguese oceanic voyages across four continents and shared 20th-century struggles for independence, both nations belong to the vibrant Community of Portuguese Language Countries (CPLP).',
      peoples: 'Shared musical DNA connecting Morna, Semba, Samba, and Fado alongside celebrated novels and cinema unite Lusophone peoples across the Atlantic and Indian oceans.',
      milestones: [
        { year: '15th–16th c.', event: 'Atlantic and Indian Ocean caravel routes link Lisbon, Africa, Brazil, and Asia.' },
        { year: '1996', event: 'Founding of the CPLP formalizes cultural and educational cooperation.' }
      ]
    },
    'francophone': {
      era: '18th c. – Present · La Francophonie',
      badge: 'Francophone Exchange',
      title: 'Shared Literary Salons, Négritude & Global Francophonie',
      summary: 'Connected across continents through the French language, architectural dialogues, and the 20th-century Négritude and decolonization intellectual movements, both societies share vibrant artistic exchanges.',
      peoples: 'Writers, filmmakers, and musicians—from Léopold Senghor and Aimé Césaire to contemporary cinema festivals—continuously enrich global Francophone culture.',
      milestones: [
        { year: '1930s–1960s', event: 'Négritude writers and independence leaders reshape global arts and sovereignty.' },
        { year: '1970', event: 'Organisation Internationale de la Francophonie launches cross-continental cultural ties.' }
      ]
    },
    'commonwealth': {
      era: '19th c. – Present · Commonwealth Network',
      badge: 'Commonwealth Ties',
      title: 'Shared Legal Traditions, Sporting Rivalry & Sovereign Partnership',
      summary: 'Emerging from overlapping British maritime and colonial history into equal sovereign states, both nations collaborate across education, law, medicine, and scientific research.',
      peoples: 'Commonwealth Games athletics, cricket, scholarship fellowships, and vibrant multicultural diasporas foster warm everyday connections between their citizens.',
      milestones: [
        { year: '1949', event: 'London Declaration creates the modern Commonwealth of equal, independent nations.' },
        { year: 'Present', event: 'Academic scholarships, trade, and sporting exchanges link citizens across hemispheres.' }
      ]
    },
    'sinosphere': {
      era: '1st Millennium – Present · East Asian Cultural Sphere',
      badge: 'East Asian Heritage',
      title: 'Classical Script, Philosophy, Tea & Porcelain Traditions',
      summary: 'Across East Asia, centuries of diplomatic embassies, Buddhist pilgrimage, and maritime trade spread classical brushwork, urban planning, poetry, and philosophy between both capitals.',
      peoples: 'Shared lunar New Year traditions, ceramic artistry, tea ceremonies, and contemporary creative industries continue a dialogue spanning more than 1,500 years.',
      milestones: [
        { year: '7th–15th c.', event: 'Scholarly missions exchange printing technology, architecture, and Confucian classics.' },
        { year: 'Present', event: 'Regional trade, cinema, and technology hubs tie East Asian cities closely.' }
      ]
    },
    'anglosphere': {
      era: '17th c. – Present · Oceanic English World',
      badge: 'Transoceanic Heritage',
      title: 'Shared Constitutional Ideas, Science & Cultural Exchange',
      summary: 'Connected by maritime migration, common-law jurisprudence, and 20th-century alliances, both nations built parallel democracies with deeply intertwined literary and scientific communities.',
      peoples: 'Universities, aerospace projects, film, and music circulate effortlessly between their cities, sustained by generations of shared family and civic ties.',
      milestones: [
        { year: '19th–20th c.', event: 'Democratic reforms, suffrage milestones, and wartime solidarity strengthen ties.' },
        { year: 'Present', event: 'Deep research, space exploration, and cultural exchanges span the globe.' }
      ]
    }
  };

  var CORRIDOR_PRIORITY = [
    'silk-road', 'mediterranean', 'persianate', 'indian-ocean', 'andean', 'ottoman-sphere',
    'sinosphere', 'nordic', 'arab-islamic', 'hispanic', 'lusophone', 'pacific-voyagers',
    'caribbean', 'asean', 'slavic', 'african-union', 'european', 'francophone', 'anglosphere', 'commonwealth'
  ];

  function haversineKm(a, b) {
    var rad = Math.PI / 180;
    var dLat = (b.lat - a.lat) * rad;
    var dLng = (b.lng - a.lng) * rad;
    var s1 = Math.sin(dLat / 2);
    var s2 = Math.sin(dLng / 2);
    var h = s1 * s1 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * s2 * s2;
    return Math.round(6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)));
  }

  function formatYear(y) {
    if (y === null || y === undefined) return 'antiquity';
    return y < 0 ? Math.abs(y) + ' BCE' : String(y);
  }

  function buildEmpireChronicle(empireLoc, nationLoc) {
    var meta = EMPIRE_LABELS[empireLoc.iso] || {
      name: empireLoc.country + '’s historic administration',
      trait: 'shared language, trade routes, and cultural exchange'
    };
    var hero = (nationLoc.heroes && nationLoc.heroes[0]) || 'national independence leaders';
    var yr = formatYear(nationLoc.indYear);
    return {
      era: (nationLoc.indYear && nationLoc.indYear > 1500 ? (nationLoc.indYear - 80) + ' – ' + yr : 'Historical Era') + ' · Independence Arc',
      badge: 'Empire & Sovereignty',
      title: nationLoc.country + '’s Path to Sovereignty (' + yr + ') & Ties with ' + empireLoc.country,
      summary: 'During ' + meta.name + ', ' + empireLoc.name + ' and ' + nationLoc.name + ' were linked through maritime administration and commerce until leaders including ' + hero + ' guided ' + nationLoc.country + ' to sovereign independence in ' + yr + '.',
      peoples: 'Out of that complex colonial encounter emerged enduring ties between their peoples—spanning ' + meta.trait + ', diaspora families, and modern museum & scholarly cooperation.',
      milestones: [
        { year: 'Colonial Era', event: empireLoc.country + ' establishes administrative and maritime links touching ' + nationLoc.country + '.' },
        { year: yr, event: nationLoc.country + ' achieves sovereign independence, celebrated around heroes such as ' + hero + '.' },
        { year: 'Modern Era', event: empireLoc.name + ' and ' + nationLoc.name + ' maintain diplomatic, educational, and cultural ties.' }
      ]
    };
  }

  function buildCorridorChronicle(corridorKey, locA, locB) {
    var base = CORRIDORS[corridorKey];
    var heroA = (locA.heroes && locA.heroes[0]) || locA.name;
    var heroB = (locB.heroes && locB.heroes[0]) || locB.name;
    return {
      era: base.era,
      badge: base.badge,
      title: base.title,
      summary: base.summary + ' Together, ' + locA.name + ' (' + locA.country + ') and ' + locB.name + ' (' + locB.country + ') represent vital pillars of this shared world.',
      peoples: base.peoples + ' Today, visitors bridge ' + locA.highlight + ' with ' + locB.highlight + ', celebrating icons from ' + heroA + ' to ' + heroB + '.',
      milestones: base.milestones
    };
  }

  function buildParallelGlobalChronicle(locA, locB) {
    var yA = formatYear(locA.indYear);
    var yB = formatYear(locB.indYear);
    var heroA = (locA.heroes && locA.heroes[0]) || 'its founding leaders';
    var heroB = (locB.heroes && locB.heroes[0]) || 'its founding leaders';
    var eraSpan = (locA.indYear && locB.indYear)
      ? formatYear(Math.min(locA.indYear, locB.indYear)) + ' – Present · Cross-Hemisphere History'
      : 'Age of Global Exchange · 1945 – Present';

    return {
      era: eraSpan,
      badge: 'Global Diplomatic Bridge',
      title: 'Across Hemispheres: ' + locA.country + ' & ' + locB.country + ' in World History',
      summary: 'Though separated across ' + locA.region + ' and ' + locB.region + ', the peoples of ' + locA.name + ' and ' + locB.name + ' entered the modern international community together through global oceanic trade, decolonization, and the 1945 United Nations Charter era.',
      peoples: 'While ' + locA.country + ' forged its national story around figures like ' + heroA + ' (' + yA + '), ' + locB.country + ' shaped its heritage through ' + heroB + ' (' + yB + '). Today both peoples connect through UNESCO heritage preservation, global commerce, and cultural diplomacy.',
      milestones: [
        { year: yA, event: locA.country + ' marks a defining milestone in its sovereign history centered on ' + locA.name + '.' },
        { year: yB, event: locB.country + ' reaches a major turning point in its national story around ' + locB.name + '.' },
        { year: '1945 – Present', event: 'Both nations engage side by side in UN diplomacy, trade, science, and UNESCO cultural exchange.' }
      ]
    };
  }

  function getConnection(locA, locB) {
    if (!locA || !locB) return null;
    var distKm = haversineKm(locA, locB);

    // Same country (e.g. Capital <-> Wonder in same nation)
    if (locA.iso === locB.iso) {
      return {
        era: 'National Heritage Axis',
        badge: 'Same Nation · ' + locA.country,
        title: locA.name + ' & ' + locB.name + ': Twin Pillars of ' + locA.country,
        summary: 'Both ' + locA.name + ' and ' + locB.name + ' anchor the national story of ' + locA.country + ', uniting its living cultural capital with its monumental heritage.',
        peoples: locA.culture + ' Together they celebrate figures including ' + (locA.heroes || []).join(', ') + '.',
        milestones: [
          { year: formatYear(locA.indYear), event: 'Defining national milestone of ' + locA.country + '.' },
          { year: 'Heritage', event: 'Connected landmarks: ' + locA.highlight + ' and ' + locB.highlight + '.' }
        ],
        distanceKm: distKm
      };
    }

    // Tier 1: Curated landmark bilateral chronicles
    var pairKey = locA.iso < locB.iso ? (locA.iso + '-' + locB.iso) : (locB.iso + '-' + locA.iso);
    if (CURATED_PAIRS[pairKey]) {
      var c = CURATED_PAIRS[pairKey];
      return {
        era: c.era,
        badge: c.badge,
        title: c.title,
        summary: c.summary,
        peoples: c.peoples,
        milestones: c.milestones,
        distanceKm: distKm
      };
    }

    // Tier 2: Direct historical empire / sovereign independence relationship
    var res;
    if (locA.formerPower && locA.formerPower === locB.iso) {
      res = buildEmpireChronicle(locB, locA);
      res.distanceKm = distKm;
      return res;
    }
    if (locB.formerPower && locB.formerPower === locA.iso) {
      res = buildEmpireChronicle(locA, locB);
      res.distanceKm = distKm;
      return res;
    }

    // Tier 3: Shared civilizational or trade corridor
    var civA = locA.civ || [];
    var civB = locB.civ || [];
    for (var i = 0; i < CORRIDOR_PRIORITY.length; i++) {
      var key = CORRIDOR_PRIORITY[i];
      if (civA.indexOf(key) !== -1 && civB.indexOf(key) !== -1 && CORRIDORS[key]) {
        res = buildCorridorChronicle(key, locA, locB);
        res.distanceKm = distKm;
        return res;
      }
    }

    // Tier 4: Global transoceanic & parallel history synthesis
    res = buildParallelGlobalChronicle(locA, locB);
    res.distanceKm = distKm;
    return res;
  }

  window.TERRA_HISTORY = {
    FAMOUS_PAIRS: FAMOUS_PAIRS,
    getConnection: getConnection
  };
})();
